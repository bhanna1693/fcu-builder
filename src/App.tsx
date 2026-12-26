import { lazy, Suspense } from 'react'
import { partsCatalog } from './data/parts/partsCatalog'
import { FCUFamilyPicker } from './components/FCUFamilyPicker'
import { OwnedPartsPicker } from './components/OwnedPartsPicker'
import { PresetBar } from './components/PresetBar'
import { BuildStatus } from './components/BuildStatus'
import { FinishPicker } from './components/FinishPicker'

// Loaded separately so the 3D library does not delay the rest of the page.
const BuildViewer = lazy(() =>
  import('./components/BuildViewer').then((module) => ({ default: module.BuildViewer })),
)

function App() {
  const parts = partsCatalog

  const hasCompensators = parts.some((p) => p.type === 'compensator')

  return (
    <div className="min-h-[100svh] bg-[var(--bg)] p-4">
      <header className="mx-auto max-w-6xl space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Modular Firearm Configuration Engine</h1>
          <div className="mt-1 text-sm text-[var(--text)]">
            Start from a preset or pick an FCU family, then choose parts that fit.
          </div>
        </div>
        <PresetBar />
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
            <div className="order-first md:order-none">
              <BuildStatus />
            </div>
            <FinishPicker />
          </div>
        </div>
      </main>
    </div>
  )
}

export default App
