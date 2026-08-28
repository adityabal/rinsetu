import React from 'react'
import { Navigation2 } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { useLanguage } from '@/i18n/LanguageContext'
import { CATEGORY_LABELS, coreSchemeLabel, fundStatusTone } from '@/utils/schemes'
import { formatDate } from '@/utils/format'
import type { Partner } from '@/types'

export function PartnerModal({ partner, onClose }: { partner: Partner | null; onClose: () => void }) {
  const { dict: t, lang } = useLanguage()
  if (!partner) return null
  const p = partner
  return (
    <Modal open={!!partner} onClose={onClose} title={p.name} subtitle={`${p.category} · ${CATEGORY_LABELS[lang][p.category] ?? p.institution}`}>
      <div className="mb-4 flex flex-wrap gap-2">
        <Badge tone={fundStatusTone(p.fund_utilization_status)}>{p.status_label}</Badge>
        <Badge tone={p.eligible_for_disbursement ? 'success' : 'danger'}>
          {p.eligible_for_disbursement ? (lang === 'hi' ? 'वितरण के लिए पात्र' : 'Eligible for disbursement') : t.assessment.excludedTitle}
        </Badge>
        <Badge tone="outline">#{p.rank}</Badge>
      </div>
      <dl>
        <Field label="ID" value={p.partner_id} mono />
        <Field label={lang === 'hi' ? 'पता' : 'Address'} value={p.address} />
        <Field label={lang === 'hi' ? 'दूरी' : 'Distance'} value={`${p.distance_km.toFixed(2)} ${t.common.km}`} />
        <Field label={t.assessment.handles} value={p.scheme_types_handled.map((s) => coreSchemeLabel(s, lang)).join(', ')} />
        <Field label={t.assessment.fundStatus} value={p.status_label} />
        <Field label={t.assessment.npa} value={`${p.npa_percent}%`} />
        <Field label={t.assessment.utilisation} value={`${p.fund_utilisation_percent}%`} />
        <Field label={t.assessment.overdue} value={`${p.overdue_months} ${t.common.months}`} />
        <Field label={t.assessment.lastReview} value={formatDate(p.last_review, lang)} />
        <Field label={lang === 'hi' ? 'निर्देशांक' : 'Coordinates'} value={`${p.latitude}, ${p.longitude}`} mono />
      </dl>
      {p.exclusion_reason && <p className="mt-3 rounded-md border border-danger-100 bg-danger-50 px-3 py-2 text-[13px] text-danger-700">{p.exclusion_reason}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <a href={`https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}`} target="_blank" rel="noreferrer">
          <Button variant="outline" size="sm" icon={<Navigation2 className="h-3.5 w-3.5" />}>{t.common.directions}</Button>
        </a>
        <Button size="sm" onClick={onClose}>{t.common.close}</Button>
      </div>
    </Modal>
  )
}
