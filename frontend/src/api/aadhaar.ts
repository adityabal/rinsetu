import { apiClient, request } from './client'
import type { CategoryCertificate, DemoIdentity, OtpSendResponse, OtpVerifyResponse } from '@/types'

export function sendOtp(payload: { aadhaar_number: string; mobile?: string; name?: string; gender?: string }) {
  return request<OtpSendResponse>(() => apiClient.post('/aadhaar/otp/send', payload))
}

export function verifyOtp(txn_id: string, otp: string) {
  return request<OtpVerifyResponse>(() => apiClient.post('/aadhaar/otp/verify', { txn_id, otp }))
}

export function fetchCategory(txn_id: string) {
  return request<CategoryCertificate>(() => apiClient.post('/aadhaar/category', { txn_id }))
}

export function getDemoIdentities() {
  return request<{ sandbox: boolean; identities: DemoIdentity[] }>(() => apiClient.get('/sandbox/demo-identities'))
}
