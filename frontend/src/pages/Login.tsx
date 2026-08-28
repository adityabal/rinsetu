import React, { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Lock } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useLanguage } from '@/i18n/LanguageContext'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/ErrorState'
import { LogoMark } from '@/components/layout/Logo'
import type { ApiError } from '@/api/client'

export default function Login() {
  const { login, isAuthenticated } = useAuth()
  const { dict: t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/dashboard'
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<ApiError | null>(null)
  const [note, setNote] = useState<string | null>(null)

  useEffect(() => {
    if (isAuthenticated) navigate(redirectTo, { replace: true })
  }, [isAuthenticated, navigate, redirectTo])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!identifier || !password) {
      setNote(t.auth.fillAll)
      return
    }
    setNote(null)
    setLoading(true)
    try {
      await login(identifier.trim(), password)
      navigate(redirectTo)
    } catch (err) {
      setError(err as ApiError)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-7xl items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <LogoMark className="mx-auto h-11 w-11" />
          <h1 className="mt-4 font-display text-2xl font-semibold text-ink-900">{t.auth.loginTitle}</h1>
          <p className="mt-1 text-sm text-ink-500">{t.auth.loginSub}</p>
        </div>

        <div className="card-base p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input label={t.auth.identifier} name="identifier" placeholder="98765 43210" value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" />
            <div>
              <Input label={t.auth.password} name="password" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
              <div className="mt-2 flex items-center justify-end">
                <button type="button" className="text-xs font-medium text-navy-700 hover:underline" onClick={() => setNote(t.auth.forgotMsg)}>
                  {t.auth.forgot}
                </button>
              </div>
            </div>
            {note && <p className="text-sm text-ink-600">{note}</p>}
            {error && <ErrorState error={error} compact />}
            <Button type="submit" className="w-full" loading={loading} iconRight={<ArrowRight className="h-4 w-4" />}>
              {t.auth.loginBtn}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-ink-500">
            {t.auth.noAccount}{' '}
            <Link to="/register" className="font-medium text-navy-700 hover:underline">{t.common.register}</Link>
          </p>
        </div>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-ink-500">
          <Lock className="h-3 w-3" /> {t.footer.legalLines[2]}
        </p>
      </div>
    </div>
  )
}
