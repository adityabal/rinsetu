import React from 'react'
import { Loader2 } from 'lucide-react'

export function Spinner({ label = 'Loading…', compact = false }: { label?: string; compact?: boolean }) {
  return (
    <div className={`flex items-center justify-center gap-3 text-ink-500 ${compact ? 'py-3' : 'flex-col py-12'}`}>
      <Loader2 className="h-5 w-5 animate-spin text-navy-600" />
      <p className="text-sm">{label}</p>
    </div>
  )
}
