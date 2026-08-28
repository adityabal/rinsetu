import { apiClient, request } from './client'
import type { CalculateEmiRequest, CalculateEmiResponse } from '@/types'

/** POST /calculate-emi — backend/financial_calculator.py is the single source of truth. */
export function calculateEmi(payload: CalculateEmiRequest) {
  return request<CalculateEmiResponse>(() => apiClient.post('/calculate-emi', payload))
}
