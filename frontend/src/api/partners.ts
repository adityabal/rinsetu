import { apiClient, request } from './client'
import type { LocatePartnersRequest, Partner } from '@/types'

/** POST /locate-partners — haversine + fund-health ranking on the backend. */
export function locatePartners(payload: LocatePartnersRequest) {
  return request<Partner[]>(() => apiClient.post('/locate-partners', payload))
}
