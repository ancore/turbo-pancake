// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { parseAmount } from './money'

export type ReceiptResult = {
  /** The total, when a "Total"-like line was found. */
  amountCents?: number
  /** Other amounts on the receipt, largest first, for the user to pick from. */
  candidates: number[]
  place?: string
  /** YYYY-MM-DD */
  date?: string
  /** HH:MM */
  time?: string
}

// "Total" in the languages of Switzerland (and English).
const TOTAL = /\b(total|totale|tot\.|summe|gesamt\w*|zu zahlen|zahlbetrag|endbetrag|rechnungsbetrag|betrag|à payer|a payer|montant|da pagare|importo|amount due|balance due|grand total|saldo)\b/i
// Lines that mention a total but are not the one to pay.
const NOT_TOTAL = /(mwst|mehrwertsteuer|\btva\b|\biva\b|\bvat\b|steuer|netto|\bnet\b|sub\s*total|zwischensumme|sous-total|subtotale|rückgeld|rueckgeld|retour|\brendu\b|\bresto\b|change|gegeben|donné|dato|\bbar\b|cash|espèces|contanti|trinkgeld|pourboire|mancia|rabatt|remise|sconto)/i
// not part of a longer number or a date such as 01.01.2030
const AMOUNT = /(?<![\d.,])(?:\d{1,3}(?:['’ ]\d{3})*|\d+)[.,]\d{2}(?![\d]|[.,]\d)/g

/** All money-looking amounts (with two decimals) in a line, as cents. */
function amountsIn(line: string): number[] {
  const out: number[] = []
  for (const m of line.matchAll(AMOUNT)) {
    const cents = parseAmount(m[0])
    if (cents) out.push(cents)
  }
  return out
}

function findDate(lines: string[], today: Date): string | undefined {
  const re = /(?<![\d.])(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?![\d])|(\d{4})-(\d{2})-(\d{2})/g
  for (const line of lines) {
    for (const m of line.matchAll(re)) {
      let y: number, mo: number, d: number
      if (m[4]) {
        ;[y, mo, d] = [+m[4], +m[5], +m[6]]
      } else {
        ;[d, mo] = [+m[1], +m[2]]
        y = +m[3] < 100 ? 2000 + +m[3] : +m[3]
      }
      const date = new Date(y, mo - 1, d)
      const valid = date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d
      const future = date.getTime() > today.getTime() + 36 * 3600 * 1000
      if (valid && !future && y >= 2000) {
        return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      }
    }
  }
  return undefined
}

function findTime(lines: string[]): string | undefined {
  const re = /(?<![\d:.])([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?(?!\d)/
  for (const line of lines) {
    if (/tel|fax|uid|iban/i.test(line)) continue
    const m = line.match(re)
    if (m) return `${m[1].padStart(2, '0')}:${m[2]}`
  }
  return undefined
}

function findPlace(lines: string[]): string | undefined {
  for (const line of lines.slice(0, 6)) {
    const letters = (line.match(/\p{L}/gu) ?? []).length
    if (letters < 3 || letters / line.length < 0.6) continue
    if (/@|www\.|https?:|tel|fax|mwst|uid|\bche-/i.test(line)) continue
    return line.replace(/\s+/g, ' ').trim().slice(0, 40)
  }
  return undefined
}

/** Pull the total, the place and the date out of OCR text. Everything is a suggestion to confirm. */
export function parseReceipt(text: string, today = new Date()): ReceiptResult {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)

  const totals: number[] = []
  lines.forEach((line, i) => {
    if (!TOTAL.test(line) || NOT_TOTAL.test(line)) return
    let found = amountsIn(line)
    // some receipts print the label and the amount as separate lines
    for (let k = 1; found.length === 0 && k <= 2 && lines[i + k]; k++) {
      if (!TOTAL.test(lines[i + k]) && !NOT_TOTAL.test(lines[i + k])) found = amountsIn(lines[i + k])
    }
    if (found.length) totals.push(found[found.length - 1])
  })

  const all = [...new Set(lines.flatMap(amountsIn))].sort((a, b) => b - a)
  const amountCents = totals.length ? Math.max(...totals) : undefined
  return {
    amountCents,
    candidates: amountCents === undefined ? all.slice(0, 5) : [],
    place: findPlace(lines),
    date: findDate(lines, today),
    time: findTime(lines),
  }
}

export type QrBill = {
  amountCents?: number
  currency: 'CHF' | 'EUR'
  creditor: string
}

/** Read a Swiss QR-bill ("SPC" payload). Returns null when the text is not one. */
export function parseSwissQrBill(raw: string): QrBill | null {
  const f = raw.split(/\r?\n/).map((l) => l.trim())
  if (f[0] !== 'SPC' || f.length < 20) return null
  const currency = f[19]
  if (currency !== 'CHF' && currency !== 'EUR') return null
  const amountText = f[18]
  const amountCents = amountText ? (parseAmount(amountText) ?? undefined) : undefined
  return { amountCents, currency, creditor: f[5] ?? '' }
}
