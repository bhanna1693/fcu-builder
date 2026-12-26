import { useMemo, useState } from 'react'
import type { Part, PartType } from '../schemas/partSchema'
import { useConfigStore } from '../store/configStore'
import { partsCatalog } from '../data/parts/partsCatalog'
import { evaluateCompatibility, type BuildConfig } from '../lib/compatibility/evaluateCompatibility'

const cfgKeyMap: Record<PartType, keyof BuildConfig> = {
  fcu: 'fcuId',
  slide: 'slideId',
  barrel: 'barrelId',
  grip: 'gripId',
  magazine: 'magazineId',
  compensator: 'compensatorId',
}

const dependencyTypesByType: Record<Exclude<PartType, 'fcu'>, PartType[]> = {
  grip: [],
  slide: ['grip'],
  barrel: ['slide'],
  magazine: ['grip'],
  compensator: ['barrel'],
}

function missingDependencyReason(
  type: Exclude<PartType, 'fcu'>,
  ownedPartIdsByType: Partial<Record<PartType, string[]>>,
): string | null {
  const requiredTypes = dependencyTypesByType[type]
  for (const requiredType of requiredTypes) {
    if ((ownedPartIdsByType[requiredType]?.length ?? 0) === 0) {
      return `Select ${requiredType} first.`
    }
  }
  return null
}

/**
 * For `candidateId` of `type`, check whether it has a compatibility error
 * against selected upstream dependencies for this type.
 *
 * Returns the first error message if a conflict exists, null otherwise.
 */
function getConflictReason(
  candidateId: string,
  type: Exclude<PartType, 'fcu'>,
  fcuId: string,
  ownedPartIdsByType: Partial<Record<PartType, string[]>>,
): string | null {
  const requiredTypes = dependencyTypesByType[type]

  for (const otherType of requiredTypes) {
    for (const otherPartId of ownedPartIdsByType[otherType] ?? []) {
      const config: BuildConfig = {
        fcuId,
        [cfgKeyMap[type]]: candidateId,
        [cfgKeyMap[otherType]]: otherPartId,
      }
      const evaluation = evaluateCompatibility(config, partsCatalog)
      const firstError = evaluation.issues.find((i) => i.severity === 'error')
      if (firstError) return firstError.message
    }
  }

  return null
}

export function OwnedPartsPicker(props: {
  type: Exclude<PartType, 'fcu'>
  title: string
}) {
  const { type, title } = props

  const fcuId = useConfigStore((s) => s.config.fcuId)
  const fcu = useConfigStore((s) => (s.config.fcuId ? s.getPartById(s.config.fcuId) : undefined))
  const ownedPartIdsByType = useConfigStore((s) => s.ownedPartIdsByType)
  const setOwnedPartId = useConfigStore((s) => s.setOwnedPartId)
  const setPart = useConfigStore((s) => s.setPart)

  const partsOfType = useMemo(() => {
    if (!fcu) return []
    const fitmentClass = fcu.fitment_class
    return (partsCatalog.filter((p) => p.type === type && p.fitment_class === fitmentClass) as Part[]).sort((a, b) => {
      const aSrc = a.source === 'OEM' ? 0 : 1
      const bSrc = b.source === 'OEM' ? 0 : 1
      if (aSrc !== bSrc) return aSrc - bSrc
      return a.model_family.localeCompare(b.model_family)
    })
  }, [fcu, type])

  // Stable reference: the array from the store (or undefined), used in the dep array.
  const ownedIdsForType = ownedPartIdsByType[type]
  const ownedIds = ownedIdsForType ?? []

  const [showBlocked, setShowBlocked] = useState(false)

  // Compute conflict reasons for every candidate up front so the render is simple.
  const conflictReasonById = useMemo(() => {
    if (!fcuId) return new Map<string, string | null>()
    const dependencyReason = missingDependencyReason(type, ownedPartIdsByType)
    const map = new Map<string, string | null>()
    const currentOwned = ownedIdsForType ?? []
    for (const part of partsOfType) {
      if (currentOwned.includes(part.id)) {
        // Already checked — no point blocking it.
        map.set(part.id, null)
      } else if (dependencyReason) {
        map.set(part.id, dependencyReason)
      } else {
        map.set(part.id, getConflictReason(part.id, type, fcuId, ownedPartIdsByType))
      }
    }
    return map
  }, [fcuId, partsOfType, ownedIdsForType, type, ownedPartIdsByType])

  const isBlocked = (part: Part) => part.id !== ownedIds[0] && (conflictReasonById.get(part.id) ?? null) !== null
  const available = partsOfType.filter((part) => !isBlocked(part))
  const blocked = partsOfType.filter(isBlocked)
  const dependencyReason = missingDependencyReason(type, ownedPartIdsByType)

  const renderPart = (part: Part) => {
    const checked = ownedIds[0] === part.id
    const isDisabled = isBlocked(part)
    const conflictReason = conflictReasonById.get(part.id) ?? null

    return (
      <label
        key={part.id}
        className={[
          'flex items-center justify-between gap-3 rounded-lg border px-3 py-2',
          isDisabled
            ? 'cursor-not-allowed border-dashed border-[var(--border)] bg-black/5'
            : checked
              ? 'cursor-pointer border-[var(--accent-border)] bg-[var(--accent-bg)]'
              : 'cursor-pointer border-[var(--border)] bg-black/5 hover:border-[var(--accent-border)]',
        ].join(' ')}
      >
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className={isDisabled ? 'text-xs text-[var(--text)]' : 'text-xs text-[var(--text-h)]'}>
            {part.model_family}{' '}
            {part.source === 'Aftermarket' ? (
              <span className="text-[10px] text-[var(--accent)]/80">[Aftermarket]</span>
            ) : null}
          </span>
          {part.notes ? <span className="text-xs text-[var(--text)]">{part.notes}</span> : null}
          {isDisabled && !dependencyReason ? (
            <span className="text-xs text-red-700 dark:text-red-300">{conflictReason}</span>
          ) : null}
        </div>
        <input
          type="radio"
          name={`part-${type}`}
          checked={checked}
          disabled={isDisabled}
          onChange={() => {
            if (!isDisabled) setOwnedPartId(type, part.id, true)
          }}
          className="h-4 w-4 shrink-0 accent-[var(--accent)]"
        />
      </label>
    )
  }

  return (
    <section className="rounded-xl border border-[var(--border)]/80 bg-white/5 p-4">
      <h2 className="text-sm font-semibold text-[var(--text-h)]">{title}</h2>

      {!fcuId ? (
        <div className="mt-1 text-xs text-[var(--text)]">Select an FCU family to see its parts.</div>
      ) : (
        <div className="mt-3 space-y-2">
          {partsOfType.length === 0 ? (
            <div className="text-xs text-[var(--text)]">No parts found for this FCU family yet.</div>
          ) : null}
          {dependencyReason && available.length === 0 ? (
            <div className="text-xs text-[var(--text)]">{dependencyReason}</div>
          ) : null}
          {available.map(renderPart)}
          {blocked.length > 0 ? (
            <button
              type="button"
              aria-expanded={showBlocked}
              className="rounded text-xs text-[var(--text)] underline decoration-dotted underline-offset-2 hover:text-[var(--text-h)]"
              onClick={() => setShowBlocked(!showBlocked)}
            >
              {showBlocked ? 'Hide' : 'Show'} {blocked.length} blocked {blocked.length === 1 ? 'option' : 'options'}
            </button>
          ) : null}
          {showBlocked ? blocked.map(renderPart) : null}
          {type === 'compensator' ? (
            <button
              type="button"
              className="block text-xs text-[var(--text)] underline decoration-dotted underline-offset-2 hover:text-[var(--text-h)]"
              onClick={() => setPart(type, undefined)}
            >
              Clear compensator selection
            </button>
          ) : null}
        </div>
      )}
    </section>
  )
}
