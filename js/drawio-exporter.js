/**
 * Draw.io Exporter Module
 * Generates draw.io compatible XML from Chen notation structure
 */

class DrawioExporter {
    constructor() {
        this.cellId = 2; // Start from 2 (0 and 1 are reserved)
        this.positions = new Map();
        
        // Layout settings
        this.entityWidth = 120;
        this.entityHeight = 50;
        this.attrWidth = 100;
        this.attrHeight = 40;
        this.relWidth = 100;
        this.relHeight = 60;
        
        // Spacing settings
        this.attrRadius = 180; // Default wide spacing
        this.entitySpacingX = 500;
        this.entitySpacingY = 450;

        // Custom colors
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
    }

    /**
     * Set attribute spacing
     * @param {string} spacing - 'normal', 'wide', or 'extra'
     */
    setSpacing(spacing) {
        switch (spacing) {
            case 'normal':
                this.attrRadius = 120;
                this.entitySpacingX = 400;
                this.entitySpacingY = 350;
                break;
            case 'wide':
                this.attrRadius = 180;
                this.entitySpacingX = 500;
                this.entitySpacingY = 450;
                break;
            case 'extra':
                this.attrRadius = 240;
                this.entitySpacingX = 650;
                this.entitySpacingY = 550;
                break;
        }
    }

    /**
     * Set custom colors
     * @param {Object} colors - Custom color object
     */
    setCustomColors(colors) {
        this.customColors = { ...this.customColors, ...colors };
    }

    /**
     * Export Chen notation to draw.io XML
     * @param {Object} chenStructure - Chen notation structure
     * @returns {string} Draw.io XML
     */
    export(chenStructure) {
        this.cellId = 2;
        this.positions.clear();

        const { entities, attributes, relationships, connections } = chenStructure;

        // Calculate positions for all elements
        this.calculatePositions(entities, attributes, relationships);

        // Generate XML
        const cells = [];

        // Add entities (rectangles)
        entities.forEach(entity => {
            cells.push(this.createEntityCell(entity));
        });

        // Add attributes (ovals)
        attributes.forEach(attr => {
            cells.push(this.createAttributeCell(attr));
        });

        // Add relationships (diamonds)
        relationships.forEach(rel => {
            cells.push(this.createRelationshipCell(rel));
        });

        // Add connections (lines)
        connections.forEach(conn => {
            cells.push(this.createConnectionCell(conn));
        });

        // Add relationship-to-entity connections
        relationships.forEach(rel => {
            cells.push(this.createRelationshipConnection(rel, 'from'));
            cells.push(this.createRelationshipConnection(rel, 'to'));
        });

        return this.wrapInDrawioXML(cells.join('\n'));
    }

    /**
     * Calculate positions for all elements in a grid layout
     */
    calculatePositions(entities, attributes, relationships) {
        const cols = Math.ceil(Math.sqrt(entities.length));

        // Position entities in a grid
        entities.forEach((entity, index) => {
            const col = index % cols;
            const row = Math.floor(index / cols);
            
            const x = 100 + col * this.entitySpacingX;
            const y = 100 + row * this.entitySpacingY;
            
            this.positions.set(entity.id, { x, y });
        });

        // Position attributes around their entity
        const attrByEntity = new Map();
        attributes.forEach(attr => {
            if (!attrByEntity.has(attr.entityId)) {
                attrByEntity.set(attr.entityId, []);
            }
            attrByEntity.get(attr.entityId).push(attr);
        });

        attrByEntity.forEach((attrs, entityId) => {
            const entityPos = this.positions.get(entityId);
            if (!entityPos) return;

            const totalAttrs = attrs.length;
            
            attrs.forEach((attr, index) => {
                // Distribute attributes in a semi-circle above the entity
                // Spread from -135deg to -45deg (top arc)
                const startAngle = Math.PI * 1.25; // -135 degrees
                const endAngle = Math.PI * 1.75;   // -45 degrees
                const angleRange = endAngle - startAngle;
                
                const angle = totalAttrs > 1 
                    ? startAngle + (index / (totalAttrs - 1)) * angleRange
                    : startAngle + angleRange / 2;
                
                const x = entityPos.x + this.entityWidth/2 + Math.cos(angle) * this.attrRadius - this.attrWidth/2;
                const y = entityPos.y + this.entityHeight/2 + Math.sin(angle) * this.attrRadius - this.attrHeight/2;
                
                this.positions.set(attr.id, { x, y });
            });
        });

        // Position relationships between their connected entities
        relationships.forEach(rel => {
            const fromPos = this.positions.get(rel.fromEntity);
            const toPos = this.positions.get(rel.toEntity);
            
            if (fromPos && toPos) {
                // Place relationship diamond between the two entities
                const x = (fromPos.x + toPos.x) / 2;
                const y = (fromPos.y + toPos.y) / 2 + 60;
                
                this.positions.set(rel.id, { x, y });
            }
        });
    }

    /**
     * Create entity cell (rectangle)
     */
    createEntityCell(entity) {
        const pos = this.positions.get(entity.id);
        const id = this.getNextCellId();
        this.positions.set(`${entity.id}_cellId`, id);

        return `<mxCell id="${id}" value="${this.escapeXml(entity.name)}" style="rounded=0;whiteSpace=wrap;html=1;fillColor=${this.customColors.entity};strokeColor=${this.customColors.entityStroke};fontStyle=1;fontSize=14;" vertex="1" parent="1">
          <mxGeometry x="${pos.x}" y="${pos.y}" width="${this.entityWidth}" height="${this.entityHeight}" as="geometry" />
        </mxCell>`;
    }

    /**
     * Create attribute cell (oval)
     */
    createAttributeCell(attr) {
        const pos = this.positions.get(attr.id);
        if (!pos) return '';
        
        const id = this.getNextCellId();
        this.positions.set(`${attr.id}_cellId`, id);

        // Style based on key type
        let fillColor = this.customColors.attr;
        let strokeColor = this.customColors.attrStroke;
        let fontStyle = '0';
        let displayName = attr.name;

        if (attr.isPrimaryKey) {
            fillColor = this.customColors.pk;
            strokeColor = this.customColors.pkStroke;
            fontStyle = '4'; // Underline for PK
            displayName = `${attr.name}`;
        } else if (attr.isForeignKey) {
            fillColor = this.customColors.fk;
            strokeColor = this.customColors.fkStroke;
        }

        return `<mxCell id="${id}" value="${this.escapeXml(displayName)}" style="ellipse;whiteSpace=wrap;html=1;fillColor=${fillColor};strokeColor=${strokeColor};fontStyle=${fontStyle};fontSize=11;" vertex="1" parent="1">
          <mxGeometry x="${pos.x}" y="${pos.y}" width="${this.attrWidth}" height="${this.attrHeight}" as="geometry" />
        </mxCell>`;
    }

    /**
     * Create relationship cell (diamond)
     */
    createRelationshipCell(rel) {
        const pos = this.positions.get(rel.id);
        if (!pos) return '';
        
        const id = this.getNextCellId();
        this.positions.set(`${rel.id}_cellId`, id);

        return `<mxCell id="${id}" value="${this.escapeXml(rel.name)}" style="rhombus;whiteSpace=wrap;html=1;fillColor=${this.customColors.rel};strokeColor=${this.customColors.relStroke};fontSize=11;" vertex="1" parent="1">
          <mxGeometry x="${pos.x}" y="${pos.y}" width="${this.relWidth}" height="${this.relHeight}" as="geometry" />
        </mxCell>`;
    }

    /**
     * Create connection cell (line)
     */
    createConnectionCell(conn) {
        const sourceId = this.positions.get(`${conn.from}_cellId`);
        const targetId = this.positions.get(`${conn.to}_cellId`);
        
        if (!sourceId || !targetId) return '';
        
        const id = this.getNextCellId();

        return `<mxCell id="${id}" value="" style="endArrow=none;html=1;rounded=0;strokeColor=#666666;" edge="1" parent="1" source="${sourceId}" target="${targetId}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
    }

    /**
     * Create relationship connection with cardinality labels
     */
    createRelationshipConnection(rel, direction) {
        const relCellId = this.positions.get(`${rel.id}_cellId`);
        const entityId = direction === 'from' ? rel.fromEntity : rel.toEntity;
        const entityCellId = this.positions.get(`${entityId}_cellId`);
        
        if (!relCellId || !entityCellId) return '';
        
        const id = this.getNextCellId();
        const label = direction === 'from' ? rel.cardinality.from : rel.cardinality.to;

        return `<mxCell id="${id}" value="${label}" style="endArrow=none;html=1;rounded=0;strokeColor=#333333;fontStyle=1;fontSize=12;" edge="1" parent="1" source="${direction === 'from' ? entityCellId : relCellId}" target="${direction === 'from' ? relCellId : entityCellId}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
    }

    /**
     * Get next available cell ID
     */
    getNextCellId() {
        return this.cellId++;
    }

    /**
     * Escape XML special characters
     */
    escapeXml(str) {
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }

    /**
     * Wrap cells in draw.io XML structure
     */
    wrapInDrawioXML(cells) {
        return `<?xml version="1.0" encoding="UTF-8"?>
<mxfile host="app.diagrams.net" modified="${new Date().toISOString()}" agent="ERD Generator" version="1.0">
  <diagram name="ERD Chen Notation" id="erd-chen">
    <mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="2000" pageHeight="1500" math="0" shadow="0">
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
     * Download XML as file
     */
    downloadXML(xml, filename = 'erd-diagram.drawio') {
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
window.DrawioExporter = DrawioExporter;
