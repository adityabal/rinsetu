import { apiClient, request } from './client'
import type { AuthResponse, Category, RegisterRequest, User } from '@/types'

export function register(payload: RegisterRequest) {
  return request<AuthResponse>(() => apiClient.post('/auth/register', payload))
}

export function login(identifier: string, password: string) {
  return request<AuthResponse>(() => apiClient.post('/auth/login', { identifier, password }))
}

export function me() {
  return request<User>(() => apiClient.get('/auth/me'))
}

export function logout() {
  return request<{ ok: boolean }>(() => apiClient.post('/auth/logout'))
}

export function linkAadhaar(aadhaar_txn_id: string, category_declared?: Category) {
  return request<{ user: User }>(() => apiClient.post('/auth/link-aadhaar', { aadhaar_txn_id, category_declared }))
}

export function declareCategory(category: Category) {
  return request<User>(() => apiClient.post('/auth/category', { category }))
}
