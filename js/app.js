/**
 * ERD & DFD Generator - Main Application
 * Handles UI interactions and orchestrates the parsing/export flow
 */

class ERDApp {
    constructor() {
        // ERD modules
        this.sqlParser = new SQLParser();
        this.chenGenerator = new ChenGenerator();
        this.drawioExporter = new DrawioExporter();
        this.erdRenderer = null;
        
        // DFD modules
        this.dfdGenerator = new DFDGenerator();
        this.dfdRenderer = null;
        this.dfdExporter = new DFDDrawioExporter();
        
        // Data
        this.currentData = null;
        this.chenStructure = null;
        this.excludedTables = new Set();
        
        // Settings
        this.language = 'id';
        this.spacing = 'wide';
        
        // Custom colors for ERD
        this.customColors = {
            entity: '#dae8fc',
            entityStroke: '#6c8ebf',
            attr: '#fff2cc',
            attrStroke: '#d6b656',
            pk: '#ffe6cc',
            pkStroke: '#d79b00',
            fk: '#d5e8d4',
            fkStroke: '#82b366',
            rel: '#f8cecc',
            relStroke: '#b85450'
        };
        
        // Custom colors for DFD
        this.dfdColors = {
            entity: '#e3f2fd',
            entityStroke: '#1976d2',
            process: '#fff3e0',
            processStroke: '#f57c00',
            store: '#e8f5e9',
            storeStroke: '#388e3c'
        };
        
        this.init();
    }

    init() {
        this.bindElements();
        this.bindEvents();
        this.loadSettings();
        
        // Initialize renderers
        this.erdRenderer = new ERDRenderer(this.erdCanvas);
        this.dfdRenderer = new DFDRenderer(this.dfdCanvas);
    }

    bindElements() {
        // Tab navigation
        this.tabButtons = document.querySelectorAll('.tab-btn');
        this.tabContents = document.querySelectorAll('.tab-content');
        
        // ERD elements
        this.uploadArea = document.getElementById('uploadArea');
        this.sqlFile = document.getElementById('sqlFile');
        this.browseBtn = document.getElementById('browseBtn');
        this.sqlInput = document.getElementById('sqlInput');
        this.parseBtn = document.getElementById('parseBtn');
        this.previewSection = document.getElementById('previewSection');
        this.tablesGrid = document.getElementById('tablesGrid');
        this.tableCount = document.getElementById('tableCount');
        this.columnCount = document.getElementById('columnCount');
        this.relationCount = document.getElementById('relationCount');
        this.exportBtn = document.getElementById('exportBtn');
        this.languageSelect = document.getElementById('languageSelect');
        this.spacingSelect = document.getElementById('spacingSelect');
        this.filterInfo = document.getElementById('filterInfo');
        this.excludedCount = document.getElementById('excludedCount');
        this.resetExcludes = document.getElementById('resetExcludes');
        this.erdCanvas = document.getElementById('erdCanvas');
        this.zoomInBtn = document.getElementById('zoomInBtn');
        this.zoomOutBtn = document.getElementById('zoomOutBtn');
        this.resetZoomBtn = document.getElementById('resetZoomBtn');
        
        // Color pickers ERD
        this.entityColorInput = document.getElementById('entityColor');
        this.entityStrokeInput = document.getElementById('entityStroke');
        this.attrColorInput = document.getElementById('attrColor');
        this.attrStrokeInput = document.getElementById('attrStroke');
        this.pkColorInput = document.getElementById('pkColor');
        this.pkStrokeInput = document.getElementById('pkStroke');
        this.fkColorInput = document.getElementById('fkColor');
        this.fkStrokeInput = document.getElementById('fkStroke');
        this.relColorInput = document.getElementById('relColor');
        this.relStrokeInput = document.getElementById('relStroke');
        
        // DFD elements
        this.dfdLevelSelect = document.getElementById('dfdLevelSelect');
        this.dfdLanguageSelect = document.getElementById('dfdLanguageSelect');
        this.dfdUploadArea = document.getElementById('dfdUploadArea'); // NEW
        this.dfdFile = document.getElementById('dfdFile');             // NEW
        this.dfdBrowseBtn = document.getElementById('dfdBrowseBtn');   // NEW
        this.entityNameInput = document.getElementById('entityNameInput');
        this.addEntityBtn = document.getElementById('addEntityBtn');
        this.entityList = document.getElementById('entityList');
        this.processNameInput = document.getElementById('processNameInput');
        this.addProcessBtn = document.getElementById('addProcessBtn');
        this.processList = document.getElementById('processList');
        this.storeNameInput = document.getElementById('storeNameInput');
        this.addStoreBtn = document.getElementById('addStoreBtn');
        this.storeList = document.getElementById('storeList');
        this.importFromErdBtn = document.getElementById('importFromErdBtn');
        this.dataStorePanel = document.getElementById('dataStorePanel');
        this.flowFromSelect = document.getElementById('flowFromSelect');
        this.flowToSelect = document.getElementById('flowToSelect');
        this.flowLabelInput = document.getElementById('flowLabelInput');
        this.addFlowBtn = document.getElementById('addFlowBtn');
        this.flowList = document.getElementById('flowList');
        this.dfdCanvas = document.getElementById('dfdCanvas');
        this.dfdZoomInBtn = document.getElementById('dfdZoomInBtn');
        this.dfdZoomOutBtn = document.getElementById('dfdZoomOutBtn');
        this.dfdResetZoomBtn = document.getElementById('dfdResetZoomBtn');
        this.exportDfdBtn = document.getElementById('exportDfdBtn');
        this.dfdEntityCount = document.getElementById('dfdEntityCount');
        this.dfdProcessCount = document.getElementById('dfdProcessCount');
        this.dfdStoreCount = document.getElementById('dfdStoreCount');
        this.dfdFlowCount = document.getElementById('dfdFlowCount');
        
        // DFD color pickers
        this.dfdEntityColorInput = document.getElementById('dfdEntityColor');
        this.dfdEntityStrokeInput = document.getElementById('dfdEntityStroke');
        this.dfdProcessColorInput = document.getElementById('dfdProcessColor');
        this.dfdProcessStrokeInput = document.getElementById('dfdProcessStroke');
        this.dfdStoreColorInput = document.getElementById('dfdStoreColor');
        this.dfdStoreStrokeInput = document.getElementById('dfdStoreStroke');
    }

    bindEvents() {
        // Tab navigation
        this.tabButtons.forEach(btn => {
            btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
        });
        
        // ... ERD EVENTS (omitted for brevity) ...

        // DFD JSON Upload Handlers
        this.dfdBrowseBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.dfdFile.click();
        });

        this.dfdUploadArea.addEventListener('click', () => this.dfdFile.click());

        this.dfdFile.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                this.handleDfdUpload(e.target.files[0]);
            }
        });

        this.dfdUploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.dfdUploadArea.classList.add('dragover');
        });

        this.dfdUploadArea.addEventListener('dragleave', () => {
            this.dfdUploadArea.classList.remove('dragover');
        });

        this.dfdUploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            this.dfdUploadArea.classList.remove('dragover');
            if (e.dataTransfer.files.length > 0) {
                this.handleDfdUpload(e.dataTransfer.files[0]);
            }
        });

        // ... EXISTING DFD EVENTS below ...

        
        // ERD events
        this.browseBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.sqlFile.click();
        });

        this.uploadArea.addEventListener('click', () => this.sqlFile.click());

        this.sqlFile.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                this.handleFileUpload(e.target.files[0]);
            }
        });

        this.uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.uploadArea.classList.add('dragover');
        });

        this.uploadArea.addEventListener('dragleave', () => {
            this.uploadArea.classList.remove('dragover');
        });

        this.uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            this.uploadArea.classList.remove('dragover');
            if (e.dataTransfer.files.length > 0) {
                this.handleFileUpload(e.dataTransfer.files[0]);
            }
        });

        this.parseBtn.addEventListener('click', () => {
            const sql = this.sqlInput.value.trim();
            if (sql) this.parseSQL(sql);
        });

        this.exportBtn.addEventListener('click', () => this.exportToDrawio());

        this.languageSelect.addEventListener('change', (e) => {
            this.language = e.target.value;
            this.saveSettings();
            if (this.currentData) {
                this.regenerateChen();
                this.renderPreview();
                this.renderERDCanvas();
            }
        });

        this.spacingSelect.addEventListener('change', (e) => {
            this.spacing = e.target.value;
            this.saveSettings();
            if (this.erdRenderer) {
                this.erdRenderer.setSpacing(this.spacing);
                this.renderERDCanvas();
            }
        });

        this.resetExcludes.addEventListener('click', () => {
            this.excludedTables.clear();
            this.renderPreview();
            this.updateFilterInfo();
            this.regenerateChen();
            this.renderERDCanvas();
        });

        this.tablesGrid.addEventListener('click', (e) => {
            const excludeBtn = e.target.closest('.exclude-btn');
            if (excludeBtn) {
                this.toggleTableExclude(excludeBtn.dataset.table);
            }
        });

        this.bindColorPickers();

        this.zoomInBtn.addEventListener('click', () => {
            if (this.erdRenderer) {
                this.erdRenderer.zoomIn();
                this.renderERDCanvas();
            }
        });

        this.zoomOutBtn.addEventListener('click', () => {
            if (this.erdRenderer) {
                this.erdRenderer.zoomOut();
                this.renderERDCanvas();
            }
        });

        this.resetZoomBtn.addEventListener('click', () => {
            if (this.erdRenderer) {
                this.erdRenderer.resetZoom();
                this.renderERDCanvas();
            }
        });

        // DFD events
        this.bindDFDEvents();
    }

    bindDFDEvents() {
        // Level change
        this.dfdLevelSelect.addEventListener('change', (e) => {
            const level = parseInt(e.target.value);
            this.dfdGenerator.setLevel(level);
            this.updateDataStorePanelVisibility();
            this.renderDFDCanvas();
        });

        this.dfdLanguageSelect.addEventListener('change', (e) => {
            this.dfdGenerator.setLanguage(e.target.value);
        });

        // Add external entity
        this.addEntityBtn.addEventListener('click', () => {
            const name = this.entityNameInput.value.trim();
            if (name) {
                this.dfdGenerator.addExternalEntity(name);
                this.entityNameInput.value = '';
                this.updateDFDUI();
            }
        });

        this.entityNameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.addEntityBtn.click();
        });

        // Add process
        this.addProcessBtn.addEventListener('click', () => {
            const name = this.processNameInput.value.trim();
            if (name) {
                this.dfdGenerator.addProcess(name);
                this.processNameInput.value = '';
                this.updateDFDUI();
            }
        });

        this.processNameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.addProcessBtn.click();
        });

        // Add data store
        this.addStoreBtn.addEventListener('click', () => {
            const name = this.storeNameInput.value.trim();
            if (name) {
                this.dfdGenerator.addDataStore(name);
                this.storeNameInput.value = '';
                this.updateDFDUI();
            }
        });

        this.storeNameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.addStoreBtn.click();
        });

        // Import from ERD
        this.importFromErdBtn.addEventListener('click', () => {
            if (this.currentData && this.currentData.tables.length > 0) {
                this.dfdGenerator.generateFromERD(this.currentData.tables);
                this.updateDFDUI();
            } else {
                alert(this.language === 'id' 
                    ? 'Silakan parse SQL terlebih dahulu di tab ERD' 
                    : 'Please parse SQL first in ERD tab');
            }
        });

        // Add data flow
        this.addFlowBtn.addEventListener('click', () => {
            const from = this.flowFromSelect.value;
            const to = this.flowToSelect.value;
            const label = this.flowLabelInput.value.trim();
            
            if (from && to && label) {
                this.dfdGenerator.addDataFlow(from, to, label);
                this.flowFromSelect.value = '';
                this.flowToSelect.value = '';
                this.flowLabelInput.value = '';
                this.updateDFDUI();
            }
        });

        // Delete element clicks (delegated)
        this.entityList.addEventListener('click', (e) => {
            const deleteBtn = e.target.closest('.delete-btn');
            if (deleteBtn) {
                this.dfdGenerator.removeExternalEntity(deleteBtn.dataset.id);
                this.updateDFDUI();
            }
        });

        this.processList.addEventListener('click', (e) => {
            const deleteBtn = e.target.closest('.delete-btn');
            if (deleteBtn) {
                this.dfdGenerator.removeProcess(deleteBtn.dataset.id);
                this.updateDFDUI();
            }
        });

        this.storeList.addEventListener('click', (e) => {
            const deleteBtn = e.target.closest('.delete-btn');
            if (deleteBtn) {
                this.dfdGenerator.removeDataStore(deleteBtn.dataset.id);
                this.updateDFDUI();
            }
        });

        this.flowList.addEventListener('click', (e) => {
            const deleteBtn = e.target.closest('.delete-btn');
            if (deleteBtn) {
                this.dfdGenerator.removeDataFlow(deleteBtn.dataset.id);
                this.updateDFDUI();
            }
        });

        // DFD zoom controls
        this.dfdZoomInBtn.addEventListener('click', () => {
            if (this.dfdRenderer) {
                this.dfdRenderer.zoomIn();
                this.renderDFDCanvas();
            }
        });

        this.dfdZoomOutBtn.addEventListener('click', () => {
            if (this.dfdRenderer) {
                this.dfdRenderer.zoomOut();
                this.renderDFDCanvas();
            }
        });

        this.dfdResetZoomBtn.addEventListener('click', () => {
            if (this.dfdRenderer) {
                this.dfdRenderer.resetZoom();
                this.renderDFDCanvas();
            }
        });

        // Export DFD
        this.exportDfdBtn.addEventListener('click', () => this.exportDFDToDrawio());

        // DFD color pickers
        this.bindDFDColorPickers();
    }

    bindColorPickers() {
        const colorInputs = [
            { input: this.entityColorInput, key: 'entity' },
            { input: this.entityStrokeInput, key: 'entityStroke' },
            { input: this.attrColorInput, key: 'attr' },
            { input: this.attrStrokeInput, key: 'attrStroke' },
            { input: this.pkColorInput, key: 'pk' },
            { input: this.pkStrokeInput, key: 'pkStroke' },
            { input: this.fkColorInput, key: 'fk' },
            { input: this.fkStrokeInput, key: 'fkStroke' },
            { input: this.relColorInput, key: 'rel' },
            { input: this.relStrokeInput, key: 'relStroke' }
        ];

        colorInputs.forEach(({ input, key }) => {
            if (input) {
                input.addEventListener('input', (e) => {
                    this.customColors[key] = e.target.value;
                    this.saveSettings();
                    if (this.erdRenderer) {
                        this.erdRenderer.setColors(this.customColors);
                        this.renderERDCanvas();
                    }
                });
            }
        });
    }

    bindDFDColorPickers() {
        const dfdColorInputs = [
            { input: this.dfdEntityColorInput, key: 'entity' },
            { input: this.dfdEntityStrokeInput, key: 'entityStroke' },
            { input: this.dfdProcessColorInput, key: 'process' },
            { input: this.dfdProcessStrokeInput, key: 'processStroke' },
            { input: this.dfdStoreColorInput, key: 'store' },
            { input: this.dfdStoreStrokeInput, key: 'storeStroke' }
        ];

        dfdColorInputs.forEach(({ input, key }) => {
            if (input) {
                input.addEventListener('input', (e) => {
                    this.dfdColors[key] = e.target.value;
                    this.saveSettings();
                    if (this.dfdRenderer) {
                        this.dfdRenderer.setColors(this.dfdColors);
                        this.renderDFDCanvas();
                    }
                });
            }
        });
    }

    switchTab(tabName) {
        this.tabButtons.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });
        
        this.tabContents.forEach(content => {
            content.classList.toggle('active', content.id === `${tabName}Tab`);
        });

        // Render appropriate canvas
        if (tabName === 'dfd') {
            this.updateDataStorePanelVisibility();
            this.renderDFDCanvas();
        }
    }

    updateDataStorePanelVisibility() {
        const level = parseInt(this.dfdLevelSelect.value);
        if (level === 0) {
            this.dataStorePanel.classList.add('hidden');
        } else {
            this.dataStorePanel.classList.remove('hidden');
        }
    }

    updateDFDUI() {
        const data = this.dfdGenerator.getAllElements();
        
        // Update entity list
        this.entityList.innerHTML = data.externalEntities.map(e => `
            <li>
                <span class="element-name">${this.escapeHtml(e.name)}</span>
                <button class="delete-btn" data-id="${e.id}" title="Hapus">🗑️</button>
            </li>
        `).join('');

        // Update process list
        this.processList.innerHTML = data.processes.map(p => `
            <li>
                <span class="element-name">${p.number}: ${this.escapeHtml(p.name)}</span>
                <button class="delete-btn" data-id="${p.id}" title="Hapus">🗑️</button>
            </li>
        `).join('');

        // Update store list
        this.storeList.innerHTML = data.dataStores.map(s => `
            <li>
                <span class="element-name">${this.escapeHtml(s.displayName)}</span>
                <span class="element-type">${s.fromERD ? '(dari ERD)' : ''}</span>
                <button class="delete-btn" data-id="${s.id}" title="Hapus">🗑️</button>
            </li>
        `).join('');

        // Update flow list
        this.flowList.innerHTML = data.dataFlows.map(f => {
            const fromEl = this.dfdGenerator.getElementById(f.from);
            const toEl = this.dfdGenerator.getElementById(f.to);
            const fromName = fromEl ? (fromEl.number ? `${fromEl.number}: ${fromEl.name}` : fromEl.displayName || fromEl.name) : f.from;
            const toName = toEl ? (toEl.number ? `${toEl.number}: ${toEl.name}` : toEl.displayName || toEl.name) : f.to;
            
            return `
                <li>
                    <div class="flow-display">
                        <span>${this.escapeHtml(fromName)}</span>
                        <span class="flow-arrow">→</span>
                        <span>${this.escapeHtml(toName)}</span>
                        <span class="flow-label">[${this.escapeHtml(f.label)}]</span>
                    </div>
                    <button class="delete-btn" data-id="${f.id}" title="Hapus">🗑️</button>
                </li>
            `;
        }).join('');

        // Update flow dropdowns
        this.updateFlowDropdowns();

        // Update stats
        this.dfdEntityCount.textContent = data.externalEntities.length;
        this.dfdProcessCount.textContent = data.processes.length;
        this.dfdStoreCount.textContent = data.dataStores.length;
        this.dfdFlowCount.textContent = data.dataFlows.length;

        // Render canvas
        this.renderDFDCanvas();
    }

    updateFlowDropdowns() {
        const elements = this.dfdGenerator.getConnectableElements();
        
        const optionsHtml = '<option value="">-- Pilih --</option>' + 
            elements.map(e => `<option value="${e.id}">[${e.type}] ${this.escapeHtml(e.name)}</option>`).join('');
        
        this.flowFromSelect.innerHTML = optionsHtml;
        this.flowToSelect.innerHTML = optionsHtml;
    }

    renderDFDCanvas() {
        if (!this.dfdRenderer) return;
        
        const data = this.dfdGenerator.getAllElements();
        this.dfdRenderer.setColors(this.dfdColors);
        this.dfdRenderer.render(data);
    }

    loadSettings() {
        try {
            const saved = localStorage.getItem('erdGeneratorSettings');
            if (saved) {
                const settings = JSON.parse(saved);
                this.language = settings.language || 'id';
                this.spacing = settings.spacing || 'wide';
                if (settings.customColors) {
                    this.customColors = { ...this.customColors, ...settings.customColors };
                }
                if (settings.dfdColors) {
                    this.dfdColors = { ...this.dfdColors, ...settings.dfdColors };
                }
            }
        } catch (e) {
            console.warn('Could not load settings:', e);
        }

        this.languageSelect.value = this.language;
        this.spacingSelect.value = this.spacing;
        this.applyColorsToInputs();
    }

    applyColorsToInputs() {
        // ERD colors
        const erdColorMap = {
            entityColor: 'entity', entityStroke: 'entityStroke',
            attrColor: 'attr', attrStroke: 'attrStroke',
            pkColor: 'pk', pkStroke: 'pkStroke',
            fkColor: 'fk', fkStroke: 'fkStroke',
            relColor: 'rel', relStroke: 'relStroke'
        };

        Object.entries(erdColorMap).forEach(([inputId, colorKey]) => {
            const input = document.getElementById(inputId);
            if (input && this.customColors[colorKey]) {
                input.value = this.customColors[colorKey];
            }
        });

        // DFD colors
        const dfdColorMap = {
            dfdEntityColor: 'entity', dfdEntityStroke: 'entityStroke',
            dfdProcessColor: 'process', dfdProcessStroke: 'processStroke',
            dfdStoreColor: 'store', dfdStoreStroke: 'storeStroke'
        };

        Object.entries(dfdColorMap).forEach(([inputId, colorKey]) => {
            const input = document.getElementById(inputId);
            if (input && this.dfdColors[colorKey]) {
                input.value = this.dfdColors[colorKey];
            }
        });
    }

    saveSettings() {
        try {
            localStorage.setItem('erdGeneratorSettings', JSON.stringify({
                language: this.language,
                spacing: this.spacing,
                customColors: this.customColors,
                dfdColors: this.dfdColors
            }));
        } catch (e) {
            console.warn('Could not save settings:', e);
        }
    }

    toggleTableExclude(tableName) {
        const lowerName = tableName.toLowerCase();
        if (this.excludedTables.has(lowerName)) {
            this.excludedTables.delete(lowerName);
        } else {
            this.excludedTables.add(lowerName);
        }
        this.renderPreview();
        this.updateFilterInfo();
        this.regenerateChen();
        this.renderERDCanvas();
    }

    updateFilterInfo() {
        if (this.excludedTables.size > 0) {
            this.filterInfo.style.display = 'block';
            this.excludedCount.textContent = this.excludedTables.size;
        } else {
            this.filterInfo.style.display = 'none';
        }
    }

    async handleDfdUpload(file) {
        if (!file.name.endsWith('.json')) {
            alert(this.language === 'id' ? 'Mohon upload file .json' : 'Please upload a .json file');
            return;
        }

        try {
            const content = await this.readFile(file);
            const success = this.dfdGenerator.fromJSON(content);
            
            if (success) {
                // Determine level from import
                const data = JSON.parse(content);
                if (data.level !== undefined) {
                    this.dfdLevelSelect.value = data.level;
                    this.updateDataStorePanelVisibility();
                }
                
                this.updateDFDUI();
                alert(this.language === 'id' 
                    ? `Berhasil import! ${data.processes?.length || 0} process & ${data.dataFlows?.length || 0} flow ditambahkan.`
                    : `Import successful! ${data.processes?.length || 0} processes & ${data.dataFlows?.length || 0} flows added.`);
            } else {
                alert('Invalid JSON format');
            }
        } catch (error) {
            console.error('Error importing DFD:', error);
            alert('Error importing DFD: ' + error.message);
        }
    }

    async handleFileUpload(file) {
        if (!file.name.endsWith('.sql')) {
            alert('Mohon upload file .sql');
            return;
        }

        try {
            const content = await this.readFile(file);
            this.sqlInput.value = content;
            this.parseSQL(content);
        } catch (error) {
            console.error('Error membaca file:', error);
            alert('Error membaca file: ' + error.message);
        }
    }

    readFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = (e) => reject(e);
            reader.readAsText(file);
        });
    }

    parseSQL(sql) {
        try {
            this.excludedTables.clear();
            this.updateFilterInfo();

            this.currentData = this.sqlParser.parse(sql);
            this.sqlParser.finalizeRelationships();

            if (this.currentData.tables.length === 0) {
                alert('Tidak ditemukan tabel dalam SQL. Pastikan SQL berisi CREATE TABLE statements.');
                return;
            }

            this.regenerateChen();
            this.renderPreview();
            this.previewSection.style.display = 'block';
            this.renderERDCanvas();
            this.previewSection.scrollIntoView({ behavior: 'smooth' });
        } catch (error) {
            console.error('Error parsing SQL:', error);
            alert('Error parsing SQL: ' + error.message);
        }
    }

    regenerateChen() {
        this.chenGenerator.setLanguage(this.language);
        this.chenStructure = this.chenGenerator.generate(
            this.currentData, 
            Array.from(this.excludedTables)
        );
    }

    renderERDCanvas() {
        if (!this.erdRenderer || !this.chenStructure) return;
        
        this.erdRenderer.setColors(this.customColors);
        this.erdRenderer.setSpacing(this.spacing);
        this.erdRenderer.render(this.chenStructure);
    }

    renderPreview() {
        const { tables, relationships } = this.currentData;
        const activeTables = tables.filter(t => !this.excludedTables.has(t.name.toLowerCase()));

        let totalColumns = 0;
        activeTables.forEach(t => totalColumns += t.columns.length);

        const activeRelationships = relationships.filter(rel => {
            const fromExcluded = this.excludedTables.has(rel.fromTable?.toLowerCase());
            const toExcluded = this.excludedTables.has(rel.toTable?.toLowerCase());
            return !fromExcluded && !toExcluded;
        });

        this.tableCount.textContent = activeTables.length;
        this.columnCount.textContent = totalColumns;
        this.relationCount.textContent = activeRelationships.length;

        this.tablesGrid.innerHTML = tables.map(table => this.renderTableCard(table)).join('');
    }

    renderTableCard(table) {
        const isExcluded = this.excludedTables.has(table.name.toLowerCase());
        const cardClass = isExcluded ? 'table-card excluded' : 'table-card';
        const btnIcon = isExcluded ? '✓' : '×';

        const columnsHtml = table.columns.map(col => {
            let classNames = ['column-name'];
            if (col.isPrimaryKey) classNames.push('pk');
            else if (col.isForeignKey) classNames.push('fk');

            return `
                <div class="column-item">
                    <span class="${classNames.join(' ')}">${this.escapeHtml(col.name)}</span>
                    <span class="column-type">${this.escapeHtml(col.type)}</span>
                </div>
            `;
        }).join('');

        return `
            <div class="${cardClass}">
                <div class="table-header">
                    <span class="table-name">
                        <span class="icon">📋</span>
                        ${this.escapeHtml(table.name)}
                    </span>
                    <button class="exclude-btn" data-table="${this.escapeHtml(table.name)}" title="Exclude">
                        ${btnIcon}
                    </button>
                </div>
                <div class="table-columns">${columnsHtml}</div>
            </div>
        `;
    }

    exportToDrawio() {
        if (!this.chenStructure) {
            alert('Mohon parse SQL terlebih dahulu');
            return;
        }

        try {
            this.drawioExporter.setCustomColors(this.customColors);
            this.drawioExporter.setSpacing(this.spacing);
            const xml = this.drawioExporter.export(this.chenStructure);
            this.drawioExporter.downloadXML(xml, 'erd-chen-diagram.drawio');
        } catch (error) {
            console.error('Error exporting:', error);
            alert('Error exporting: ' + error.message);
        }
    }

    exportDFDToDrawio() {
        const data = this.dfdGenerator.getAllElements();
        
        if (data.processes.length === 0) {
            alert(this.language === 'id' 
                ? 'Mohon tambahkan minimal 1 Process' 
                : 'Please add at least 1 Process');
            return;
        }

        try {
            this.dfdExporter.setColors(this.dfdColors);
            const xml = this.dfdExporter.export(data);
            const filename = `dfd-level-${data.level}-diagram.drawio`;
            this.dfdExporter.downloadXML(xml, filename);
        } catch (error) {
            console.error('Error exporting DFD:', error);
            alert('Error exporting DFD: ' + error.message);
        }
    }

    escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    window.erdApp = new ERDApp();
});
