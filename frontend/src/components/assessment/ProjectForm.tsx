import React from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { ArrowRight, Info } from 'lucide-react'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/ErrorState'
import { getRecommendation } from '@/api/recommendation'
import type { ApiError } from '@/api/client'
import { useAuth } from '@/context/AuthContext'
import { useLanguage } from '@/i18n/LanguageContext'
import { projectInfoSchema, ProjectInfoFormValues, PROJECT_TYPES, EDUCATION_STATUSES } from '@/utils/validation'
import { formatINRShort } from '@/utils/currency'
import type { RecommendRequest, RecommendResponse } from '@/types'

export function ProjectForm({ defaultValues, onSuccess }: {
  defaultValues?: Partial<ProjectInfoFormValues>
  onSuccess: (request: RecommendRequest, response: RecommendResponse) => void
}) {
  const { dict: t, lang } = useLanguage()
  const { user } = useAuth()
  const { control, register, handleSubmit, watch, setValue, formState: { errors } } = useForm<ProjectInfoFormValues>({
    resolver: zodResolver(projectInfoSchema),
    defaultValues: {
      project_type: defaultValues?.project_type ?? ('' as ProjectInfoFormValues['project_type']),
      estimated_cost: defaultValues?.estimated_cost,
      annual_income: defaultValues?.annual_income,
      education_status: defaultValues?.education_status ?? 'not_applicable',
    },
  })
  const cost = watch('estimated_cost')
  const income = watch('annual_income')
  const projectType = watch('project_type')
  const educationStatus = watch('education_status')
  // Education status only means something for a course loan. Keep the two fields
  // coherent so the recommender never receives a contradictory profile
  // (e.g. "Services" + "Currently pursuing a course").
  const isCourse = projectType === 'higher_education' || projectType === 'vocational_training'
  React.useEffect(() => {
    if (!projectType) return
    if (isCourse && educationStatus === 'not_applicable') {
      setValue('education_status', projectType === 'vocational_training' ? 'vocational' : 'pursuing', { shouldValidate: true })
    } else if (!isCourse && educationStatus !== 'not_applicable') {
      setValue('education_status', 'not_applicable', { shouldValidate: true })
    }
  }, [projectType, isCourse, educationStatus, setValue])

  const mutation = useMutation({ mutationFn: (payload: RecommendRequest) => getRecommendation(payload) })

  function onSubmit(values: ProjectInfoFormValues) {
    const payload: RecommendRequest = {
      project_type: values.project_type,
      estimated_cost: values.estimated_cost,
      annual_income: values.annual_income,
      education_status: values.education_status,
      lang,
      category: user?.category ?? null,
      gender: (user?.gender as RecommendRequest['gender']) ?? null,
    }
    mutation.mutate(payload, { onSuccess: (data) => onSuccess(payload, data) })
  }

  const projectOptions = PROJECT_TYPES.map((v) => ({ value: v, label: t.assessment.projectTypes[v] }))
  const eduOptions = EDUCATION_STATUSES
    .filter((v) => (!projectType ? true : isCourse ? v !== 'not_applicable' : v === 'not_applicable'))
    .map((v) => ({ value: v, label: t.assessment.educationStatuses[v] }))
  const eduHint = !projectType ? t.assessment.educationHint : isCourse ? t.assessment.educationHintCourse : t.assessment.educationHintBusiness
  const incomeHigh = typeof income === 'number' && income > 500_000

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
      <div>
        <h2 className="font-display text-xl font-semibold text-ink-900">{t.assessment.formTitle}</h2>
        <p className="mt-1 text-sm text-ink-500">{t.assessment.formSub}</p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Controller
          control={control}
          name="project_type"
          render={({ field }) => (
            <Select label={t.assessment.projectType} placeholder={t.assessment.projectTypePlaceholder} options={projectOptions} error={errors.project_type?.message} {...field} />
          )}
        />
        <Controller
          control={control}
          name="education_status"
          render={({ field }) => (
            <Select
              label={t.assessment.educationStatus}
              options={eduOptions}
              hint={eduHint}
              disabled={!!projectType && !isCourse}
              error={errors.education_status?.message}
              {...field}
            />
          )}
        />
        <Input
          label={t.assessment.estimatedCost}
          prefix="₹"
          type="number"
          inputMode="numeric"
          step="1"
          min={0}
          placeholder="1,20,000"
          suffix={typeof cost === 'number' && cost > 0 ? formatINRShort(cost) : undefined}
          hint={t.assessment.estimatedCostHint}
          error={errors.estimated_cost?.message}
          {...register('estimated_cost', { valueAsNumber: true })}
        />
        <Input
          label={t.assessment.annualIncome}
          prefix="₹"
          type="number"
          inputMode="numeric"
          step="1"
          min={0}
          placeholder="3,00,000"
          suffix={typeof income === 'number' && income > 0 ? formatINRShort(income) : undefined}
          hint={t.assessment.annualIncomeHint}
          error={errors.annual_income?.message}
          {...register('annual_income', { valueAsNumber: true })}
        />
      </div>

      {incomeHigh && (
        <p className="flex items-start gap-2 rounded-lg border border-warning-100 bg-warning-50 px-3 py-2 text-[13px] text-warning-700">
          <Info className="mt-0.5 h-4 w-4 flex-shrink-0" />
          {lang === 'hi'
            ? 'आय ₹5 लाख से अधिक है — रियायती योजनाएँ लागू नहीं होंगी, लेकिन हम बिना आय-सीमा वाली योजनाएँ दिखाएँगे।'
            : 'Income is above ₹5 lakh — concessional schemes will not apply, but we will show schemes without an income ceiling.'}
        </p>
      )}

      {mutation.isError && <ErrorState error={mutation.error as ApiError} onRetry={handleSubmit(onSubmit)} />}

      <div className="flex items-center justify-between border-t border-ink-100 pt-5">
        <p className="text-xs text-ink-500">
          {user?.category ? (
            <>
              {t.dashboard.category}: <span className="font-medium text-ink-800">{user.category}</span>
              {user.category_verified ? ` · ${t.common.verified}` : ` · ${t.common.selfDeclared}`}
            </>
          ) : (
            t.assessment.recommendationSub
          )}
        </p>
        <Button type="submit" loading={mutation.isPending} iconRight={<ArrowRight className="h-4 w-4" />}>
          {t.assessment.getRecommendation}
        </Button>
      </div>
    </form>
  )
}
