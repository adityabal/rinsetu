import React, { useCallback, useEffect, useState } from 'react'
import { Accessibility } from 'lucide-react'
import { useLanguage } from '@/i18n/LanguageContext'
import { readStorage, writeStorage } from '@/utils/storage'
import { LanguageToggle } from './LanguageToggle'

const FONT_KEY = 'rinsetu.fontScale'
const SCALES = [0.875, 1, 1.125] as const

/**
 * Government-portal style utility strip (GIGW pattern): tricolour rule, skip link,
 * screen-reader link, text-size controls and the language switcher.
 */
export function GovBar() {
  const { dict: t } = useLanguage()
  const [scaleIdx, setScaleIdx] = useState<number>(() => {
    const stored = readStorage<number>(FONT_KEY, 1)
    const idx = SCALES.indexOf(stored as (typeof SCALES)[number])
    return idx === -1 ? 1 : idx
  })

  useEffect(() => {
    document.documentElement.style.fontSize = `${SCALES[scaleIdx] * 100}%`
    writeStorage(FONT_KEY, SCALES[scaleIdx])
  }, [scaleIdx])

  const setScale = useCallback((i: number) => setScaleIdx(Math.max(0, Math.min(SCALES.length - 1, i))), [])

  return (
    <div className="print:hidden">
      <div className="flex h-1" aria-hidden="true">
        <span className="flex-1 bg-[#FF9933]" />
        <span className="flex-1 bg-white" />
        <span className="flex-1 bg-[#138808]" />
      </div>
      <div className="bg-navy-900 text-[11.5px] text-navy-100">
        <div className="mx-auto flex h-8 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <p className="truncate">
            <span className="font-medium text-white">भारत · India</span>
            <span className="mx-2 text-navy-400">|</span>
            <span className="hidden sm:inline">{t.landing.govLine}</span>
            <span className="sm:hidden">SIH 2026 · SIH26092</span>
          </p>
          <div className="flex flex-shrink-0 items-center gap-3">
            <a href="#main" className="hidden hover:text-white hover:underline md:inline">{t.nav.skipToContent}</a>
            <a href="#main" className="hidden items-center gap-1 hover:text-white hover:underline lg:inline-flex">
              <Accessibility className="h-3 w-3" /> {t.nav.screenReader}
            </a>
            <div className="hidden items-center gap-0.5 sm:flex" role="group" aria-label={t.nav.fontSize}>
              {(['A-', 'A', 'A+'] as const).map((label, i) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setScale(i)}
                  aria-pressed={scaleIdx === i}
                  className={`rounded px-1.5 py-0.5 font-medium leading-none ${scaleIdx === i ? 'bg-white text-navy-900' : 'text-navy-100 hover:bg-navy-800 hover:text-white'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <LanguageToggle size="xs" />
          </div>
        </div>
      </div>
    </div>
  )
}
