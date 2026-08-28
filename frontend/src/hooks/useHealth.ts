import { useQuery } from '@tanstack/react-query'
import { checkHealth, getMeta } from '@/api/health'

/** Polls GET /health so the UI can honestly reflect whether the backend is reachable. */
export function useHealth() {
  return useQuery({ queryKey: ['health'], queryFn: checkHealth, retry: 0, refetchInterval: 20000 })
}

export function useMeta() {
  return useQuery({ queryKey: ['meta'], queryFn: getMeta, retry: 1, staleTime: 5 * 60 * 1000 })
}
