import axios, { AxiosError } from 'axios'
import { readStorage } from '@/utils/storage'

/**
 * Single source of truth for the backend base URL.
 *   Local development default:  uvicorn main:app --port 8000
 *   Override via .env:          VITE_API_URL=https://api.example.com
 */
export const API_BASE_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || 'http://localhost:8000'

export const TOKEN_KEY = 'rinsetu.auth.token'

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
})

apiClient.interceptors.request.use((config) => {
  const token = readStorage<string | null>(TOKEN_KEY, null)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export type ApiErrorKind = 'network' | 'timeout' | 'server' | 'validation' | 'auth' | 'unknown'

export class ApiError extends Error {
  kind: ApiErrorKind
  status?: number
  detail?: unknown

  constructor(message: string, kind: ApiErrorKind, status?: number, detail?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.detail = detail
  }
}

function detailToText(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null
  const d = (data as { detail?: unknown }).detail
  if (typeof d === 'string') return d
  if (Array.isArray(d)) {
    // FastAPI validation errors: [{loc, msg, type}]
    return d
      .map((e) => {
        const loc = Array.isArray(e?.loc) ? e.loc.filter((x: unknown) => x !== 'body').join('.') : ''
        return loc ? `${loc}: ${e?.msg ?? ''}` : String(e?.msg ?? '')
      })
      .join('; ')
  }
  return null
}

export function normalizeApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  const axiosError = error as AxiosError
  if (axiosError?.isAxiosError) {
    if (axiosError.code === 'ECONNABORTED') {
      return new ApiError('The request timed out. Please try again.', 'timeout')
    }
    if (!axiosError.response) {
      return new ApiError(`We couldn't reach the RinSetu backend at ${API_BASE_URL}.`, 'network')
    }
    const status = axiosError.response.status
    const text = detailToText(axiosError.response.data)
    if (status === 401) return new ApiError(text || 'Please log in to continue.', 'auth', status, axiosError.response.data)
    if (status >= 400 && status < 500) {
      return new ApiError(text || 'Please check the information you entered.', 'validation', status, axiosError.response.data)
    }
    return new ApiError(text || 'The backend returned an unexpected error.', 'server', status, axiosError.response.data)
  }
  return new ApiError('Something unexpected happened. Please try again.', 'unknown')
}

export async function request<T>(fn: () => Promise<{ data: T }>): Promise<T> {
  try {
    const { data } = await fn()
    return data
  } catch (e) {
    throw normalizeApiError(e)
  }
}
