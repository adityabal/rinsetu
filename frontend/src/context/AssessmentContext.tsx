import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as assessmentsApi from '@/api/assessments'
import { getRecommendation } from '@/api/recommendation'
import { locatePartners } from '@/api/partners'
import { useLanguage } from '@/i18n/LanguageContext'
import { useAuth } from './AuthContext'
import { readStorage, removeStorage, writeStorage } from '@/utils/storage'
import { uuid } from '@/utils/format'
import type {
  AssessmentRecord, CalculateEmiRequest, CalculateEmiResponse, Partner, RecommendRequest, RecommendResponse,
} from '@/types'

/**
 * State for the CURRENT multi-step assessment (kept in localStorage so a page
 * refresh mid-way does not lose progress) plus the user's saved assessments
 * from the backend (GET/POST /assessments).
 */

interface AssessmentContextValue {
  current: AssessmentRecord
  setProjectInfo: (info: RecommendRequest, rec: RecommendResponse) => void
  setLoan: (input: CalculateEmiRequest, result: CalculateEmiResponse) => void
  setPartners: (partners: Partner[], location: AssessmentRecord['searchLocation'], selected: Partner | null) => void
  selectPartner: (partner: Partner | null) => void
  completeAndSave: () => Promise<AssessmentRecord>
  resetCurrent: () => void
  history: AssessmentRecord[]
  historyLoading: boolean
  refreshHistory: () => Promise<void>
  removeAssessment: (id: string) => Promise<void>
}

const AssessmentContext = createContext<AssessmentContextValue | undefined>(undefined)
const CURRENT_KEY = 'rinsetu.assessment.current'

function emptyRecord(): AssessmentRecord {
  return { id: uuid(), createdAt: new Date().toISOString(), status: 'in_progress' }
}

export function AssessmentProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuth()
  const queryClient = useQueryClient()
  const [current, setCurrent] = useState<AssessmentRecord>(() => readStorage<AssessmentRecord>(CURRENT_KEY, emptyRecord()))

  useEffect(() => {
    writeStorage(CURRENT_KEY, current)
  }, [current])

  // The backend localises reasoning, decision explanations, moratorium text and
  // partner status labels at request time. When the UI language changes while an
  // assessment is in progress, fetch those parts again in the new language so the
  // whole screen switches — downstream steps (loan, partners, selection) are kept.
  const { lang } = useLanguage()
  const relocalising = useRef(false)
  const failedLang = useRef<string | null>(null)
  useEffect(() => {
    const info = current.projectInfo
    if (!info || !current.recommendation) return
    if (failedLang.current && failedLang.current !== lang) failedLang.current = null
    if ((info.lang ?? 'en') === lang || relocalising.current || failedLang.current === lang) return
    relocalising.current = true
    const scheme = current.recommendation.recommended_scheme
    const loc = current.searchLocation
    const selectedId = current.selectedPartner?.partner_id
    ;(async () => {
      try {
        const rec = await getRecommendation({ ...info, lang })
        let partners = current.partners
        let selected = current.selectedPartner
        if (partners && loc && scheme !== 'not_eligible') {
          partners = await locatePartners({ user_lat: loc.latitude, user_lon: loc.longitude, recommended_scheme: scheme, radius_km: loc.radius_km, lang })
          selected = selectedId ? partners.find((p) => p.partner_id === selectedId) ?? null : null
        }
        setCurrent((prev) => ({
          ...prev,
          projectInfo: { ...info, lang },
          recommendation: rec,
          partners: partners ?? prev.partners,
          selectedPartner: partners ? selected : prev.selectedPartner,
          lang,
        }))
      } catch {
        // Backend unreachable — keep the current language's data; retry only after
        // the language changes again.
        failedLang.current = lang
      } finally {
        relocalising.current = false
      }
    })()
  }, [lang, current])

  const historyQuery = useQuery({
    queryKey: ['assessments', user?.id],
    queryFn: assessmentsApi.listAssessments,
    enabled: isAuthenticated,
    retry: 1,
  })

  const setProjectInfo = useCallback((info: RecommendRequest, rec: RecommendResponse) => {
    setCurrent((prev) => ({
      ...prev,
      projectInfo: info,
      recommendation: rec,
      // Downstream steps depend on the recommendation; clear them on change.
      loanInput: undefined,
      emiResult: undefined,
      partners: undefined,
      selectedPartner: undefined,
      lang: info.lang,
    }))
  }, [])

  const setLoan = useCallback((input: CalculateEmiRequest, result: CalculateEmiResponse) => {
    setCurrent((prev) => ({ ...prev, loanInput: input, emiResult: result }))
  }, [])

  const setPartners = useCallback((partners: Partner[], location: AssessmentRecord['searchLocation'], selected: Partner | null) => {
    setCurrent((prev) => ({ ...prev, partners, searchLocation: location, selectedPartner: selected }))
  }, [])

  const selectPartner = useCallback((partner: Partner | null) => {
    setCurrent((prev) => ({ ...prev, selectedPartner: partner }))
  }, [])

  const completeAndSave = useCallback(async () => {
    const record: AssessmentRecord = {
      ...current,
      status: 'completed',
      applicant: user
        ? {
            name: user.name,
            category: user.category,
            category_verified: user.category_verified,
            aadhaar_masked: user.aadhaar_masked,
            aadhaar_verified: user.aadhaar_verified,
          }
        : current.applicant,
    }
    setCurrent(record)
    if (isAuthenticated) {
      await assessmentsApi.saveAssessment(record)
      await queryClient.invalidateQueries({ queryKey: ['assessments'] })
    }
    return record
  }, [current, user, isAuthenticated, queryClient])

  const resetCurrent = useCallback(() => {
    removeStorage(CURRENT_KEY)
    setCurrent(emptyRecord())
  }, [])

  const refreshHistory = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['assessments'] })
  }, [queryClient])

  const removeAssessment = useCallback(
    async (id: string) => {
      await assessmentsApi.deleteAssessment(id)
      await queryClient.invalidateQueries({ queryKey: ['assessments'] })
    },
    [queryClient],
  )

  const value = useMemo(
    () => ({
      current,
      setProjectInfo,
      setLoan,
      setPartners,
      selectPartner,
      completeAndSave,
      resetCurrent,
      history: historyQuery.data ?? [],
      historyLoading: historyQuery.isLoading && isAuthenticated,
      refreshHistory,
      removeAssessment,
    }),
    [current, setProjectInfo, setLoan, setPartners, selectPartner, completeAndSave, resetCurrent, historyQuery.data, historyQuery.isLoading, isAuthenticated, refreshHistory, removeAssessment],
  )
  return <AssessmentContext.Provider value={value}>{children}</AssessmentContext.Provider>
}

export function useAssessment(): AssessmentContextValue {
  const ctx = useContext(AssessmentContext)
  if (!ctx) throw new Error('useAssessment must be used within AssessmentProvider')
  return ctx
}
