// Finish colours for the 3D preview. Appearance only: they do not describe parts for sale.
export const finishes = {
  black: { label: 'Black', swatch: '#2b2d31', polymer: 0x2b2d31, metal: 0x34363a },
  grey: { label: 'Grey', swatch: '#7b7f85', polymer: 0x53575c, metal: 0x83878d },
  tan: { label: 'Tan', swatch: '#b39a70', polymer: 0x8f7850, metal: 0xb0966a },
  green: { label: 'Green', swatch: '#646b4b', polymer: 0x4b5238, metal: 0x687050 },
} as const

export type FinishId = keyof typeof finishes
export const finishIds = Object.keys(finishes) as FinishId[]

/** Unset means the family's usual colour. */
export type FinishChoice = { frame?: FinishId; slide?: FinishId }

export const DEFAULT_SLIDE_FINISH: FinishId = 'black'

export function isFinishId(value: string | null): value is FinishId {
  return value !== null && Object.hasOwn(finishes, value)
}
