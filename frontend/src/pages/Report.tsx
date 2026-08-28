import React from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { ReportView } from '@/components/assessment/ReportView'
import { EmptyState } from '@/components/ui/EmptyState'
import { Spinner } from '@/components/ui/Spinner'
import { Button } from '@/components/ui/Button'
import { getAssessment } from '@/api/assessments'
import { useLanguage } from '@/i18n/LanguageContext'

export default function Report() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { dict: t } = useLanguage()
  const query = useQuery({ queryKey: ['assessment', id], queryFn: () => getAssessment(id!), enabled: !!id, retry: 0 })

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <button onClick={() => navigate('/dashboard')} className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-900 print:hidden">
        <ArrowLeft className="h-4 w-4" /> {t.assessment.backToDashboard}
      </button>
      {query.isLoading && <Spinner />}
      {query.data && <ReportView record={query.data} />}
      {query.isError && (
        <EmptyState title={t.assessment.reportNotFound} description={t.assessment.reportNotFoundSub} action={<Button onClick={() => navigate('/dashboard')}>{t.assessment.backToDashboard}</Button>} />
      )}
    </div>
  )
}
