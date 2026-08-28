import React from 'react'
import { Download, RefreshCcw, Save, CheckCircle2, ShieldCheck, ShieldAlert, Printer } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Field } from '@/components/ui/Field'
import { LogoMark } from '@/components/layout/Logo'
import { useLanguage } from '@/i18n/LanguageContext'
import { formatINR, formatPercent, monthsToYearsMonths } from '@/utils/currency'
import { formatDateTime, shortRef } from '@/utils/format'
import { coreSchemeLabel, fundStatusTone } from '@/utils/schemes'
import type { AssessmentRecord } from '@/types'

export function ReportView({ record, onSave, onStartNew, saved, saving }: {
  record: AssessmentRecord
  onSave?: () => void
  onStartNew?: () => void
  saved?: boolean
  saving?: boolean
}) {
  const { dict: t, lang } = useLanguage()
  const { projectInfo, recommendation: rec, loanInput, emiResult, partners, selectedPartner, applicant } = record
  const eligible = rec && rec.recommended_scheme !== 'not_eligible'
  const others = (partners ?? []).filter((p) => p.eligible_for_disbursement && p.partner_id !== selectedPartner?.partner_id).slice(0, 3)
  const related = (rec?.related_schemes ?? []).slice(0, 3)
  const primary = (rec?.related_schemes ?? []).find((s) => s.core_scheme === rec?.recommended_scheme && s.agency_short === rec?.nodal_corporation?.short) ?? related[0]
  const docs = primary?.documents?.length ? primary.documents : ['Caste certificate', 'Income certificate', 'Aadhaar', 'Project report / quotations', 'Bank passbook']

  return (
    <div id="rinsetu-report" className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 print:hidden sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink-900">{t.assessment.reportTitle}</h2>
          <p className="text-sm text-ink-500">{t.assessment.reportSub}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onSave && (
            <Button variant="outline" size="sm" icon={saved ? <CheckCircle2 className="h-3.5 w-3.5 text-success-600" /> : <Save className="h-3.5 w-3.5" />} onClick={onSave} disabled={saved} loading={saving}>
              {saved ? t.assessment.savedToAccount : t.assessment.saveReport}
            </Button>
          )}
          <Button variant="outline" size="sm" icon={<Printer className="h-3.5 w-3.5" />} onClick={() => window.print()}>{t.assessment.downloadPdf}</Button>
          {onStartNew && <Button size="sm" icon={<RefreshCcw className="h-3.5 w-3.5" />} onClick={onStartNew}>{t.assessment.startNew}</Button>}
        </div>
      </div>

      {/* Document */}
      <article className="card-base overflow-hidden print:border-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-ink-200 bg-ink-50/60 px-6 py-5 print:bg-white">
          <div className="flex items-center gap-3">
            <LogoMark className="h-10 w-10" />
            <div>
              <p className="font-display text-lg font-semibold leading-tight text-ink-900">RinSetu · {t.assessment.reportTitle}</p>
              <p className="text-[12px] text-ink-500">SIH26092 · Ministry of Social Justice & Empowerment · Channel Finance</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-[12px]">
            <dt className="text-ink-500">{t.assessment.reportRef}</dt><dd className="font-mono font-medium text-ink-900">{shortRef(record.id)}</dd>
            <dt className="text-ink-500">{t.assessment.reportDate}</dt><dd className="font-medium text-ink-900">{formatDateTime(record.updatedAt ?? record.createdAt, lang)}</dd>
          </dl>
        </header>

        <div className="grid gap-x-8 gap-y-6 px-6 py-6 md:grid-cols-2">
          {/* Applicant */}
          <Section title={t.assessment.applicantSummary}>
            <dl>
              <Field label={lang === 'hi' ? 'नाम' : 'Name'} value={applicant?.name ?? '—'} />
              <Field
                label={t.dashboard.category}
                value={
                  applicant?.category ? (
                    <span className="inline-flex items-center gap-1.5">
                      {applicant.category} · {t.categories[applicant.category]}
                      <Badge tone={applicant.category_verified ? 'success' : 'warning'} size="xs">
                        {applicant.category_verified ? <ShieldCheck className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
                        {applicant.category_verified ? t.common.verified : t.common.selfDeclared}
                      </Badge>
                    </span>
                  ) : '—'
                }
              />
              <Field label={t.dashboard.aadhaar} value={applicant?.aadhaar_verified ? `${applicant.aadhaar_masked} · ${t.common.verified}` : t.common.unverified} mono={!!applicant?.aadhaar_verified} />
            </dl>
          </Section>

          {/* Project */}
          <Section title={t.assessment.projectSummary}>
            <dl>
              <Field label={t.assessment.projectType} value={projectInfo ? t.assessment.projectTypes[projectInfo.project_type] : '—'} />
              <Field label={t.assessment.estimatedCost} value={formatINR(projectInfo?.estimated_cost)} />
              <Field label={t.assessment.annualIncome} value={formatINR(projectInfo?.annual_income)} />
              <Field label={t.assessment.educationStatus} value={projectInfo ? t.assessment.educationStatuses[projectInfo.education_status] : '—'} />
            </dl>
          </Section>

          {/* Recommendation */}
          <Section title={t.assessment.recommendationSummary} full>
            {rec ? (
              <div className="rounded-xl border border-navy-200 bg-navy-50/60 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-xl font-semibold text-navy-900">{coreSchemeLabel(rec.recommended_scheme, lang)}</p>
                  <Badge tone={eligible ? 'success' : 'danger'}>{eligible ? t.common.recommended : t.common.notEligible}</Badge>
                  <Badge tone="outline">{rec.decision_source === 'model' ? `${t.assessment.decidedByModel} · ${(rec.confidence_score * 100).toFixed(1)}%` : t.assessment.decidedByRule}</Badge>
                </div>
                {rec.official_name && <p className="mt-0.5 text-[12.5px] text-navy-700">{rec.official_name}</p>}
                <p className="mt-2 text-[13px] leading-relaxed text-ink-700">{rec.reasoning}</p>
                {eligible && (
                  <dl className="mt-3 grid grid-cols-2 gap-x-6 sm:grid-cols-4">
                    <Field label={t.assessment.interestRate} value={rec.interest_rate} />
                    <Field label={t.assessment.eligibleLoan} value={formatINR(rec.eligible_loan_amount)} />
                    <Field label={t.assessment.moratorium} value={rec.moratorium} />
                    <Field label={t.assessment.tenureMax} value={monthsToYearsMonths(rec.tenure_max_months, lang)} />
                  </dl>
                )}
              </div>
            ) : <p className="text-sm text-ink-500">—</p>}
          </Section>

          {/* Loan plan */}
          <Section title={t.assessment.loanSummary}>
            {emiResult ? (
              <dl>
                <Field label={t.assessment.principal} value={formatINR(emiResult.principal)} />
                <Field label={t.assessment.rate} value={`${formatPercent(emiResult.annual_rate_percent)} ${t.common.perAnnum}`} />
                <Field label={t.assessment.tenure} value={`${emiResult.tenure_months} ${t.common.months} (${monthsToYearsMonths(emiResult.tenure_months, lang)})`} />
                <Field label={t.assessment.moratorium} value={`${emiResult.moratorium_months} ${t.common.months} · ${formatINR(emiResult.moratorium_interest)}`} />
                <Field label={t.assessment.monthlyEmi} value={formatINR(emiResult.monthly_emi, true)} emphasize />
                <Field label={t.assessment.totalInterest} value={formatINR(emiResult.total_interest)} />
                <Field label={t.assessment.totalRepayment} value={formatINR(emiResult.total_payment)} />
              </dl>
            ) : <p className="text-sm text-ink-500">—</p>}
          </Section>

          {/* Partner */}
          <Section title={t.assessment.partnerSummary}>
            {selectedPartner ? (
              <div className="rounded-xl border border-ink-200 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-[15px] font-semibold text-ink-900">{selectedPartner.name}</p>
                    <p className="text-[12.5px] text-ink-500">{selectedPartner.category} · {selectedPartner.address}</p>
                  </div>
                  <Badge tone={fundStatusTone(selectedPartner.fund_utilization_status)}>{selectedPartner.status_label}</Badge>
                </div>
                <dl className="mt-2 grid grid-cols-3 gap-x-4 text-[12.5px]">
                  <div><dt className="text-ink-500">{lang === 'hi' ? 'दूरी' : 'Distance'}</dt><dd className="font-medium tabular">{selectedPartner.distance_km.toFixed(1)} {t.common.km}</dd></div>
                  <div><dt className="text-ink-500">{t.assessment.npa}</dt><dd className="font-medium tabular">{selectedPartner.npa_percent}%</dd></div>
                  <div><dt className="text-ink-500">{t.assessment.utilisation}</dt><dd className="font-medium tabular">{selectedPartner.fund_utilisation_percent}%</dd></div>
                </dl>
              </div>
            ) : (
              <p className="text-sm text-ink-500">{t.assessment.noPartnerSelected}</p>
            )}
            {others.length > 0 && (
              <div className="mt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">{t.assessment.otherPartners}</p>
                <ul className="mt-1 space-y-1 text-[12.5px] text-ink-700">
                  {others.map((p) => (
                    <li key={p.partner_id} className="flex justify-between gap-2"><span>#{p.rank} {p.name}</span><span className="tabular text-ink-500">{p.distance_km.toFixed(1)} {t.common.km}</span></li>
                  ))}
                </ul>
              </div>
            )}
          </Section>

          {/* Additional schemes */}
          {related.length > 0 && (
            <Section title={t.assessment.suggestedSchemes} full>
              <ul className="grid gap-2 sm:grid-cols-3">
                {related.map((s) => (
                  <li key={s.id} className="rounded-lg border border-ink-200 p-3 text-[12.5px]">
                    <p className="font-semibold text-ink-900">{s.name}</p>
                    <p className="text-ink-500">{s.agency_short}{s.max_amount_display ? ` · ${s.max_amount_display}` : ''}</p>
                    {s.rate_note && <p className="mt-1 text-ink-700">{s.rate_note}</p>}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {/* Documents + next steps */}
          <Section title={t.assessment.documentsTitle}>
            <ul className="list-disc space-y-1 pl-5 text-[13px] text-ink-700">
              {docs.map((d) => <li key={d}>{d}</li>)}
            </ul>
          </Section>
          <Section title={t.assessment.nextSteps}>
            <ol className="list-decimal space-y-1 pl-5 text-[13px] text-ink-700">
              {t.assessment.nextStepsList.map((s) => <li key={s}>{s}</li>)}
            </ol>
          </Section>
        </div>

        <footer className="border-t border-ink-200 bg-ink-50/60 px-6 py-4 text-[11.5px] leading-relaxed text-ink-500 print:bg-white">
          <p className="font-semibold text-ink-700">{t.assessment.conditionsTitle}</p>
          <p className="mt-1">{t.assessment.conditions}</p>
        </footer>
      </article>

      <div className="hidden print:block">
        <p className="text-center text-[10px] text-ink-400">Generated by RinSetu · {shortRef(record.id)} · {new Date().toLocaleString()}</p>
      </div>
      <div className="flex justify-end print:hidden">
        <Button variant="outline" size="sm" icon={<Download className="h-3.5 w-3.5" />} onClick={() => window.print()}>{t.assessment.downloadPdf}</Button>
      </div>
    </div>
  )
}

function Section({ title, children, full = false }: { title: string; children: React.ReactNode; full?: boolean }) {
  return (
    <section className={full ? 'md:col-span-2' : ''}>
      <h3 className="eyebrow mb-2">{title}</h3>
      {children}
    </section>
  )
}
