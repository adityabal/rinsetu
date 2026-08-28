import React from 'react'

export function Segmented<T extends string>({ options, value, onChange, size = 'sm', ariaLabel }: {
  options: { value: T; label: React.ReactNode }[]
  value: T
  onChange: (v: T) => void
  size?: 'xs' | 'sm'
  ariaLabel?: string
}) {
  return (
    <div className="inline-flex rounded-lg border border-ink-200 bg-ink-100 p-0.5" role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`rounded-md font-medium transition-colors ${size === 'xs' ? 'px-2 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'} ${
            value === o.value ? 'bg-white text-ink-900 shadow-card' : 'text-ink-600 hover:text-ink-900'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
