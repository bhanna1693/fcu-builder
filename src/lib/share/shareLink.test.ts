import { beforeEach, describe, expect, it } from 'vitest'
import { p365Presets } from '../../presets/p365Presets'
import { p385Presets } from '../../presets/p385Presets'
import { rxmPresets } from '../../presets/rxmPresets'
import type { PartType } from '../../schemas/partSchema'
import { useConfigStore } from '../../store/configStore'
import { buildToSearch, parseSharedBuild } from './shareLink'

const initial = useConfigStore.getInitialState()
beforeEach(() => useConfigStore.setState(initial, true))

describe('share links', () => {
  for (const preset of [...p365Presets, ...p385Presets, ...rxmPresets]) {
    it(`${preset.id} survives a round trip`, () => {
      const store = useConfigStore.getState()
      for (const [type, id] of Object.entries(preset.selections) as [PartType, string | undefined][]) {
        if (id) store.setPart(type, id)
      }
      store.setFinish({ frame: 'tan' })
      const { config, finish } = useConfigStore.getState()
      const search = buildToSearch(config, finish)

      useConfigStore.setState(initial, true)
      useConfigStore.getState().loadSharedBuild(search)
      const loaded = useConfigStore.getState()
      expect(buildToSearch(loaded.config, loaded.finish)).toBe(search)
      expect(loaded.finish).toEqual({ frame: 'tan' })
      expect(loaded.sharedLinkIncomplete).toBe(false)
      expect(loaded.getCompatibleVariants()).toHaveLength(1)
    })
  }

  it('ignores addresses without a build', () => {
    expect(parseSharedBuild('')).toBeNull()
    expect(parseSharedBuild('?utm_source=x')).toBeNull()
    expect(buildToSearch({}, { frame: 'tan' })).toBe('')
  })

  it('keeps partial builds', () => {
    const shared = parseSharedBuild('?fcu=fcu_sig-p365&grip=gr_xl')
    expect(shared).toEqual({ config: { fcuId: 'fcu_sig-p365', gripId: 'gr_xl' }, finish: {}, incomplete: false })
  })

  it('leaves out parts that do not fit, are unknown, or are the wrong type', () => {
    const base = '?fcu=fcu_sig-p365&grip=gr_macro'
    for (const extra of ['&slide=sl_365_std', '&slide=sl_385_full', '&slide=nope', '&slide=br_31']) {
      const shared = parseSharedBuild(base + extra)
      expect(shared?.config).toEqual({ fcuId: 'fcu_sig-p365', gripId: 'gr_macro' })
      expect(shared?.incomplete).toBe(true)
    }
    expect(parseSharedBuild('?fcu=nope&grip=gr_x')).toEqual({ config: {}, finish: {}, incomplete: true })
  })

  it('ignores unknown colours', () => {
    expect(parseSharedBuild('?fcu=fcu_sig-p365&frameColor=toString&slideColor=grey')?.finish).toEqual({ slide: 'grey' })
  })
})
