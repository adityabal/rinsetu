import { useCallback, useState } from 'react'

export type GeoStatus = 'idle' | 'requesting' | 'granted' | 'denied' | 'unsupported' | 'error'

interface GeoState {
  status: GeoStatus
  latitude?: number
  longitude?: number
  errorMessage?: string
}

export function useGeolocation() {
  const [state, setState] = useState<GeoState>({ status: 'idle' })

  const request = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setState({ status: 'unsupported' })
      return
    }
    setState((s) => ({ ...s, status: 'requesting' }))
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setState({ status: 'granted', latitude: position.coords.latitude, longitude: position.coords.longitude })
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) setState({ status: 'denied', errorMessage: err.message })
        else setState({ status: 'error', errorMessage: err.message })
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    )
  }, [])

  const reset = useCallback(() => setState({ status: 'idle' }), [])

  return { ...state, request, reset }
}
