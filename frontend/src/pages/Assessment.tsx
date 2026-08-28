import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ShieldCheck, ShieldAlert, User, Briefcase, Landmark, Calculator, MapPin } from 'lucide-react'
import { Stepper } from '@/components/ui/Stepper'
import { Badge } from '@/components/ui/Badge'
import { ProjectForm } from '@/components/assessment/ProjectForm'
import { RecommendationView } from '@/components/assessment/RecommendationView'
import { EmiCalculator } from '@/components/assessment/EmiCalculator'
import { PartnerDiscovery } from '@/components/assessment/PartnerDiscovery'
import { ReportView } from '@/components/assessment/ReportView'
import { useAssessment } from '@/context/AssessmentContext'
import { useAuth } from '@/context/AuthContext'
import { useChat } from '@/components/chat/ChatAssistant'
import { useLanguage } from '@/i18n/LanguageContext'
import { formatINR, formatINRShort } from '@/utils/currency'
import { coreSchemeLabel } from '@/utils/schemes'

export default function Assessment() {
  const { current, setProjectInfo, setLoan, setPartners, completeAndSave, resetCurrent } = useAssessment()
  const { user } = useAuth()
  const { setOpen } = useChat()
  const { dict: t, lang } = useLanguage()
  const navigate = useNavigate()

  const [activeStep, setActiveStep] = useState(() => {
    if (current.status === 'completed') return 4
    if (current.partners) return 4
    if (current.emiResult) return 3
    if (current.recommendation && current.recommendation.recommended_scheme !== 'not_eligible') return 2
    if (current.recommendation) return 1
    return 0
  })
  const [saved, setSaved] = useState(current.status === 'completed')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const steps = t.assessment.steps.map((label) => ({ label }))
  const rec = current.recommendation
  const eligible = !!rec && rec.recommended_scheme !== 'not_eligible'

  function goToStep(i: number) {
    // Loan and partner steps only exist for an eligible recommendation.
    if (!eligible && (i === 2 || i === 3)) return setActiveStep(rec ? 1 : 0)
    if (i >= 1 && !rec) return setActiveStep(0)
    setActiveStep(i)
  }

  async function save() {
    setSaving(true)
    setSaveError(null)
    try {
      await completeAndSave()
      setSaved(true)
    } catch (e) {
      setSaveError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-5 flex items-center justify-between print:hidden">
        <button onClick={() => navigate('/dashboard')} className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-900">
          <ArrowLeft className="h-4 w-4" /> {t.assessment.backToDashboard}
        </button>
        <p className="text-xs text-ink-500">
          {t.common.step} {activeStep + 1} {t.common.of} {steps.length}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Summary rail */}
        <aside className="print:hidden lg:col-span-3">
          <div className="card-base sticky top-[7.25rem] p-5">
            <p className="eyebrow mb-3">{t.assessment.summaryTitle}</p>
            <ul className="space-y-3 text-[13px]">
              <RailItem icon={<User className="h-3.5 w-3.5" />} label={t.assessment.applicant} done={!!user}>
                {user ? (
                  <span className="flex flex-wrap items-center gap-1.5">
                    {user.name}
                    {user.category && (
                      <Badge tone={user.category_verified ? 'success' : 'warning'} size="xs">
                        {user.category_verified ? <ShieldCheck className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
                        {user.category}
                      </Badge>
                    )}
                  </span>
                ) : '—'}
              </RailItem>
              <RailItem icon={<Briefcase className="h-3.5 w-3.5" />} label={t.assessment.project} done={!!current.projectInfo}>
                {current.projectInfo
                  ? `${t.assessment.projectTypes[current.projectInfo.project_type]} · ${formatINRShort(current.projectInfo.estimated_cost)}`
                  : t.assessment.summaryEmpty}
              </RailItem>
              <RailItem icon={<Landmark className="h-3.5 w-3.5" />} label={t.assessment.scheme} done={!!rec}>
                {rec ? `${coreSchemeLabel(rec.recommended_scheme, lang)}${rec.decision_source === 'model' ? ` · ${(rec.confidence_score * 100).toFixed(1)}%` : ''}` : '—'}
              </RailItem>
              <RailItem icon={<Calculator className="h-3.5 w-3.5" />} label={t.assessment.loan} done={!!current.emiResult}>
                {current.emiResult ? `${formatINR(current.emiResult.monthly_emi)} / ${t.common.month} · ${current.emiResult.tenure_months} ${t.common.months}` : '—'}
              </RailItem>
              <RailItem icon={<MapPin className="h-3.5 w-3.5" />} label={t.assessment.partner} done={!!current.selectedPartner}>
                {current.selectedPartner ? current.selectedPartner.name : current.partners ? `${current.partners.length} ${lang === 'hi' ? 'मिले' : 'found'}` : '—'}
              </RailItem>
            </ul>
          </div>
        </aside>

        {/* Main step content */}
        <div className="lg:col-span-9">
          <div className="card-base p-5 sm:p-8">
            <div className="mb-8 print:hidden">
              <Stepper steps={steps} activeStep={activeStep} onStepClick={goToStep} />
            </div>

            {activeStep === 0 && (
              <ProjectForm
                defaultValues={current.projectInfo}
                onSuccess={(request, response) => {
                  setProjectInfo(request, response)
                  setSaved(false)
                  setActiveStep(1)
                }}
              />
            )}

            {activeStep === 1 && rec && (
              <RecommendationView
                recommendation={rec}
                onContinue={() => setActiveStep(2)}
                onEdit={() => setActiveStep(0)}
                onAskAssistant={() => setOpen(true)}
                onReport={() => setActiveStep(4)}
              />
            )}

            {(activeStep === 2 || activeStep === 3) && !eligible && (
              <p className="text-sm text-ink-500">{t.assessment.notEligibleSub}</p>
            )}

            {activeStep === 2 && rec && rec.recommended_scheme !== 'not_eligible' && (
              <EmiCalculator
                recommendation={rec}
                defaultValues={current.loanInput}
                onSuccess={(request, response) => {
                  setLoan(request, response)
                  setActiveStep(3)
                }}
              />
            )}

            {activeStep === 3 && rec && rec.recommended_scheme !== 'not_eligible' && (
              <PartnerDiscovery
                scheme={rec.recommended_scheme}
                initial={{ partners: current.partners, location: current.searchLocation, selected: current.selectedPartner }}
                onContinue={(partners, location, selected) => {
                  setPartners(partners, location, selected)
                  setActiveStep(4)
                }}
              />
            )}

            {activeStep === 4 && (
              <>
                {saveError && <p className="mb-4 rounded-lg border border-danger-100 bg-danger-50 px-3 py-2 text-sm text-danger-700">{saveError}</p>}
                <ReportView
                  record={{ ...current, applicant: current.applicant ?? (user ? { name: user.name, category: user.category, category_verified: user.category_verified, aadhaar_masked: user.aadhaar_masked, aadhaar_verified: user.aadhaar_verified } : undefined) }}
                  saved={saved}
                  saving={saving}
                  onSave={save}
                  onStartNew={async () => {
                    if (!saved) await save()
                    resetCurrent()
                    setSaved(false)
                    setActiveStep(0)
                  }}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function RailItem({ icon, label, done, children }: { icon: React.ReactNode; label: string; done: boolean; children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5">
      <span className={`mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md ${done ? 'bg-navy-700 text-white' : 'bg-ink-100 text-ink-400'}`}>{icon}</span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">{label}</p>
        <div className={`mt-0.5 break-words ${done ? 'text-ink-800' : 'text-ink-400'}`}>{children}</div>
      </div>
    </li>
  )
}
