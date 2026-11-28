// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { computeShares } from './split'
import type { Expense } from './store.svelte'

/** Net position per person in cents: positive = is owed money, negative = owes. */
export function balances(expenses: Expense[]): Record<string, number> {
  const net: Record<string, number> = {}
  for (const l of expenses) {
    net[l.paidBy] = (net[l.paidBy] ?? 0) + l.amountCents
    const shares = computeShares(l.amountCents, l.participantIds, l.split, l.fixed)
    for (const [id, cents] of Object.entries(shares)) net[id] = (net[id] ?? 0) - cents
  }
  return net
}

export type Payment = { from: string; to: string; cents: number }

/** Who owes what to whom, as few transfers as possible (largest debtor pays largest creditor first). */
export function settlements(net: Record<string, number>): Payment[] {
  const debtors = Object.entries(net).filter(([, c]) => c < 0).map(([id, c]) => ({ id, c: -c }))
  const creditors = Object.entries(net).filter(([, c]) => c > 0).map(([id, c]) => ({ id, c }))
  debtors.sort((a, b) => b.c - a.c)
  creditors.sort((a, b) => b.c - a.c)
  const out: Payment[] = []
  let i = 0
  let j = 0
  while (i < debtors.length && j < creditors.length) {
    const cents = Math.min(debtors[i].c, creditors[j].c)
    out.push({ from: debtors[i].id, to: creditors[j].id, cents })
    debtors[i].c -= cents
    creditors[j].c -= cents
    if (debtors[i].c === 0) i++
    if (creditors[j].c === 0) j++
  }
  return out
}
