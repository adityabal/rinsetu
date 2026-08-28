import { apiClient, request } from './client'
import type { AssessmentRecord } from '@/types'

export function listAssessments() {
  return request<AssessmentRecord[]>(() => apiClient.get('/assessments'))
}

export function saveAssessment(record: AssessmentRecord) {
  return request<{ id: string; saved_at: string }>(() =>
    apiClient.post('/assessments', { id: record.id, payload: record }),
  )
}

export function getAssessment(id: string) {
  return request<AssessmentRecord>(() => apiClient.get(`/assessments/${id}`))
}

export function deleteAssessment(id: string) {
  return request<{ ok: boolean }>(() => apiClient.delete(`/assessments/${id}`))
}
