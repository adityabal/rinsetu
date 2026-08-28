import React from 'react'
import { useQuery } from '@tanstack/react-query'
import { FlaskConical } from 'lucide-react'
import { getDemoIdentities } from '@/api/aadhaar'
import { Badge } from '@/components/ui/Badge'
import { useLanguage } from '@/i18n/LanguageContext'
import type { DemoIdentity } from '@/types'

export function DemoIdentities({ onPick, compact = false }: { onPick: (id: DemoIdentity) => void; compact?: boolean }) {
  const { dict: t } = useLanguage()
  const q = useQuery({ queryKey: ['demo-identities'], queryFn: getDemoIdentities, retry: 0, staleTime: Infinity })
  if (!q.data?.sandbox || !q.data.identities.length) return null
  return (
    <div className="rounded-xl border border-dashed border-saffron-300 bg-saffron-50/50 p-3.5">
      <div className="flex items-center gap-2">
        <FlaskConical className="h-4 w-4 text-saffron-700" />
        <p className="text-[12.5px] font-semibold text-saffron-800">{t.auth.demoIdentities}</p>
        <span className="text-[11.5px] text-saffron-700">{t.auth.demoIdentitiesHint}</span>
      </div>
      <ul className={`mt-2.5 grid gap-1.5 ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2'}`}>
        {q.data.identities.map((id) => (
          <li key={id.aadhaar_number}>
            <button type="button" onClick={() => onPick(id)} className="flex w-full items-center justify-between gap-2 rounded-lg border border-saffron-200 bg-white px-3 py-2 text-left hover:border-saffron-400">
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium text-ink-900">{id.name}</span>
                <span className="block font-mono text-[11px] text-ink-500">{id.aadhaar_display} · {id.mobile}</span>
              </span>
              <Badge tone={id.category ? 'navy' : 'neutral'} size="xs">{id.category ?? '—'}</Badge>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
