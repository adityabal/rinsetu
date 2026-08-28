import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import en, { Dictionary } from './en'
import hi from './hi'
import { readStorage, writeStorage } from '@/utils/storage'

export type Lang = 'en' | 'hi'

const DICTS: Record<Lang, Dictionary> = { en, hi }
const STORAGE_KEY = 'rinsetu.lang'

interface LanguageContextValue {
  lang: Lang
  setLang: (l: Lang) => void
  dict: Dictionary
  /** Interpolate `{key}` placeholders in a dictionary string. */
  fmt: (template: string, vars?: Record<string, string | number>) => string
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined)

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const stored = readStorage<Lang | null>(STORAGE_KEY, null)
    return stored === 'hi' ? 'hi' : 'en'
  })

  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    writeStorage(STORAGE_KEY, l)
  }, [])

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const fmt = useCallback((template: string, vars?: Record<string, string | number>) => {
    if (!vars) return template
    return template.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`))
  }, [])

  const value = useMemo(() => ({ lang, setLang, dict: DICTS[lang], fmt }), [lang, setLang, fmt])
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider')
  return ctx
}

/** Shorthand: `const t = useT()` then `t.assessment.title`. */
export function useT(): Dictionary {
  return useLanguage().dict
}
