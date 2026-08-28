import type { CoreScheme, FundStatus, Lang } from '@/types'

const CORE_LABELS: Record<Lang, Record<string, string>> = {
  en: {
    micro_finance: 'Micro Finance Scheme',
    term_loan: 'Term Loan Scheme',
    educational_loan: 'Educational Loan Scheme',
    not_eligible: 'Not eligible',
  },
  hi: {
    micro_finance: 'माइक्रो फाइनेंस योजना',
    term_loan: 'टर्म लोन योजना',
    educational_loan: 'शिक्षा ऋण योजना',
    not_eligible: 'अपात्र',
  },
}

export function coreSchemeLabel(scheme: CoreScheme | string | null | undefined, lang: Lang = 'en'): string {
  if (!scheme) return '—'
  return CORE_LABELS[lang][scheme] ?? scheme
}

export function fundStatusTone(status: FundStatus | string): 'success' | 'warning' | 'danger' | 'neutral' {
  if (status === 'healthy') return 'success'
  if (status === 'high_npa') return 'warning'
  if (status === 'overdue') return 'danger'
  return 'neutral'
}

export const CATEGORY_LABELS: Record<Lang, Record<string, string>> = {
  en: { SCA: 'State Channelising Agency', PSB: 'Public Sector Bank', RRB: 'Regional Rural Bank', 'NBFC-MFI': 'NBFC – Micro Finance Institution' },
  hi: { SCA: 'राज्य चैनलाइज़िंग एजेंसी', PSB: 'सार्वजनिक क्षेत्र का बैंक', RRB: 'क्षेत्रीय ग्रामीण बैंक', 'NBFC-MFI': 'NBFC – सूक्ष्म वित्त संस्था' },
}
