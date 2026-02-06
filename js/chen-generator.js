/**
 * Chen Notation Generator Module
 * Converts parsed database structure to Chen notation representation
 */

class ChenGenerator {
    constructor() {
        this.entities = [];
        this.attributes = [];
        this.relationships = [];
        this.connections = [];
        this.language = 'id'; // Default Indonesian
    }

    /**
     * Set language for relationship names
     * @param {string} lang - 'id' for Indonesian, 'en' for English
     */
    setLanguage(lang) {
        this.language = lang;
    }

    /**
     * Generate Chen notation structure from parsed database
     * @param {Object} dbStructure - Parsed database structure
     * @param {Array} excludedTables - Tables to exclude
     * @returns {Object} Chen notation structure
     */
    generate(dbStructure, excludedTables = []) {
        this.entities = [];
        this.attributes = [];
        this.relationships = [];
        this.connections = [];

        const { tables, relationships } = dbStructure;

        // Filter out excluded tables
        const filteredTables = tables.filter(t => 
            !excludedTables.includes(t.name.toLowerCase())
        );

        // Create entities for each table
        filteredTables.forEach((table, tableIndex) => {
            const entity = {
                id: `entity_${tableIndex}`,
                name: this.formatTableName(table.name),
                originalName: table.name,
                type: 'entity'
            };
            this.entities.push(entity);

            // Create attributes for each column
            table.columns.forEach((column, colIndex) => {
                const attribute = {
                    id: `attr_${tableIndex}_${colIndex}`,
                    name: column.name,
                    type: column.type,
                    entityId: entity.id,
                    isPrimaryKey: column.isPrimaryKey,
                    isForeignKey: column.isForeignKey,
                    attributeType: 'attribute'
                };
                this.attributes.push(attribute);

                // Create connection from entity to attribute
                this.connections.push({
                    id: `conn_${entity.id}_${attribute.id}`,
                    from: entity.id,
                    to: attribute.id,
                    type: 'entity-attribute'
                });
            });
        });

        // Filter relationships to only include non-excluded tables
        const filteredRelationships = relationships.filter(rel => {
            const fromExcluded = excludedTables.includes(rel.fromTable?.toLowerCase());
            const toExcluded = excludedTables.includes(rel.toTable?.toLowerCase());
            return !fromExcluded && !toExcluded;
        });

        // Create relationship diamonds for foreign keys
        this.generateRelationships(filteredRelationships, filteredTables);

        return {
            entities: this.entities,
            attributes: this.attributes,
            relationships: this.relationships,
            connections: this.connections
        };
    }

    /**
     * Generate relationship diamonds for foreign key relationships
     */
    generateRelationships(relationships, tables) {
        // Group relationships to avoid duplicates
        const processedPairs = new Set();

        relationships.forEach((rel, index) => {
            if (!rel.fromTable || !rel.toTable) return;

            // Create a unique key for this relationship pair
            const pairKey = [rel.fromTable, rel.toTable].sort().join('-');
            
            if (processedPairs.has(pairKey)) return;
            processedPairs.add(pairKey);

            // Find the entities
            const fromEntity = this.entities.find(e => 
                e.originalName.toLowerCase() === rel.fromTable.toLowerCase()
            );
            const toEntity = this.entities.find(e => 
                e.originalName.toLowerCase() === rel.toTable.toLowerCase()
            );

            if (fromEntity && toEntity) {
                // Generate a meaningful relationship name based on language
                const relationshipName = this.generateRelationshipName(rel.fromTable, rel.toTable, rel.fromColumn);

                const relationship = {
                    id: `rel_${index}`,
                    name: relationshipName,
                    fromEntity: fromEntity.id,
                    toEntity: toEntity.id,
                    fromColumn: rel.fromColumn,
                    toColumn: rel.toColumn,
                    cardinality: this.inferCardinality(rel),
                    type: 'relationship'
                };
                this.relationships.push(relationship);

                // Create connections from entities to relationship
                this.connections.push({
                    id: `conn_${fromEntity.id}_${relationship.id}`,
                    from: fromEntity.id,
                    to: relationship.id,
                    type: 'entity-relationship',
                    label: 'N' // Many side
                });

                this.connections.push({
                    id: `conn_${relationship.id}_${toEntity.id}`,
                    from: relationship.id,
                    to: toEntity.id,
                    type: 'entity-relationship',
                    label: '1' // One side
                });
            }
        });
    }

    /**
     * Generate a meaningful relationship name based on language
     */
    generateRelationshipName(fromTable, toTable, column) {
        const translations = {
            'id': {
                'belongs_to': 'milik',
                'has': 'memiliki',
                'has_parent': 'punya_induk',
                'categorized_by': 'dikategorikan',
                'created_by': 'dibuat_oleh',
                'has_many': 'memiliki_banyak',
                'owns': 'memiliki'
            },
            'en': {
                'belongs_to': 'belongs_to',
                'has': 'has',
                'has_parent': 'has_parent',
                'categorized_by': 'categorized_by',
                'created_by': 'created_by',
                'has_many': 'has_many',
                'owns': 'owns'
            }
        };

        const t = translations[this.language] || translations['en'];

        // Common patterns
        if (column === 'user_id') return t['belongs_to'];
        if (column === 'parent_id') return t['has_parent'];
        if (column === 'category_id') return t['categorized_by'];
        if (column === 'created_by') return t['created_by'];
        
        // Generic "has" relationship
        return t['has'];
    }

    /**
     * Infer cardinality from relationship
     */
    inferCardinality(rel) {
        // By default, FK represents N:1 relationship
        return {
            from: 'N',
            to: '1'
        };
    }

    /**
     * Format table name for display (PascalCase)
     */
    formatTableName(name) {
        return name
            .split('_')
            .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
            .join('');
    }

    /**
     * Get statistics about the Chen notation structure
     */
    getStats() {
        return {
            entities: this.entities.length,
            attributes: this.attributes.length,
            relationships: this.relationships.length,
            connections: this.connections.length
        };
    }
}

// Export for use
window.ChenGenerator = ChenGenerator;
