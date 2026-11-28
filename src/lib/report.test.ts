// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { beforeEach, describe, expect, it } from 'vitest'
import { OWNER_ID, type Expense, type Group } from './data'
import { locale } from './i18n.svelte'
import { buildReport, reportFileName, reportHtml, reportText } from './report'
import { equalSplit, type Split } from './split'

/** Intl puts a no-break space between CHF and the number, and a real minus sign; compare plainly. */
const plain = (s: string) => s.replace(/[  ]/g, ' ')

const names: Record<string, string> = { [OWNER_ID]: 'Andi', sam: 'Sam', alex: 'Alex' }
const nameOf = (id: string) => names[id] ?? id

const group = (over: Partial<Group> = {}): Group => ({
  id: 'g',
  name: 'Friday lunch',
  memberIds: ['sam', OWNER_ID, 'alex'],
  currency: 'CHF',
  defaultSplit: equalSplit(),
  closed: false,
  createdAt: '',
  ...over,
})

const expense = (over: Partial<Expense> & Pick<Expense, 'amountCents' | 'paidBy' | 'participantIds'>): Expense => ({
  id: String(Math.random()),
  groupId: 'g',
  date: '2026-11-27',
  place: '',
  split: equalSplit(),
  fixed: {},
  ...over,
})

const percent: Split = { mode: 'percent', percents: { [OWNER_ID]: 5000, sam: 3000, alex: 2000 } }

/** Three expenses that exercise an equal split, a percent split and an extra. Given out of order. */
const expenses = (): Expense[] => [
  expense({ id: 'e3', date: '2026-11-27', time: '18:30', place: 'Kiosk', amountCents: 1000, paidBy: 'alex', participantIds: [OWNER_ID, 'sam'], fixed: { sam: 200 } }),
  expense({ id: 'e1', date: '2026-11-26', place: 'Pizzeria', amountCents: 6000, paidBy: 'sam', participantIds: [OWNER_ID, 'sam', 'alex'] }),
  expense({ id: 'e2', date: '2026-11-27', time: '12:41', place: 'Sonne', amountCents: 3000, paidBy: OWNER_ID, participantIds: [OWNER_ID, 'sam', 'alex'], split: percent }),
]

const generated = new Date(2026, 10, 28, 12)

beforeEach(() => {
  locale.lang = 'en'
  locale.formats = 'swiss'
})

describe('buildReport', () => {
  const r = buildReport(group(), expenses(), nameOf, generated)

  it('lists the expenses oldest first, with the owner first among the members', () => {
    expect(r.expenses.map((e) => e.place)).toEqual(['Pizzeria', 'Sonne', 'Kiosk'])
    expect(r.members).toEqual(['Andi', 'Sam', 'Alex'])
  })

  it('adds up the total and the number of expenses', () => {
    expect(r.totalCents).toBe(10000)
    expect(r.expenses).toHaveLength(3)
  })

  it("gives each expense's shares, which add up to its amount", () => {
    for (const e of r.expenses) expect(e.shares.reduce((a, s) => a + s.cents, 0)).toBe(e.amountCents)
    expect(r.expenses[1].shares).toEqual([
      { name: 'Andi', cents: 1500 },
      { name: 'Sam', cents: 900 },
      { name: 'Alex', cents: 600 },
    ])
    expect(r.expenses[2].shares).toEqual([
      { name: 'Andi', cents: 400 },
      { name: 'Sam', cents: 600 }, // 4.00 of the rest plus the 2.00 extra
    ])
  })

  it('says how each expense was split', () => {
    expect(r.expenses.map((e) => plain(e.rule))).toEqual([
      'Equally',
      'By percent: Andi 50 %, Sam 30 %, Alex 20 %',
      'Equally + extras: Sam CHF 2.00',
    ])
  })

  it('shows what each person paid, owes and is left with, netting out to zero', () => {
    expect(r.people).toEqual([
      { name: 'Andi', paidCents: 3000, shareCents: 3900, balanceCents: -900 },
      { name: 'Sam', paidCents: 6000, shareCents: 3500, balanceCents: 2500 },
      { name: 'Alex', paidCents: 1000, shareCents: 2600, balanceCents: -1600 },
    ])
    expect(r.people.reduce((a, p) => a + p.balanceCents, 0)).toBe(0)
  })

  it('ends with who pays whom, biggest debt first', () => {
    expect(r.payments).toEqual([
      { from: 'Alex', to: 'Sam', cents: 1600, text: 'Alex pays Sam' },
      { from: 'Andi', to: 'Sam', cents: 900, text: 'Andi pays Sam' },
    ])
  })

  it('marks closed and archived groups, and calls a closed summary final', () => {
    expect(r.status).toBe('')
    expect(r.final).toBe(false)
    expect(buildReport(group({ closed: true }), expenses(), nameOf).final).toBe(true)
    expect(buildReport(group({ closed: true }), expenses(), nameOf).status).toBe('closed')
    expect(buildReport(group({ closed: true, archivedAt: '2026-11-28' }), expenses(), nameOf).status).toBe('archived')
  })

  it('copes with a group without expenses', () => {
    const empty = buildReport(group(), [], nameOf, generated)
    expect(empty.totalCents).toBe(0)
    expect(empty.payments).toEqual([])
    expect(empty.people.map((p) => p.name)).toEqual(['Andi', 'Sam', 'Alex'])
  })

  it('includes people who are no longer members but took part', () => {
    const r2 = buildReport(group({ memberIds: [OWNER_ID] }), [expense({ amountCents: 1000, paidBy: 'sam', participantIds: ['sam', OWNER_ID] })], nameOf)
    expect(r2.people.map((p) => p.name)).toEqual(['Andi', 'Sam'])
  })
})

describe('a report for an owner who is called "You"', () => {
  const youNames: Record<string, string> = { [OWNER_ID]: 'You', sam: 'Sam', alex: 'Alex' }
  const r = buildReport(group(), expenses(), (id) => youNames[id] ?? id, generated, true)

  it('words the payments and the payers correctly', () => {
    expect(r.payments.map((p) => p.text)).toEqual(['Alex pays Sam', 'You pay Sam'])
    expect(r.expenses.map((e) => e.paidText)).toEqual(['Sam paid', 'You paid', 'Alex paid'])
  })

  it('shows it in the text and in the page', () => {
    expect(plain(reportText(r))).toContain('→ You pay Sam: CHF 9.00')
    expect(plain(reportText(r))).toContain('CHF 30.00 · You paid')
    expect(plain(reportHtml(r))).toContain('You pay Sam <strong>CHF 9.00</strong>')
  })
})

describe('reportText', () => {
  it('reads as a whole, ending with who pays whom', () => {
    const text = plain(reportText(buildReport(group(), expenses(), nameOf, generated)))
    expect(text).toBe(
      [
        '🥞 Turbo Pancake · Friday lunch',
        '👥 Andi, Sam, Alex',
        '💰 3 expenses · Total CHF 100.00',
        '🕒 Created on 28 Nov 2026',
        '',
        'EXPENSES',
        '1. 26.11.2026 · Pizzeria',
        '   CHF 60.00 · Sam paid',
        '   Equally',
        '   Andi CHF 20.00 · Sam CHF 20.00 · Alex CHF 20.00',
        '2. 27.11.2026 12:41 · Sonne',
        '   CHF 30.00 · Andi paid',
        '   By percent: Andi 50 %, Sam 30 %, Alex 20 %',
        '   Andi CHF 15.00 · Sam CHF 9.00 · Alex CHF 6.00',
        '3. 27.11.2026 18:30 · Kiosk',
        '   CHF 10.00 · Alex paid',
        '   Equally + extras: Sam CHF 2.00',
        '   Andi CHF 4.00 · Sam CHF 6.00',
        '',
        'PER PERSON',
        '• Andi: Paid CHF 30.00 · Share CHF 39.00 · Balance −CHF 9.00',
        '• Sam: Paid CHF 60.00 · Share CHF 35.00 · Balance +CHF 25.00',
        '• Alex: Paid CHF 10.00 · Share CHF 26.00 · Balance −CHF 16.00',
        '',
        'HOW TO SETTLE UP · INTERMEDIATE SUMMARY',
        '→ Alex pays Sam: CHF 16.00',
        '→ Andi pays Sam: CHF 9.00',
      ].join('\n'),
    )
  })

  it('says "final summary" for a closed group and shows its status', () => {
    const text = reportText(buildReport(group({ closed: true }), expenses(), nameOf, generated))
    expect(text).toContain('Friday lunch (closed)')
    expect(text).toContain('HOW TO SETTLE UP · FINAL SUMMARY')
  })

  it('says so when everybody is even, or when there is nothing yet', () => {
    const even = [expense({ amountCents: 2000, paidBy: OWNER_ID, participantIds: [OWNER_ID] })]
    expect(reportText(buildReport(group(), even, nameOf, generated))).toContain('All square')
    const none = reportText(buildReport(group(), [], nameOf, generated))
    expect(none).toContain('No expenses')
    expect(none).toContain('Nothing on the plate')
  })

  it('writes in the chosen language and format', () => {
    locale.lang = 'de'
    const text = plain(reportText(buildReport(group(), expenses(), nameOf, generated)))
    expect(text).toContain('AUSGABEN')
    expect(text).toContain('PRO PERSON')
    expect(text).toContain('SO GLEICHT IHR AUS · ZWISCHENSTAND')
    expect(text).toContain('→ Alex zahlt an Sam: CHF 16.00')
    expect(text).toContain('Zu gleichen Teilen')
    expect(text).toContain('3 Ausgaben')
  })

  it('uses the group currency', () => {
    expect(plain(reportText(buildReport(group({ currency: 'EUR' }), expenses(), nameOf, generated)))).toContain('€100.00')
  })
})

describe('reportHtml', () => {
  const html = reportHtml(buildReport(group(), expenses(), nameOf, generated))

  it('is a complete page in the chosen language', () => {
    expect(html.startsWith('<!doctype html>')).toBe(true)
    expect(html).toContain('<html lang="en">')
    expect(html).toContain('<meta charset="utf-8">')
    expect(html).toContain('<title>Friday lunch · Turbo Pancake</title>')
  })

  it('has the expenses, the people and the settle-up section', () => {
    const p = plain(html)
    expect(p).toContain('Pizzeria')
    expect(p).toContain('Alex pays Sam <strong>CHF 16.00</strong>')
    expect(p).toContain('Andi pays Sam <strong>CHF 9.00</strong>')
    expect(p).toContain('class="amount pos"')
    expect(p).toContain('class="amount neg"')
  })

  it('never lets names or places break the page', () => {
    const nasty = (id: string) => (id === 'sam' ? '<script>alert(1)</script>' : nameOf(id))
    const e = [expense({ amountCents: 1000, paidBy: 'sam', participantIds: ['sam', OWNER_ID], place: 'Tom & "Jerry" <b>' })]
    const page = reportHtml(buildReport(group({ name: '<img src=x onerror=alert(1)>' }), e, nasty, generated))
    expect(page).not.toContain('<script>alert')
    expect(page).not.toContain('<img src=x')
    expect(page).not.toContain('<b>')
    expect(page).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(page).toContain('Tom &amp; &quot;Jerry&quot; &lt;b&gt;')
  })

  it('has no external resources, so it opens anywhere without a connection', () => {
    expect(html).not.toMatch(/(src|href)=/)
    expect(html).not.toContain('http')
  })
})

describe('reportFileName', () => {
  it('turns the group name into a plain file name with the date', () => {
    const day = new Date(2026, 10, 7)
    expect(reportFileName('Friday lunch', day)).toBe('friday-lunch-report-2026-11-07.html')
    expect(reportFileName('Ferien in Zürich! 🏔️', day)).toBe('ferien-in-zurich-report-2026-11-07.html')
    expect(reportFileName('   ', day)).toBe('group-report-2026-11-07.html')
    expect(reportFileName('🥞🥞', day)).toBe('group-report-2026-11-07.html')
  })
})
