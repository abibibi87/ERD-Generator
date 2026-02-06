class SQLParser {
    constructor() {
        this.tables = [];
        this.relationships = [];
    }

    /**
     * Parse SQL content and extract tables and relationships
     * @param {string} sql - SQL content
     * @returns {Object} Parsed database structure
     */
    parse(sql) {
        this.tables = [];
        this.relationships = [];

        // Normalize line endings and remove comments
        const normalizedSql = this.normalizeSQL(sql);

        // Extract CREATE TABLE statements
        this.extractTables(normalizedSql);

        // Extract foreign key relationships
        this.extractRelationships(normalizedSql);

        // Extract ALTER TABLE ADD FOREIGN KEY
        this.extractAlterTableRelationships(normalizedSql);

        return {
            tables: this.tables,
            relationships: this.relationships
        };
    }

    /**
     * Normalize SQL by removing comments and extra whitespace
     */
    normalizeSQL(sql) {
        return sql
            // Remove single line comments
            .replace(/--.*$/gm, '')
            // Remove multi-line comments
            .replace(/\/\*[\s\S]*?\*\//g, '')
            // Remove backticks
            .replace(/`/g, '')
            // Normalize whitespace
            .replace(/\s+/g, ' ')
            .trim();
    }

    /**
     * Extract CREATE TABLE statements
     */
    extractTables(sql) {
        // Match CREATE TABLE statements - improved regex
        const tableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:[\w]+\.)?(\w+)\s*\(([\s\S]*?)\)(?:\s*ENGINE|\s*DEFAULT|\s*CHARSET|\s*;|\s*$)/gi;
        
        let match;
        while ((match = tableRegex.exec(sql)) !== null) {
            const tableName = match[1];
            const tableContent = match[2];
            
            const columns = this.parseColumns(tableContent);
            
            this.tables.push({
                name: tableName,
                columns: columns
            });
        }
    }

    /**
     * Parse columns from table definition
     */
    parseColumns(content) {
        const columns = [];
        const primaryKeys = new Set();
        const foreignKeys = new Map();

        // First, find PRIMARY KEY constraints
        const pkRegex = /PRIMARY\s+KEY\s*\(([^)]+)\)/gi;
        let pkMatch;
        while ((pkMatch = pkRegex.exec(content)) !== null) {
            const pkColumns = pkMatch[1].split(',').map(c => c.trim().replace(/[`'"]/g, ''));
            pkColumns.forEach(pk => primaryKeys.add(pk));
        }

        // Find FOREIGN KEY constraints
        const fkRegex = /FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+(\w+)\s*\(([^)]+)\)/gi;
        let fkMatch;
        while ((fkMatch = fkRegex.exec(content)) !== null) {
            const fkColumn = fkMatch[1].trim().replace(/[`'"]/g, '');
            const refTable = fkMatch[2];
            const refColumn = fkMatch[3].trim().replace(/[`'"]/g, '');
            foreignKeys.set(fkColumn, { refTable, refColumn });
        }

        // Split by lines/commas and parse each column
        const lines = content.split(',');
        
        for (let line of lines) {
            line = line.trim();
            
            // Skip constraints, keys, indexes
            if (/^(PRIMARY|FOREIGN|UNIQUE|KEY|INDEX|CONSTRAINT|CHECK)/i.test(line)) {
                continue;
            }

            // Parse column definition
            const columnMatch = line.match(/^(\w+)\s+([A-Z]+(?:\([^)]+\))?)/i);
            
            if (columnMatch) {
                const columnName = columnMatch[1];
                let dataType = columnMatch[2].toUpperCase();
                
                // Check for inline PRIMARY KEY
                const isPrimaryKey = primaryKeys.has(columnName) || 
                                   /PRIMARY\s+KEY/i.test(line) ||
                                   (columnName.toLowerCase() === 'id' && /AUTO_INCREMENT/i.test(line));
                
                // Check for inline REFERENCES (foreign key)
                const inlineRefMatch = line.match(/REFERENCES\s+(\w+)\s*\((\w+)\)/i);
                let isForeignKey = foreignKeys.has(columnName);
                let references = foreignKeys.get(columnName) || null;
                
                if (inlineRefMatch) {
                    isForeignKey = true;
                    references = {
                        refTable: inlineRefMatch[1],
                        refColumn: inlineRefMatch[2]
                    };
                }

                // Detect Laravel convention: xxx_id is likely a foreign key
                if (!isForeignKey && /_id$/i.test(columnName) && columnName !== 'id') {
                    const possibleTable = columnName.replace(/_id$/i, '');
                    isForeignKey = true;
                    references = {
                        refTable: this.pluralize(possibleTable),
                        refColumn: 'id',
                        inferred: true
                    };
                }

                if (isPrimaryKey) {
                    primaryKeys.add(columnName);
                }

                columns.push({
                    name: columnName,
                    type: dataType,
                    isPrimaryKey: isPrimaryKey,
                    isForeignKey: isForeignKey,
                    isNullable: !/NOT\s+NULL/i.test(line),
                    references: references
                });

                // Add to relationships
                if (isForeignKey && references) {
                    this.relationships.push({
                        fromTable: null, // Will be set later
                        fromColumn: columnName,
                        toTable: references.refTable,
                        toColumn: references.refColumn,
                        inferred: references.inferred || false
                    });
                }
            }
        }

        return columns;
    }

    /**
     * Extract foreign key relationships from the SQL
     */
    extractRelationships(sql) {
        const fkRegex = /FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+(\w+)\s*\(([^)]+)\)/gi;
        
        let match;
        while ((match = fkRegex.exec(sql)) !== null) {
            const fromColumn = match[1].trim().replace(/[`'"]/g, '');
            const toTable = match[2];
            const toColumn = match[3].trim().replace(/[`'"]/g, '');
            
            // Check if this relationship already exists
            const exists = this.relationships.some(r => 
                r.fromColumn === fromColumn && 
                r.toTable === toTable && 
                r.toColumn === toColumn
            );

            if (!exists) {
                this.relationships.push({
                    fromTable: null,
                    fromColumn: fromColumn,
                    toTable: toTable,
                    toColumn: toColumn
                });
            }
        }
    }

    /**
     * Extract ALTER TABLE foreign key constraints
     */
    extractAlterTableRelationships(sql) {
        const alterRegex = /ALTER\s+TABLE\s+(\w+)\s+.*?FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+(\w+)\s*\(([^)]+)\)/gi;
        
        let match;
        while ((match = alterRegex.exec(sql)) !== null) {
            const fromTable = match[1];
            const fromColumn = match[2].trim().replace(/[`'"]/g, '');
            const toTable = match[3];
            const toColumn = match[4].trim().replace(/[`'"]/g, '');
            
            this.relationships.push({
                fromTable: fromTable,
                fromColumn: fromColumn,
                toTable: toTable,
                toColumn: toColumn
            });
        }
    }

    /**
     * Simple pluralize function for Laravel table name convention
     */
    pluralize(word) {
        if (word.endsWith('y')) {
            return word.slice(0, -1) + 'ies';
        } else if (word.endsWith('s') || word.endsWith('x') || word.endsWith('ch') || word.endsWith('sh')) {
            return word + 'es';
        }
        return word + 's';
    }

    /**
     * Update relationships with correct fromTable based on parsed tables
     */
    finalizeRelationships() {
        for (const table of this.tables) {
            for (const column of table.columns) {
                if (column.isForeignKey && column.references) {
                    // Update relationships with table name
                    const rel = this.relationships.find(r => 
                        r.fromColumn === column.name && 
                        r.toTable === column.references.refTable
                    );
                    if (rel && !rel.fromTable) {
                        rel.fromTable = table.name;
                    }
                }
            }
        }

        // Remove duplicate relationships
        this.relationships = this.relationships.filter((rel, index, self) =>
            index === self.findIndex(r => 
                r.fromTable === rel.fromTable &&
                r.fromColumn === rel.fromColumn &&
                r.toTable === rel.toTable &&
                r.toColumn === rel.toColumn
            )
        );

        return this.relationships;
    }
}

// Export for use
window.SQLParser = SQLParser;
