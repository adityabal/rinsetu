import React, { useState } from 'react'
import { ChevronDown, ExternalLink, Landmark, ShieldQuestion, Sparkles } from 'lucide-react'
import { Badge, BadgeTone } from '@/components/ui/Badge'
import { useT } from '@/i18n/LanguageContext'
import type { MatchedScheme } from '@/types'

const fitTone: Record<string, BadgeTone> = { best: 'saffron', eligible: 'success', consider: 'neutral' }

export function SchemeCard({ scheme, compact = false, defaultOpen = false }: { scheme: MatchedScheme; compact?: boolean; defaultOpen?: boolean }) {
  const t = useT()
  const [open, setOpen] = useState(defaultOpen)
  const fitLabel = scheme.fit === 'best' ? t.common.bestMatch : scheme.fit === 'eligible' ? t.common.eligible : t.common.consider
  const kindLabel = (t.schemes.kinds as Record<string, string>)[scheme.kind] ?? scheme.kind

  return (
    <article className={`card-base overflow-hidden ${scheme.fit === 'best' ? 'border-saffron-200 ring-1 ring-saffron-100' : ''}`}>
      <div className={`flex items-start gap-3 ${compact ? 'p-4' : 'p-5'}`}>
        <span className={`mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg ${scheme.fit === 'best' ? 'bg-saffron-50 text-saffron-700' : 'bg-navy-50 text-navy-700'}`}>
          {scheme.fit === 'best' ? <Sparkles className="h-4 w-4" /> : <Landmark className="h-4 w-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {scheme.fit && <Badge tone={fitTone[scheme.fit]} size="xs">{fitLabel}</Badge>}
            <Badge tone="outline" size="xs">{kindLabel}</Badge>
            {scheme.women_only && <Badge tone="navy" size="xs">{t.schemes.womenOnly}</Badge>}
            <span className="text-[11px] text-ink-500">{scheme.agency_short}</span>
          </div>
          <h4 className="mt-1.5 font-display text-[15px] font-semibold leading-snug text-ink-900">{scheme.name}</h4>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-600">{scheme.purpose}</p>

          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[12.5px] sm:grid-cols-3">
            {scheme.max_amount_display && (
              <div>
                <dt className="text-ink-500">{t.schemes.maxAmount}</dt>
                <dd className="font-semibold tabular text-ink-900">{scheme.max_amount_display}</dd>
              </div>
            )}
            {scheme.rate_note && (
              <div className="col-span-2 sm:col-span-2">
                <dt className="text-ink-500">{t.schemes.interest}</dt>
                <dd className="font-medium text-ink-800">{scheme.rate_note}</dd>
              </div>
            )}
          </dl>

          {scheme.needs_category_confirmation && (
            <p className="mt-2 inline-flex items-center gap-1 rounded-md bg-warning-50 px-2 py-1 text-[12px] text-warning-700">
              <ShieldQuestion className="h-3.5 w-3.5" /> {t.schemes.categoryConfirm}
            </p>
          )}

          <button type="button" onClick={() => setOpen((v) => !v)} className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-medium text-navy-700 hover:text-navy-900" aria-expanded={open}>
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
            {open ? t.common.close : t.common.viewDetails}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-ink-100 bg-ink-50/60 px-5 py-4 text-[13px]">
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {scheme.amount_note && <Row label={t.schemes.maxAmount} value={scheme.amount_note} />}
            {scheme.moratorium_note && <Row label={t.schemes.moratorium} value={scheme.moratorium_note} />}
            {scheme.tenure_note && <Row label={t.schemes.tenure} value={scheme.tenure_note} />}
            {scheme.income_note && <Row label={t.schemes.income} value={scheme.income_note} />}
            {scheme.apply_via?.length > 0 && <Row label={t.schemes.applyVia} value={scheme.apply_via.join(' · ')} />}
            {scheme.eligibility?.length > 0 && <Row label={t.schemes.eligibility} value={scheme.eligibility.join(' · ')} />}
            {scheme.documents?.length > 0 && <Row label={t.schemes.documents} value={scheme.documents.join(' · ')} />}
          </dl>
          {scheme.why && scheme.why.length > 0 && (
            <div className="mt-3">
              <p className="eyebrow mb-1.5">{t.schemes.whyMatch}</p>
              <ul className="flex flex-wrap gap-1.5">
                {scheme.why.map((w) => (
                  <li key={w} className="rounded-md bg-white px-2 py-1 text-[12px] text-ink-700 ring-1 ring-ink-200">{w}</li>
                ))}
              </ul>
            </div>
          )}
          {scheme.source_url && (
            <a href={scheme.source_url.split(' ;')[0]} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-[12px] font-medium text-navy-700 hover:underline">
              {t.schemes.officialPage} <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      )}
    </article>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-ink-500">{label}</dt>
      <dd className="mt-0.5 text-ink-800">{value}</dd>
    </div>
  )
}
