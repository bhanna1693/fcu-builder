import p365Schema from './p365.json'
import p385Schema from './p385.json'
import rxmSchema from './rxm.json'

// Single registry of FCU families: the catalog and the compatibility rules both read it.
export const fcuSchemas = [p365Schema, p385Schema, rxmSchema]
