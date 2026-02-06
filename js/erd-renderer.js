/**
 * ERD Canvas Renderer Module
 * Renders ERD preview on HTML Canvas with Chen notation
 */

class ERDRenderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        
        // Layout settings
        this.entityWidth = 120;
        this.entityHeight = 50;
        this.attrWidth = 90;
        this.attrHeight = 35;
        this.relWidth = 80;
        this.relHeight = 50;
        
        this.attrRadius = 140;
        this.entitySpacingX = 400;
        this.entitySpacingY = 350;
        
        // Zoom and pan
        this.scale = 0.8;
        this.offsetX = 50;
        this.offsetY = 50;
        
        // Positions
        this.positions = new Map();
        
        // Colors (default)
        this.colors = {
            entity: '#dae8fc',
            entityStroke: '#6c8ebf',
            attr: '#fff2cc',
            attrStroke: '#d6b656',
            pk: '#ffe6cc',
            pkStroke: '#d79b00',
            fk: '#d5e8d4',
            fkStroke: '#82b366',
            rel: '#f8cecc',
            relStroke: '#b85450',
            line: '#666666',
            text: '#333333'
        };
    }

    /**
     * Set custom colors
     */
    setColors(colors) {
        this.colors = { ...this.colors, ...colors };
    }

    /**
     * Set spacing
     */
    setSpacing(spacing) {
        switch (spacing) {
            case 'normal':
                this.attrRadius = 100;
                this.entitySpacingX = 350;
                this.entitySpacingY = 300;
                break;
            case 'wide':
                this.attrRadius = 140;
                this.entitySpacingX = 400;
                this.entitySpacingY = 350;
                break;
            case 'extra':
                this.attrRadius = 180;
                this.entitySpacingX = 500;
                this.entitySpacingY = 450;
                break;
        }
    }

    /**
     * Zoom in
     */
    zoomIn() {
        this.scale = Math.min(2, this.scale + 0.1);
    }

    /**
     * Zoom out
     */
    zoomOut() {
        this.scale = Math.max(0.3, this.scale - 0.1);
    }

    /**
     * Reset zoom
     */
    resetZoom() {
        this.scale = 0.8;
        this.offsetX = 50;
        this.offsetY = 50;
    }

    /**
     * Render the ERD diagram
     */
    render(chenStructure) {
        const { entities, attributes, relationships, connections } = chenStructure;

        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Fill background
        this.ctx.fillStyle = '#1a1a2e';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Calculate positions
        this.calculatePositions(entities, attributes, relationships);

        // Save context for transformations
        this.ctx.save();
        this.ctx.translate(this.offsetX, this.offsetY);
        this.ctx.scale(this.scale, this.scale);

        // Draw connections first (behind shapes)
        connections.forEach(conn => {
            this.drawConnection(conn);
        });

        // Draw relationship connections
        relationships.forEach(rel => {
            this.drawRelationshipConnection(rel);
        });

        // Draw entities
        entities.forEach(entity => {
            this.drawEntity(entity);
        });

        // Draw attributes
        attributes.forEach(attr => {
            this.drawAttribute(attr);
        });

        // Draw relationships
        relationships.forEach(rel => {
            this.drawRelationship(rel);
        });

        this.ctx.restore();
    }

    /**
     * Calculate positions for all elements
     */
    calculatePositions(entities, attributes, relationships) {
        this.positions.clear();
        
        const cols = Math.max(2, Math.ceil(Math.sqrt(entities.length)));

        // Position entities in a grid
        entities.forEach((entity, index) => {
            const col = index % cols;
            const row = Math.floor(index / cols);
            
            const x = 150 + col * this.entitySpacingX;
            const y = 150 + row * this.entitySpacingY;
            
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
                const startAngle = Math.PI * 1.25;
                const endAngle = Math.PI * 1.75;
                const angleRange = endAngle - startAngle;
                
                const angle = totalAttrs > 1 
                    ? startAngle + (index / (totalAttrs - 1)) * angleRange
                    : startAngle + angleRange / 2;
                
                const x = entityPos.x + this.entityWidth/2 + Math.cos(angle) * this.attrRadius;
                const y = entityPos.y + this.entityHeight/2 + Math.sin(angle) * this.attrRadius;
                
                this.positions.set(attr.id, { x, y });
            });
        });

        // Position relationships
        relationships.forEach(rel => {
            const fromPos = this.positions.get(rel.fromEntity);
            const toPos = this.positions.get(rel.toEntity);
            
            if (fromPos && toPos) {
                const x = (fromPos.x + toPos.x) / 2 + this.entityWidth/2;
                const y = (fromPos.y + toPos.y) / 2 + 50;
                
                this.positions.set(rel.id, { x, y });
            }
        });
    }

    /**
     * Draw entity (rectangle)
     */
    drawEntity(entity) {
        const pos = this.positions.get(entity.id);
        if (!pos) return;

        const x = pos.x;
        const y = pos.y;

        // Draw rectangle
        this.ctx.fillStyle = this.colors.entity;
        this.ctx.strokeStyle = this.colors.entityStroke;
        this.ctx.lineWidth = 2;
        
        this.ctx.beginPath();
        this.ctx.rect(x, y, this.entityWidth, this.entityHeight);
        this.ctx.fill();
        this.ctx.stroke();

        // Draw text
        this.ctx.fillStyle = this.colors.text;
        this.ctx.font = 'bold 12px Inter, sans-serif';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(entity.name, x + this.entityWidth/2, y + this.entityHeight/2);
    }

    /**
     * Draw attribute (oval/ellipse)
     */
    drawAttribute(attr) {
        const pos = this.positions.get(attr.id);
        if (!pos) return;

        const x = pos.x;
        const y = pos.y;
        const rx = this.attrWidth / 2;
        const ry = this.attrHeight / 2;

        // Choose colors based on key type
        let fillColor = this.colors.attr;
        let strokeColor = this.colors.attrStroke;

        if (attr.isPrimaryKey) {
            fillColor = this.colors.pk;
            strokeColor = this.colors.pkStroke;
        } else if (attr.isForeignKey) {
            fillColor = this.colors.fk;
            strokeColor = this.colors.fkStroke;
        }

        // Draw ellipse
        this.ctx.fillStyle = fillColor;
        this.ctx.strokeStyle = strokeColor;
        this.ctx.lineWidth = 2;
        
        this.ctx.beginPath();
        this.ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
        this.ctx.fill();
        this.ctx.stroke();

        // Draw text
        this.ctx.fillStyle = this.colors.text;
        this.ctx.font = attr.isPrimaryKey ? 'bold 10px Inter, sans-serif' : '10px Inter, sans-serif';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        
        // Truncate long names
        let name = attr.name;
        if (name.length > 12) {
            name = name.substring(0, 10) + '..';
        }
        this.ctx.fillText(name, x, y);

        // Underline for primary key
        if (attr.isPrimaryKey) {
            const textWidth = this.ctx.measureText(name).width;
            this.ctx.beginPath();
            this.ctx.moveTo(x - textWidth/2, y + 8);
            this.ctx.lineTo(x + textWidth/2, y + 8);
            this.ctx.strokeStyle = this.colors.text;
            this.ctx.lineWidth = 1;
            this.ctx.stroke();
        }
    }

    /**
     * Draw relationship (diamond)
     */
    drawRelationship(rel) {
        const pos = this.positions.get(rel.id);
        if (!pos) return;

        const x = pos.x;
        const y = pos.y;
        const w = this.relWidth / 2;
        const h = this.relHeight / 2;

        // Draw diamond
        this.ctx.fillStyle = this.colors.rel;
        this.ctx.strokeStyle = this.colors.relStroke;
        this.ctx.lineWidth = 2;
        
        this.ctx.beginPath();
        this.ctx.moveTo(x, y - h);      // top
        this.ctx.lineTo(x + w, y);       // right
        this.ctx.lineTo(x, y + h);       // bottom
        this.ctx.lineTo(x - w, y);       // left
        this.ctx.closePath();
        this.ctx.fill();
        this.ctx.stroke();

        // Draw text
        this.ctx.fillStyle = this.colors.text;
        this.ctx.font = '10px Inter, sans-serif';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(rel.name, x, y);
    }

    /**
     * Draw connection line between entity and attribute
     */
    drawConnection(conn) {
        const fromPos = this.positions.get(conn.from);
        const toPos = this.positions.get(conn.to);
        
        if (!fromPos || !toPos) return;

        // Get center points
        let fromX = fromPos.x + this.entityWidth / 2;
        let fromY = fromPos.y + this.entityHeight / 2;
        let toX = toPos.x;
        let toY = toPos.y;

        this.ctx.strokeStyle = this.colors.line;
        this.ctx.lineWidth = 1;
        
        this.ctx.beginPath();
        this.ctx.moveTo(fromX, fromY);
        this.ctx.lineTo(toX, toY);
        this.ctx.stroke();
    }

    /**
     * Draw relationship connections with cardinality
     */
    drawRelationshipConnection(rel) {
        const relPos = this.positions.get(rel.id);
        const fromPos = this.positions.get(rel.fromEntity);
        const toPos = this.positions.get(rel.toEntity);
        
        if (!relPos || !fromPos || !toPos) return;

        // From entity to relationship
        const fromCenterX = fromPos.x + this.entityWidth / 2;
        const fromCenterY = fromPos.y + this.entityHeight / 2;
        
        this.ctx.strokeStyle = '#333333';
        this.ctx.lineWidth = 2;
        
        this.ctx.beginPath();
        this.ctx.moveTo(fromCenterX, fromCenterY);
        this.ctx.lineTo(relPos.x, relPos.y);
        this.ctx.stroke();

        // Draw "N" label
        const midX1 = (fromCenterX + relPos.x) / 2;
        const midY1 = (fromCenterY + relPos.y) / 2;
        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = 'bold 12px Inter, sans-serif';
        this.ctx.fillText('N', midX1 + 10, midY1);

        // To entity from relationship
        const toCenterX = toPos.x + this.entityWidth / 2;
        const toCenterY = toPos.y + this.entityHeight / 2;
        
        this.ctx.beginPath();
        this.ctx.moveTo(relPos.x, relPos.y);
        this.ctx.lineTo(toCenterX, toCenterY);
        this.ctx.stroke();

        // Draw "1" label
        const midX2 = (relPos.x + toCenterX) / 2;
        const midY2 = (relPos.y + toCenterY) / 2;
        this.ctx.fillText('1', midX2 + 10, midY2);
    }
}

// Export for use
window.ERDRenderer = ERDRenderer;
