// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { balances, settlements } from './balances'
import { OWNER_ID, type Expense, type Group } from './data'
import { dateLocale, locale, t } from './i18n.svelte'
import { formatMoney } from './money'
import { debtSentence, paidSentence } from './sentences'
import { bpToText, computeShares } from './split'

/** One expense as it appears in the report. */
export type ReportExpense = {
  date: string
  time?: string
  place: string
  amountCents: number
  paidBy: string
  /** "Sam paid" or "You paid", worded correctly. */
  paidText: string
  /** How it was split, for example "By percent: You 60 %, Sam 40 %". */
  rule: string
  shares: { name: string; cents: number }[]
}

/** Everything a report says about one group, with the names already looked up. */
export type Report = {
  groupName: string
  currency: string
  /** Shown next to the name: "closed" or "archived", or empty for an open group. */
  status: string
  final: boolean
  members: string[]
  generated: Date
  /** Oldest first, so it reads like a story. */
  expenses: ReportExpense[]
  totalCents: number
  people: { name: string; paidCents: number; shareCents: number; balanceCents: number }[]
  /** `text` is the finished sentence, for example "Alex pays Sam" or "You pay Sam". */
  payments: { from: string; to: string; cents: number; text: string }[]
}

const money = (cents: number, currency: string) => formatMoney(cents, currency, locale.lang)

/** How an expense was split, in words. */
function ruleOf(e: Expense, currency: string, nameOf: (id: string) => string): string {
  let rule: string
  if (e.split.mode === 'exact') {
    rule = t('splitExact')
  } else if (e.split.mode === 'percent') {
    const parts = e.participantIds.map((id) => `${nameOf(id)} ${bpToText(e.split.percents[id] ?? 0)} %`)
    rule = `${t('splitPercent')}: ${parts.join(', ')}`
  } else {
    rule = t('splitEqual')
  }
  const extras = Object.entries(e.fixed)
  if (e.split.mode !== 'exact' && extras.length) {
    rule += ` ${t('splitWithExtras')}: ${extras.map(([id, c]) => `${nameOf(id)} ${money(c, currency)}`).join(', ')}`
  }
  return rule
}

/** Collect what the report needs. `nameOf` knows the names, including those kept by an archived group. */
export function buildReport(
  group: Group,
  expenses: Expense[],
  nameOf: (id: string) => string,
  generated = new Date(),
  /** True while the owner is called "You", which needs its own verb forms ("You pay Sam"). */
  ownerIsYou = false,
): Report {
  const who = { nameOf, ownerIsYou }
  const ordered = [...expenses].sort(
    (a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''),
  )

  const ownerFirst = [...group.memberIds].sort((a, b) => Number(b === OWNER_ID) - Number(a === OWNER_ID))
  const rows: ReportExpense[] = ordered.map((e) => {
    const shares = computeShares(e.amountCents, e.participantIds, e.split, e.fixed)
    return {
      date: e.date,
      time: e.time,
      place: e.place,
      amountCents: e.amountCents,
      paidBy: nameOf(e.paidBy),
      paidText: paidSentence(e.paidBy, who),
      rule: ruleOf(e, group.currency, nameOf),
      shares: Object.entries(shares)
        .filter(([, cents]) => cents > 0)
        .map(([id, cents]) => ({ id, name: nameOf(id), cents }))
        .sort((a, b) => ownerFirst.indexOf(a.id) - ownerFirst.indexOf(b.id) || a.name.localeCompare(b.name))
        .map(({ name, cents }) => ({ name, cents })),
    }
  })

  // what each person paid and owes, for everybody the group refers to
  const paid: Record<string, number> = {}
  const owes: Record<string, number> = {}
  for (const e of ordered) {
    paid[e.paidBy] = (paid[e.paidBy] ?? 0) + e.amountCents
    for (const [id, cents] of Object.entries(computeShares(e.amountCents, e.participantIds, e.split, e.fixed))) {
      owes[id] = (owes[id] ?? 0) + cents
    }
  }
  const ids = [...new Set([...ownerFirst, ...Object.keys(paid), ...Object.keys(owes)])]
  const people = ids.map((id) => ({
    name: nameOf(id),
    paidCents: paid[id] ?? 0,
    shareCents: owes[id] ?? 0,
    balanceCents: (paid[id] ?? 0) - (owes[id] ?? 0),
  }))

  return {
    groupName: group.name,
    currency: group.currency,
    status: group.archivedAt ? t('archivedTag') : group.closed ? t('closedTag') : '',
    final: group.closed,
    members: ownerFirst.map(nameOf),
    generated,
    expenses: rows,
    totalCents: ordered.reduce((a, e) => a + e.amountCents, 0),
    people,
    payments: settlements(balances(ordered)).map((p) => ({
      from: nameOf(p.from),
      to: nameOf(p.to),
      cents: p.cents,
      text: debtSentence('pays', p.from, p.to, who),
    })),
  }
}

// --- drawing it ----------------------------------------------------------------------------------

const dateText = (iso: string, time?: string) => {
  const fmt = new Intl.DateTimeFormat(dateLocale(locale.lang), { day: '2-digit', month: '2-digit', year: 'numeric' })
  const when = fmt.format(new Date(`${iso}T12:00:00`))
  return time ? `${when} ${time}` : when
}

const generatedText = (r: Report) =>
  t('reportGenerated', {
    date: new Intl.DateTimeFormat(dateLocale(locale.lang), { dateStyle: 'medium' }).format(r.generated),
  })

/** "+CHF 21.60" for money to get back, "−CHF 8.00" for money owed. */
const signed = (cents: number, currency: string) =>
  (cents > 0 ? '+' : cents < 0 ? '−' : '') + money(Math.abs(cents), currency)

const settleTitle = (r: Report) => `${t('reportSettle')} · ${r.final ? t('summaryFinal') : t('summaryIntermediate')}`

/** The report as plain text for a chat or an e-mail. */
export function reportText(r: Report): string {
  const upper = (s: string) => s.toLocaleUpperCase(locale.lang)
  const cur = r.currency
  const head = [
    `🥞 ${t('appName')} · ${r.groupName}${r.status ? ` (${r.status})` : ''}`,
    `👥 ${r.members.join(', ')}`,
    `💰 ${t('reportCount', { n: r.expenses.length })} · ${t('reportTotal')} ${money(r.totalCents, cur)}`,
    `🕒 ${generatedText(r)}`,
  ]

  const expenses = r.expenses.flatMap((e, i) => [
    `${i + 1}. ${dateText(e.date, e.time)}${e.place ? ` · ${e.place}` : ''}`,
    `   ${money(e.amountCents, cur)} · ${e.paidText}`,
    `   ${e.rule}`,
    `   ${e.shares.map((s) => `${s.name} ${money(s.cents, cur)}`).join(' · ')}`,
  ])

  const people = r.people.map(
    (p) =>
      `• ${p.name}: ${t('reportPaid')} ${money(p.paidCents, cur)} · ${t('reportShare')} ${money(p.shareCents, cur)} · ${t('reportBalance')} ${signed(p.balanceCents, cur)}`,
  )

  const settle =
    r.expenses.length === 0
      ? [t('balancesEmpty')]
      : r.payments.length === 0
        ? [t('allSettled')]
        : r.payments.map((p) => `→ ${p.text}: ${money(p.cents, cur)}`)

  return [
    ...head,
    '',
    upper(t('tabExpenses')),
    ...(expenses.length ? expenses : [t('expensesEmpty')]),
    '',
    upper(t('reportPeople')),
    ...people,
    '',
    upper(settleTitle(r)),
    ...settle,
  ].join('\n')
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

/** The report as a self-contained page with its own styling, for reading in a browser or printing. */
export function reportHtml(r: Report): string {
  const cur = r.currency
  const rows = r.expenses
    .map(
      (e, i) => `
      <tr>
        <td class="n">${i + 1}</td>
        <td>
          <strong>${esc(e.place || t('expense'))}</strong>
          <div class="small">${esc(dateText(e.date, e.time))} · ${esc(e.paidText)}</div>
          <div class="small">${esc(e.rule)}</div>
          <div class="small">${e.shares.map((s) => `${esc(s.name)} ${esc(money(s.cents, cur))}`).join(' · ')}</div>
        </td>
        <td class="amount">${esc(money(e.amountCents, cur))}</td>
      </tr>`,
    )
    .join('')

  const people = r.people
    .map(
      (p) => `
      <tr>
        <td><strong>${esc(p.name)}</strong></td>
        <td class="amount">${esc(money(p.paidCents, cur))}</td>
        <td class="amount">${esc(money(p.shareCents, cur))}</td>
        <td class="amount ${p.balanceCents < 0 ? 'neg' : p.balanceCents > 0 ? 'pos' : ''}">${esc(signed(p.balanceCents, cur))}</td>
      </tr>`,
    )
    .join('')

  const settle =
    r.expenses.length === 0
      ? `<p>${esc(t('balancesEmpty'))}</p>`
      : r.payments.length === 0
        ? `<p>${esc(t('allSettled'))}</p>`
        : `<ul>${r.payments
            .map((p) => `<li>${esc(p.text)} <strong>${esc(money(p.cents, cur))}</strong></li>`)
            .join('')}</ul>`

  return `<!doctype html>
<html lang="${locale.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(r.groupName)} · ${esc(t('appName'))}</title>
<style>
  :root { color-scheme: light; }
  body { font: 16px/1.5 system-ui, 'Segoe UI', Roboto, sans-serif; color: #3b2314; background: #fff6e5; margin: 0; padding: 1rem; }
  main { max-width: 42rem; margin: 0 auto; background: #fff; border-radius: 16px; padding: 1.2rem 1.4rem; box-shadow: 0 4px 14px rgba(59, 35, 20, .15); }
  h1 { margin: 0; font-size: 1.1rem; color: #9c4a1a; }
  h2 { margin: .1rem 0 .3rem; font-size: 1.6rem; }
  h3 { margin: 1.6rem 0 .5rem; font-size: .9rem; letter-spacing: .06em; text-transform: uppercase; color: #9c4a1a; border-bottom: 2px solid #ffe08a; padding-bottom: .2rem; }
  .tag { font-size: .75rem; font-weight: 600; background: #e8a33d; border-radius: 999px; padding: .1rem .6rem; vertical-align: middle; }
  .meta { margin: 0; color: #6b4a35; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: right; font-size: .8rem; color: #6b4a35; font-weight: 600; padding: .3rem .4rem; }
  th:first-child { text-align: left; }
  td { padding: .45rem .4rem; border-bottom: 1px solid #f1e3c4; vertical-align: top; }
  td.n { width: 1.6rem; color: #9c8a78; }
  td.amount { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .small { font-size: .85rem; color: #6b4a35; }
  .pos { color: #2f6b2f; font-weight: 700; }
  .neg { color: #b72a42; font-weight: 700; }
  .settle { background: #ffe08a; border-radius: 12px; padding: .2rem 1rem .6rem; margin-top: 1.4rem; }
  .settle h3 { border-color: #e8a33d; }
  .settle ul { margin: 0; padding-left: 1.2rem; font-size: 1.05rem; }
  .settle li { margin: .25rem 0; }
  footer { margin-top: 1.4rem; font-size: .8rem; color: #9c8a78; text-align: center; }
  @media print { body { background: #fff; padding: 0; } main { box-shadow: none; padding: 0; } tr { break-inside: avoid; } }
</style>
</head>
<body>
<main>
  <h1>🥞 ${esc(t('appName'))}</h1>
  <h2>${esc(r.groupName)}${r.status ? ` <span class="tag">${esc(r.status)}</span>` : ''}</h2>
  <p class="meta">👥 ${esc(r.members.join(', '))}</p>
  <p class="meta">💰 ${esc(t('reportCount', { n: r.expenses.length }))} · ${esc(t('reportTotal'))} <strong>${esc(money(r.totalCents, cur))}</strong></p>

  <h3>${esc(t('tabExpenses'))}</h3>
  ${r.expenses.length ? `<table>${rows}</table>` : `<p>${esc(t('expensesEmpty'))}</p>`}

  <h3>${esc(t('reportPeople'))}</h3>
  <table>
    <tr><th></th><th>${esc(t('reportPaid'))}</th><th>${esc(t('reportShare'))}</th><th>${esc(t('reportBalance'))}</th></tr>${people}
  </table>

  <div class="settle">
    <h3>${esc(settleTitle(r))}</h3>
    ${settle}
  </div>

  <footer>${esc(generatedText(r))}</footer>
</main>
</body>
</html>
`
}

/** "friday-lunch-report-2026-11-28.html" */
export function reportFileName(groupName: string, now = new Date()): string {
  const slug =
    groupName
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'group'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${slug}-report-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.html`
}
