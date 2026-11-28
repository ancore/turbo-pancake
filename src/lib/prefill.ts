// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import type { MessageKey } from './i18n.svelte'
import { parseReceipt, parseSwissQrBill } from './receipt'

/** What a scan or a pasted receipt found, to prefill a new expense. Always a suggestion. */
export type Prefill = {
  amountCents?: number
  place?: string
  date?: string
  time?: string
  /** Amounts to choose from when no total could be told apart. */
  candidates: number[]
  note?: { key: MessageKey; params?: Record<string, string | number>; error?: boolean }
}

/**
 * From pasted text: a Swiss QR-bill's text (copied from a camera app's QR scanner) starts with "SPC" and is
 * read as a bill; anything else is read as a receipt.
 */
export const isSwissQrBill = (text: string): boolean => /^\s*SPC\r?\n/.test(text)

export function prefillFromText(text: string, groupCurrency: string, today = new Date()): Prefill {
  return isSwissQrBill(text) ? prefillFromQrText(text, groupCurrency) : prefillFromReceiptText(text, today)
}

/** From the text of a receipt (pasted from the phone's own text recognition, for example). */
export function prefillFromReceiptText(text: string, today = new Date()): Prefill {
  const r = parseReceipt(text, today)
  return {
    amountCents: r.amountCents,
    place: r.place,
    date: r.date,
    time: r.time,
    candidates: r.candidates,
    note: r.amountCents
      ? { key: 'scanCheck' }
      : r.candidates.length
        ? { key: 'scanPickAmount' }
        : { key: 'scanNothing', error: true },
  }
}

/** From the text inside a QR code. Only a Swiss QR-bill is understood. */
export function prefillFromQrText(raw: string, groupCurrency: string): Prefill {
  const bill = parseSwissQrBill(raw)
  if (!bill) return { candidates: [], note: { key: 'scanQrNotBill', error: true } }
  return {
    amountCents: bill.amountCents,
    place: bill.creditor || undefined,
    candidates: [],
    note:
      bill.currency === groupCurrency
        ? { key: 'scanCheck' }
        : { key: 'scanCurrency', params: { bill: bill.currency, group: groupCurrency }, error: true },
  }
}
