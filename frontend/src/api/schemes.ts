import { apiClient, request } from './client'
import type { Lang, MatchedScheme, MatchResponse } from '@/types'

export function matchSchemes(profile: Record<string, unknown>, lang: Lang, limit = 8) {
  return request<MatchResponse>(() => apiClient.post('/schemes/match', { profile, lang, limit }))
}

export function listSchemes(category: string | null, lang: Lang) {
  return request<MatchedScheme[]>(() =>
    apiClient.get('/schemes', { params: { category: category ?? undefined, lang } }),
  )
}
