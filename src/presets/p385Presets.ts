import type { PartType } from '../schemas/partSchema'

export type P385PresetId =
  | 'p385_compact'
  | 'p385_carry'
  | 'p385_full'
  | 'p385_comp'
  | 'p385_mach3d'

export type P385Preset = {
  id: P385PresetId
  name: string
  description: string
  selections: Partial<Record<PartType, string | undefined>>
}

export const p385Presets: P385Preset[] = [
  {
    id: 'p385_compact',
    name: 'P385 Compact',
    description: '4.0in slide/barrel with the shorter 15rd grip.',
    selections: {
      fcu: 'fcu_sig-p385',
      slide: 'sl_385_std',
      barrel: 'br_385_40',
      grip: 'gr_385_compact',
      magazine: 'mg_385_15',
    },
  },
  {
    id: 'p385_carry',
    name: 'P385 Carry',
    description: '4.0in slide/barrel with the 17rd grip.',
    selections: {
      fcu: 'fcu_sig-p385',
      slide: 'sl_385_std',
      barrel: 'br_385_40',
      grip: 'gr_385_carry',
      magazine: 'mg_385_17',
    },
  },
  {
    id: 'p385_full',
    name: 'P385 Full',
    description: '4.7in slide/barrel with the full-size 17rd grip.',
    selections: {
      fcu: 'fcu_sig-p385',
      slide: 'sl_385_full',
      barrel: 'br_385_47',
      grip: 'gr_385_full',
      magazine: 'mg_385_17',
    },
  },
  {
    id: 'p385_comp',
    name: 'P385 Comp',
    description: 'Integrally compensated slide with 4.0in barrel and 17rd grip.',
    selections: {
      fcu: 'fcu_sig-p385',
      slide: 'sl_385_comp',
      barrel: 'br_385_40_comp',
      grip: 'gr_385_full',
      magazine: 'mg_385_17',
    },
  },
  {
    id: 'p385_mach3d',
    name: 'P385 MACH3D',
    description: '3.9in barrel with barrel-mounted MACH3D compensator and 17rd grip.',
    selections: {
      fcu: 'fcu_sig-p385',
      slide: 'sl_385_mach3d',
      barrel: 'br_385_39_mach3d',
      grip: 'gr_385_full',
      magazine: 'mg_385_17',
    },
  },
]
