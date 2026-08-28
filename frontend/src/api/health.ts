import { apiClient, request } from './client'
import type { HealthResponse, MetaResponse } from '@/types'

export function checkHealth() {
  return request<HealthResponse>(() => apiClient.get('/health'))
}

export function getMeta() {
  return request<MetaResponse>(() => apiClient.get('/meta'))
}
