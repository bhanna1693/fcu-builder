import { useEffect, useRef, useState } from 'react'
import { useConfigStore } from '../store/configStore'
import { PistolScene } from '../lib/visuals/PistolScene'

const ROTATE_STEP = Math.PI / 12

const buttonClass =
  'rounded-lg border border-black/15 bg-white/80 px-2.5 py-1.5 text-xs text-gray-900 hover:bg-white aria-pressed:border-purple-600 aria-pressed:bg-purple-100 aria-pressed:text-purple-900'

export function BuildViewer() {
  const config = useConfigStore((s) => s.config)
  const finish = useConfigStore((s) => s.finish)
  const getPartById = useConfigStore((s) => s.getPartById)

  const containerRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<PistolScene | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const [exploded, setExploded] = useState(false)
  const [spinning, setSpinning] = useState(false)

  const { fcuId, gripId, slideId, barrelId, magazineId } = config

  useEffect(() => {
    if (!containerRef.current) return
    let scene: PistolScene
    try {
      scene = new PistolScene(containerRef.current)
    } catch {
      const timer = setTimeout(() => setUnavailable(true))
      return () => clearTimeout(timer)
    }
    sceneRef.current = scene
    return () => {
      scene.dispose()
      sceneRef.current = null
    }
  }, [])

  useEffect(() => {
    const family = fcuId ? getPartById(fcuId)?.fitment_class : undefined
    const ids = [fcuId, gripId, slideId, barrelId, magazineId].filter((id) => id !== undefined)
    sceneRef.current?.setParts(family, ids)
  }, [fcuId, gripId, slideId, barrelId, magazineId, getPartById])

  useEffect(() => {
    sceneRef.current?.setFinish(fcuId ? getPartById(fcuId)?.fitment_class : undefined, finish)
  }, [fcuId, finish, getPartById])

  useEffect(() => sceneRef.current?.setExploded(exploded), [exploded])
  useEffect(() => sceneRef.current?.setSpinning(spinning), [spinning])

  const shownNames = [gripId, slideId, barrelId, magazineId]
    .map((id) => (id ? getPartById(id)?.model_family : undefined))
    .filter((name) => name !== undefined)
  const description = !fcuId
    ? 'No parts selected yet.'
    : shownNames.length > 0
      ? `Showing ${shownNames.join(', ')}.`
      : 'Showing the FCU only.'

  return (
    <section
      aria-label="3D preview"
      className="overflow-hidden rounded-xl border border-[var(--border)] bg-gradient-to-b from-[#f4f5f7] to-[#c3c8cf]"
    >
      <div className="relative h-[240px] md:h-[400px]">
        <div
          ref={containerRef}
          role="img"
          aria-label={`3D preview. ${description} Use the arrow keys to rotate.`}
          tabIndex={0}
          className="absolute inset-0 cursor-grab active:cursor-grabbing"
          onKeyDown={(e) => {
            const steps: Record<string, [number, number]> = {
              ArrowLeft: [-ROTATE_STEP, 0],
              ArrowRight: [ROTATE_STEP, 0],
              ArrowUp: [0, -ROTATE_STEP],
              ArrowDown: [0, ROTATE_STEP],
            }
            const step = steps[e.key]
            if (!step) return
            e.preventDefault()
            sceneRef.current?.rotateBy(...step)
          }}
        />

        {unavailable || !fcuId ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 text-sm text-gray-700">
            {unavailable
              ? 'The 3D preview needs WebGL, which is not available in this browser.'
              : 'Pick an FCU family or a preset to start building.'}
          </div>
        ) : null}

        {!unavailable && fcuId ? (
          <>
            <div className="pointer-events-none absolute left-3 top-3 hidden text-left md:block text-[11px] text-gray-700">
              Drag to rotate
            </div>
            <div className="absolute bottom-3 left-3 right-3 flex flex-wrap justify-center gap-1.5">
              <button type="button" className={buttonClass} aria-pressed={spinning} onClick={() => setSpinning(!spinning)}>
                Spin
              </button>
              <button type="button" className={buttonClass} aria-pressed={exploded} onClick={() => setExploded(!exploded)}>
                Take apart
              </button>
              <button type="button" className={buttonClass} aria-label="Zoom out" onClick={() => sceneRef.current?.zoomBy(1 / 1.2)}>
                −
              </button>
              <button type="button" className={buttonClass} aria-label="Zoom in" onClick={() => sceneRef.current?.zoomBy(1.2)}>
                +
              </button>
              <button
                type="button"
                className={buttonClass}
                onClick={() => {
                  setSpinning(false)
                  sceneRef.current?.resetView()
                }}
              >
                Reset view
              </button>
            </div>
          </>
        ) : null}
      </div>
      <div className="border-t border-black/10 bg-white/50 px-3 py-1.5 text-[11px] text-gray-700">
        Stylised preview. Shapes and proportions are approximate.
      </div>
    </section>
  )
}
