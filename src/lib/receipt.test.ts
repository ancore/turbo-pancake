// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { describe, expect, it } from 'vitest'
import { parseReceipt, parseSwissQrBill } from './receipt'

const today = new Date(2026, 10, 27)

describe('parseReceipt', () => {
  it('reads a German restaurant receipt', () => {
    const r = parseReceipt(
      `Restaurant Sonne
Bahnhofstrasse 12
8000 Zürich
Tel 044 123 45 67
27.11.2026 12:41
2 Rösti 36.00
1 Cola 4.50
1 Kaffee 4.20
Zwischensumme 44.70
MwSt 8.1% 3.35
Total CHF 44.70
Bar 50.00
Rückgeld 5.30`,
      today,
    )
    expect(r.amountCents).toBe(4470)
    expect(r.place).toBe('Restaurant Sonne')
    expect(r.date).toBe('2026-11-27')
    expect(r.time).toBe('12:41')
    expect(r.candidates).toEqual([])
  })

  it('finds a total whose label and amount are on separate lines, with apostrophes', () => {
    const r = parseReceipt(`Hotel Alpina\nGesamtbetrag\n1'234.50\nDatum 03.11.26`, today)
    expect(r.amountCents).toBe(123450)
    expect(r.date).toBe('2026-11-03')
  })

  it('reads French receipts with decimal commas', () => {
    const r = parseReceipt(`Café du Centre\nSous-total 20,00\nTVA 2,5% 0,50\nTOTAL 20,50\nRendu 0,00`, today)
    expect(r.amountCents).toBe(2050)
    expect(r.place).toBe('Café du Centre')
  })

  it('reads Italian receipts', () => {
    expect(parseReceipt(`Trattoria Roma\nTotale da pagare € 62,00\nResto 0,00`, today).amountCents).toBe(6200)
  })

  it('offers candidates when there is no total line, and ignores future dates', () => {
    const r = parseReceipt(`Kiosk\nKaffee 3.50\nGipfeli 2.20\nBezahlt 10.00\n01.01.2030`, today)
    expect(r.amountCents).toBeUndefined()
    expect(r.candidates).toEqual([1000, 350, 220])
    expect(r.date).toBeUndefined()
  })

  it('does not take a date, a quantity or a phone number for an amount', () => {
    expect(parseReceipt('Total\n3 x 12\nTel 044 123 45 67\n01.01.2025', today).candidates).toEqual([])
  })

  it('reads a time, but not from a phone line', () => {
    expect(parseReceipt('Kiosk\n9:05 Uhr\nTotal 3.50', today).time).toBe('09:05')
    expect(parseReceipt('Tel 12:30\nTotal 3.50', today).time).toBeUndefined()
    expect(parseReceipt('Total 12.50\n1.234,50', today).time).toBeUndefined()
  })
})

describe('parseSwissQrBill', () => {
  const lines = [
    'SPC', '0200', '1', 'CH4431999123000889012',
    'S', 'Max Muster & Söhne', 'Musterstrasse', '123', '8000', 'Seldwyla', 'CH',
    '', '', '', '', '', '', '',
    '1949.75', 'CHF',
    'S', 'Pia-Maria Rutschmann', 'Marktgasse', '28', '9400', 'Rorschach', 'CH',
    'QRR', '210000000003139471430009017', 'Order of 15 June 2020', 'EPD',
  ]
  const qr = lines.join('\r\n')

  it('reads amount, currency and creditor', () => {
    expect(parseSwissQrBill(qr)).toEqual({ amountCents: 194975, currency: 'CHF', creditor: 'Max Muster & Söhne' })
  })
  it('allows a bill without an amount', () => {
    expect(parseSwissQrBill(qr.replace('1949.75', ''))?.amountCents).toBeUndefined()
  })
  it('works with plain line breaks too', () => {
    expect(parseSwissQrBill(lines.join('\n'))?.amountCents).toBe(194975)
  })
  it('rejects other QR codes and other currencies', () => {
    expect(parseSwissQrBill('https://example.com')).toBeNull()
    expect(parseSwissQrBill(qr.replace('CHF', 'USD'))).toBeNull()
  })
})
