import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ShieldCheck, ShieldAlert, UserRound, FileBadge2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useLanguage } from '@/i18n/LanguageContext'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { ErrorState } from '@/components/ui/ErrorState'
import { AadhaarVerification } from '@/components/auth/AadhaarVerification'
import { DemoIdentities } from '@/components/auth/DemoIdentities'
import { formatDate, formatDateTime } from '@/utils/format'
import type { ApiError } from '@/api/client'
import type { Category } from '@/types'

export default function Profile() {
  const { user, linkAadhaar, declareCategory } = useAuth()
  const { dict: t, lang } = useLanguage()
  const navigate = useNavigate()
  const [error, setError] = useState<ApiError | null>(null)
  const [prefill, setPrefill] = useState('')
  const [busy, setBusy] = useState(false)
  if (!user) return null

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <button onClick={() => navigate('/dashboard')} className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-900">
        <ArrowLeft className="h-4 w-4" /> {t.assessment.backToDashboard}
      </button>
      <h1 className="font-display text-3xl font-semibold text-ink-900">{t.dashboard.profile}</h1>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <section className="card-base p-6 lg:col-span-5">
          <div className="flex items-center gap-2"><UserRound className="h-4 w-4 text-navy-700" /><h2 className="font-display text-lg font-semibold text-ink-900">{t.assessment.applicant}</h2></div>
          <dl className="mt-3">
            <Field label={t.auth.fullName} value={user.name} />
            <Field label={t.auth.mobile} value={user.phone} mono />
            <Field label={t.auth.email} value={user.email ?? '—'} />
            <Field label={t.auth.gender} value={user.gender ? (t.auth.genderOptions as Record<string, string>)[user.gender] ?? user.gender : '—'} />
            <Field label="DOB" value={user.dob ?? '—'} />
            <Field label={lang === 'hi' ? 'ज़िला / राज्य' : 'District / State'} value={[user.district, user.state].filter(Boolean).join(', ') || '—'} />
            <Field label={t.dashboard.memberSince} value={formatDate(user.created_at, lang)} />
          </dl>

          <div className="mt-5 rounded-xl border border-ink-200 p-4">
            <div className="flex items-center gap-2"><FileBadge2 className="h-4 w-4 text-navy-700" /><p className="text-[13px] font-semibold text-ink-900">{t.dashboard.identity}</p></div>
            <dl className="mt-2">
              <Field label={t.dashboard.aadhaar} value={
                <Badge tone={user.aadhaar_verified ? 'success' : 'warning'}>
                  {user.aadhaar_verified ? <ShieldCheck className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
                  {user.aadhaar_verified ? `${user.aadhaar_masked} · ${t.common.verified}` : t.common.unverified}
                </Badge>
              } />
              {user.aadhaar_verified_at && <Field label={t.common.verified} value={formatDateTime(user.aadhaar_verified_at, lang)} />}
              <Field label={t.dashboard.category} value={
                user.category ? (
                  <Badge tone={user.category_verified ? 'success' : 'warning'}>
                    {user.category} · {user.category_verified ? t.common.verified : t.common.selfDeclared}
                  </Badge>
                ) : '—'
              } />
              {user.category_certificate_no && <Field label={t.auth.certificateNo} value={user.category_certificate_no} mono />}
              {user.category_issuer && <Field label={t.auth.issuedBy} value={user.category_issuer} />}
              {user.category_issue_date && <Field label={t.auth.issuedOn} value={user.category_issue_date} />}
            </dl>
            {!user.category_verified && (
              <div className="mt-3">
                <p className="mb-2 text-[12px] text-ink-500">{t.auth.categoryDeclared}</p>
                <div className="flex flex-wrap gap-2">
                  {(['SC', 'ST', 'OBC', 'GEN'] as Category[]).map((c) => (
                    <Button key={c} size="xs" variant={user.category === c ? 'primary' : 'outline'} loading={busy && user.category !== c} onClick={async () => {
                      setBusy(true); setError(null)
                      try { await declareCategory(c) } catch (e) { setError(e as ApiError) } finally { setBusy(false) }
                    }}>{c}</Button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="card-base p-6 lg:col-span-7">
          {user.aadhaar_verified ? (
            <div>
              <h2 className="font-display text-lg font-semibold text-ink-900">{t.auth.kycTitle}</h2>
              <p className="mt-1 text-sm text-ink-600">{t.auth.kycSub}</p>
              <p className="mt-4 rounded-lg bg-success-50 px-3 py-2 text-[13px] text-success-700">
                <ShieldCheck className="mr-1 inline h-4 w-4" /> {user.aadhaar_masked} · {formatDateTime(user.aadhaar_verified_at, lang)}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-ink-900">{t.auth.linkAadhaarTitle}</h2>
                <p className="mt-1 text-sm text-ink-600">{t.auth.linkAadhaarSub}</p>
              </div>
              <DemoIdentities compact onPick={(id) => setPrefill(id.aadhaar_number)} />
              {error && <ErrorState error={error} compact />}
              <AadhaarVerification
                nameHint={user.name}
                mobileHint={user.phone}
                genderHint={user.gender ?? undefined}
                initialAadhaar={prefill}
                compact
                onVerified={async (res) => {
                  setError(null)
                  try {
                    await linkAadhaar(res.txnId, res.declaredCategory)
                  } catch (e) {
                    setError(e as ApiError)
                  }
                }}
              />
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
