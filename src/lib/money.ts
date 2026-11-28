// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { numberLocale, type FormatRegion, type Lang } from './i18n.svelte'

export const CURRENCIES = ['CHF', 'EUR', 'USD', 'GBP'] as const
export const DEFAULT_CURRENCY = 'CHF'

/**
 * Parse what people type into whole cents: "24.50", "24,5", ".50", "12.-", "1’200.00", "1.234,50",
 * "CHF 24.50". Returns null if invalid or not positive. "1.234" is rejected on purpose: it could be
 * 1.23 or 1234, so the user has to say which.
 */
export function parseAmount(input: string): number | null {
  let s = input.trim().replace(/[\s'’ʼ]/g, '')
  // a currency typed or pasted with the number: "CHF 24.50", "24.50 CHF", "Fr. 24.50", "€24,50"
  s = s.replace(/^(chf|eur|usd|gbp|sfr|fr|€|\$|£)\.?/i, '').replace(/(chf|eur|usd|gbp|sfr|fr|€|\$|£)\.?$/i, '')
  // Swiss "no cents" notation: "12.-", "12.–", "12,-"
  s = s.replace(/[.,][-–—]+$/, '')
  // ".50" means 0.50 and "24." means 24
  s = s.replace(/[.,]$/, '')
  if (/^[.,]\d/.test(s)) s = '0' + s
  // "1.234,50" or "1,234.50": the separator that comes last is the decimal one
  if (s.includes(',') && s.includes('.')) {
    const decimal = s.lastIndexOf(',') > s.lastIndexOf('.') ? ',' : '.'
    s = s.split(decimal === ',' ? '.' : ',').join('')
  }
  s = s.replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null
  const cents = Math.round(parseFloat(s) * 100)
  return cents > 0 ? cents : null
}

export function formatMoney(
  cents: number,
  currency: string,
  lang: Lang,
  formats?: FormatRegion,
): string {
  return new Intl.NumberFormat(numberLocale(lang, formats), { style: 'currency', currency }).format(
    cents / 100,
  )
}

/** "24.50" for an edit field. */
export function amountToInput(cents: number): string {
  return (cents / 100).toFixed(2)
}

/** Split a total equally; the leftover cents go to the first people in the list. */
export function splitEqual(total: number, ids: string[]): Record<string, number> {
  const out: Record<string, number> = {}
  if (ids.length === 0) return out
  const base = Math.floor(total / ids.length)
  let rest = total - base * ids.length
  for (const id of ids) {
    out[id] = base + (rest > 0 ? 1 : 0)
    if (rest > 0) rest--
  }
  return out
}

/** Like parseAmount, but empty or zero is valid and means 0. Returns null only for invalid text. */
export function parseAmountOrZero(input: string): number | null {
  const s = input.trim()
  if (!s) return 0
  return parseAmount(s) ?? (/^0+([.,]0{1,2})?$/.test(s) ? 0 : null)
}

/** Split a total by integer weights (largest remainder), so the parts always add up to the total. */
export function splitByWeights(total: number, weights: Record<string, number>): Record<string, number> {
  const ids = Object.keys(weights)
  const sumW = ids.reduce((a, id) => a + weights[id], 0)
  const out: Record<string, number> = {}
  if (ids.length === 0 || sumW <= 0 || total <= 0) {
    for (const id of ids) out[id] = 0
    return out
  }
  let used = 0
  const rem: { id: string; r: number }[] = []
  for (const id of ids) {
    const num = total * weights[id]
    out[id] = Math.floor(num / sumW)
    used += out[id]
    rem.push({ id, r: num % sumW })
  }
  rem.sort((a, b) => b.r - a.r)
  for (let i = 0; i < total - used; i++) out[rem[i % rem.length].id]++
  return out
}
