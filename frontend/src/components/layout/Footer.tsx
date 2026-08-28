import React from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { useLanguage } from '@/i18n/LanguageContext'
import { LogoMark } from './Logo'

const LAST_UPDATED = '28-08-2026'

export function Footer() {
  const { dict: t, lang } = useLanguage()
  const ext = (href: string, label: string) => (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-white hover:underline">
      {label} <ExternalLink className="h-3 w-3 opacity-60" />
    </a>
  )
  return (
    <footer className="bg-navy-900 text-navy-100">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <LogoMark className="h-9 w-9" />
              <span className="flex items-baseline gap-2">
                <span className="text-[18px] font-bold text-white">RinSetu</span>
                <span className="text-[12px] text-saffron-300">ऋण सेतु</span>
              </span>
            </div>
            <p className="mt-4 max-w-sm text-[13px] leading-relaxed text-navy-200">{t.footer.about}</p>
          </div>
          <div className="md:col-span-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white">{t.footer.product}</p>
            <ul className="mt-3 space-y-2 text-[13px]">
              <li><Link to="/assessment" className="hover:text-white hover:underline">{t.footer.links.recommender}</Link></li>
              <li><Link to="/assessment" className="hover:text-white hover:underline">{t.footer.links.calculator}</Link></li>
              <li><Link to="/assessment" className="hover:text-white hover:underline">{t.footer.links.locator}</Link></li>
              <li><Link to="/dashboard" className="hover:text-white hover:underline">{t.footer.links.assistant}</Link></li>
            </ul>
          </div>
          <div className="md:col-span-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white">{t.footer.resources}</p>
            <ul className="mt-3 space-y-2 text-[13px]">
              <li>{ext('https://nsfdc.nic.in/scheme', t.footer.links.nsfdc)}</li>
              <li>{ext('https://nbcfdc.gov.in/nbcfdc/web/en/loans-pattern-of-finance', t.footer.links.nbcfdc)}</li>
              <li>{ext('https://nstfdc.tribal.gov.in/', t.footer.links.nstfdc)}</li>
              <li>{ext('https://pmsuraj.dosje.gov.in/', t.footer.links.suraj)}</li>
            </ul>
          </div>
          <div className="md:col-span-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white">{t.footer.legal}</p>
            <ul className="mt-3 space-y-2 text-[13px] text-navy-200">
              {t.footer.legalLines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <div className="border-t border-navy-800">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-4 text-[12px] text-navy-300 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>{t.footer.copyright}</span>
          <span className="flex-shrink-0">{t.footer.lastUpdated}: {LAST_UPDATED} · {lang === 'hi' ? 'संस्करण' : 'Version'} 2.0</span>
        </div>
      </div>
      <div className="flex h-1" aria-hidden="true">
        <span className="flex-1 bg-[#FF9933]" />
        <span className="flex-1 bg-white" />
        <span className="flex-1 bg-[#138808]" />
      </div>
    </footer>
  )
}
