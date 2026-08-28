import React from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, BrainCircuit, Calculator, MapPinned, ShieldCheck, MessageSquareText, FileText, ExternalLink,
  Landmark, Building2, Users, ChevronRight, CheckCircle2, Megaphone, Smartphone,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/context/AuthContext'
import { useLanguage } from '@/i18n/LanguageContext'

const SERVICE_ICONS = [BrainCircuit, Calculator, MapPinned, ShieldCheck, MessageSquareText, FileText]
const SERVICE_LINKS = ['/assessment', '/assessment', '/assessment', '/register', '/dashboard', '/assessment']

export default function Landing() {
  const { dict: t, lang } = useLanguage()
  const { isAuthenticated } = useAuth()
  const L = t.landing

  return (
    <div className="gov-page bg-white">
      {/* Updates ticker */}
      <div className="border-b border-ink-200 bg-saffron-50">
        <div className="mx-auto flex max-w-7xl items-stretch px-4 sm:px-6 lg:px-8">
          <div className="flex flex-shrink-0 items-center gap-1.5 border-r border-saffron-200 py-2 pr-3 text-[12px] font-semibold uppercase tracking-wide text-saffron-800">
            <Megaphone className="h-3.5 w-3.5" /> {L.updatesLabel}
          </div>
          <div className="relative flex-1 overflow-hidden py-2" aria-live="off">
            <div className="ticker-track text-[13px] text-ink-700">
              {[...L.updates, ...L.updates].map((u, i) => (
                <span key={i} className="mx-8 inline-flex items-center gap-2">
                  <span className="rounded-sm bg-saffron-500 px-1 text-[10px] font-bold uppercase text-white">{lang === 'hi' ? 'नया' : 'New'}</span>
                  {u}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Hero */}
      <section className="gov-pattern border-b border-ink-200">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-16">
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-2 rounded-sm border border-navy-200 bg-white px-2.5 py-1 text-[12px] font-medium text-navy-800">
              <Landmark className="h-3.5 w-3.5 text-saffron-600" /> {L.heroKicker}
            </p>
            <h1 className="mt-4 max-w-2xl text-[2rem] font-bold leading-[1.15] text-navy-900 sm:text-[2.6rem]">{L.headline}</h1>
            <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-ink-700">{L.sub}</p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              {isAuthenticated ? (
                <Link to="/assessment"><Button size="lg" iconRight={<ArrowRight className="h-4 w-4" />}>{L.ctaStart}</Button></Link>
              ) : (
                <>
                  <Link to="/register"><Button size="lg" iconRight={<ArrowRight className="h-4 w-4" />}>{L.ctaRegister}</Button></Link>
                  <Link to="/login"><Button size="lg" variant="outline">{L.ctaSignIn}</Button></Link>
                </>
              )}
            </div>
            <p className="mt-5 flex items-center gap-2 text-[12.5px] text-ink-600"><Smartphone className="h-3.5 w-3.5" /> {L.heroNote}</p>
          </div>
          <div className="flex justify-center lg:col-span-5 lg:justify-end">
            <PhoneMockup labels={L.phone} />
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-b border-ink-200 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 divide-y divide-ink-200 px-4 sm:px-6 md:grid-cols-4 md:divide-x md:divide-y-0 lg:px-8">
          {L.stats.map((s) => (
            <div key={s.label} className="px-4 py-6 md:first:pl-0">
              <p className="text-[28px] font-bold tabular text-navy-800">{s.value}</p>
              <p className="mt-1 text-[13px] text-ink-600">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Services */}
      <section id="services" className="bg-ink-50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="gov-title">{L.servicesTitle}</h2>
          <p className="mt-3 max-w-2xl text-[14.5px] text-ink-600">{L.servicesSub}</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {L.services.map((s, i) => {
              const Icon = SERVICE_ICONS[i]
              return (
                <Link key={s.title} to={SERVICE_LINKS[i]} className="gov-tile group">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-navy-50 text-navy-700"><Icon className="h-5 w-5" /></span>
                  <h3 className="mt-4 text-[16px] font-semibold text-ink-900">{s.title}</h3>
                  <p className="mt-2 flex-1 text-[13.5px] leading-relaxed text-ink-600">{s.desc}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold text-navy-700 group-hover:underline">
                    {L.learnMore} <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="border-y border-ink-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="gov-title">{L.howTitle}</h2>
          <p className="mt-3 max-w-2xl text-[14.5px] text-ink-600">{L.howSub}</p>
          <ol className="mt-8 grid gap-6 md:grid-cols-5">
            {L.steps.map((s, i) => (
              <li key={s.title} className="relative border-l-2 border-navy-200 pl-4 md:border-l-0 md:border-t-2 md:pl-0 md:pt-5">
                <span className="absolute -left-[13px] top-0 flex h-6 w-6 items-center justify-center rounded-full bg-navy-800 text-[11px] font-bold text-white md:-top-[13px] md:left-0">{i + 1}</span>
                <h3 className="text-[15px] font-semibold text-ink-900">{s.title}</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-600">{s.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Schemes covered */}
      <section id="schemes" className="bg-ink-50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="gov-title">{L.schemesTitle}</h2>
          <p className="mt-3 max-w-2xl text-[14.5px] text-ink-600">{L.schemesSub}</p>
          <div className="mt-6 overflow-x-auto border border-ink-200 bg-white">
            <table className="w-full min-w-[720px] text-[13.5px]">
              <thead className="bg-navy-800 text-left text-white">
                <tr>
                  {[L.schemeTable.scheme, L.schemeTable.projectCost, L.schemeTable.maxLoan, L.schemeTable.rate, L.schemeTable.moratorium, L.schemeTable.tenure].map((h) => (
                    <th key={h} className="px-4 py-3 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="tabular">
                {[
                  [lang === 'hi' ? 'माइक्रो फाइनेंस योजना' : 'Micro Finance Scheme', '≤ ₹1.40 lakh', '₹1.25 lakh', '6.5% – 8%', lang === 'hi' ? '3 महीने' : '3 months', lang === 'hi' ? '3 वर्ष तक' : 'up to 3 years'],
                  [lang === 'hi' ? 'टर्म लोन योजना' : 'Term Loan Scheme', '₹1.40 – ₹50 lakh', '₹45 lakh', '6.5% – 10%', lang === 'hi' ? '6 महीने' : '6 months', lang === 'hi' ? '7 वर्ष तक' : 'up to 7 years'],
                  [lang === 'hi' ? 'शिक्षा ऋण योजना' : 'Educational Loan Scheme', lang === 'hi' ? 'पाठ्यक्रम शुल्क' : 'Course fee', '₹40 lakh', '6.5% – 8%', lang === 'hi' ? 'पाठ्यक्रम + 1 वर्ष' : 'course + 1 year', lang === 'hi' ? '12 वर्ष तक' : 'up to 12 years'],
                ].map((row, ri) => (
                  <tr key={row[0]} className={ri % 2 ? 'bg-ink-50/60' : 'bg-white'}>
                    {row.map((cell, i) => (
                      <td key={i} className={`border-t border-ink-200 px-4 py-3 ${i === 0 ? 'font-semibold text-ink-900' : 'text-ink-700'}`}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[12px] text-ink-500">{L.schemeSource}</p>
        </div>
      </section>

      {/* Channel finance ecosystem */}
      <section className="border-y border-ink-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="gov-title">{L.ecosystemTitle}</h2>
          <p className="mt-3 max-w-2xl text-[14.5px] text-ink-600">{L.ecosystemSub}</p>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {L.ecosystem.map((e, i) => {
              const Icon = [Landmark, Building2, Users][i]
              return (
                <li key={e.title} className="relative border border-ink-200 bg-ink-50 p-5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-navy-800 text-white"><Icon className="h-5 w-5" /></span>
                    <h3 className="text-[15px] font-semibold text-ink-900">{e.title}</h3>
                  </div>
                  <p className="mt-3 text-[13.5px] leading-relaxed text-ink-600">{e.desc}</p>
                  {i < 2 && (
                    <span className="absolute -right-3 top-1/2 hidden h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-ink-200 bg-white text-navy-700 md:flex">
                      <ChevronRight className="h-4 w-4" />
                    </span>
                  )}
                </li>
              )
            })}
          </ol>
        </div>
      </section>

      {/* Important links + CTA */}
      <section className="bg-ink-50">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-7">
            <h2 className="gov-title">{L.linksTitle}</h2>
            <ul className="mt-6 divide-y divide-ink-200 border-y border-ink-200 bg-white">
              {L.links.map((l) => (
                <li key={l.href}>
                  <a href={l.href} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 px-4 py-3 text-[13.5px] text-navy-800 hover:bg-navy-50">
                    <span className="flex items-center gap-2"><ChevronRight className="h-3.5 w-3.5 text-saffron-600" /> {l.label}</span>
                    <ExternalLink className="h-3.5 w-3.5 flex-shrink-0 text-ink-400" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-5">
            <div className="border border-navy-200 bg-navy-900 p-7 text-white">
              <h2 className="text-[22px] font-bold">{L.ctaBandTitle}</h2>
              <p className="mt-2 text-[14px] text-navy-200">{L.ctaBandSub}</p>
              <ul className="mt-5 space-y-2 text-[13.5px] text-navy-100">
                {L.steps.slice(0, 3).map((s) => (
                  <li key={s.title} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-saffron-400" /> {s.title}</li>
                ))}
              </ul>
              <Link to={isAuthenticated ? '/assessment' : '/register'} className="mt-6 inline-block">
                <Button size="lg" variant="accent" iconRight={<ArrowRight className="h-4 w-4" />}>{isAuthenticated ? L.ctaStart : L.ctaRegister}</Button>
              </Link>
            </div>
            <p className="mt-4 text-[12px] leading-relaxed text-ink-500">{L.disclaimer}</p>
          </div>
        </div>
      </section>
    </div>
  )
}

function PhoneMockup({ labels }: { labels: { screenTitle: string; scheme: string; official: string; confidence: string; eligible: string; emi: string; partner: string; partnerName: string; status: string; recommended: string; interest: string; principal: string; download: string } }) {
  return (
    <div className="relative">
      <div className="absolute -inset-6 -z-0 rounded-full bg-navy-100/60 blur-2xl" aria-hidden="true" />
      <div className="relative w-[272px] rounded-[2.4rem] border-[9px] border-ink-900 bg-ink-900 shadow-pop">
        <div className="absolute left-1/2 top-0 z-10 h-5 w-28 -translate-x-1/2 rounded-b-2xl bg-ink-900" aria-hidden="true" />
        <div className="h-[540px] overflow-hidden rounded-[1.9rem] bg-ink-50">
          <div className="flex items-center justify-between bg-white px-4 pb-2 pt-7 text-[10px] text-ink-500">
            <span className="font-semibold text-ink-900">RinSetu</span>
            <span>EN · हिंदी</span>
          </div>
          <div className="space-y-3 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">{labels.screenTitle}</p>
            <div className="rounded-xl bg-navy-800 p-3 text-white">
              <span className="inline-flex items-center gap-1 rounded bg-saffron-500 px-1.5 py-0.5 text-[9px] font-semibold uppercase">
                <CheckCircle2 className="h-2.5 w-2.5" /> {labels.recommended}
              </span>
              <p className="mt-2 text-[17px] font-bold leading-tight">{labels.scheme}</p>
              <p className="text-[10px] text-navy-200">{labels.official}</p>
              <div className="mt-2.5 flex items-center justify-between text-[9.5px] text-navy-200">
                <span>{labels.confidence}</span><span className="font-mono text-white">99.7%</span>
              </div>
              <div className="mt-1 h-1 rounded-full bg-white/15"><div className="h-1 w-[99.7%] rounded-full bg-saffron-400" /></div>
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-2 text-[10px]">
                <div><p className="text-navy-300">{labels.interest}</p><p className="font-semibold">6.5% – 10%</p></div>
                <div><p className="text-navy-300">{labels.eligible}</p><p className="font-semibold">₹27,00,000</p></div>
              </div>
            </div>
            <div className="rounded-xl border border-ink-200 bg-white p-3">
              <p className="text-[10px] text-ink-500">{labels.emi}</p>
              <p className="text-[18px] font-bold tabular text-navy-800">₹43,766</p>
              <div className="mt-2 flex h-1.5 overflow-hidden rounded-full"><span className="w-[73%] bg-navy-700" /><span className="w-[27%] bg-saffron-500" /></div>
              <div className="mt-1 flex justify-between text-[9.5px] text-ink-500"><span>{labels.principal} ₹27.0 L</span><span>{labels.interest} ₹9.8 L</span></div>
            </div>
            <div className="rounded-xl border border-ink-200 bg-white p-3">
              <p className="text-[10px] text-ink-500">{labels.partner}</p>
              <p className="mt-0.5 flex items-center gap-1 text-[12px] font-semibold text-ink-900"><Landmark className="h-3 w-3 text-navy-600" /> {labels.partnerName}</p>
              <p className="mt-0.5 flex items-center gap-1 text-[10px] text-success-700"><ShieldCheck className="h-3 w-3" /> {labels.status}</p>
            </div>
            <div className="rounded-lg bg-navy-800 py-2 text-center text-[11px] font-semibold text-white">{labels.download}</div>
          </div>
        </div>
      </div>
    </div>
  )
}
