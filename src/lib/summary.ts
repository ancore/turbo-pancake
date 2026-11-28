// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { balances, settlements } from './balances'
import { locale, t } from './i18n.svelte'
import { formatMoney } from './money'
import { debtSentence } from './sentences'
import type { Expense, Group } from './data'

/**
 * The group's summary as plain text for a chat: who owes what to whom. An open group gives the
 * intermediate summary, a closed one the final summary.
 */
export function summaryText(
  group: Group,
  expenses: Expense[],
  nameOf: (id: string) => string,
  ownerIsYou = false,
): string {
  const payments = settlements(balances(expenses))
  const lines =
    expenses.length === 0
      ? [t('balancesEmpty')]
      : payments.length === 0
        ? [t('allSettled')]
        : payments.map(
            (p) =>
              `• ${debtSentence('owes', p.from, p.to, { nameOf, ownerIsYou })}: ${formatMoney(p.cents, group.currency, locale.lang)}`,
          )
  return [
    `🥞 ${t('appName')} · ${group.name}`,
    group.closed ? t('summaryFinal') : t('summaryIntermediate'),
    '',
    ...lines,
  ].join('\n')
}
