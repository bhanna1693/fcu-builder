import { lazy, Suspense } from 'react'
import { partsCatalog } from './data/parts/partsCatalog'
import { p365Presets } from './presets/p365Presets'
import { p385Presets } from './presets/p385Presets'
import { rxmPresets } from './presets/rxmPresets'
import { useConfigStore } from './store/configStore'
import { FCUFamilyPicker } from './components/FCUFamilyPicker'
import { OwnedPartsPicker } from './components/OwnedPartsPicker'
import { VariantList } from './components/VariantList'
import type { PartType } from './schemas/partSchema'

// Loaded separately so the 3D library does not delay the rest of the page.
const BuildViewer = lazy(() =>
  import('./components/BuildViewer').then((module) => ({ default: module.BuildViewer })),
)

const allPresets = [...p365Presets, ...p385Presets, ...rxmPresets]

function App() {
  const parts = partsCatalog

  const hasCompensators = parts.some((p) => p.type === 'compensator')
  const setPart = useConfigStore((s) => s.setPart)
  const clearOwned = useConfigStore((s) => s.clearOwned)

  return (
    <div className="min-h-[100svh] bg-[var(--bg)] p-4">
      <header className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-h)]">
              Modular Firearm Configuration Engine
            </h1>
            <div className="mt-1 text-sm text-[var(--text)]/80">
              Select an FCU and build a compatible parts set. Validation runs live.
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {allPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="rounded-lg border border-[var(--border)]/80 bg-white/5 px-3 py-2 text-sm text-[var(--text-h)] hover:bg-white/10"
                title={preset.description}
                onClick={() => {
                  clearOwned()

                  if (preset.selections.fcu) {
                    setPart('fcu', preset.selections.fcu)
                  }

                  for (const [type, partId] of Object.entries(preset.selections) as Array<[PartType, string | undefined]>) {
                    if (type === 'fcu') continue
                    if (!partId) continue
                    setPart(type, partId)
                  }
                }}
              >
                {preset.name}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto mt-6 max-w-6xl">
        <div className="flex flex-col gap-4 md:grid md:grid-cols-[360px_1fr]">
          <div className="space-y-4">
            <FCUFamilyPicker />

            <OwnedPartsPicker type="grip" title="Grips" />
            <OwnedPartsPicker type="slide" title="Slides" />
            <OwnedPartsPicker type="barrel" title="Barrels" />
            <OwnedPartsPicker type="magazine" title="Magazines" />

            {hasCompensators ? <OwnedPartsPicker type="compensator" title="Compensators (Optional)" /> : null}
          </div>

          {/* The preview stays in view while the parts list scrolls. On phones it comes first. */}
          <div className="contents md:block md:space-y-4">
            <div className="sticky top-2 z-10 order-first md:top-4">
              <Suspense
                fallback={
                  <div className="flex h-[272px] items-center justify-center rounded-xl border border-[var(--border)] text-xs md:h-[432px]">
                    Loading 3D preview...
                  </div>
                }
              >
                <BuildViewer />
              </Suspense>
            </div>
            <VariantList />
          </div>
        </div>
      </main>
    </div>
  )
}

export default App
