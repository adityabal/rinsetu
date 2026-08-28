import { apiClient, request } from './client'
import type { ChatRequest, ChatResponse } from '@/types'

/** POST /chat — hybrid rule/LLM assistant grounded in the scheme knowledge base. */
export function sendChat(payload: ChatRequest) {
  return request<ChatResponse>(() => apiClient.post('/chat', payload))
}
