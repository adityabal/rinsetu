import React from 'react'
import { useLanguage } from '@/i18n/LanguageContext'
import { Segmented } from '@/components/ui/Segmented'

export function LanguageToggle({ size = 'sm' }: { size?: 'xs' | 'sm' }) {
  const { lang, setLang, dict } = useLanguage()
  return (
    <Segmented
      ariaLabel={dict.common.language}
      size={size}
      value={lang}
      onChange={setLang}
      options={[
        { value: 'en', label: 'EN' },
        { value: 'hi', label: 'हिंदी' },
      ]}
    />
  )
}
