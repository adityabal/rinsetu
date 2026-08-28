import React from 'react'

export function EmptyState({ icon, title, description, action, className = '' }: {
  icon?: React.ReactNode
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-ink-300 bg-ink-50/70 px-6 py-10 text-center ${className}`}>
      {icon && <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-ink-500 shadow-card">{icon}</div>}
      <div>
        <p className="font-display text-base font-semibold text-ink-900">{title}</p>
        {description && <p className="mx-auto mt-1 max-w-md text-sm text-ink-500">{description}</p>}
      </div>
      {action}
    </div>
  )
}
