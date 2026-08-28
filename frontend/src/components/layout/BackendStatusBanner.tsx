import React from 'react'
import { WifiOff } from 'lucide-react'
import { useHealth } from '@/hooks/useHealth'
import { useLanguage } from '@/i18n/LanguageContext'
import { API_BASE_URL } from '@/api/client'

/** Non-blocking banner reflecting GET /health so failures deeper in the flow are never a mystery. */
export function BackendStatusBanner() {
  const { isError } = useHealth()
  const { dict, fmt } = useLanguage()
  if (!isError) return null
  return (
    <div className="border-b border-warning-100 bg-warning-50 px-4 py-2 text-center text-xs font-medium text-warning-700" role="status">
      <span className="inline-flex items-center gap-1.5">
        <WifiOff className="h-3.5 w-3.5" />
        {fmt(dict.backend.offline, { url: API_BASE_URL })}
      </span>
    </div>
  )
}
