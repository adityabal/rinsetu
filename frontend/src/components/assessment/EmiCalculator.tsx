import React, { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ChevronDown, Info, Loader2 } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/ErrorState'
import { StatTile } from '@/components/ui/StatTile'
import { calculateEmi } from '@/api/emi'
import type { ApiError } from '@/api/client'
import { useLanguage } from '@/i18n/LanguageContext'
import { useDebounce } from '@/hooks/useDebounce'
import { formatINR, formatINRShort, formatPercent, monthsToYearsMonths } from '@/utils/currency'
import { loanInputSchema } from '@/utils/validation'
import { coreSchemeLabel } from '@/utils/schemes'
import type { CalculateEmiRequest, CalculateEmiResponse, RecommendResponse } from '@/types'

const NAVY = '#213d73'

function compactINR(v: number): string {
  if (v >= 1e7) return `${+(v / 1e7).toFixed(1)}Cr`
  if (v >= 1e5) return `${+(v / 1e5).toFixed(1)}L`
  if (v >= 1e3) return `${Math.round(v / 1e3)}k`
  return String(v)
}
const SAFFRON = '#ee7a1c'

export function EmiCalculator({ recommendation, defaultValues, onSuccess }: {
  recommendation: RecommendResponse
  defaultValues?: Partial<CalculateEmiRequest>
  onSuccess: (request: CalculateEmiRequest, response: CalculateEmiResponse) => void
}) {
  const { dict: t, lang, fmt } = useLanguage()
  const rec = recommendation
  const scheme = rec.recommended_scheme
  const maxLoan = rec.max_loan_amount ?? 5_000_000

  const [principal, setPrincipal] = useState<number>(defaultValues?.principal ?? rec.eligible_loan_amount ?? Math.min(100_000, maxLoan))
  const [rate, setRate] = useState<number>(defaultValues?.annual_rate_percent ?? rec.default_rate ?? 8)
  const [tenure, setTenure] = useState<number>(defaultValues?.tenure_months ?? rec.default_tenure_months ?? 36)
  const [moratorium, setMoratorium] = useState<number>(defaultValues?.moratorium_months ?? rec.moratorium_months ?? 0)
  const [showSchedule, setShowSchedule] = useState(false)

  const values = useMemo(() => ({ principal, annual_rate_percent: rate, tenure_months: tenure, moratorium_months: moratorium }), [principal, rate, tenure, moratorium])
  const parsed = loanInputSchema.safeParse(values)
  const fieldErrors = !parsed.success ? parsed.error.flatten().fieldErrors : {}
  const overLimit = principal > maxLoan
  const valid = parsed.success && !overLimit

  const debounced = useDebounce(values, 300)
  const payload: CalculateEmiRequest = { scheme, ...debounced, include_schedule: true }
  const query = useQuery({
    queryKey: ['emi', payload],
    queryFn: () => calculateEmi(payload),
    enabled: valid && loanInputSchema.safeParse(debounced).success && debounced.principal <= maxLoan,
    placeholderData: (prev) => prev,
    retry: 0,
  })
  const result = query.data

  // Persist the latest successful calculation upstream so the summary rail stays live.
  useEffect(() => {
    // no-op: parent receives data on Continue
  }, [result])

  const pieData = result ? [
    { name: lang === 'hi' ? 'मूलधन' : 'Principal', value: result.principal, color: NAVY },
    { name: lang === 'hi' ? 'ब्याज' : 'Interest', value: result.total_interest, color: SAFFRON },
  ] : []

  const balanceData = result ? result.schedule.filter((r, i) => i % Math.max(1, Math.floor(result.schedule.length / 60)) === 0 || i === result.schedule.length - 1)
    .map((r) => ({ month: r.month, balance: r.outstanding_balance, phase: r.phase })) : []

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink-900">{t.assessment.emiTitle}</h2>
        <p className="mt-1 text-sm text-ink-500">
          {t.assessment.emiSub} · <span className="font-medium text-ink-700">{coreSchemeLabel(scheme, lang)}</span>
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-5">
        {/* Inputs */}
        <div className="space-y-6 lg:col-span-2">
          <SliderField
            label={t.assessment.principal}
            hint={fmt(t.assessment.principalHint, { max: formatINRShort(maxLoan) })}
            value={principal}
            min={10_000}
            max={maxLoan}
            step={maxLoan > 1_000_000 ? 10_000 : 1_000}
            onChange={setPrincipal}
            display={formatINR(principal)}
            prefix="₹"
            error={overLimit ? `${lang === 'hi' ? 'अधिकतम' : 'Maximum'} ${formatINR(maxLoan)}` : fieldErrors.principal?.[0]}
          />
          <SliderField
            label={t.assessment.rate}
            hint={fmt(t.assessment.rateHint, { range: rec.interest_rate ?? '—' })}
            value={rate}
            min={0}
            max={20}
            step={0.25}
            onChange={setRate}
            display={formatPercent(rate)}
            suffix="%"
            error={fieldErrors.annual_rate_percent?.[0]}
            warning={rec.rate_min != null && rec.rate_max != null && (rate < rec.rate_min || rate > rec.rate_max) ? t.assessment.rateOutside : undefined}
          />
          <SliderField
            label={t.assessment.tenure}
            hint={t.assessment.tenureHint}
            value={tenure}
            min={6}
            max={Math.max(rec.tenure_max_months ?? 84, 12)}
            step={6}
            onChange={setTenure}
            display={`${tenure} ${t.common.months} · ${monthsToYearsMonths(tenure, lang)}`}
            suffix={t.common.months}
            error={fieldErrors.tenure_months?.[0]}
          />
          <SliderField
            label={t.assessment.moratoriumMonths}
            hint={t.assessment.moratoriumHint}
            value={moratorium}
            min={0}
            max={24}
            step={1}
            onChange={setMoratorium}
            display={`${moratorium} ${t.common.months}`}
            suffix={t.common.months}
            error={fieldErrors.moratorium_months?.[0]}
          />
        </div>

        {/* Results */}
        <div className="space-y-5 lg:col-span-3">
          {query.isError && <ErrorState error={query.error as ApiError} onRetry={() => query.refetch()} compact />}
          {!result && query.isFetching && (
            <div className="flex items-center gap-2 text-sm text-ink-500"><Loader2 className="h-4 w-4 animate-spin" /> {t.common.loading}</div>
          )}
          {result && (
            <div className={`space-y-5 transition-opacity ${query.isFetching ? 'opacity-70' : ''}`}>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <StatTile label={t.assessment.monthlyEmi} value={formatINR(result.monthly_emi)} tone="primary" sub={`${result.tenure_months} × EMI`} className="col-span-2 sm:col-span-1" />
                <StatTile label={t.assessment.totalInterest} value={formatINR(result.total_interest)} sub={`${formatPercent(result.interest_share_percent)} ${lang === 'hi' ? 'कुल का' : 'of total'}`} />
                <StatTile label={t.assessment.totalRepayment} value={formatINR(result.total_payment)} sub={`${result.total_months} ${t.common.months}`} />
              </div>

              <div className="grid gap-4 sm:grid-cols-5">
                <div className="card-base p-4 sm:col-span-2">
                  <p className="eyebrow mb-2">{t.assessment.breakdown}</p>
                  <div className="h-40">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={42} outerRadius={64} paddingAngle={2} stroke="none">
                          {pieData.map((d) => <Cell key={d.name} fill={d.color} />)}
                        </Pie>
                        <Tooltip formatter={(v: number) => formatINR(v)} contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#dfe4eb' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="mt-1 space-y-1 text-[12px]">
                    {pieData.map((d) => (
                      <li key={d.name} className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-ink-600"><span className="h-2 w-2 rounded-sm" style={{ background: d.color }} /> {d.name}</span>
                        <span className="font-medium tabular text-ink-800">{formatINR(d.value)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="card-base p-4 sm:col-span-3">
                  <p className="eyebrow mb-2">{t.assessment.balanceChart}</p>
                  <div className="h-40">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={balanceData} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                        <defs>
                          <linearGradient id="bal" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={NAVY} stopOpacity={0.35} />
                            <stop offset="100%" stopColor={NAVY} stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef1f5" vertical={false} />
                        <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#6b7788' }} tickLine={false} axisLine={false} />
                        <YAxis tick={{ fontSize: 10, fill: '#6b7788' }} tickLine={false} axisLine={false} width={52} tickFormatter={(v) => compactINR(v)} />
                        <Tooltip formatter={(v: number) => formatINR(v)} labelFormatter={(m) => `${t.assessment.scheduleCols.month} ${m}`} contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#dfe4eb' }} />
                        <Area type="monotone" dataKey="balance" stroke={NAVY} strokeWidth={2} fill="url(#bal)" dot={false} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-x-6 gap-y-1 rounded-xl border border-ink-200 bg-ink-50/60 p-4 text-[13px] sm:grid-cols-4">
                <div><dt className="text-ink-500">{t.assessment.rate}</dt><dd className="font-medium tabular text-ink-900">{formatPercent(result.annual_rate_percent)} {t.common.perAnnum}</dd></div>
                <div><dt className="text-ink-500">{t.assessment.moratoriumInterest}</dt><dd className="font-medium tabular text-ink-900">{formatINR(result.moratorium_interest)}</dd></div>
                <div><dt className="text-ink-500">{t.assessment.effectivePrincipal}</dt><dd className="font-medium tabular text-ink-900">{formatINR(result.effective_principal)}</dd></div>
                <div><dt className="text-ink-500">{t.assessment.moratorium}</dt><dd className="font-medium tabular text-ink-900">{result.moratorium_months} {t.common.months}</dd></div>
              </dl>
              {result.rate_note && (
                <p className="flex items-start gap-2 text-[12px] text-warning-700"><Info className="mt-0.5 h-3.5 w-3.5" /> {result.rate_note}</p>
              )}

              <div>
                <button type="button" onClick={() => setShowSchedule((v) => !v)} className="inline-flex items-center gap-1 text-[13px] font-medium text-navy-700 hover:text-navy-900" aria-expanded={showSchedule}>
                  <ChevronDown className={`h-4 w-4 transition-transform ${showSchedule ? 'rotate-180' : ''}`} />
                  {showSchedule ? t.assessment.hideSchedule : t.assessment.showSchedule} ({result.schedule.length})
                </button>
                {showSchedule && (
                  <div className="mt-3 max-h-80 overflow-auto rounded-xl border border-ink-200">
                    <table className="w-full text-[12px]">
                      <thead className="sticky top-0 bg-ink-50 text-left text-ink-600">
                        <tr>
                          <th className="px-3 py-2 font-medium">{t.assessment.scheduleCols.month}</th>
                          <th className="px-3 py-2 font-medium">{t.assessment.scheduleCols.phase}</th>
                          <th className="px-3 py-2 text-right font-medium">{t.assessment.scheduleCols.emi}</th>
                          <th className="px-3 py-2 text-right font-medium">{t.assessment.scheduleCols.principal}</th>
                          <th className="px-3 py-2 text-right font-medium">{t.assessment.scheduleCols.interest}</th>
                          <th className="px-3 py-2 text-right font-medium">{t.assessment.scheduleCols.balance}</th>
                        </tr>
                      </thead>
                      <tbody className="tabular">
                        {result.schedule.map((r) => (
                          <tr key={r.month} className={`border-t border-ink-100 ${r.phase === 'moratorium' ? 'bg-saffron-50/50' : ''}`}>
                            <td className="px-3 py-1.5">{r.month}</td>
                            <td className="px-3 py-1.5 text-ink-600">{t.assessment.phase[r.phase]}</td>
                            <td className="px-3 py-1.5 text-right">{formatINR(r.emi, true)}</td>
                            <td className="px-3 py-1.5 text-right">{formatINR(r.principal_component, true)}</td>
                            <td className="px-3 py-1.5 text-right">{formatINR(r.interest_component, true)}</td>
                            <td className="px-3 py-1.5 text-right">{formatINR(r.outstanding_balance, true)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-end border-t border-ink-100 pt-5">
        <Button
          disabled={!result || !valid || query.isFetching}
          onClick={() => result && onSuccess({ scheme, ...values, include_schedule: true }, result)}
          iconRight={<ArrowRight className="h-4 w-4" />}
        >
          {t.assessment.continueToPartners}
        </Button>
      </div>
    </div>
  )
}

function SliderField({ label, hint, value, min, max, step, onChange, display, prefix, suffix, error, warning }: {
  label: string
  hint?: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
  display: string
  prefix?: string
  suffix?: string
  error?: string
  warning?: string
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label className="text-[13px] font-medium text-ink-700">{label}</label>
        <span className="font-display text-sm font-semibold tabular text-navy-800">{display}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={Math.min(Math.max(value, min), max)} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} />
      <div className="mt-2">
        <Input
          type="number"
          inputMode="decimal"
          prefix={prefix}
          suffix={suffix}
          step={step}
          min={min}
          value={Number.isNaN(value) ? '' : value}
          onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))}
          error={error}
          hint={hint}
          aria-label={label}
        />
        {warning && !error && <p className="mt-1 text-xs text-warning-700">{warning}</p>}
      </div>
    </div>
  )
}
