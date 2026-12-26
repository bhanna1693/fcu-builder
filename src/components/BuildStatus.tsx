import { useState } from 'react'
import { partsCatalog } from '../data/parts/partsCatalog'
import { evaluateCompatibility, type BuildConfig } from '../lib/compatibility/evaluateCompatibility'
import { buildToSearch } from '../lib/share/shareLink'
import { useConfigStore } from '../store/configStore'

// In the order the parts are picked.
const required: Array<{ name: string; key: keyof BuildConfig }> = [
  { name: 'grip', key: 'gripId' },
  { name: 'slide', key: 'slideId' },
  { name: 'barrel', key: 'barrelId' },
  { name: 'magazine', key: 'magazineId' },
]

function CopyLinkButton() {
  const config = useConfigStore((s) => s.config)
  const finish = useConfigStore((s) => s.finish)
  const search = buildToSearch(config, finish)
  // Remember which build the message is about, so it clears once the build changes.
  const [result, setResult] = useState<{ search: string; copied: boolean } | null>(null)
  const current = result?.search === search ? result : null

  return (
    <div className="flex shrink-0 flex-col gap-1 sm:items-end">
      <button
        type="button"
        className="self-start rounded-lg border border-[var(--border)] bg-white/5 px-3 py-1.5 text-xs text-[var(--text-h)] hover:border-[var(--accent-border)] sm:self-auto"
        onClick={async () => {
          const url = `${window.location.origin}${window.location.pathname}${search}`
          try {
            await navigator.clipboard.writeText(url)
            setResult({ search, copied: true })
          } catch {
            setResult({ search, copied: false })
          }
        }}
      >
        {current?.copied ? 'Link copied' : 'Copy link to build'}
      </button>
      <span role="status" className="text-xs text-[var(--text)]">
        {current?.copied === false ? 'Could not copy. Use the link in the address bar.' : null}
        {current?.copied ? <span className="sr-only">Link copied</span> : null}
      </span>
    </div>
  )
}

export function BuildStatus() {
  const config = useConfigStore((s) => s.config)
  const sharedLinkIncomplete = useConfigStore((s) => s.sharedLinkIncomplete)

  const missing = required.filter(({ key }) => !config[key]).map(({ name }) => name)
  const errors = config.fcuId
    ? evaluateCompatibility(config, partsCatalog).issues.filter((i) => i.severity === 'error')
    : []
  const buildable = Boolean(config.fcuId) && missing.length === 0 && errors.length === 0

  let title = 'Start a build'
  let detail = 'Pick a preset or an FCU family.'
  if (errors.length > 0) {
    title = 'Not buildable'
    detail = 'Some of these parts do not fit together.'
  } else if (buildable) {
    title = 'Buildable'
    detail = 'All four parts fit together.'
  } else if (config.fcuId) {
    title = `${required.length - missing.length} of ${required.length} parts picked`
    detail = `Still needed: ${missing.join(', ')}.`
  }

  return (
    <section
      aria-label="Build status"
      className={[
        'flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-start sm:justify-between',
        buildable ? 'border-green-600/50 bg-green-500/10' : 'border-[var(--border)] bg-white/5',
      ].join(' ')}
    >
      <div>
        <h2 className="text-sm font-semibold text-[var(--text-h)]">{title}</h2>
        <div className="mt-1 text-xs text-[var(--text)]">{detail}</div>
        {errors.map((issue) => (
          <div key={issue.code + issue.message} className="mt-1 text-xs text-red-700 dark:text-red-300">
            {issue.message}
          </div>
        ))}
        {sharedLinkIncomplete ? (
          <div className="mt-1 text-xs text-red-700 dark:text-red-300">
            Some parts in this link are unknown or do not fit, so they were left out.
          </div>
        ) : null}
      </div>
      {config.fcuId ? <CopyLinkButton /> : null}
    </section>
  )
}
