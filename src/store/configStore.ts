import { create } from 'zustand'
import type { BuildConfig } from '../lib/compatibility/evaluateCompatibility'
import { partsCatalog } from '../data/parts/partsCatalog'
import type { Part, PartType } from '../schemas/partSchema'
import { parseSharedBuild } from '../lib/share/shareLink'
import type { FinishChoice } from '../lib/visuals/finishes'
import { enumerateVariants } from '../lib/compatibility/enumerateVariants'

type OwnedPartsByTypeState = Partial<Record<PartType, string[]>>

const configKeyByType: Record<PartType, keyof BuildConfig> = {
  fcu: 'fcuId',
  slide: 'slideId',
  barrel: 'barrelId',
  grip: 'gripId',
  magazine: 'magazineId',
  compensator: 'compensatorId',
}

const downstreamTypesByType: Partial<Record<PartType, PartType[]>> = {
  grip: ['slide', 'barrel', 'magazine', 'compensator'],
  slide: ['barrel', 'compensator'],
  barrel: ['compensator'],
}

export type ConfigState = {
  config: BuildConfig
  finish: FinishChoice
  /** The link this page was opened with named parts that had to be left out. */
  sharedLinkIncomplete: boolean

  setPart: (type: PartType, partId: string | undefined) => void
  clearOwned: () => void
  setFinish: (finish: FinishChoice) => void
  loadSharedBuild: (search: string) => void

  ownedPartIdsByType: OwnedPartsByTypeState

  setOwnedPartId: (type: PartType, partId: string, owned: boolean) => void

  // Reverse-workflow: list buildable variants derived from multi-selected owned parts.
  getCompatibleVariants: () => ReturnType<typeof enumerateVariants>

  getPartById: (id: string) => Part | undefined
}

export const useConfigStore = create<ConfigState>((set, get) => ({
  config: {},
  finish: {},
  sharedLinkIncomplete: false,
  ownedPartIdsByType: {},

  setPart: (type, partId) => {
    const key = configKeyByType[type]
    set((state) => {
      const nextOwnedByType: OwnedPartsByTypeState = { ...state.ownedPartIdsByType }
      if (type !== 'fcu') {
        nextOwnedByType[type] = partId ? [partId] : []
      }

      return {
        config: {
          ...state.config,
          [key]: partId,
        },
        ownedPartIdsByType: nextOwnedByType,
        sharedLinkIncomplete: false,
      }
    })
  },

  clearOwned: () =>
    set((state) => {
      const nextConfig: BuildConfig = { ...state.config }
      for (const type of Object.keys(configKeyByType) as PartType[]) {
        if (type === 'fcu') continue
        const key = configKeyByType[type]
        nextConfig[key] = undefined
      }
      return { ownedPartIdsByType: {}, config: nextConfig, sharedLinkIncomplete: false }
    }),

  setFinish: (finish) => set((state) => ({ finish: { ...state.finish, ...finish } })),

  loadSharedBuild: (search) => {
    const shared = parseSharedBuild(search)
    if (!shared) return
    const ownedPartIdsByType: OwnedPartsByTypeState = {}
    for (const type of Object.keys(configKeyByType) as PartType[]) {
      const id = shared.config[configKeyByType[type]]
      if (type !== 'fcu' && id) ownedPartIdsByType[type] = [id]
    }
    set({
      config: shared.config,
      ownedPartIdsByType,
      finish: shared.finish,
      sharedLinkIncomplete: shared.incomplete,
    })
  },

  getPartById: (id) => partsCatalog.find((p) => p.id === id),

  setOwnedPartId: (type, partId, owned) => {
    set((state) => {
      const current = state.ownedPartIdsByType[type] ?? []
      // Single-select per part type: selecting one replaces previous selection.
      const next = owned ? [partId] : current.filter((id) => id !== partId)
      const nextOwnedByType: OwnedPartsByTypeState = { ...state.ownedPartIdsByType }
      if (next.length === 0) delete nextOwnedByType[type]
      else nextOwnedByType[type] = next

      // Keep dependency order consistent by clearing downstream selections
      // when an upstream selection changes.
      const didChangePrimarySelection = current[0] !== next[0]
      if (didChangePrimarySelection) {
        for (const downstreamType of downstreamTypesByType[type] ?? []) {
          delete nextOwnedByType[downstreamType]
        }
      }

      const nextConfig: BuildConfig = { ...state.config }
      if (type !== 'fcu') {
        const cfgKey = configKeyByType[type]
        nextConfig[cfgKey] = next[0]
      }
      if (didChangePrimarySelection) {
        for (const downstreamType of downstreamTypesByType[type] ?? []) {
          const cfgKey = configKeyByType[downstreamType]
          nextConfig[cfgKey] = undefined
        }
      }

      return {
        ownedPartIdsByType: nextOwnedByType,
        sharedLinkIncomplete: false,
        config: nextConfig,
      }
    })
  },

  getCompatibleVariants: () =>
    enumerateVariants(get().config.fcuId, get().ownedPartIdsByType, partsCatalog),
}))

