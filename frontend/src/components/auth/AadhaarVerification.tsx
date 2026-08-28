import React, { useEffect, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { CheckCircle2, Fingerprint, KeyRound, ShieldCheck, ShieldQuestion, FileBadge2, Info, Smartphone } from 'lucide-react'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { ErrorState } from '@/components/ui/ErrorState'
import { Field } from '@/components/ui/Field'
import { fetchCategory, sendOtp, verifyOtp } from '@/api/aadhaar'
import type { ApiError } from '@/api/client'
import { useLanguage } from '@/i18n/LanguageContext'
import { checkAadhaar, formatAadhaar } from '@/utils/aadhaar'
import type { Category, CategoryCertificate, OtpSendResponse, OtpVerifyResponse } from '@/types'

export type VerificationResult = {
  txnId: string
  kyc: OtpVerifyResponse
  certificate: CategoryCertificate
  declaredCategory?: Category
}

export function AadhaarVerification({ nameHint, mobileHint, genderHint, initialAadhaar = '', onVerified, onSkip, compact = false }: {
  nameHint?: string
  mobileHint?: string
  genderHint?: string
  initialAadhaar?: string
  onVerified: (result: VerificationResult) => void
  onSkip?: () => void
  compact?: boolean
}) {
  const { dict: t, fmt } = useLanguage()
  const [aadhaar, setAadhaar] = useState(formatAadhaar(initialAadhaar))
  const [otp, setOtp] = useState('')
  const [sent, setSent] = useState<OtpSendResponse | null>(null)
  const [kyc, setKyc] = useState<OtpVerifyResponse | null>(null)
  const [declared, setDeclared] = useState<Category | ''>('')

  useEffect(() => {
    if (initialAadhaar) {
      setAadhaar(formatAadhaar(initialAadhaar))
      setSent(null)
      setKyc(null)
      setOtp('')
    }
  }, [initialAadhaar])

  const check = checkAadhaar(aadhaar)
  const checksumMsg = !check.valid && aadhaar.replace(/\s/g, '').length === 12 ? t.auth.aadhaarInvalid : undefined

  const send = useMutation({
    mutationFn: () => sendOtp({ aadhaar_number: aadhaar, mobile: mobileHint, name: nameHint, gender: genderHint }),
    onSuccess: (res) => {
      setSent(res)
      setOtp('')
      setKyc(null)
    },
  })
  const verify = useMutation({
    mutationFn: () => verifyOtp(sent!.txn_id, otp),
    onSuccess: (res) => setKyc(res),
  })
  const certificate = useQuery({
    queryKey: ['certificate', kyc?.txn_id],
    queryFn: () => fetchCategory(kyc!.txn_id),
    enabled: !!kyc,
    retry: 0,
  })

  const cert = certificate.data
  const canFinish = !!kyc && !!cert && (cert.found || !!declared)

  return (
    <div className="space-y-5">
      {/* Step A: number */}
      <div className={`rounded-xl border p-4 ${kyc ? 'border-success-100 bg-success-50/40' : 'border-ink-200'}`}>
        <div className="flex items-center gap-2">
          <Fingerprint className="h-4 w-4 text-navy-700" />
          <p className="text-[13px] font-semibold text-ink-900">{t.auth.aadhaarNumber}</p>
          {check.valid && <Badge tone="success" size="xs"><CheckCircle2 className="h-3 w-3" /> {t.auth.aadhaarValid}</Badge>}
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-start">
          <div className="flex-1">
            <Input
              value={aadhaar}
              onChange={(e) => {
                setAadhaar(formatAadhaar(e.target.value))
                setSent(null)
                setKyc(null)
              }}
              inputMode="numeric"
              placeholder="XXXX XXXX XXXX"
              className="font-mono tracking-[0.2em]"
              maxLength={14}
              error={checksumMsg}
              hint={compact ? undefined : t.auth.aadhaarHint}
              disabled={!!kyc}
              aria-label={t.auth.aadhaarNumber}
            />
          </div>
          {!kyc && (
            <Button onClick={() => send.mutate()} disabled={!check.valid} loading={send.isPending} icon={<Smartphone className="h-4 w-4" />}>
              {sent ? t.auth.resendOtp : t.auth.sendOtp}
            </Button>
          )}
        </div>
        {send.isError && <div className="mt-3"><ErrorState error={send.error as ApiError} compact /></div>}
      </div>

      {/* Step B: OTP */}
      {sent && !kyc && (
        <div className="rounded-xl border border-navy-200 bg-navy-50/50 p-4 animate-fade-up">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-navy-700" />
            <p className="text-[13px] font-semibold text-ink-900">{t.auth.enterOtp}</p>
          </div>
          <p className="mt-1.5 text-[12.5px] text-ink-600">{fmt(t.auth.otpSentTo, { mobile: sent.otp_sent_to })}</p>
          {sent.mobile_matches_aadhaar === false && (
            <p className="mt-1.5 flex items-start gap-1.5 rounded-md bg-warning-50 px-2.5 py-1.5 text-[12px] text-warning-700">
              <Info className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" /> {fmt(t.auth.otpMismatch, { mobile: sent.otp_sent_to })}
            </p>
          )}
          {sent.mobile_matches_aadhaar === true && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-success-700"><CheckCircle2 className="h-3.5 w-3.5" /> {t.auth.otpMatch}</p>
          )}
          {sent.demo_otp && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-saffron-200 bg-saffron-50 px-3 py-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-saffron-700">{t.auth.demoOtp}</span>
              <span className="font-mono text-base font-semibold tracking-[0.25em] text-saffron-800">{sent.demo_otp}</span>
              <button type="button" className="text-[11px] text-saffron-700 underline" onClick={() => setOtp(sent.demo_otp!)}>{t.auth.useIdentity}</button>
            </div>
          )}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Input value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" placeholder="••••••" className="font-mono tracking-[0.35em]" maxLength={6} aria-label={t.auth.enterOtp} />
            <Button onClick={() => verify.mutate()} disabled={otp.length !== 6} loading={verify.isPending} icon={<ShieldCheck className="h-4 w-4" />}>
              {t.auth.verifyOtp}
            </Button>
          </div>
          {sent.demo_otp && <p className="mt-2 text-[11.5px] text-ink-500">{t.auth.demoOtpHint}</p>}
          {verify.isError && <div className="mt-3"><ErrorState error={verify.error as ApiError} compact /></div>}
        </div>
      )}

      {/* Step C: KYC + category */}
      {kyc && (
        <div className="space-y-4 animate-fade-up">
          <div className="rounded-xl border border-success-100 bg-success-50/50 p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-success-600" />
              <p className="text-[13px] font-semibold text-ink-900">{t.auth.kycTitle}</p>
              <Badge tone="outline" size="xs">{t.common.sandbox}</Badge>
            </div>
            <dl className="mt-2 grid gap-x-6 sm:grid-cols-2">
              <Field label={t.auth.aadhaarNumber} value={kyc.aadhaar_masked} mono />
              <Field label={t.auth.fullName} value={kyc.name ?? '—'} />
              <Field label={t.auth.gender} value={kyc.gender ? (t.auth.genderOptions as Record<string, string>)[kyc.gender] ?? kyc.gender : '—'} />
              <Field label="DOB" value={kyc.dob ?? '—'} />
              <Field label={kyc.district ? 'District / State' : 'State'} value={[kyc.district, kyc.state].filter(Boolean).join(', ') || '—'} />
            </dl>
          </div>

          <div className="rounded-xl border border-ink-200 p-4">
            <div className="flex items-center gap-2">
              <FileBadge2 className="h-4 w-4 text-navy-700" />
              <p className="text-[13px] font-semibold text-ink-900">{t.auth.categoryTitle}</p>
            </div>
            {certificate.isLoading && <p className="mt-2 text-[13px] text-ink-500">{t.auth.categoryFetching}</p>}
            {certificate.isError && <div className="mt-2"><ErrorState error={certificate.error as ApiError} compact onRetry={() => certificate.refetch()} /></div>}
            {cert && cert.found && (
              <div className="mt-2">
                <p className="flex items-center gap-1.5 text-[13px] text-success-700"><CheckCircle2 className="h-4 w-4" /> {t.auth.categoryFound}</p>
                <dl className="mt-2 grid gap-x-6 sm:grid-cols-2">
                  <Field label={t.auth.categoryLabel} value={<span className="font-semibold text-navy-800">{cert.category} · {t.auth.categoryOptions[cert.category!]}</span>} />
                  <Field label={t.auth.certificateNo} value={cert.certificate_number} mono />
                  <Field label={t.auth.issuedBy} value={cert.issuing_authority} />
                  <Field label={t.auth.issuedOn} value={cert.issue_date} />
                  <Field label={t.auth.portal} value={cert.portal} />
                </dl>
              </div>
            )}
            {cert && !cert.found && (
              <div className="mt-2">
                <p className="flex items-start gap-1.5 text-[13px] text-warning-700"><ShieldQuestion className="mt-0.5 h-4 w-4 flex-shrink-0" /> {t.auth.categoryNotFound}</p>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(Object.keys(t.auth.categoryOptions) as Category[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setDeclared(c)}
                      className={`rounded-lg border px-3 py-2 text-left text-[12.5px] transition-colors ${declared === c ? 'border-navy-600 bg-navy-50 text-navy-900' : 'border-ink-200 hover:border-ink-300'}`}
                    >
                      <span className="block font-semibold">{c}</span>
                      <span className="block text-ink-500">{t.auth.categoryOptions[c].replace(/\s*\(.*\)$/, '')}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <Button disabled={!canFinish} onClick={() => onVerified({ txnId: kyc.txn_id, kyc, certificate: cert!, declaredCategory: declared || undefined })} iconRight={<CheckCircle2 className="h-4 w-4" />}>
              {t.common.continue}
            </Button>
          </div>
        </div>
      )}

      {onSkip && !kyc && (
        <div className="flex items-center justify-between gap-3 border-t border-ink-100 pt-3">
          <p className="text-[12px] text-ink-500">{t.auth.skipAadhaarHint}</p>
          <Button variant="link" size="sm" onClick={onSkip}>{t.auth.skipAadhaar}</Button>
        </div>
      )}

      <p className="flex items-start gap-1.5 text-[11.5px] leading-relaxed text-ink-500"><Info className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" /> {t.auth.sandboxNotice}</p>
    </div>
  )
}
