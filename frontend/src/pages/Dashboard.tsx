import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Plus, FileText, ArrowRight, ClipboardList, ShieldCheck, ShieldAlert, Trash2, Landmark, MessageSquareText, UserRound, LayoutDashboard, HelpCircle } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useAssessment } from '@/context/AssessmentContext'
import { useChat } from '@/components/chat/ChatAssistant'
import { useLanguage } from '@/i18n/LanguageContext'
import { matchSchemes } from '@/api/schemes'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { Spinner } from '@/components/ui/Spinner'
import { StatTile } from '@/components/ui/StatTile'
import { SchemeCard } from '@/components/schemes/SchemeCard'
import { formatDateTime, shortRef } from '@/utils/format'
import { formatINR } from '@/utils/currency'
import { coreSchemeLabel } from '@/utils/schemes'

export default function Dashboard() {
  const { user } = useAuth()
  const { history, historyLoading, resetCurrent, removeAssessment, current } = useAssessment()
  const { setOpen } = useChat()
  const { dict: t, lang, fmt } = useLanguage()
  const navigate = useNavigate()

  const completed = history.filter((h) => h.status === 'completed')
  const inProgress = current.projectInfo && current.status !== 'completed'
  const schemes = useQuery({
    queryKey: ['dashboard-schemes', user?.category, user?.gender, lang],
    queryFn: () => matchSchemes({ category: user?.category, gender: user?.gender, state: user?.state ?? 'Odisha' }, lang, 4),
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  })

  function startNew() {
    resetCurrent()
    navigate('/assessment')
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="lg:col-span-3">
          <div className="card-base p-4">
            <div className="flex items-center gap-3 border-b border-ink-100 pb-4">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-navy-700 font-display text-lg font-semibold text-white">
                {user?.name?.[0]?.toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-[15px] font-semibold text-ink-900">{user?.name}</p>
                <p className="truncate text-[12px] text-ink-500">{user?.email ?? user?.phone_masked}</p>
              </div>
            </div>
            <nav className="mt-3 space-y-0.5 text-[13.5px]">
              <SideLink to="/dashboard" icon={<LayoutDashboard className="h-4 w-4" />} label={t.dashboard.overview} active />
              <SideLink to="/assessment" icon={<ClipboardList className="h-4 w-4" />} label={t.assessment.title} />
              <SideLink to="/profile" icon={<UserRound className="h-4 w-4" />} label={t.dashboard.profile} />
              <button onClick={() => setOpen(true)} className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-ink-700 hover:bg-ink-50">
                <HelpCircle className="h-4 w-4" /> {t.dashboard.help}
              </button>
            </nav>
          </div>

          <div className="card-base mt-4 p-4">
            <p className="eyebrow mb-3">{t.dashboard.identity}</p>
            <dl className="space-y-2.5 text-[13px]">
              <div className="flex items-center justify-between">
                <dt className="text-ink-500">{t.dashboard.aadhaar}</dt>
                <dd>
                  <Badge tone={user?.aadhaar_verified ? 'success' : 'warning'} size="xs">
                    {user?.aadhaar_verified ? <ShieldCheck className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
                    {user?.aadhaar_verified ? user.aadhaar_masked : t.common.unverified}
                  </Badge>
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-ink-500">{t.dashboard.category}</dt>
                <dd>
                  {user?.category ? (
                    <Badge tone={user.category_verified ? 'success' : 'warning'} size="xs">
                      {user.category} · {user.category_verified ? t.common.verified : t.common.selfDeclared}
                    </Badge>
                  ) : <Badge tone="neutral" size="xs">—</Badge>}
                </dd>
              </div>
              {schemes.data?.corporation && (
                <div className="flex items-center justify-between">
                  <dt className="text-ink-500">{t.dashboard.nodal}</dt>
                  <dd className="font-medium text-ink-800">{schemes.data.corporation.short}</dd>
                </div>
              )}
            </dl>
            {(!user?.aadhaar_verified || !user?.category_verified) && (
              <Link to="/profile" className="mt-3 block">
                <Button variant="outline" size="sm" className="w-full" icon={<ShieldCheck className="h-3.5 w-3.5" />}>{t.dashboard.verifyNow}</Button>
              </Link>
            )}
          </div>
        </aside>

        {/* Main */}
        <div className="space-y-6 lg:col-span-9">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm text-ink-500">{t.dashboard.welcome}</p>
              <h1 className="font-display text-3xl font-semibold text-ink-900">{user?.name?.split(' ')[0]}</h1>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" icon={<MessageSquareText className="h-4 w-4" />} onClick={() => setOpen(true)}>{t.dashboard.askAssistant}</Button>
              <Button icon={<Plus className="h-4 w-4" />} onClick={startNew}>{t.common.newAssessment}</Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={t.dashboard.completedReports} value={completed.length} />
            <StatTile label={t.dashboard.inProgress} value={inProgress ? 1 : 0} />
            <StatTile label={t.dashboard.lastScheme} value={completed[0]?.recommendation ? coreSchemeLabel(completed[0].recommendation.recommended_scheme, lang) : '—'} className="col-span-2" />
          </div>

          {inProgress && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-saffron-200 bg-saffron-50 px-4 py-3">
              <div className="text-[13.5px] text-saffron-900">
                <span className="font-semibold">{t.dashboard.inProgress}:</span>{' '}
                {current.projectInfo && `${t.assessment.projectTypes[current.projectInfo.project_type]} · ${formatINR(current.projectInfo.estimated_cost)}`}
                {current.recommendation && ` → ${coreSchemeLabel(current.recommendation.recommended_scheme, lang)}`}
              </div>
              <Link to="/assessment"><Button size="sm" variant="accent" iconRight={<ArrowRight className="h-3.5 w-3.5" />}>{t.dashboard.continueAssessment}</Button></Link>
            </div>
          )}

          <section className="card-base overflow-hidden" aria-labelledby="recent">
            <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
              <div>
                <h2 id="recent" className="font-display text-lg font-semibold text-ink-900">{t.dashboard.recentTitle}</h2>
                {history.length > 0 && <p className="text-[12.5px] text-ink-500">{fmt(t.dashboard.recentSub, { count: history.length })}</p>}
              </div>
            </div>
            {historyLoading && <Spinner />}
            {!historyLoading && history.length === 0 && (
              <div className="p-5">
                <EmptyState icon={<ClipboardList className="h-5 w-5" />} title={t.dashboard.noReports} description={t.dashboard.noReportsSub} action={<Button size="sm" onClick={startNew}>{t.common.startAssessment}</Button>} />
              </div>
            )}
            <ul className="divide-y divide-ink-100">
              {history.map((app, idx) => (
                <li key={app.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-[15px] font-semibold text-ink-900">{t.dashboard.application} #{String(history.length - idx).padStart(3, '0')}</p>
                      <span className="font-mono text-[11px] text-ink-400">{shortRef(app.id)}</span>
                      <Badge tone={app.status === 'completed' ? 'success' : 'warning'} size="xs">{app.status === 'completed' ? t.dashboard.completed : t.dashboard.inProgress}</Badge>
                    </div>
                    <p className="mt-0.5 text-[12px] text-ink-500">{formatDateTime(app.updatedAt ?? app.createdAt, lang)}</p>
                    <p className="mt-1 text-[13px] text-ink-700">
                      {app.recommendation ? (
                        <>
                          <Landmark className="mr-1 inline h-3.5 w-3.5 text-navy-600" />
                          {t.dashboard.recommendedLabel}: <span className="font-medium">{coreSchemeLabel(app.recommendation.recommended_scheme, lang)}</span>
                          {app.emiResult && <> · EMI {formatINR(app.emiResult.monthly_emi)}</>}
                          {app.selectedPartner && <> · {app.selectedPartner.name}</>}
                        </>
                      ) : t.dashboard.projectSubmitted}
                    </p>
                  </div>
                  <div className="flex flex-shrink-0 gap-2">
                    <Link to={`/report/${app.id}`}><Button size="sm" variant="outline" icon={<FileText className="h-3.5 w-3.5" />}>{t.dashboard.viewReport}</Button></Link>
                    <Button size="sm" variant="ghost" icon={<Trash2 className="h-3.5 w-3.5" />} aria-label={t.dashboard.delete} onClick={() => { if (window.confirm(t.dashboard.deleteConfirm)) removeAssessment(app.id) }} />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="schemes-for-you">
            <div className="mb-3">
              <h2 id="schemes-for-you" className="font-display text-lg font-semibold text-ink-900">{t.dashboard.schemesForYou}</h2>
              <p className="text-[12.5px] text-ink-500">{t.dashboard.schemesForYouSub}</p>
            </div>
            {schemes.isLoading && <Spinner compact />}
            {schemes.data && (
              <div className="grid gap-3 md:grid-cols-2">
                {schemes.data.schemes.map((s) => <SchemeCard key={s.id} scheme={s} compact />)}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

function SideLink({ to, icon, label, active = false }: { to: string; icon: React.ReactNode; label: string; active?: boolean }) {
  return (
    <Link to={to} className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 ${active ? 'bg-navy-50 font-medium text-navy-900' : 'text-ink-700 hover:bg-ink-50'}`}>
      {icon} {label}
    </Link>
  )
}
