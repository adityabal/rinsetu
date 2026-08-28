import React from 'react'
import { Link } from 'react-router-dom'

/** RinSetu mark: a bridge arch (ऋण सेतु — "loan bridge") with a saffron keystone. */
export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#213d73" />
      <path d="M6 22.5c2.6-6.6 6-9.9 10-9.9s7.4 3.3 10 9.9" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M6 22.5h20" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M11 22.5v-4.2M16 22.5v-6.6M21 22.5v-4.2" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
      <circle cx="16" cy="9.6" r="2.2" fill="#ee7a1c" />
    </svg>
  )
}

export function Logo({ to = '/', withText = true, light = false }: { to?: string; withText?: boolean; light?: boolean }) {
  return (
    <Link to={to} className="flex items-center gap-2.5" aria-label="RinSetu home">
      <LogoMark />
      {withText && (
        <span className="flex flex-col leading-none">
          <span className={`font-display text-[19px] font-semibold tracking-tight ${light ? 'text-white' : 'text-ink-900'}`}>
            RinSetu
          </span>
          <span className={`mt-0.5 text-[10px] font-medium uppercase tracking-[0.14em] ${light ? 'text-navy-200' : 'text-ink-500'}`}>
            ऋण सेतु
          </span>
        </span>
      )}
    </Link>
  )
}
