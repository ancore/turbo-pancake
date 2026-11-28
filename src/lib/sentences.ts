// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { OWNER_ID } from './data'
import { t } from './i18n.svelte'

/**
 * Sentences with a person in them. The owner is called "You" until they choose a name of their own,
 * and "You" needs its own verb forms and its own object form: "You owe Sam", "Sam owes you" (in German
 * "Du schuldest Sam", "Sam schuldet dir"). Those get texts of their own. Once the owner has a name, it
 * is just a name like any other, and the plain sentences are used.
 */
export type Who = {
  nameOf: (id: string) => string
  /** True while the owner has no name of their own, so they appear as "You". */
  ownerIsYou: boolean
}

/** "Sam owes Alex" / "You owe Sam" / "Sam owes you", or with "pays" for a payment to make. */
export function debtSentence(kind: 'owes' | 'pays', fromId: string, toId: string, who: Who): string {
  const owes = kind === 'owes'
  if (who.ownerIsYou && fromId === OWNER_ID) return t(owes ? 'youOwe' : 'youPay', { to: who.nameOf(toId) })
  if (who.ownerIsYou && toId === OWNER_ID) return t(owes ? 'owesYou' : 'paysYou', { from: who.nameOf(fromId) })
  return t(owes ? 'owesTo' : 'reportPays', { from: who.nameOf(fromId), to: who.nameOf(toId) })
}

/** "Sam paid" / "You paid". */
export function paidSentence(payerId: string, who: Who): string {
  return who.ownerIsYou && payerId === OWNER_ID ? t('youPaid') : t('paidByName', { name: who.nameOf(payerId) })
}
