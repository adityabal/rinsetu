import React from 'react'

export function Card({ children, className = '', padded = true, as: Tag = 'div' }: {
  children: React.ReactNode
  className?: string
  padded?: boolean
  as?: 'div' | 'section' | 'article'
}) {
  return <Tag className={`card-base ${padded ? 'p-5 sm:p-6' : ''} ${className}`}>{children}</Tag>
}

export function CardHeader({ title, subtitle, action, eyebrow }: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  action?: React.ReactNode
  eyebrow?: string
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h3 className="font-display text-lg font-semibold text-ink-900">{title}</h3>
        {subtitle && <p className="mt-0.5 text-sm text-ink-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
