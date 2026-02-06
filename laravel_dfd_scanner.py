import os
import re
import json
import argparse
from pathlib import Path

class LaravelDFDScanner:
    def __init__(self, project_path):
        self.project_path = Path(project_path)
        self.data_stores = []
        self.processes = []
        self.data_flows = []
        self.external_entities = set(["User"]) 
        
        # Mappings
        self.controller_process_map = {} 
        self.method_to_process = {} 
        self.model_to_table = {} 
        
        self.next_process_id = 1
        self.next_flow_id = 1

    def scan(self):
        print(f"🔍 Deep Scanning Laravel project at: {self.project_path}")
        self.scan_migrations()
        self.scan_models()
        self.scan_routes()
        self.scan_controllers()
        return self.generate_json()

    def scan_migrations(self):
        print("  📂 Scanning migrations (Schemas)...")
        migration_path = self.project_path / "database" / "migrations"
        if not migration_path.exists(): return

        for file in migration_path.glob("*.php"):
            with open(file, 'r', encoding='utf-8', errors='ignore') as f:
                content = f.read()
                matches = re.findall(r"Schema::create\(['\"]([^'\"]+)['\"]", content)
                for table in matches:
                    self.data_stores.append({
                        "id": f"ds_{table}",
                        "name": table,
                        "displayName": f"D{len(self.data_stores)+1}: {self.format_name(table)}",
                        "type": "data_store",
                        "fromERD": True
                    })

    def scan_models(self):
        print("  📂 Scanning models (Table Mapping)...")
        model_path = self.project_path / "app" / "Models"
        if not model_path.exists(): model_path = self.project_path / "app"
        
        if model_path.exists():
            for file in model_path.glob("*.php"):
                with open(file, 'r', encoding='utf-8', errors='ignore') as f:
                    content = f.read()
                    model_name = file.stem
                    table_match = re.search(r"protected\s+\$table\s*=\s*['\"]([^'\"]+)['\"]", content)
                    if table_match:
                        self.model_to_table[model_name] = table_match.group(1)
                    else:
                        self.model_to_table[model_name] = self.pluralize(self.to_snake_case(model_name))

    def scan_routes(self):
        print("  📂 Scanning routes & grouping processes...")
        for route_file in ["web.php", "api.php"]:
            path = self.project_path / "routes" / route_file
            if not path.exists(): continue
                
            with open(path, 'r', encoding='utf-8', errors='ignore') as f:
                content = f.read()
                matches = re.finditer(r"Route::(get|post|put|delete|patch)\s*\(\s*['\"]([^'\"]+)['\"]\s*,\s*(?:\[\s*([^:\]]+)::class\s*,\s*['\"]([^'\"]+)['\"]\s*\]|['\"]([^@]+)@([^'\"]+)['\"])", content)

                for match in matches:
                    # method_http = match.group(1).upper()
                    url = match.group(2)
                    
                    if match.group(3):
                        controller_full = match.group(3)
                        action = match.group(4)
                    else:
                        controller_full = match.group(5)
                        action = match.group(6)
                        
                    controller_name = controller_full.split('\\')[-1]
                    
                    # 1. Detect Entity Source (Actor)
                    entity = "User"
                    if url.startswith("admin") or "admin" in url: entity = "Admin"
                    elif url.startswith("api"): entity = "System Lain"
                    if "Admin" in controller_name: entity = "Admin"
                    
                    self.external_entities.add(entity)

                    # 2. Group Processes by Controller
                    if controller_name in self.controller_process_map:
                        process_id = self.controller_process_map[controller_name]
                    else:
                        process_id = f"proc_{self.next_process_id}"
                        self.next_process_id += 1
                        readable_name = controller_name.replace('Controller', '')
                        readable_name = self.format_name(self.to_snake_case(readable_name))
                        process_name = f"Proses {readable_name}"
                        
                        self.processes.append({
                            "id": process_id,
                            "name": process_name,
                            "number": f"{len(self.processes) + 1}.0",
                            "type": "process",
                            "controller": controller_name,
                            "entity_source": entity 
                        })
                        self.controller_process_map[controller_name] = process_id

                    # Map for deep logic analysis
                    key = f"{controller_name}@{action}"
                    self.method_to_process[key] = process_id

    def scan_controllers(self):
        print("  📂 Deep scanning controllers (Request/Validation analysis)...")
        controller_path = self.project_path / "app" / "Http" / "Controllers"
        if not controller_path.exists(): return

        for file in controller_path.glob("**/*.php"):
            with open(file, 'r', encoding='utf-8', errors='ignore') as f:
                content = f.read()
                controller_name = file.stem
                
                # Split content into methods manually to isolate variables
                methods = list(re.finditer(r"public\s+function\s+([a-zA-Z0-9_]+)\s*\(", content))
                
                for i, match in enumerate(methods):
                    method_name = match.group(1)
                    start_idx = match.start()
                    
                    # Determine end index (start of next method or EOF)
                    end_idx = methods[i+1].start() if i + 1 < len(methods) else len(content)
                    method_body = content[start_idx:end_idx]

                    # Process Group mapping
                    key = f"{controller_name}@{method_name}"
                    process_id = None
                    if key in self.method_to_process:
                        process_id = self.method_to_process[key]
                    elif controller_name in self.controller_process_map:
                        process_id = self.controller_process_map[controller_name]
                    
                    if process_id:
                        self.analyze_deep_logic(method_body, process_id)

    def analyze_deep_logic(self, body, process_id):
        process = next((p for p in self.processes if p['id'] == process_id), None)
        entity = process['entity_source'] if process else "User"

        # === 1. INPUT ANALYSIS (Entity -> Process) ===
        input_labels = set()
        
        # A. Validation: $request->validate(['email' => ..., 'password' => ...])
        validate_match = re.search(r"validate\s*\(\s*(?:request\(\)|\[|\$request)(?:,\s*)?\[\s*([^\]]+)\]", body, re.DOTALL)
        if validate_match:
            fields_block = validate_match.group(1)
            # Extract keys: 'email' => ...
            fields = re.findall(r"['\"]([a-zA-Z0-9_]+)['\"]\s*=>", fields_block)
            if fields:
                input_labels.add(f"Data: {', '.join(fields[:3])}")
                if len(fields) > 3: input_labels.add("...and more")

        # B. Request Input: $request->input('key'), request('key'), $request->key
        request_keys = re.findall(r"(?:\$request->|request\(['\"])([a-zA-Z0-9_]+)['\"]?", body)
        
        # AGGRESSIVE STOP LIST (Technical / Framework terms)
        ignored_props = [
            'validate', 'all', 'user', 'query', 'has', 'input', 'hasFile', 'file', 'validated', 
            'merge', 'only', 'except', 'token', '_token', 'id', 'page', 'limit', 'sort', 'dir', 
            'search', 'filter', 'ajax', 'pjax', 'wantsJson', 'header', 'bearer', 'password_confirmation'
        ]
        
        valid_keys = []
        for k in request_keys:
            if k in ignored_props: continue
            if len(k) <= 2: continue # Skip short vars like 'id', 'q'
            
            # Formatting: 'user_id' -> 'User Ref'
            if k.endswith('_id'):
                k = k.replace('_id', '')
            
            valid_keys.append(k)
        
        # Dedup preserving order
        valid_keys = list(dict.fromkeys(valid_keys))
        
        if valid_keys:
             # Limit to 3 keys for readability
             label_str = ', '.join(valid_keys[:3])
             if len(valid_keys) > 3: label_str += "..."
             input_labels.add(f"Data {label_str}")

        # C. Request All/Only (REMOVED generic "Form Data (All)")
        # if "$request->all()" in body or "$request->only" in body:
        #      input_labels.add("Form Data (All)")
        
        # Fallback Input Label if detected logic implies input but no specific fields found
        if not input_labels and ("$request" in body or "update" in body or "store" in body or "create" in body):
             # Derive from Process Name e.g. "Proses Pemesanan" -> "Data Pemesanan"
             context_name = process['name'].replace('Proses ', '')
             input_labels.add(f"Data {context_name}")

        # Add Input Flows
        for label in input_labels:
            self.add_flow(f"ee_{entity}", process_id, label)


        # === 2. MODEL INTERACTION (Process <-> Data Store) ===
        
        # A. Reading Models
        read_matches = re.findall(r"([A-Z][a-zA-Z0-9_]+)::(find|all|where|get|first|paginate)", body)
        for model, action in read_matches:
            if model in self.model_to_table:
                table = self.model_to_table[model]
                store_id = f"ds_{table}"
                if any(ds['id'] == store_id for ds in self.data_stores):
                    label = f"Read {model}"
                    if action == 'paginate': label = f"Paged {model}"
                    if action == 'find': label = f"{model} Details"
                    self.add_flow(store_id, process_id, label)

        # B. Writing Models (Static)
        write_matches = re.findall(r"([A-Z][a-zA-Z0-9_]+)::(create|update|insert|delete|destroy)", body)
        for model, action in write_matches:
            if model in self.model_to_table:
                table = self.model_to_table[model]
                store_id = f"ds_{table}"
                if any(ds['id'] == store_id for ds in self.data_stores):
                    action_label = "Update" if action in ['update'] else "New"
                    if action in ['delete', 'destroy']: action_label = "Delete"
                    self.add_flow(process_id, store_id, f"{action_label} {model}")
        
        # C. Writing via Instance ($post->save()) - Hard to track model type, skip to avoid noise


        # === 3. OUTPUT ANALYSIS (Process -> Entity) ===
        output_labels = set()
        
        # A. View with data: view('name', compact('posts')) or ['posts' => $posts]
        view_match = re.search(r"view\s*\(\s*['\"][^'\"]+['\"]\s*,\s*(?:compact\(\[?|\[)([^)\]]+)", body)
        if view_match:
            vars_str = view_match.group(1)
            # Extract vars: 'posts' or "posts"
            vars_found = re.findall(r"['\"]([a-zA-Z0-9_]+)['\"]", vars_str)
            if vars_found:
                output_labels.add(f"Info: {', '.join(vars_found[:3])}")

        # B. Return Resource: new UserResource($user)
        resource_match = re.search(r"return\s+new\s+([a-zA-Z0-9_]+Resource)", body)
        if resource_match:
            res_name = resource_match.group(1).replace('Resource', '')
            output_labels.add(f"{res_name} Data")

        # C. Redirect with flash
        if "with('success'" in body or "with('error'" in body:
            output_labels.add("Notification Msg")

        # Add Output Flows
        for label in output_labels:
            self.add_flow(process_id, f"ee_{entity}", label)
            
        # Fallback if no specific output detected but method implies read
        if not output_labels and "return" in body:
             # simple heuristic
             pass 

    def add_flow(self, from_id, to_id, label):
        # Strict Deduplication:
        # Don't add if (from, to, label) exists.
        # Don't add generic "Data Input" if we already have specific "Data: email, name"
        
        # Clean label
        label = label.strip()
        if not label: return

        # Check exact duplicate
        if any(f['from'] == from_id and f['to'] == to_id and f['label'] == label for f in self.data_flows):
            return

        self.data_flows.append({
            "id": f"flow_{self.next_flow_id}",
            "from": from_id,
            "to": to_id,
            "label": label,
            "type": "data_flow"
        })
        self.next_flow_id += 1

    def generate_json(self):
        entities = [{"id": f"ee_{name}", "name": name, "type": "external_entity"} for name in self.external_entities]
        
        output = {
            "level": 1,
            "externalEntities": entities,
            "processes": self.processes,
            "dataStores": self.dataStores,
            "dataFlows": self.data_flows
        }
        
        print(f"✅ Deep Scan complete!")
        print(f"  - Entities: {len(self.external_entities)}")
        print(f"  - Processes: {len(self.processes)}")
        print(f"  - Stores: {len(self.dataStores)}")
        print(f"  - Flows: {len(self.data_flows)}")
        
        return json.dumps(output, indent=2)
    
    @property
    def dataStores(self): return self.data_stores

    # Utilities
    def to_snake_case(self, name):
        name = re.sub('(.)([A-Z][a-z]+)', r'\1_\2', name)
        return re.sub('([a-z0-9])([A-Z])', r'\1_\2', name).lower()

    def pluralize(self, name): return name + 's' if not name.endswith('s') else name

    def format_name(self, name): return name.replace('_', ' ').title()

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Scan Laravel project to generate DFD JSON.')
    parser.add_argument('path', nargs='?', default='.', help='Path to Laravel project root')
    args = parser.parse_args()

    scanner = LaravelDFDScanner(args.path)
    json_output = scanner.scan()
    
    with open('dfd-data.json', 'w') as f:
        f.write(json_output)
    
    print(f"\n✨ Successfully generated 'dfd-data.json'. Upload this file to the ERD/DFD Generator!")
