import { apiClient, request } from './client'
import type { RecommendRequest, RecommendResponse } from '@/types'

/** POST /recommend — rule-gated ML scheme recommendation (+ related schemes). */
export function getRecommendation(payload: RecommendRequest) {
  return request<RecommendResponse>(() => apiClient.post('/recommend', payload))
}
