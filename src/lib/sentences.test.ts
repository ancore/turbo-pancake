// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { beforeEach, describe, expect, it } from 'vitest'
import { OWNER_ID } from './data'
import { locale, type Lang } from './i18n.svelte'
import { debtSentence, paidSentence, type Who } from './sentences'

const names: Record<string, string> = { [OWNER_ID]: 'You', sam: 'Sam', alex: 'Alex' }
const youAsYou: Who = { nameOf: (id) => names[id], ownerIsYou: true }
const named: Who = { nameOf: (id) => (id === OWNER_ID ? 'Andi' : names[id]), ownerIsYou: false }

beforeEach(() => {
  locale.lang = 'en'
})

describe('when the owner is called "You"', () => {
  it('uses the right verb and the right form of "you"', () => {
    expect(debtSentence('owes', OWNER_ID, 'sam', youAsYou)).toBe('You owe Sam')
    expect(debtSentence('owes', 'sam', OWNER_ID, youAsYou)).toBe('Sam owes you')
    expect(debtSentence('pays', OWNER_ID, 'sam', youAsYou)).toBe('You pay Sam')
    expect(debtSentence('pays', 'sam', OWNER_ID, youAsYou)).toBe('Sam pays you')
    expect(paidSentence(OWNER_ID, youAsYou)).toBe('You paid')
  })

  it('leaves sentences between other people alone', () => {
    expect(debtSentence('owes', 'sam', 'alex', youAsYou)).toBe('Sam owes Alex')
    expect(debtSentence('pays', 'sam', 'alex', youAsYou)).toBe('Sam pays Alex')
    expect(paidSentence('sam', youAsYou)).toBe('Sam paid')
  })
})

describe('when the owner has a name', () => {
  it('treats it like any other name', () => {
    expect(debtSentence('owes', OWNER_ID, 'sam', named)).toBe('Andi owes Sam')
    expect(debtSentence('owes', 'sam', OWNER_ID, named)).toBe('Sam owes Andi')
    expect(debtSentence('pays', OWNER_ID, 'sam', named)).toBe('Andi pays Sam')
    expect(paidSentence(OWNER_ID, named)).toBe('Andi paid')
  })
})

describe('in every language', () => {
  const cases: [Lang, string[]][] = [
    ['en', ['You owe Sam', 'Sam owes you', 'You pay Sam', 'Sam pays you', 'You paid']],
    ['de', ['Du schuldest Sam', 'Sam schuldet dir', 'Du zahlst an Sam', 'Sam zahlt an dich', 'Du hast bezahlt']],
    ['fr', ['Tu dois à Sam', 'Sam te doit', 'Tu verses à Sam', 'Sam te verse', 'Tu as payé']],
    ['it', ['Devi a Sam', 'Sam ti deve', 'Paghi a Sam', 'Sam ti paga', 'Hai pagato']],
    ['rm', ['Ti duais a Sam', 'Sam ta duai', 'Ti pajas a Sam', 'Sam ta paja', 'Ti has pajà']],
  ]
  it.each(cases)('%s', (lang, expected) => {
    locale.lang = lang
    expect([
      debtSentence('owes', OWNER_ID, 'sam', youAsYou),
      debtSentence('owes', 'sam', OWNER_ID, youAsYou),
      debtSentence('pays', OWNER_ID, 'sam', youAsYou),
      debtSentence('pays', 'sam', OWNER_ID, youAsYou),
      paidSentence(OWNER_ID, youAsYou),
    ]).toEqual(expected)
  })
})
