import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as authApi from '@/api/auth'
import { TOKEN_KEY } from '@/api/client'
import { readStorage, removeStorage, writeStorage } from '@/utils/storage'
import type { AuthResponse, Category, RegisterRequest, User } from '@/types'

/**
 * Server-backed authentication. The backend issues an opaque bearer token
 * (POST /auth/login, /auth/register); it is kept in localStorage and attached
 * by the axios interceptor in api/client.ts. On load we re-validate it with
 * GET /auth/me so a stale token never shows a "logged in" UI.
 */

interface AuthContextValue {
  user: User | null
  isAuthenticated: boolean
  isReady: boolean
  login: (identifier: string, password: string) => Promise<User>
  register: (payload: RegisterRequest) => Promise<User>
  logout: () => Promise<void>
  refresh: () => Promise<void>
  linkAadhaar: (txnId: string, categoryDeclared?: Category) => Promise<User>
  declareCategory: (category: Category) => Promise<User>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)
const USER_KEY = 'rinsetu.auth.user'

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => readStorage<User | null>(USER_KEY, null))
  const [isReady, setReady] = useState(false)

  const applyAuth = useCallback((res: AuthResponse) => {
    writeStorage(TOKEN_KEY, res.token)
    writeStorage(USER_KEY, res.user)
    setUser(res.user)
    return res.user
  }, [])

  const refresh = useCallback(async () => {
    const token = readStorage<string | null>(TOKEN_KEY, null)
    if (!token) {
      setUser(null)
      removeStorage(USER_KEY)
      return
    }
    try {
      const me = await authApi.me()
      setUser(me)
      writeStorage(USER_KEY, me)
    } catch (e) {
      const kind = (e as { kind?: string })?.kind
      if (kind === 'auth') {
        removeStorage(TOKEN_KEY)
        removeStorage(USER_KEY)
        setUser(null)
      }
      // network errors keep the cached user so the UI stays usable offline
    }
  }, [])

  useEffect(() => {
    refresh().finally(() => setReady(true))
  }, [refresh])

  const login = useCallback(async (identifier: string, password: string) => applyAuth(await authApi.login(identifier, password)), [applyAuth])
  const register = useCallback(async (payload: RegisterRequest) => applyAuth(await authApi.register(payload)), [applyAuth])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } catch {
      /* token may already be invalid */
    }
    removeStorage(TOKEN_KEY)
    removeStorage(USER_KEY)
    setUser(null)
  }, [])

  const linkAadhaar = useCallback(async (txnId: string, categoryDeclared?: Category) => {
    const res = await authApi.linkAadhaar(txnId, categoryDeclared)
    setUser(res.user)
    writeStorage(USER_KEY, res.user)
    return res.user
  }, [])

  const declareCategory = useCallback(async (category: Category) => {
    const u = await authApi.declareCategory(category)
    setUser(u)
    writeStorage(USER_KEY, u)
    return u
  }, [])

  const value = useMemo(
    () => ({ user, isAuthenticated: !!user, isReady, login, register, logout, refresh, linkAadhaar, declareCategory }),
    [user, isReady, login, register, logout, refresh, linkAadhaar, declareCategory],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
