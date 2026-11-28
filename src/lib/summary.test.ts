// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { beforeEach, describe, expect, it } from 'vitest'
import type { Expense, Group } from './data'
import { locale } from './i18n.svelte'
import { EQUAL_SPLIT } from './split'
import { summaryText as rawSummaryText } from './summary'

/** Intl puts a no-break space between CHF and the number; compare with a normal one. */
const summaryText: typeof rawSummaryText = (...args) => rawSummaryText(...args).replace(/[\u00a0\u202f]/g, ' ')

const names: Record<string, string> = { me: 'You', sam: 'Sam', alex: 'Alex' }
const nameOf = (id: string) => names[id] ?? id

const group = (over: Partial<Group> = {}): Group => ({
  id: 'g',
  name: 'Friday lunch',
  memberIds: ['me', 'sam', 'alex'],
  currency: 'CHF',
  defaultSplit: EQUAL_SPLIT,
  closed: false,
  createdAt: '',
  ...over,
})

const expense = (paidBy: string, amountCents: number, participantIds: string[]): Expense => ({
  id: `${paidBy}${amountCents}`,
  groupId: 'g',
  date: '2026-11-27',
  place: '',
  amountCents,
  paidBy,
  participantIds,
  split: EQUAL_SPLIT,
  fixed: {},
})

describe('summaryText', () => {
  beforeEach(() => {
    locale.lang = 'en'
    locale.formats = 'swiss'
  })

  it('lists who owes what to whom, under the group name', () => {
    const text = summaryText(group(), [expense('me', 3000, ['me', 'sam', 'alex'])], nameOf)
    expect(text).toBe(
      ['🥞 Turbo Pancake · Friday lunch', 'Intermediate summary', '', '• Sam owes You: CHF 10.00', '• Alex owes You: CHF 10.00'].join('\n'),
    )
  })

  it('lists the biggest debt first', () => {
    const text = summaryText(group(), [expense('me', 3000, ['me', 'sam', 'alex']), expense('alex', 1200, ['alex', 'sam'])], nameOf)
    const lines = text.split('\n').filter((l) => l.startsWith('•'))
    // Sam: 10.00 + 6.00 = 16.00 behind; Alex: 10.00 + 6.00 - 12.00 paid = 4.00 behind
    expect(lines).toEqual(['• Sam owes You: CHF 16.00', '• Alex owes You: CHF 4.00'])
  })

  it('calls the summary final once the group is closed', () => {
    const text = summaryText(group({ closed: true }), [expense('me', 2000, ['me', 'sam'])], nameOf)
    expect(text).toContain('Final summary')
    expect(text).toContain('• Sam owes You: CHF 10.00')
  })

  it('words it correctly for "You", with its own verb and object forms', () => {
    const text = summaryText(group(), [expense('sam', 3000, ['me', 'sam', 'alex'])], nameOf, true)
    expect(text).toContain('• You owe Sam: CHF 10.00')
    expect(text).toContain('• Alex owes Sam: CHF 10.00')
    const other = summaryText(group(), [expense('me', 2000, ['me', 'sam'])], nameOf, true)
    expect(other).toContain('• Sam owes you: CHF 10.00')
  })

  it('says so when nobody owes anything', () => {
    const text = summaryText(group(), [expense('me', 2000, ['me']), expense('sam', 1000, ['sam'])], nameOf)
    expect(text).toContain('All square')
    expect(text).not.toContain('•')
  })

  it('says so when there are no expenses yet', () => {
    expect(summaryText(group(), [], nameOf)).toContain('Nothing on the plate')
  })

  it('writes in the chosen language and the group currency', () => {
    locale.lang = 'de'
    const text = summaryText(group({ currency: 'EUR' }), [expense('me', 2000, ['me', 'sam'])], nameOf)
    expect(text).toContain('Zwischenstand')
    expect(text).toContain('Sam schuldet You')
    expect(text).toMatch(/EUR.10\.00/)
  })
})
