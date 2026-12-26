import { fcuSchemas } from '../fcu_schemas'
import { parsePartsCatalog, type Part } from '../../schemas/partSchema'
import { convertFcuSchemaToParts } from './fromFcuSchema'

export const partsCatalog: Part[] = parsePartsCatalog(
  fcuSchemas.flatMap((schema) => convertFcuSchemaToParts(schema)),
)
