/**
 * DFD Canvas Renderer Module
 * Renders DFD preview on HTML Canvas
 */

class DFDRenderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        
        // Element sizes
        this.entitySize = { width: 100, height: 60 };
        this.processRadius = 50;
        this.storeSize = { width: 140, height: 40 };
        
        // Spacing
        this.spacing = 150;
        
        // Zoom and pan
        this.scale = 0.9;
        this.offsetX = 50;
        this.offsetY = 50;
        
        // Positions
        this.positions = new Map();
        
        // Colors
        this.colors = {
            entity: '#e3f2fd',
            entityStroke: '#1976d2',
            process: '#fff3e0',
            processStroke: '#f57c00',
            store: '#e8f5e9',
            storeStroke: '#388e3c',
            flow: '#666666',
            flowArrow: '#333333',
            text: '#333333',
            background: '#1a1a2e'
        };
    }

    /**
     * Set custom colors
     */
    setColors(colors) {
        this.colors = { ...this.colors, ...colors };
    }

    /**
     * Zoom controls
     */
    zoomIn() {
        this.scale = Math.min(2, this.scale + 0.1);
    }

    zoomOut() {
        this.scale = Math.max(0.1, this.scale - 0.1);
    }

    resetZoom() {
        this.scale = 0.9;
        this.offsetX = 50;
        this.offsetY = 50;
    }

    /**
     * Render the DFD diagram
     */
    render(dfdData) {
        const { externalEntities, processes, dataStores, dataFlows, level } = dfdData;

        // Calculate positions first to determine canvas size
        this.calculatePositions(externalEntities, processes, dataStores, level);

        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Fill background
        this.ctx.fillStyle = this.colors.background;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw level indicator
        this.ctx.save();
        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = 'bold 14px Inter, sans-serif';
        this.ctx.fillText(`DFD Level ${level}`, 20, 30);
        this.ctx.restore();

        // Save context for transformations
        this.ctx.save();
        this.ctx.translate(this.offsetX, this.offsetY);
        this.ctx.scale(this.scale, this.scale);

        // Draw data flows first (behind shapes)
        dataFlows.forEach(flow => {
            this.drawDataFlow(flow);
        });

        // Draw external entities
        externalEntities.forEach(entity => {
            this.drawExternalEntity(entity);
        });

        // Draw processes
        processes.forEach(process => {
            this.drawProcess(process);
        });

        // Draw data stores (only for Level 1)
        if (level === 1) {
            dataStores.forEach(store => {
                this.drawDataStore(store);
            });
        }

        this.ctx.restore();
    }

    /**
     * Calculate positions for all elements
     */
    calculatePositions(entities, processes, stores, level) {
        this.positions.clear();
        
        if (level === 0) {
            // Level 0: Radial Layout
            // Reset canvas for context diagram
            this.canvas.width = 1000;
            this.canvas.height = 700;
            this.ctx.font = '12px Inter, sans-serif';

            const centerX = this.canvas.width / 2;
            const centerY = this.canvas.height / 2;
            
            // System Process in Center
            if (processes.length > 0) {
                this.positions.set(processes[0].id, { x: centerX, y: centerY });
            }

            // Entities in Circle
            if (entities.length > 0) {
                const radius = 250;
                entities.forEach((entity, index) => {
                    // Distribute starting from top ( -PI/2 )
                    const angle = (index / entities.length) * 2 * Math.PI - Math.PI/2;
                    const x = centerX + Math.cos(angle) * radius;
                    const y = centerY + Math.sin(angle) * radius;
                    this.positions.set(entity.id, { x, y });
                });
            }
        } else {
            // Level 1: Three-Zone Layout (Left -> Process -> Right)
            
            // 1. Classification
            // Left Zone: Users, Customers, Public
            // Right Zone: Admins, Staff, Systems, Data Stores
            const leftEntities = entities.filter(e => !e.name.toLowerCase().includes('admin'));
            const rightEntities = entities.filter(e => e.name.toLowerCase().includes('admin'));
            
            // 2. Dimensions
            const colWidth = 350;
            const rowHeight = 180;
            
            const maxRows = Math.max(leftEntities.length, processes.length, rightEntities.length + stores.length);
            const totalHeight = Math.max(800, maxRows * rowHeight + 200);
            const totalWidth = 3 * colWidth + 200;

            // Resize Canvas
            if (this.canvas.height < totalHeight) this.canvas.height = totalHeight;
            if (this.canvas.width < totalWidth) this.canvas.width = totalWidth;
            this.ctx.font = '12px Inter, sans-serif'; 

            // 3. Placement - Left Zone (X=150)
            let currentY = 150;
            leftEntities.forEach(e => {
                this.positions.set(e.id, { x: 150, y: currentY });
                currentY += 200;
            });

            // 4. Placement - Middle Zone (Processes) (X=500)
            // Stagger processes based on estimated connection?
            // Simple approach: Linear vertical list
            const processX = 500;
            let processY = 150;
            processes.forEach(p => {
                this.positions.set(p.id, { x: processX, y: processY });
                processY += 180; // Consistent spacing
            });

            // 5. Placement - Right Zone (admins + stores) (X=850)
            let rightY = 150;
            
            // Admins first
            rightEntities.forEach(e => {
                this.positions.set(e.id, { x: 850, y: rightY });
                rightY += 150;
            });
            
            rightY += 50; // Gap between Admins and Stores

            // Data Stores
            stores.forEach(s => {
                this.positions.set(s.id, { x: 900, y: rightY }); // Slightly offset right
                rightY += 100;
            });
        }
    }

    /**
     * Draw External Entity (rectangle)
     */
    drawExternalEntity(entity) {
        const pos = this.positions.get(entity.id);
        if (!pos) return;

        const { width, height } = this.entitySize;
        const x = pos.x - width/2;
        const y = pos.y - height/2;

        // Draw rectangle
        this.ctx.fillStyle = this.colors.entity;
        this.ctx.strokeStyle = this.colors.entityStroke;
        this.ctx.lineWidth = 2;
        
        this.ctx.beginPath();
        this.ctx.rect(x, y, width, height);
        this.ctx.fill();
        this.ctx.stroke();

        // Draw text
        this.ctx.fillStyle = this.colors.text;
        this.ctx.font = 'bold 12px Inter, sans-serif';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(entity.name, pos.x, pos.y);
    }

    /**
     * Draw Process (Gane-Sarson Rounded Rectangle)
     */
    drawProcess(process) {
        const pos = this.positions.get(process.id);
        if (!pos) return;

        const width = 120;
        const height = 70;
        const x = pos.x - width/2;
        const y = pos.y - height/2;
        const radius = 10;

        this.ctx.fillStyle = this.colors.process;
        this.ctx.strokeStyle = this.colors.processStroke;
        this.ctx.lineWidth = 2;
        
        // Draw Rounded Rect
        this.ctx.beginPath();
        if (this.ctx.roundRect) {
            this.ctx.roundRect(x, y, width, height, radius);
        } else {
            // Fallback
            this.ctx.rect(x, y, width, height);
        }
        this.ctx.fill();
        this.ctx.stroke();

        // Header Line for ID
        this.ctx.beginPath();
        this.ctx.moveTo(x, y + 20);
        this.ctx.lineTo(x + width, y + 20);
        this.ctx.stroke();

        // ID Number (Top)
        this.ctx.fillStyle = this.colors.text;
        this.ctx.font = 'bold 11px Inter, sans-serif';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(process.number, pos.x, y + 10);

        // Name (Middle-Bottom)
        this.ctx.font = '11px Inter, sans-serif';
        // Simple wrap logic
        const words = process.name.split(' ');
        if (words.length > 2) {
             const half = Math.ceil(words.length / 2);
             const line1 = words.slice(0, half).join(' ');
             const line2 = words.slice(half).join(' ');
             this.ctx.fillText(line1, pos.x, y + 35);
             this.ctx.fillText(line2, pos.x, y + 50);
        } else {
             this.ctx.fillText(process.name, pos.x, y + 42);
        }
    }

    /**
     * Draw Data Store (open-ended rectangle)
     */
    drawDataStore(store) {
        const pos = this.positions.get(store.id);
        if (!pos) return;

        const { width, height } = this.storeSize;
        const x = pos.x - width/2;
        const y = pos.y - height/2;

        // Draw rectangle with open ends (two horizontal lines)
        this.ctx.fillStyle = this.colors.store;
        this.ctx.strokeStyle = this.colors.storeStroke;
        this.ctx.lineWidth = 2;
        
        // Fill
        this.ctx.fillRect(x, y, width, height);
        
        // Top line
        this.ctx.beginPath();
        this.ctx.moveTo(x, y);
        this.ctx.lineTo(x + width, y);
        this.ctx.stroke();
        
        // Bottom line
        this.ctx.beginPath();
        this.ctx.moveTo(x, y + height);
        this.ctx.lineTo(x + width, y + height);
        this.ctx.stroke();

        // Left separator line for ID
        this.ctx.beginPath();
        this.ctx.moveTo(x + 30, y);
        this.ctx.lineTo(x + 30, y + height);
        this.ctx.stroke();

        // Draw ID (D1, D2, etc)
        this.ctx.fillStyle = this.colors.text;
        this.ctx.font = 'bold 10px Inter, sans-serif';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        
        // Handle undefined displayName
        const displayName = store.displayName || store.name;
        const storeNum = displayName.split(':')[0] || 'D?';
        this.ctx.fillText(storeNum, x + 15, pos.y);

        // Draw name
        this.ctx.font = '10px Inter, sans-serif';
        const name = store.name.length > 12 ? store.name.substring(0, 10) + '..' : store.name;
        this.ctx.fillText(name, x + 30 + (width - 30)/2, pos.y);
    }

    /**
     * Draw Data Flow (arrow line)
     */
    drawDataFlow(flow) {
        const fromPos = this.positions.get(flow.from);
        const toPos = this.positions.get(flow.to);
        
        if (!fromPos || !toPos) return;

        // Draw arrow line
        this.ctx.strokeStyle = this.colors.flow;
        this.ctx.lineWidth = 2;
        
        this.ctx.beginPath();
        this.ctx.moveTo(fromPos.x, fromPos.y);
        this.ctx.lineTo(toPos.x, toPos.y);
        this.ctx.stroke();

        // Draw arrowhead
        this.drawArrowhead(fromPos.x, fromPos.y, toPos.x, toPos.y);

        // Draw label
        const midX = (fromPos.x + toPos.x) / 2;
        const midY = (fromPos.y + toPos.y) / 2;
        
        this.ctx.fillStyle = this.colors.background;
        const labelWidth = this.ctx.measureText(flow.label).width + 10;
        this.ctx.fillRect(midX - labelWidth/2, midY - 10, labelWidth, 20);
        
        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = '10px Inter, sans-serif';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(flow.label, midX, midY);
    }

    /**
     * Draw arrowhead
     */
    drawArrowhead(fromX, fromY, toX, toY) {
        const headLen = 12;
        const angle = Math.atan2(toY - fromY, toX - fromX);
        
        // Adjust end point to not overlap with shape
        // Simple radius approximation (30px)
        const adjustedToX = toX - Math.cos(angle) * 30;
        const adjustedToY = toY - Math.sin(angle) * 30;

        this.ctx.fillStyle = this.colors.flowArrow;
        this.ctx.beginPath();
        this.ctx.moveTo(adjustedToX, adjustedToY);
        this.ctx.lineTo(
            adjustedToX - headLen * Math.cos(angle - Math.PI/6),
            adjustedToY - headLen * Math.sin(angle - Math.PI/6)
        );
        this.ctx.lineTo(
            adjustedToX - headLen * Math.cos(angle + Math.PI/6),
            adjustedToY - headLen * Math.sin(angle + Math.PI/6)
        );
        this.ctx.closePath();
        this.ctx.fill();
    }
}

// Export for use
window.DFDRenderer = DFDRenderer;
