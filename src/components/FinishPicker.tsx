import { DEFAULT_SLIDE_FINISH, finishes, finishIds, type FinishId } from '../lib/visuals/finishes'
import { familyVisuals } from '../lib/visuals/partVisuals'
import { useConfigStore } from '../store/configStore'

function SwatchRow(props: { label: string; value: FinishId; onChange: (finish: FinishId) => void }) {
  const { label, value, onChange } = props
  return (
    <fieldset className="flex items-center gap-3">
      <legend className="float-left w-14 text-xs text-[var(--text)]">{label}</legend>
      <div className="flex gap-2.5">
        {finishIds.map((id) => (
          <label key={id} title={finishes[id].label} className="relative cursor-pointer">
            <input
              type="radio"
              name={`finish-${label}`}
              className="peer absolute inset-0 cursor-pointer opacity-0"
              checked={value === id}
              onChange={() => onChange(id)}
              aria-label={`${label}: ${finishes[id].label}`}
            />
            <span
              className="block h-7 w-7 rounded-full border border-black/30 outline-2 outline-offset-2 outline-transparent peer-checked:outline-[var(--accent)] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--text-h)] dark:border-white/40"
              style={{ backgroundColor: finishes[id].swatch }}
            />
          </label>
        ))}
      </div>
      <span className="text-xs text-[var(--text)]">{finishes[value].label}</span>
    </fieldset>
  )
}

export function FinishPicker() {
  const fcu = useConfigStore((s) => (s.config.fcuId ? s.getPartById(s.config.fcuId) : undefined))
  const finish = useConfigStore((s) => s.finish)
  const setFinish = useConfigStore((s) => s.setFinish)
  if (!fcu) return null

  const defaultFrame = familyVisuals[fcu.fitment_class]?.frameFinish ?? 'black'
  return (
    <section className="rounded-xl border border-[var(--border)] bg-white/5 p-4">
      <h2 className="text-sm font-semibold text-[var(--text-h)]">Finish</h2>
      <div className="mt-1 text-xs text-[var(--text)]">
        For the preview only. Check which colours a part is sold in before buying.
      </div>
      <div className="mt-3 space-y-3">
        <SwatchRow label="Frame" value={finish.frame ?? defaultFrame} onChange={(frame) => setFinish({ frame })} />
        <SwatchRow label="Slide" value={finish.slide ?? DEFAULT_SLIDE_FINISH} onChange={(slide) => setFinish({ slide })} />
      </div>
    </section>
  )
}
