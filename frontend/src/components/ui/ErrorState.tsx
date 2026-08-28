import React from 'react'
import { AlertTriangle, WifiOff, Clock, ServerCrash, Lock } from 'lucide-react'
import { Button } from './Button'
import type { ApiError } from '@/api/client'

const iconByKind: Record<string, React.ReactNode> = {
  network: <WifiOff className="h-5 w-5" />,
  timeout: <Clock className="h-5 w-5" />,
  server: <ServerCrash className="h-5 w-5" />,
  validation: <AlertTriangle className="h-5 w-5" />,
  auth: <Lock className="h-5 w-5" />,
  unknown: <AlertTriangle className="h-5 w-5" />,
}

export function ErrorState({ error, onRetry, title, retryLabel = 'Try again', compact = false }: {
  error?: ApiError | Error | null
  onRetry?: () => void
  title?: string
  retryLabel?: string
  compact?: boolean
}) {
  const kind = (error as ApiError)?.kind ?? 'unknown'
  const tone = kind === 'validation' ? 'border-warning-100 bg-warning-50 text-warning-700' : 'border-danger-100 bg-danger-50 text-danger-700'
  return (
    <div className={`flex items-start gap-3 rounded-xl border ${tone} ${compact ? 'p-3' : 'p-4'}`} role="alert">
      <span className="mt-0.5 flex-shrink-0">{iconByKind[kind]}</span>
      <div className="flex-1">
        {title && <p className="text-sm font-semibold">{title}</p>}
        <p className={`text-sm ${title ? 'mt-0.5' : ''}`}>{error?.message || 'Something went wrong.'}</p>
        {onRetry && (
          <Button variant="outline" size="xs" className="mt-2" onClick={onRetry}>
            {retryLabel}
          </Button>
        )}
      </div>
    </div>
  )
}
