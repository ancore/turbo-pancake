// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { describe, expect, it } from 'vitest'
import { prefillFromQrText, prefillFromReceiptText, prefillFromText } from './prefill'

const today = new Date(2026, 10, 27)

describe('prefillFromReceiptText', () => {
  it('fills in the total, place, date and time from pasted text', () => {
    const p = prefillFromReceiptText('Restaurant Sonne\n27.11.2026 12:41\nTotal CHF 44.70', today)
    expect(p).toMatchObject({ amountCents: 4470, place: 'Restaurant Sonne', date: '2026-11-27', time: '12:41' })
    expect(p.note).toEqual({ key: 'scanCheck' })
  })

  it('offers the amounts to choose from when no line says "total"', () => {
    const p = prefillFromReceiptText('Kiosk\nKaffee 3.50\nGipfeli 2.20', today)
    expect(p.amountCents).toBeUndefined()
    expect(p.candidates).toEqual([350, 220])
    expect(p.note?.key).toBe('scanPickAmount')
  })

  it('says so when nothing useful is in the text', () => {
    const p = prefillFromReceiptText('hello there', today)
    expect(p.amountCents).toBeUndefined()
    expect(p.candidates).toEqual([])
    expect(p.note).toEqual({ key: 'scanNothing', error: true })
  })
})

describe('prefillFromText', () => {
  const bill = ['SPC', '0200', '1', 'CH4431999123000889012', 'S', 'Muster AG', '', '', '', '', 'CH', '', '', '', '', '', '', '', '45.00', 'CHF', 'S', 'Pia', '', '', '', '', 'CH', 'NON', '', '', 'EPD'].join('\n')

  it('reads QR-bill text copied from a camera app', () => {
    expect(prefillFromText(bill, 'CHF')).toMatchObject({ amountCents: 4500, place: 'Muster AG' })
  })

  it('reads anything else as a receipt', () => {
    expect(prefillFromText('Kiosk\nTotal CHF 7.20', 'CHF', today).amountCents).toBe(720)
  })
})

describe('prefillFromQrText', () => {
  const lines = (amount: string, currency: string) =>
    ['SPC', '0200', '1', 'CH4431999123000889012', 'S', 'Muster AG', '', '', '', '', 'CH', '', '', '', '', '', '', '', amount, currency, 'S', 'Pia', '', '', '', '', 'CH', 'NON', '', '', 'EPD'].join('\n')

  it('fills in amount and creditor from a bill in the same currency', () => {
    const p = prefillFromQrText(lines('120.50', 'CHF'), 'CHF')
    expect(p).toMatchObject({ amountCents: 12050, place: 'Muster AG' })
    expect(p.note).toEqual({ key: 'scanCheck' })
  })

  it('warns when the bill is in another currency than the group', () => {
    const p = prefillFromQrText(lines('120.50', 'EUR'), 'CHF')
    expect(p.amountCents).toBe(12050)
    expect(p.note).toEqual({ key: 'scanCurrency', params: { bill: 'EUR', group: 'CHF' }, error: true })
  })

  it('refuses a QR code that is not a Swiss QR-bill', () => {
    expect(prefillFromQrText('https://example.com', 'CHF').note).toEqual({ key: 'scanQrNotBill', error: true })
  })
})
