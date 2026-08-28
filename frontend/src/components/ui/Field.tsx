import React from 'react'

/** Label/value row used in summaries and reports. */
export function Field({ label, value, emphasize = false, mono = false }: {
  label: React.ReactNode
  value: React.ReactNode
  emphasize?: boolean
  mono?: boolean
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-ink-100 py-2 text-sm last:border-0">
      <dt className="text-ink-500">{label}</dt>
      <dd className={`text-right ${emphasize ? 'font-display text-base font-semibold text-navy-800' : 'font-medium text-ink-800'} ${mono ? 'font-mono text-[13px]' : ''}`}>
        {value ?? '—'}
      </dd>
    </div>
  )
}
