import React from 'react'

export type BadgeTone = 'navy' | 'saffron' | 'neutral' | 'success' | 'warning' | 'danger' | 'outline'

const toneClasses: Record<BadgeTone, string> = {
  navy: 'bg-navy-50 text-navy-800 ring-navy-200',
  saffron: 'bg-saffron-50 text-saffron-800 ring-saffron-200',
  neutral: 'bg-ink-100 text-ink-700 ring-ink-200',
  success: 'bg-success-50 text-success-700 ring-success-100',
  warning: 'bg-warning-50 text-warning-700 ring-warning-100',
  danger: 'bg-danger-50 text-danger-700 ring-danger-100',
  outline: 'bg-white text-ink-600 ring-ink-300',
}

export function Badge({ children, tone = 'neutral', className = '', size = 'sm' }: {
  children: React.ReactNode
  tone?: BadgeTone
  className?: string
  size?: 'xs' | 'sm'
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md font-medium ring-1 ring-inset ${
        size === 'xs' ? 'px-1.5 py-0.5 text-[10.5px] uppercase tracking-wide' : 'px-2 py-0.5 text-xs'
      } ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  )
}
