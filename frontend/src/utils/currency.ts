/** Indian currency & number formatting helpers. */

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const inrPrecise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
const num = new Intl.NumberFormat('en-IN')

export function formatINR(value: number | null | undefined, precise = false): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—'
  return precise ? inrPrecise.format(value) : inr.format(value)
}

/** ₹1.25 lakh / ₹45 lakh / ₹1.2 crore style short form. */
export function formatINRShort(value: number | null | undefined): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—'
  const abs = Math.abs(value)
  if (abs >= 1e7) return `₹${trim(value / 1e7)} crore`
  if (abs >= 1e5) return `₹${trim(value / 1e5)} lakh`
  return inr.format(value)
}

function trim(v: number): string {
  const s = v.toFixed(2)
  return s.replace(/\.?0+$/, '')
}

export function formatNumber(value: number | null | undefined): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—'
  return num.format(value)
}

export function formatPercent(value: number | null | undefined, digits = 2): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—'
  return `${Number(value.toFixed(digits))}%`
}

export function monthsToYearsMonths(months: number | null | undefined, lang: 'en' | 'hi' = 'en'): string {
  if (months === undefined || months === null || Number.isNaN(months)) return '—'
  const years = Math.floor(months / 12)
  const rem = months % 12
  const parts: string[] = []
  if (lang === 'hi') {
    if (years > 0) parts.push(`${years} वर्ष`)
    if (rem > 0) parts.push(`${rem} महीने`)
    return parts.length ? parts.join(' ') : '0 महीने'
  }
  if (years > 0) parts.push(`${years} ${years > 1 ? 'years' : 'year'}`)
  if (rem > 0) parts.push(`${rem} ${rem > 1 ? 'months' : 'month'}`)
  return parts.length ? parts.join(' ') : '0 months'
}
