import { partsCatalog } from '../../data/parts/partsCatalog'
import type { PartType } from '../../schemas/partSchema'
import { evaluateCompatibility, type BuildConfig } from '../compatibility/evaluateCompatibility'
import { isFinishId, type FinishChoice } from '../visuals/finishes'

export type SharedBuild = {
  config: BuildConfig
  finish: FinishChoice
  /** True when the link named something unknown or incompatible, which was left out. */
  incomplete: boolean
}

// Dependency order: a part is only accepted if it fits the ones before it.
const partParams: Array<{ param: string; type: PartType; key: keyof BuildConfig }> = [
  { param: 'fcu', type: 'fcu', key: 'fcuId' },
  { param: 'grip', type: 'grip', key: 'gripId' },
  { param: 'slide', type: 'slide', key: 'slideId' },
  { param: 'barrel', type: 'barrel', key: 'barrelId' },
  { param: 'magazine', type: 'magazine', key: 'magazineId' },
  { param: 'compensator', type: 'compensator', key: 'compensatorId' },
]

export function buildToSearch(config: BuildConfig, finish: FinishChoice): string {
  const params = new URLSearchParams()
  if (config.fcuId) {
    for (const { param, key } of partParams) {
      const id = config[key]
      if (id) params.set(param, id)
    }
    if (finish.frame) params.set('frameColor', finish.frame)
    if (finish.slide) params.set('slideColor', finish.slide)
  }
  const search = params.toString()
  return search ? `?${search}` : ''
}

/** Returns null when the address holds no build. Links are untrusted, so every value is checked. */
export function parseSharedBuild(search: string): SharedBuild | null {
  const params = new URLSearchParams(search)
  if (!params.has('fcu')) return null

  let config: BuildConfig = {}
  let incomplete = false
  for (const { param, type, key } of partParams) {
    const id = params.get(param)
    if (id === null) continue
    const known = partsCatalog.some((p) => p.id === id && p.type === type)
    const next = { ...config, [key]: id }
    const fits =
      known &&
      (type === 'fcu' || config.fcuId !== undefined) &&
      !evaluateCompatibility(next, partsCatalog).issues.some((i) => i.severity === 'error')
    if (fits) config = next
    else incomplete = true
  }

  const finish: FinishChoice = {}
  const frame = params.get('frameColor')
  const slide = params.get('slideColor')
  if (isFinishId(frame)) finish.frame = frame
  if (isFinishId(slide)) finish.slide = slide

  return { config, finish, incomplete }
}
