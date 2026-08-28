import React from 'react'
import { ArrowRight, BrainCircuit, CheckCircle2, Landmark, Scale, XCircle, Pencil, AlertTriangle, MessageSquareText } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { StatTile } from '@/components/ui/StatTile'
import { SchemeCard } from '@/components/schemes/SchemeCard'
import { useLanguage } from '@/i18n/LanguageContext'
import { formatINR, formatINRShort, monthsToYearsMonths } from '@/utils/currency'
import { coreSchemeLabel } from '@/utils/schemes'
import type { RecommendResponse } from '@/types'

export function RecommendationView({ recommendation, onContinue, onEdit, onAskAssistant, onReport }: {
  recommendation: RecommendResponse
  onContinue: () => void
  onEdit: () => void
  onAskAssistant: () => void
  onReport?: () => void
}) {
  const { dict: t, lang } = useLanguage()
  const rec = recommendation
  const eligible = rec.recommended_scheme !== 'not_eligible'
  const byModel = rec.decision_source === 'model'
  const pct = Math.round(rec.confidence_score * 1000) / 10

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink-900">{t.assessment.recommendationTitle}</h2>
        <p className="mt-1 text-sm text-ink-500">{t.assessment.recommendationSub}</p>
      </div>

      {/* Hero card */}
      <section className={`overflow-hidden rounded-2xl border ${eligible ? 'border-navy-200 bg-gradient-to-br from-navy-800 to-navy-900 text-white' : 'border-danger-100 bg-danger-50'}`}>
        <div className="p-6 sm:p-7">
          <div className="flex flex-wrap items-center gap-2">
            {eligible ? (
              <Badge tone="saffron"><CheckCircle2 className="h-3 w-3" /> {t.common.recommended}</Badge>
            ) : (
              <Badge tone="danger"><XCircle className="h-3 w-3" /> {t.common.notEligible}</Badge>
            )}
            <Badge tone={eligible ? 'outline' : 'neutral'} className={eligible ? 'bg-white/10 text-white ring-white/20' : ''}>
              {byModel ? <BrainCircuit className="h-3 w-3" /> : <Scale className="h-3 w-3" />}
              {byModel ? t.assessment.decidedByModel : t.assessment.decidedByRule}
            </Badge>
          </div>
          <h3 className={`mt-3 font-display text-3xl font-semibold ${eligible ? 'text-white' : 'text-danger-700'}`}>
            {eligible ? coreSchemeLabel(rec.recommended_scheme, lang) : t.assessment.notEligibleTitle}
          </h3>
          {eligible && rec.official_name && <p className="mt-1 text-sm text-navy-200">{rec.official_name}</p>}
          <p className={`mt-4 max-w-2xl text-[15px] leading-relaxed ${eligible ? 'text-navy-100' : 'text-danger-700'}`}>{rec.reasoning}</p>
          {!eligible && <p className="mt-2 text-sm text-danger-600">{t.assessment.notEligibleSub}</p>}

          {eligible && (
            <div className="mt-5 max-w-md">
              <div className="flex items-center justify-between text-xs text-navy-200">
                <span>{byModel ? t.assessment.confidence : t.assessment.decidedByRule}</span>
                <span className="font-mono text-white">{pct}%</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/15">
                <div className="h-1.5 rounded-full bg-saffron-400" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}
        </div>
        {eligible && (
          <div className="grid grid-cols-2 divide-x divide-white/10 border-t border-white/10 bg-white/5 sm:grid-cols-4">
            <Cell label={t.assessment.interestRate} value={rec.interest_rate ?? '—'} />
            <Cell label={t.assessment.eligibleLoan} value={formatINR(rec.eligible_loan_amount)} sub={formatINRShort(rec.eligible_loan_amount)} />
            <Cell label={t.assessment.moratorium} value={rec.moratorium ?? '—'} />
            <Cell label={t.assessment.tenureMax} value={monthsToYearsMonths(rec.tenure_max_months, lang)} />
          </div>
        )}
      </section>

      {rec.warnings?.length > 0 && (
        <div className="space-y-2">
          {rec.warnings.map((w) => (
            <p key={w} className="flex items-start gap-2 rounded-lg border border-warning-100 bg-warning-50 px-3 py-2 text-[13px] text-warning-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" /> {w}
            </p>
          ))}
        </div>
      )}

      {eligible && (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <p className="eyebrow mb-3">{t.assessment.keyFacts}</p>
            <div className="grid grid-cols-2 gap-3">
              <StatTile label={t.assessment.maxLoan} value={formatINRShort(rec.max_loan_amount)} sub={rec.max_project_cost ? `${lang === 'hi' ? 'परियोजना लागत' : 'Project cost'} ≤ ${formatINRShort(rec.max_project_cost)}` : undefined} />
              <StatTile label={t.assessment.ownContribution} value={formatINRShort(rec.funding_gap)} sub={`${Math.round((1 - (rec.financing_share ?? 0.9)) * 100)}%`} />
              <StatTile label={t.assessment.channels} value={rec.channel_partners.join(' · ')} />
              <StatTile label={t.assessment.moratorium} value={`${rec.moratorium_months} ${t.common.months}`} sub={rec.moratorium ?? undefined} />
            </div>
          </div>
          <div className="lg:col-span-2">
            <p className="eyebrow mb-3">{t.assessment.howDecided}</p>
            <div className="card-base p-4 text-[13px] leading-relaxed text-ink-700">
              <p>{rec.decision_explanation}</p>
              {rec.class_probabilities && (
                <div className="mt-3 space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">{t.assessment.probabilities}</p>
                  {Object.entries(rec.class_probabilities)
                    .sort((a, b) => b[1] - a[1])
                    .map(([k, v]) => (
                      <div key={k} className="flex items-center gap-2 text-[12px]">
                        <span className="w-40 truncate text-ink-600" title={coreSchemeLabel(k as RecommendResponse['recommended_scheme'], lang)}>{coreSchemeLabel(k as RecommendResponse['recommended_scheme'], lang)}</span>
                        <div className="h-1.5 flex-1 rounded-full bg-ink-100">
                          <div className={`h-1.5 rounded-full ${k === rec.recommended_scheme ? 'bg-navy-600' : 'bg-ink-300'}`} style={{ width: `${Math.round(v * 100)}%` }} />
                        </div>
                        <span className="w-12 text-right font-mono text-ink-700">{(v * 100).toFixed(1)}%</span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Category-aware schemes */}
      <section id="schemes-for-you">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-semibold text-ink-900">{t.assessment.schemesForYou}</h3>
            <p className="text-sm text-ink-500">{t.assessment.schemesForYouSub}</p>
          </div>
          {rec.nodal_corporation && (
            <p className="inline-flex items-center gap-1.5 rounded-lg bg-navy-50 px-2.5 py-1.5 text-[12px] text-navy-800">
              <Landmark className="h-3.5 w-3.5" /> {t.assessment.nodalCorp}: <strong>{rec.nodal_corporation.short}</strong>
            </p>
          )}
        </div>
        {rec.related_schemes.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2">
            {rec.related_schemes.map((s, i) => (
              <SchemeCard key={s.id} scheme={s} compact defaultOpen={i === 0 && !eligible} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-ink-500">—</p>
        )}
        {rec.excluded_schemes?.length > 0 && (
          <p className="mt-3 text-[12px] text-ink-500">
            {t.assessment.excludedByIncome} {rec.excluded_schemes.map((e) => e.name).join(', ')}
          </p>
        )}
      </section>

      <div className="flex flex-col-reverse gap-3 border-t border-ink-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          <Button variant="outline" icon={<Pencil className="h-4 w-4" />} onClick={onEdit}>{t.assessment.editProject}</Button>
          <Button variant="ghost" icon={<MessageSquareText className="h-4 w-4" />} onClick={onAskAssistant}>{t.assessment.askAssistant}</Button>
        </div>
        {eligible ? (
          <Button onClick={onContinue} iconRight={<ArrowRight className="h-4 w-4" />}>{t.assessment.continueToLoan}</Button>
        ) : (
          onReport && <Button variant="secondary" onClick={onReport} iconRight={<ArrowRight className="h-4 w-4" />}>{t.assessment.continueToReport}</Button>
        )}
      </div>
    </div>
  )
}

function Cell({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="px-5 py-4">
      <p className="text-[11px] font-medium uppercase tracking-wide text-navy-300">{label}</p>
      <p className="mt-1 font-display text-lg font-semibold tabular text-white">{value}</p>
      {sub && <p className="text-[11px] text-navy-300">{sub}</p>}
    </div>
  )
}
