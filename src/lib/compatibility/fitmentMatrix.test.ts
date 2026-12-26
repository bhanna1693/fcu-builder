import { describe, it, expect, beforeEach } from 'vitest'
import { fcuSchemas } from '../../data/fcu_schemas'
import { partsCatalog } from '../../data/parts/partsCatalog'
import { p365Presets } from '../../presets/p365Presets'
import { p385Presets } from '../../presets/p385Presets'
import { rxmPresets } from '../../presets/rxmPresets'
import { useConfigStore } from '../../store/configStore'
import type { PartType } from '../../schemas/partSchema'
import { evaluateCompatibility, type BuildConfig } from './evaluateCompatibility'

const errors = (config: BuildConfig) =>
  evaluateCompatibility(config, partsCatalog).issues.filter((i) => i.severity === 'error')

// Expected fitment, written out independently of the JSON so that a data edit cannot silently change it.
const expected = {
  'fcu_sig-p365': {
    slideBarrel: {
      sl_365_std: ['br_31'],
      sl_365_xl: ['br_37'],
      sl_365_xl_comp: ['br_31'],
      sl_365_fuse: ['br_43'],
    },
    slideGrip: {
      sl_365_std: ['gr_x', 'gr_xl'],
      sl_365_xl: ['gr_x', 'gr_xl', 'gr_macro', 'gr_fuse'],
      sl_365_xl_comp: ['gr_x', 'gr_xl', 'gr_macro', 'gr_fuse'],
      sl_365_fuse: ['gr_macro', 'gr_fuse'],
    },
    gripMag: {
      gr_x: ['mg_10', 'mg_12', 'mg_15', 'mg_17', 'mg_21'],
      gr_xl: ['mg_12', 'mg_15', 'mg_17', 'mg_21'],
      gr_macro: ['mg_17', 'mg_21'],
      gr_fuse: ['mg_17', 'mg_21'],
    },
  },
  'fcu_sig-p385': {
    slideBarrel: {
      sl_385_std: ['br_385_40'],
      sl_385_full: ['br_385_47'],
      sl_385_comp: ['br_385_40_comp'],
      sl_385_mach3d: ['br_385_39_mach3d'],
    },
    slideGrip: {
      sl_385_std: ['gr_385_compact', 'gr_385_carry'],
      sl_385_full: ['gr_385_full'],
      sl_385_comp: ['gr_385_full'],
      sl_385_mach3d: ['gr_385_full'],
    },
    gripMag: {
      gr_385_compact: ['mg_385_15', 'mg_385_17', 'mg_385_21'],
      gr_385_carry: ['mg_385_17', 'mg_385_21'],
      gr_385_full: ['mg_385_17', 'mg_385_21'],
    },
  },
  'fcu_ruger-rxm': {
    slideBarrel: {
      sl_rxm_std: ['br_rxm_40_std', 'br_rxm_45_thr'],
      sl_rxm_full: ['br_rxm_45_std'],
    },
    slideGrip: {
      sl_rxm_std: ['gr_ehg_sc', 'gr_ehg_15', 'gr_ehg_17'],
      sl_rxm_full: ['gr_ehg_sc', 'gr_ehg_15', 'gr_ehg_17'],
    },
    gripMag: {
      gr_ehg_sc: ['mg_gl9_12', 'mg_gl9_15', 'mg_gl9_17', 'mg_gl9_21'],
      gr_ehg_15: ['mg_gl9_15', 'mg_gl9_17', 'mg_gl9_21'],
      gr_ehg_17: ['mg_gl9_17', 'mg_gl9_21'],
    },
  },
} as const

const allOf = (type: PartType) => partsCatalog.filter((p) => p.type === type).map((p) => p.id)

describe('fitment matrix', () => {
  it('covers every FCU family', () => {
    expect(allOf('fcu').sort()).toEqual(Object.keys(expected).sort())
  })

  // Every pair in the whole catalog is checked, so cross-family pairs must be rejected too.
  for (const [fcuId, m] of Object.entries(expected)) {
    const cases = [
      ['slide', 'slideId', 'barrel', 'barrelId', m.slideBarrel],
      ['slide', 'slideId', 'grip', 'gripId', m.slideGrip],
      ['grip', 'gripId', 'magazine', 'magazineId', m.gripMag],
    ] as const
    for (const [aType, aKey, bType, bKey, table] of cases) {
      it(`${fcuId}: ${aType}/${bType} pairs match exactly`, () => {
        const actual: Record<string, string[]> = {}
        for (const a of allOf(aType)) {
          const fits = allOf(bType).filter((b) => errors({ fcuId, [aKey]: a, [bKey]: b }).length === 0)
          if (fits.length > 0) actual[a] = fits.sort()
        }
        const want = Object.fromEntries(Object.entries(table).map(([k, v]) => [k, [...v].sort()]))
        expect(actual).toEqual(want)
      })
    }
  }
})

describe('schema integrity', () => {
  it('uses unique part ids', () => {
    expect(new Set(partsCatalog.map((p) => p.id)).size).toBe(partsCatalog.length)
  })

  type Loose = Record<string, unknown> & { id: string }
  const pairs = (items: Loose[], fields: string[], flip: boolean) =>
    items.flatMap((item) =>
      fields.flatMap((f) =>
        ((item[f] as string[] | undefined) ?? []).map((o) => (flip ? `${o}::${item.id}` : `${item.id}::${o}`)),
      ),
    ).sort()

  for (const schema of fcuSchemas) {
    it(`${schema.platform}: both sides of each relation agree`, () => {
      const c = schema.components as unknown as Record<string, Loose[]>
      expect(pairs(c.slides, ['compatible_barrels'], false)).toEqual(pairs(c.barrels, ['compatible_slides'], true))
      const gripSide = pairs(c.grip_modules, ['compatible_mags'], false)
      if (gripSide.length > 0) {
        expect(gripSide).toEqual(pairs(c.magazines, ['compatible_grips', 'fits_grips'], true))
      }
    })
  }
})

describe('presets', () => {
  beforeEach(() => useConfigStore.setState({ config: {}, ownedPartIds: [], ownedPartIdsByType: {} }))

  for (const preset of [...p365Presets, ...p385Presets, ...rxmPresets]) {
    it(`${preset.id} loads as one buildable variant`, () => {
      for (const [type, id] of Object.entries(preset.selections) as [PartType, string | undefined][]) {
        if (!id) continue
        expect(partsCatalog.find((p) => p.id === id)?.type).toBe(type)
        useConfigStore.getState().setPart(type, id)
      }
      expect(useConfigStore.getState().getCompatibleVariants()).toHaveLength(1)
    })
  }
})

it('describes unlisted P385 pairs as unconfirmed, not impossible', () => {
  const [issue] = errors({ fcuId: 'fcu_sig-p385', slideId: 'sl_385_full', gripId: 'gr_385_compact' })
  expect(issue.message).toContain('not a factory-confirmed fit')
})
