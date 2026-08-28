import React from 'react'
import { MapPin, Navigation2, Landmark, Building2, ShieldCheck, ShieldAlert, Check } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useLanguage } from '@/i18n/LanguageContext'
import { CATEGORY_LABELS, coreSchemeLabel, fundStatusTone } from '@/utils/schemes'
import type { Partner } from '@/types'

export function PartnerCard({ partner, selected, onSelect, onViewDetails }: {
  partner: Partner
  selected: boolean
  onSelect: () => void
  onViewDetails: () => void
}) {
  const { dict: t, lang } = useLanguage()
  const p = partner
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}`
  const tone = fundStatusTone(p.fund_utilization_status)

  return (
    <article className={`card-base flex flex-col justify-between p-4 transition-shadow ${selected ? 'border-navy-500 ring-2 ring-navy-100' : p.eligible_for_disbursement ? 'hover:shadow-raised' : 'bg-ink-50/60'}`}>
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-[12px] font-bold ${p.eligible_for_disbursement ? 'bg-navy-700 text-white' : 'bg-ink-200 text-ink-600'}`}>
              #{p.rank}
            </span>
            <div className="min-w-0">
              <p className="font-display text-[15px] font-semibold leading-snug text-ink-900">{p.name}</p>
              <p className="mt-0.5 flex items-center gap-1 text-[12px] text-ink-500">
                {p.category === 'SCA' ? <Landmark className="h-3 w-3" /> : <Building2 className="h-3 w-3" />}
                {p.category} · {CATEGORY_LABELS[lang][p.category] ?? p.institution}
              </p>
            </div>
          </div>
          <Badge tone={tone}>
            {p.eligible_for_disbursement ? <ShieldCheck className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
            {p.status_label}
          </Badge>
        </div>

        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-ink-600">
          <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-ink-400" /> {p.town}, {p.district} · <span className="tabular font-medium text-ink-800">{p.distance_km.toFixed(1)} {t.common.km}</span></span>
        </div>

        <dl className="mt-3 grid grid-cols-3 gap-2 text-[12px]">
          <div className="rounded-md bg-ink-50 px-2 py-1.5">
            <dt className="text-ink-500">{t.assessment.npa}</dt>
            <dd className={`font-semibold tabular ${p.npa_percent > 8 ? 'text-danger-600' : 'text-ink-900'}`}>{p.npa_percent}%</dd>
          </div>
          <div className="rounded-md bg-ink-50 px-2 py-1.5">
            <dt className="text-ink-500">{t.assessment.utilisation}</dt>
            <dd className="font-semibold tabular text-ink-900">{p.fund_utilisation_percent}%</dd>
          </div>
          <div className="rounded-md bg-ink-50 px-2 py-1.5">
            <dt className="text-ink-500">{t.assessment.overdue}</dt>
            <dd className={`font-semibold tabular ${p.overdue_months > 0 ? 'text-danger-600' : 'text-ink-900'}`}>{p.overdue_months} {t.common.monthShort}</dd>
          </div>
        </dl>

        <p className="mt-2.5 text-[12px] text-ink-500">
          {t.assessment.handles}: {p.scheme_types_handled.map((s) => coreSchemeLabel(s, lang)).join(' · ')}
        </p>
        {p.exclusion_reason && (
          <p className="mt-2 rounded-md border border-danger-100 bg-danger-50 px-2.5 py-1.5 text-[12px] text-danger-700">{p.exclusion_reason}</p>
        )}
      </div>

      <div className="mt-4 flex gap-2 border-t border-ink-100 pt-3">
        {p.eligible_for_disbursement ? (
          <Button size="sm" variant={selected ? 'primary' : 'outline'} className="flex-1" icon={selected ? <Check className="h-3.5 w-3.5" /> : undefined} onClick={onSelect}>
            {selected ? t.assessment.routed : t.assessment.routeHere}
          </Button>
        ) : (
          <Button size="sm" variant="outline" className="flex-1" disabled>{t.assessment.excludedTitle}</Button>
        )}
        <Button size="sm" variant="ghost" onClick={onViewDetails}>{t.common.viewDetails}</Button>
        <a href={directionsUrl} target="_blank" rel="noreferrer" aria-label={t.common.directions}>
          <Button size="sm" variant="ghost" icon={<Navigation2 className="h-3.5 w-3.5" />} />
        </a>
      </div>
    </article>
  )
}
