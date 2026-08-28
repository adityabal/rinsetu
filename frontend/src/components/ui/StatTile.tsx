import React from 'react'

export function StatTile({ label, value, sub, tone = 'default', className = '' }: {
  label: string
  value: React.ReactNode
  sub?: React.ReactNode
  tone?: 'default' | 'primary' | 'accent' | 'muted'
  className?: string
}) {
  const tones = {
    default: 'border-ink-200 bg-white',
    primary: 'border-navy-200 bg-navy-50',
    accent: 'border-saffron-200 bg-saffron-50',
    muted: 'border-ink-200 bg-ink-50',
  }
  return (
    <div className={`rounded-xl border p-4 ${tones[tone]} ${className}`}>
      <p className="text-xs font-medium text-ink-500">{label}</p>
      <p className={`mt-1 font-display text-xl font-semibold tabular ${tone === 'primary' ? 'text-navy-800' : 'text-ink-900'}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-ink-500">{sub}</p>}
    </div>
  )
}
