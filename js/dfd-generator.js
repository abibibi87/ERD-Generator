/**
 * DFD Generator Module
 * Manages DFD elements: External Entities, Processes, Data Stores, Data Flows
 */

class DFDGenerator {
    constructor() {
        this.externalEntities = [];
        this.processes = [];
        this.dataStores = [];
        this.dataFlows = [];
        this.level = 0; // 0 = Context Diagram, 1 = Level 1
        this.language = 'id';
        
        this.nextEntityId = 1;
        this.nextProcessId = 1;
        this.nextStoreId = 1;
        this.nextFlowId = 1;
    }

    /**
     * Set language
     */
    setLanguage(lang) {
        this.language = lang;
    }

    /**
     * Set DFD level
     */
    setLevel(level) {
        this.level = level;
    }

    /**
     * Reset all elements
     */
    reset() {
        this.externalEntities = [];
        this.processes = [];
        this.dataStores = [];
        this.dataFlows = [];
        this.nextEntityId = 1;
        this.nextProcessId = 1;
        this.nextStoreId = 1;
        this.nextFlowId = 1;
    }

    /**
     * Generate Data Stores from ERD tables
     */
    generateFromERD(tables) {
        this.dataStores = [];
        this.nextStoreId = 1;
        
        tables.forEach(table => {
            this.addDataStore(table.name, true);
        });
        
        return this.dataStores;
    }

    /**
     * Add External Entity
     */
    addExternalEntity(name) {
        const entity = {
            id: `ee_${this.nextEntityId++}`,
            name: name,
            type: 'external_entity'
        };
        this.externalEntities.push(entity);
        return entity;
    }

    /**
     * Remove External Entity
     */
    removeExternalEntity(id) {
        this.externalEntities = this.externalEntities.filter(e => e.id !== id);
        // Also remove related flows
        this.dataFlows = this.dataFlows.filter(f => f.from !== id && f.to !== id);
    }

    /**
     * Add Process
     */
    addProcess(name, number = null) {
        const processNum = number || `${this.level}.${this.nextProcessId}`;
        const process = {
            id: `proc_${this.nextProcessId++}`,
            name: name,
            number: processNum,
            type: 'process'
        };
        this.processes.push(process);
        return process;
    }

    /**
     * Remove Process
     */
    removeProcess(id) {
        this.processes = this.processes.filter(p => p.id !== id);
        // Also remove related flows
        this.dataFlows = this.dataFlows.filter(f => f.from !== id && f.to !== id);
    }

    /**
     * Add Data Store
     */
    addDataStore(name, fromERD = false) {
        const store = {
            id: `ds_${this.nextStoreId++}`,
            name: name,
            displayName: `D${this.nextStoreId - 1}: ${this.formatStoreName(name)}`,
            type: 'data_store',
            fromERD: fromERD
        };
        this.dataStores.push(store);
        return store;
    }

    /**
     * Remove Data Store
     */
    removeDataStore(id) {
        this.dataStores = this.dataStores.filter(s => s.id !== id);
        // Also remove related flows
        this.dataFlows = this.dataFlows.filter(f => f.from !== id && f.to !== id);
    }

    /**
     * Add Data Flow
     */
    addDataFlow(fromId, toId, label) {
        const flow = {
            id: `flow_${this.nextFlowId++}`,
            from: fromId,
            to: toId,
            label: label,
            type: 'data_flow'
        };
        this.dataFlows.push(flow);
        return flow;
    }

    /**
     * Remove Data Flow
     */
    removeDataFlow(id) {
        this.dataFlows = this.dataFlows.filter(f => f.id !== id);
    }

    /**
     * Format store name (PascalCase)
     */
    formatStoreName(name) {
        return name
            .split('_')
            .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
            .join(' ');
    }

    /**
     * Get all elements
     * If Level 0 is active but we have detailed data (stores/processes), derive the context diagram automatically.
     */
    getAllElements() {
        if (this.level === 0 && (this.dataStores.length > 0 || this.processes.length > 1)) {
            return this.getDerivedLevel0();
        }

        return {
            externalEntities: this.externalEntities,
            processes: this.processes,
            dataStores: this.dataStores,
            dataFlows: this.dataFlows,
            level: this.level
        };
    }

    /**
     * Derive Context Diagram (Level 0) from Level 1 data
     * - Aggregates all processes into one "System" process
     * - Hides Data Stores
     * - Summarizes flows: One INPUT and One OUTPUT per Entity
     */
    getDerivedLevel0() {
        console.log('Generating Derived Level 0...');
        console.log('Current Entities:', this.externalEntities);
        console.log('Current Flows:', this.dataFlows);

        // 1. Single System Process
        const systemProcess = {
            id: 'proc_system',
            name: 'Sistem Informasi',
            number: '0',
            type: 'process'
        };

        const derivedFlows = [];
        let entitiesToProcess = this.externalEntities;

        // Safety: If no entities (shouldn't happen with scanner), add User
        if (entitiesToProcess.length === 0) {
            entitiesToProcess = [{ id: 'ee_User', name: 'User', type: 'external_entity' }];
            this.externalEntities = entitiesToProcess; // Update state
        }
        
        entitiesToProcess.forEach(entity => {
            // Check if there are ANY input flows (Entity -> System)
            const hasInput = this.dataFlows.some(f => f.from === entity.id);
            // Check if there are ANY output flows (System -> Entity)
            const hasOutput = this.dataFlows.some(f => f.to === entity.id);

            console.log(`Processing Entity ${entity.name}: Input=${hasInput}, Output=${hasOutput}`);

            // Add Summary Flow: Input
            if (hasInput) {
                // Collect specific labels if possible, or just generic summary
                // Let's iterate found inputs to make a nice label
                const inputs = this.dataFlows.filter(f => f.from === entity.id).map(f => f.label);
                
                // Dedup labels
                const uniqueLabels = [...new Set(inputs)];
                let summaryLabel = uniqueLabels.join(', ');
                if (summaryLabel.length > 30) summaryLabel = uniqueLabels[0] + '...';
                if (!summaryLabel) summaryLabel = `Data Input ${entity.name}`;

                derivedFlows.push({
                    id: `flow_ctx_in_${entity.id}`,
                    from: entity.id,
                    to: 'proc_system',
                    label: summaryLabel,
                    type: 'data_flow'
                });
            } 
            // Removed forced else block to respect data accuracy

            // Add Summary Flow: Output
            if (hasOutput) {
                // Collect specific labels if possible, or just generic summary
                const outputs = this.dataFlows.filter(f => f.to === entity.id).map(f => f.label);

                // Dedup labels
                const uniqueLabels = [...new Set(outputs)];
                let summaryLabel = uniqueLabels.join(', ');
                if (summaryLabel.length > 30) summaryLabel = uniqueLabels[0] + '...';
                if (!summaryLabel) summaryLabel = `Info Output ${entity.name}`;

                derivedFlows.push({
                    id: `flow_ctx_out_${entity.id}`,
                    from: 'proc_system',
                    to: entity.id,
                    label: summaryLabel,
                    type: 'data_flow'
                });
            }
        });

        return {
            externalEntities: entitiesToProcess,
            processes: [systemProcess],
            dataStores: [], 
            dataFlows: derivedFlows,
            level: 0
        };
    }

    /**
     * Get element by ID
     */
    getElementById(id) {
        const all = [
            ...this.externalEntities,
            ...this.processes,
            ...this.dataStores
        ];
        return all.find(e => e.id === id);
    }

    /**
     * Get all connectable elements (for dropdown)
     */
    getConnectableElements() {
        return [
            ...this.externalEntities.map(e => ({ id: e.id, name: e.name, type: 'External Entity' })),
            ...this.processes.map(p => ({ id: p.id, name: `${p.number}: ${p.name}`, type: 'Process' })),
            ...this.dataStores.map(s => ({ id: s.id, name: s.displayName, type: 'Data Store' }))
        ];
    }

    /**
     * Validate DFD structure
     */
    validate() {
        const errors = [];

        // Level 0 should have at least one external entity and one process
        if (this.level === 0) {
            if (this.externalEntities.length === 0) {
                errors.push(this.language === 'id' 
                    ? 'DFD Level 0 harus memiliki minimal 1 External Entity'
                    : 'DFD Level 0 must have at least 1 External Entity');
            }
            if (this.processes.length === 0) {
                errors.push(this.language === 'id'
                    ? 'DFD Level 0 harus memiliki minimal 1 Process (sistem)'
                    : 'DFD Level 0 must have at least 1 Process (system)');
            }
            // Level 0 should not have data stores
            if (this.dataStores.length > 0) {
                errors.push(this.language === 'id'
                    ? 'DFD Level 0 (Context Diagram) tidak boleh memiliki Data Store'
                    : 'DFD Level 0 (Context Diagram) should not have Data Stores');
            }
        }

        // Level 1 validations
        if (this.level === 1) {
            if (this.processes.length === 0) {
                errors.push(this.language === 'id'
                    ? 'DFD Level 1 harus memiliki minimal 1 Process'
                    : 'DFD Level 1 must have at least 1 Process');
            }
        }

        // Check for orphan elements (no connections)
        const connectedIds = new Set();
        this.dataFlows.forEach(f => {
            connectedIds.add(f.from);
            connectedIds.add(f.to);
        });

        return {
            isValid: errors.length === 0,
            errors: errors
        };
    }

    /**
     * Export to JSON
     */
    toJSON() {
        return JSON.stringify({
            level: this.level,
            externalEntities: this.externalEntities,
            processes: this.processes,
            dataStores: this.dataStores,
            dataFlows: this.dataFlows
        }, null, 2);
    }

    /**
     * Import from JSON
     */
    fromJSON(json) {
        try {
            const data = JSON.parse(json);
            this.level = data.level || 0;
            this.externalEntities = data.externalEntities || [];
            this.processes = data.processes || [];
            this.dataStores = data.dataStores || [];
            this.dataFlows = data.dataFlows || [];
            
            // Reset counters
            this.nextEntityId = this.externalEntities.length + 1;
            this.nextProcessId = this.processes.length + 1;
            this.nextStoreId = this.dataStores.length + 1;
            this.nextFlowId = this.dataFlows.length + 1;
            
            return true;
        } catch (e) {
            console.error('Error importing DFD:', e);
            return false;
        }
    }
}

// Export for use
window.DFDGenerator = DFDGenerator;
