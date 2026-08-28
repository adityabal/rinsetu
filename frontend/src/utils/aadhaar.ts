/**
 * Client-side Aadhaar format check: 12 digits, first digit 2-9, Verhoeff checksum.
 * Mirrors backend/aadhaar.py so obvious typos are caught before an OTP request.
 */
const D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5], [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7], [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3], [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
]
const P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4], [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7], [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
]

export function normaliseAadhaar(raw: string): string {
  return (raw || '').replace(/[\s-]/g, '')
}

export function formatAadhaar(raw: string): string {
  const d = normaliseAadhaar(raw).slice(0, 12)
  return d.replace(/(\d{4})(?=\d)/g, '$1 ').trim()
}

export function verhoeffValid(num: string): boolean {
  let c = 0
  const digits = num.split('').reverse()
  for (let i = 0; i < digits.length; i++) c = D[c][P[i % 8][Number(digits[i])]]
  return c === 0
}

export type AadhaarCheck = { valid: true; number: string } | { valid: false; reason: 'length' | 'prefix' | 'checksum' }

export function checkAadhaar(raw: string): AadhaarCheck {
  const num = normaliseAadhaar(raw)
  if (!/^\d{12}$/.test(num)) return { valid: false, reason: 'length' }
  if (num[0] === '0' || num[0] === '1') return { valid: false, reason: 'prefix' }
  if (!verhoeffValid(num)) return { valid: false, reason: 'checksum' }
  return { valid: true, number: num }
}
