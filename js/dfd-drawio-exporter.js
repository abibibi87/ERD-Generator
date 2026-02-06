/**
 * DFD Draw.io Exporter Module
 * Generates draw.io compatible XML from DFD structure
 */

class DFDDrawioExporter {
    constructor() {
        this.cellId = 2;
        this.positions = new Map();
        
        // Element sizes
        this.entitySize = { width: 120, height: 70 };
        this.processRadius = 60; // Circle radius
        this.storeSize = { width: 160, height: 50 };
        
        // Colors
        this.colors = {
            entity: '#e3f2fd',
            entityStroke: '#1976d2',
            process: '#fff3e0',
            processStroke: '#f57c00',
            store: '#e8f5e9',
            storeStroke: '#388e3c'
        };
    }

    /**
     * Set custom colors
     */
    setColors(colors) {
        this.colors = { ...this.colors, ...colors };
    }

    /**
     * Export DFD to draw.io XML
     */
    export(dfdData) {
        this.cellId = 2;
        this.positions.clear();

        const { externalEntities, processes, dataStores, dataFlows, level } = dfdData;

        // Calculate positions
        this.calculatePositions(externalEntities, processes, dataStores, level);

        // Generate XML
        const cells = [];

        // Add external entities
        externalEntities.forEach(entity => {
            cells.push(this.createExternalEntityCell(entity));
        });

        // Add processes
        processes.forEach(process => {
            cells.push(this.createProcessCell(process));
        });

        // Add data stores (Level 1 only)
        if (level === 1) {
            dataStores.forEach(store => {
                cells.push(this.createDataStoreCell(store));
            });
        }

        // Add data flows
        dataFlows.forEach(flow => {
            cells.push(this.createDataFlowCell(flow));
        });

        return this.wrapInDrawioXML(cells.join('\n'), level);
    }

    /**
     * Calculate positions (Unified Zone Layout)
     */
    calculatePositions(entities, processes, stores, level) {
        this.positions.clear();
        
        if (level === 0) {
            // Context diagram
            const centerX = 600;
            const centerY = 400;

            if (processes.length > 0) {
                // Adjust size for system process in draw.io
                // 120x120 circle (radius 60)
                // Position is top-left corner of the bounding box
                this.positions.set(processes[0].id, { x: centerX - 60, y: centerY - 60 });
            }

            const entityRadius = 300;
            entities.forEach((entity, index) => {
                const angle = (index / entities.length) * 2 * Math.PI - Math.PI/2;
                const x = centerX + Math.cos(angle) * entityRadius - this.entitySize.width/2;
                const y = centerY + Math.sin(angle) * entityRadius - this.entitySize.height/2;
                this.positions.set(entity.id, { x, y });
            });
        } else {
             // Level 1: Three-Zone Layout (Left -> Process -> Right)
             
             // 1. Classification
             const leftEntities = entities.filter(e => !e.name.toLowerCase().includes('admin'));
             const rightEntities = entities.filter(e => e.name.toLowerCase().includes('admin'));
             
             // 2. Zone Coordinates
             const colWidth = 400;
             // Coordinates
             const leftX = 100;
             const processX = 100 + colWidth;
             const rightX = 100 + 2 * colWidth;
             
             // 3. Place Left Entities (Users)
             let currentY = 100;
             leftEntities.forEach(e => {
                 this.positions.set(e.id, { x: leftX, y: currentY });
                 currentY += 250;
             });
 
             // 4. Place Processes (Middle) - Sorted by ID/Number
             // Vertical stack
             let processY = 100;
             // Sort by number if available, else name
             const sortedProcesses = [...processes].sort((a,b) => {
                 const numA = parseFloat(a.number) || 0;
                 const numB = parseFloat(b.number) || 0;
                 return numA - numB;
             });

             sortedProcesses.forEach(p => {
                 // For circle 120x120, position is top-left
                 this.positions.set(p.id, { x: processX, y: processY });
                 processY += 250;
             });
 
             // 5. Place Right Entities (Admins) + Stores
             let rightY = 100;
             
             rightEntities.forEach(e => {
                 this.positions.set(e.id, { x: rightX, y: rightY });
                 rightY += 250;
             });
             
             rightY += 50; // Gap
 
             stores.forEach(s => {
                 this.positions.set(s.id, { x: rightX + 50, y: rightY }); // Slightly offset right
                 rightY += 150;
             });
        }
    }

    /**
     * Create External Entity cell (rectangle)
     */
    createExternalEntityCell(entity) {
        const pos = this.positions.get(entity.id);
        const id = this.getNextCellId();
        this.positions.set(`${entity.id}_cellId`, id);

        return `<mxCell id="${id}" value="${this.escapeXml(entity.name)}" style="rounded=0;whiteSpace=wrap;html=1;fillColor=${this.colors.entity};strokeColor=${this.colors.entityStroke};fontStyle=1;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="${pos.x}" y="${pos.y}" width="${this.entitySize.width}" height="${this.entitySize.height}" as="geometry" />
        </mxCell>`;
    }

    /**
     * Create Process cell (Rounded Rectangle - Gane Sarson style approx)
     */
    createProcessCell(process) {
        const pos = this.positions.get(process.id);
        const id = this.getNextCellId();
        this.positions.set(`${process.id}_cellId`, id);

        // Label: Number (bold) + Name
        // HTML labels logic
        const label = `<font style="font-size: 11px"><b>${process.number}</b></font><br>${process.name}`;

        // Standard rounded rect
        const width = 120;
        const height = 70;

        return `<mxCell id="${id}" value="${this.escapeXml(label)}" style="rounded=1;whiteSpace=wrap;html=1;arcSize=10;fillColor=${this.colors.process};strokeColor=${this.colors.processStroke};fontStyle=0;fontSize=11;" vertex="1" parent="1">
          <mxGeometry x="${pos.x}" y="${pos.y}" width="${width}" height="${height}" as="geometry" />
        </mxCell>`;
    }

    /**
     * Create Data Store cell (open rectangle)
     */
    createDataStoreCell(store) {
        const pos = this.positions.get(store.id);
        const id = this.getNextCellId();
        this.positions.set(`${store.id}_cellId`, id);

        const displayName = store.displayName || store.name;
        
        return `<mxCell id="${id}" value="${this.escapeXml(displayName)}" style="shape=partialRectangle;whiteSpace=wrap;html=1;left=1;right=1;fillColor=${this.colors.store};strokeColor=${this.colors.storeStroke};fontStyle=0;fontSize=11;align=left;spacingLeft=10;" vertex="1" parent="1">
          <mxGeometry x="${pos.x}" y="${pos.y}" width="${this.storeSize.width}" height="${this.storeSize.height}" as="geometry" />
        </mxCell>`;
    }

    /**
     * Create Data Flow cell (arrow) with Floating Connections (Auto-Layout)
     */
    createDataFlowCell(flow) {
        const sourceId = this.positions.get(`${flow.from}_cellId`);
        const targetId = this.positions.get(`${flow.to}_cellId`);
        
        if (!sourceId || !targetId) return '';
        
        const id = this.getNextCellId();

        // Use Floating Connections (No exitX/entryX)
        // Orthogonal style ensures clean 90-degree lines.
        
        const style = `edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;` +
                      `strokeColor=#333333;fontStyle=0;fontSize=10;`;

        return `<mxCell id="${id}" value="${this.escapeXml(flow.label)}" style="${style}" edge="1" parent="1" source="${sourceId}" target="${targetId}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
    }

    /**
     * Get next cell ID
     */
    getNextCellId() {
        return this.cellId++;
    }

    /**
     * Escape XML
     */
    escapeXml(str) {
        if (!str) return '';
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;')
            .replace(/\n/g, '&#xa;');
    }

    /**
     * Wrap in draw.io XML
     */
    wrapInDrawioXML(cells, level) {
        const diagramName = level === 0 ? 'DFD Level 0 (Context Diagram)' : 'DFD Level 1';
        
        return `<?xml version="1.0" encoding="UTF-8"?>
<mxfile host="app.diagrams.net" modified="${new Date().toISOString()}" agent="DFD Generator" version="1.0">
  <diagram name="${diagramName}" id="dfd-level-${level}">
    <mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1654" pageHeight="1169" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
${cells}
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`;
    }

    /**
     * Download XML
     */
    downloadXML(xml, filename = 'dfd-diagram.drawio') {
        const blob = new Blob([xml], { type: 'application/xml' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
}

// Export for use
window.DFDDrawioExporter = DFDDrawioExporter;
