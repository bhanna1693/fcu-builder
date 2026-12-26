import type { BuildConfig } from '../lib/compatibility/evaluateCompatibility'
import { p365Presets } from '../presets/p365Presets'
import { p385Presets } from '../presets/p385Presets'
import { rxmPresets } from '../presets/rxmPresets'
import type { PartType } from '../schemas/partSchema'
import { useConfigStore } from '../store/configStore'

const groups = [
  { label: 'SIG P365', presets: p365Presets },
  { label: 'SIG P385', presets: p385Presets },
  { label: 'Ruger RXM', presets: rxmPresets },
]

type AnyPreset = (typeof groups)[number]['presets'][number]

function isActive(preset: AnyPreset, config: BuildConfig): boolean {
  const s = preset.selections
  return (
    config.fcuId === s.fcu &&
    config.gripId === s.grip &&
    config.slideId === s.slide &&
    config.barrelId === s.barrel &&
    config.magazineId === s.magazine &&
    config.compensatorId === s.compensator
  )
}

export function PresetBar() {
  const config = useConfigStore((s) => s.config)
  const setPart = useConfigStore((s) => s.setPart)
  const clearOwned = useConfigStore((s) => s.clearOwned)

  const load = (preset: AnyPreset) => {
    clearOwned()
    for (const [type, partId] of Object.entries(preset.selections) as Array<[PartType, string | undefined]>) {
      if (partId) setPart(type, partId)
    }
  }

  return (
    <div className="space-y-2">
      {groups.map((group) => (
        <div
          key={group.label}
          role="group"
          aria-label={`${group.label} presets`}
          className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3"
        >
          <div className="w-24 shrink-0 text-xs font-semibold text-[var(--text-h)]">{group.label}</div>
          <div className="flex flex-wrap gap-2">
            {group.presets.map((preset) => {
              const active = isActive(preset, config)
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  title={preset.description}
                  className={[
                    'rounded-lg border px-3 py-1.5 text-sm text-[var(--text-h)]',
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-bg)] font-medium'
                      : 'border-[var(--border)] bg-white/5 hover:border-[var(--accent-border)]',
                  ].join(' ')}
                  onClick={() => load(preset)}
                >
                  {preset.name}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
