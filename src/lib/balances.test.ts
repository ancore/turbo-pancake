// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { describe, expect, it } from 'vitest'
import { balances, settlements } from './balances'
import { EQUAL_SPLIT, sum, type Split } from './split'
import type { Expense } from './store.svelte'

const expense = (
  paidBy: string,
  amountCents: number,
  participantIds: string[],
  split: Split = EQUAL_SPLIT,
  fixed: Record<string, number> = {},
): Expense => ({ id: 'x', groupId: 'g', date: '2026-11-27', place: '', amountCents, paidBy, participantIds, split, fixed })

describe('balances', () => {
  it('shows who is owed and who owes', () => {
    const net = balances([expense('me', 3000, ['me', 'sam', 'alex']), expense('sam', 1000, ['me', 'sam'])])
    expect(net).toEqual({ me: 3000 - 1000 - 500, sam: -1000 + 1000 - 500, alex: -1000 })
  })

  it('always nets out to zero', () => {
    const net = balances([
      expense('me', 10000, ['me', 'sam', 'alex', 'kim'], EQUAL_SPLIT, { me: 1000 }),
      expense('sam', 3000, ['sam', 'alex'], { mode: 'percent', percents: { sam: 6000, alex: 4000 } }),
      expense('kim', 4000, [], { mode: 'exact', percents: {} }, { kim: 1000, me: 3000 }),
    ])
    expect(sum(net)).toBe(0)
  })

  it('lets the payer stay out of the split', () => {
    expect(balances([expense('me', 2000, ['sam', 'alex'])])).toEqual({ me: 2000, sam: -1000, alex: -1000 })
  })

  it('is empty without expenses', () => expect(balances([])).toEqual({}))
})

describe('settlements', () => {
  it('lists who pays whom', () => {
    const net = balances([expense('me', 3000, ['me', 'sam', 'alex']), expense('sam', 1000, ['me', 'sam'])])
    const pay = settlements(net)
    expect(pay).toEqual([
      { from: 'alex', to: 'me', cents: 1000 },
      { from: 'sam', to: 'me', cents: 500 },
    ])
  })

  it('settles everybody exactly, with few payments', () => {
    const net = { a: 5000, b: -1200, c: -2000, d: 700, e: -2500 }
    const pay = settlements(net)
    const after: Record<string, number> = { ...net }
    for (const p of pay) {
      after[p.from] += p.cents
      after[p.to] -= p.cents
    }
    expect(Object.values(after).every((v) => v === 0)).toBe(true)
    expect(pay.length).toBeLessThanOrEqual(4) // people - 1
  })

  it('has nothing to settle when everybody is even', () => {
    expect(settlements({})).toEqual([])
    expect(settlements({ a: 0, b: 0 })).toEqual([])
  })
})
