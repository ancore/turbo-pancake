// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { describe, expect, it } from 'vitest'
import {
  amountToInput,
  formatMoney,
  parseAmount,
  parseAmountOrZero,
  splitByWeights,
  splitEqual,
} from './money'

describe('parseAmount', () => {
  it.each([
    ['24.50', 2450],
    ['24,50', 2450],
    ['24.5', 2450],
    ['24,5', 2450],
    ['24', 2400],
    ['0.05', 5],
    ['0.29', 29], // 0.29 * 100 is 28.999… in floating point
    ['1234.50', 123450],
  ])('reads %s', (text, cents) => expect(parseAmount(text)).toBe(cents))

  it.each([
    ["1'234.50", 123450],
    ['1’200.50', 120050],
    ['1.234,50', 123450],
    ['1,234.50', 123450],
    ['1 234,50', 123450],
  ])('reads thousands separators in %s', (text, cents) => expect(parseAmount(text)).toBe(cents))

  it.each([
    ['.50', 50],
    [',50', 50],
    ['24.', 2400],
    ['24,', 2400],
  ])('reads a lone separator in %s', (text, cents) => expect(parseAmount(text)).toBe(cents))

  it.each(['12.-', '12.–', '12,-', '12.—'])('reads the Swiss no-cents notation %s', (text) =>
    expect(parseAmount(text)).toBe(1200),
  )

  it.each(['CHF 24.50', '24.50 CHF', 'Fr. 24.50', '€24,50', '$ 24.50'])(
    'ignores a currency in %s',
    (text) => expect(parseAmount(text)).toBe(2450),
  )

  it.each(['1.234', '1,234', '24.505', '0', '0.00', '-5', 'abc', '', '24.50.1', '1,2,3', 'CHF', '.', '-'])(
    'rejects %j',
    (text) => expect(parseAmount(text)).toBeNull(),
  )
})

describe('parseAmountOrZero', () => {
  it('treats empty and zero as 0', () => {
    expect(parseAmountOrZero('')).toBe(0)
    expect(parseAmountOrZero('0')).toBe(0)
    expect(parseAmountOrZero('0.00')).toBe(0)
  })
  it('reads real amounts and rejects text', () => {
    expect(parseAmountOrZero('2,5')).toBe(250)
    expect(parseAmountOrZero('z')).toBeNull()
  })
})

describe('splitEqual', () => {
  it('gives the leftover cents to the first people', () => {
    expect(splitEqual(1000, ['a', 'b', 'c'])).toEqual({ a: 334, b: 333, c: 333 })
  })
  it('always adds up to the total', () => {
    for (let total = 0; total <= 250; total++) {
      for (let n = 1; n <= 7; n++) {
        const ids = Array.from({ length: n }, (_, i) => `p${i}`)
        const sum = Object.values(splitEqual(total, ids)).reduce((a, b) => a + b, 0)
        expect(sum).toBe(total)
      }
    }
  })
  it('handles nobody', () => expect(splitEqual(500, [])).toEqual({}))
})

describe('splitByWeights', () => {
  it('splits 50/30/20', () => {
    expect(splitByWeights(10000, { a: 5, b: 3, c: 2 })).toEqual({ a: 5000, b: 3000, c: 2000 })
  })
  it('always adds up to the total, whatever the weights', () => {
    const weights: Record<string, number>[] = [
      { a: 1, b: 1, c: 1 },
      { a: 3333, b: 3333, c: 3334 },
      { a: 7, b: 13, c: 29, d: 1 },
      { a: 1, b: 0, c: 9999 },
    ]
    for (const w of weights) {
      for (const total of [1, 7, 99, 100, 1234, 99999]) {
        const sum = Object.values(splitByWeights(total, w)).reduce((x, y) => x + y, 0)
        expect(sum).toBe(total)
      }
    }
  })
  it('gives nothing to people with weight 0', () => {
    expect(splitByWeights(100, { a: 1, b: 0 })).toEqual({ a: 100, b: 0 })
  })
  it('returns zeros when there is nothing to split by', () => {
    expect(splitByWeights(100, { a: 0, b: 0 })).toEqual({ a: 0, b: 0 })
    expect(splitByWeights(0, { a: 1 })).toEqual({ a: 0 })
  })
})

describe('formatting', () => {
  it('writes cents as an input value', () => {
    expect(amountToInput(2450)).toBe('24.50')
    expect(amountToInput(5)).toBe('0.05')
  })
  it('uses Swiss formats when asked, which differ from German ones', () => {
    expect(formatMoney(123450, 'CHF', 'de', 'swiss')).toMatch(/^CHF.1.234\.50$/)
    expect(formatMoney(123450, 'CHF', 'de', 'language')).toMatch(/^1\.234,50.CHF$/)
  })
  it('keeps the Swiss number format for Romansh', () => {
    expect(formatMoney(123450, 'CHF', 'rm', 'swiss')).toMatch(/^CHF.1.234\.50$/)
  })
})
