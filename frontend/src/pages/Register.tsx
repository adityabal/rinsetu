import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, ShieldCheck, UserRound } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useLanguage } from '@/i18n/LanguageContext'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/ErrorState'
import { AadhaarVerification, VerificationResult } from '@/components/auth/AadhaarVerification'
import { DemoIdentities } from '@/components/auth/DemoIdentities'
import { LogoMark } from '@/components/layout/Logo'
import type { ApiError } from '@/api/client'
import type { Category, DemoIdentity, Gender } from '@/types'

type Stage = 'details' | 'aadhaar'

export default function Register() {
  const { register } = useAuth()
  const { dict: t } = useLanguage()
  const navigate = useNavigate()

  const [stage, setStage] = useState<Stage>('details')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [gender, setGender] = useState<Gender | ''>('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [aadhaarPrefill, setAadhaarPrefill] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [apiError, setApiError] = useState<ApiError | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function pickIdentity(id: DemoIdentity) {
    setName(id.name)
    setPhone(id.mobile)
    setGender((id.gender as Gender) || '')
    setEmail(`${id.name.toLowerCase().replace(/\s+/g, '.')}@example.com`)
    setPassword('demo1234')
    setConfirm('demo1234')
    setAadhaarPrefill(id.aadhaar_number)
  }

  function continueToAadhaar(e: React.FormEvent) {
    e.preventDefault()
    setFormError(null)
    if (!name.trim() || !phone.trim() || !password) return setFormError(t.auth.fillAll)
    if (!/^[6-9]\d{9}$/.test(phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, ''))) return setFormError(t.auth.mobileHint)
    if (password.length < 6) return setFormError('Password must be at least 6 characters.')
    if (password !== confirm) return setFormError(t.auth.passwordMismatch)
    setStage('aadhaar')
  }

  async function finish(result?: VerificationResult, skipped = false) {
    setSubmitting(true)
    setApiError(null)
    try {
      await register({
        name: name.trim(),
        phone,
        password,
        email: email.trim() || undefined,
        gender: gender || undefined,
        aadhaar_txn_id: skipped ? undefined : result?.txnId,
        category_declared: (result?.declaredCategory as Category) || undefined,
      })
      navigate('/dashboard')
    } catch (e) {
      setApiError(e as ApiError)
      if (skipped) setStage('details')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-12">
        {/* Left: context */}
        <aside className="lg:col-span-4">
          <LogoMark className="h-10 w-10" />
          <h1 className="mt-4 font-display text-3xl font-semibold text-ink-900">{t.auth.registerTitle}</h1>
          <p className="mt-2 text-sm text-ink-600">{t.auth.registerSub}</p>
          <ol className="mt-6 space-y-3">
            {[t.auth.stepDetails, t.auth.stepAadhaar, t.auth.stepOtp, t.auth.stepCategory].map((s, i) => {
              const done = stage === 'aadhaar' && i === 0
              const active = (stage === 'details' && i === 0) || (stage === 'aadhaar' && i > 0)
              return (
                <li key={s} className="flex items-center gap-3 text-sm">
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold ${done ? 'bg-navy-700 text-white' : active ? 'bg-white text-navy-800 ring-2 ring-navy-300' : 'bg-ink-100 text-ink-400'}`}>{i + 1}</span>
                  <span className={active || done ? 'text-ink-900' : 'text-ink-400'}>{s}</span>
                </li>
              )
            })}
          </ol>
          <div className="mt-8 rounded-xl border border-navy-100 bg-navy-50 p-4 text-[12.5px] leading-relaxed text-navy-900">
            <p className="flex items-center gap-1.5 font-semibold"><ShieldCheck className="h-4 w-4" /> {t.auth.stepAadhaar} + DigiLocker</p>
            <p className="mt-1 text-navy-800/90">{t.landing.services[3].desc}</p>
          </div>
          <p className="mt-6 text-sm text-ink-500">
            {t.auth.haveAccount} <Link to="/login" className="font-medium text-navy-700 hover:underline">{t.auth.loginBtn}</Link>
          </p>
        </aside>

        {/* Right: form */}
        <div className="lg:col-span-8">
          <div className="card-base p-6 sm:p-8">
            {stage === 'details' && (
              <form onSubmit={continueToAadhaar} className="space-y-5" noValidate>
                <DemoIdentities onPick={pickIdentity} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label={t.auth.fullName} name="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
                  <Select label={t.auth.gender} name="gender" value={gender} onChange={(e) => setGender(e.target.value as Gender)} placeholder="—" options={(['F', 'M', 'O'] as Gender[]).map((g) => ({ value: g, label: t.auth.genderOptions[g] }))} />
                  <Input label={t.auth.mobile} name="phone" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d+ ]/g, ''))} inputMode="tel" hint={t.auth.mobileHint} autoComplete="tel" required />
                  <Input label={t.auth.email} name="email" type="email" optionalLabel={t.common.optional} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
                  <Input label={t.auth.password} name="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
                  <Input label={t.auth.confirmPassword} name="confirm" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
                </div>
                {formError && <p className="text-sm font-medium text-danger-600">{formError}</p>}
                {apiError && <ErrorState error={apiError} compact />}
                <div className="flex justify-end border-t border-ink-100 pt-4">
                  <Button type="submit" iconRight={<ArrowRight className="h-4 w-4" />}>{t.common.continue}</Button>
                </div>
              </form>
            )}

            {stage === 'aadhaar' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3 rounded-lg bg-ink-50 px-3.5 py-2.5 text-[13px]">
                  <span className="inline-flex items-center gap-2 text-ink-800"><UserRound className="h-4 w-4 text-ink-500" /> {name} · {phone}</span>
                  <Button variant="link" size="sm" onClick={() => setStage('details')}>{t.common.edit}</Button>
                </div>
                {apiError && (
                  <div className="space-y-2">
                    <ErrorState error={apiError} compact />
                    {apiError.status === 409 && (
                      <Link to="/login" className="inline-block text-sm font-medium text-navy-700 hover:underline">{t.auth.loginBtn} →</Link>
                    )}
                  </div>
                )}
                <AadhaarVerification
                  nameHint={name}
                  mobileHint={phone}
                  genderHint={gender || undefined}
                  initialAadhaar={aadhaarPrefill}
                  onVerified={(res) => finish(res)}
                  onSkip={() => finish(undefined, true)}
                />
                {submitting && <p className="text-sm text-ink-500">{t.common.loading}</p>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
