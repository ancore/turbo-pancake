// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import type { MessageKey } from './i18n.svelte'
import { amountToInput, parseAmountOrZero, splitByWeights, splitEqual } from './money'

/** 'exact': every person has a typed amount (in `fixed`) and the amounts add up to the total. */
export type SplitMode = 'equal' | 'percent' | 'exact'
/** percents are in basis points per person (10000 = 100%); unused for 'equal'. */
export type Split = { mode: SplitMode; percents: Record<string, number> }
/** For reading and comparing only. Anything that is stored needs its own object: use equalSplit(). */
export const EQUAL_SPLIT: Split = { mode: 'equal', percents: {} }
/** A fresh equal split, so no two stored expenses or groups ever share one object. */
export const equalSplit = (): Split => ({ mode: 'equal', percents: {} })

export const sum = (o: Record<string, number>): number => Object.values(o).reduce((a, b) => a + b, 0)

/**
 * What each person owes for one expense, in cents.
 * 1) `fixed` amounts are charged to their people first (e.g. extra drinks),
 * 2) the rest is split between the participants, equally or by percent.
 */
export function computeShares(
  amount: number,
  participantIds: string[],
  split: Split,
  fixed: Record<string, number>,
): Record<string, number> {
  if (split.mode === 'exact') return { ...fixed }
  const rest = amount - sum(fixed)
  let base: Record<string, number>
  if (split.mode === 'percent') {
    const weights: Record<string, number> = {}
    for (const id of participantIds) weights[id] = split.percents[id] ?? 0
    base = splitByWeights(rest, weights)
  } else {
    base = splitEqual(rest, participantIds)
  }
  const out = { ...base }
  for (const [id, cents] of Object.entries(fixed)) out[id] = (out[id] ?? 0) + cents
  return out
}

export function validateSplit(
  amount: number,
  participantIds: string[],
  split: Split,
  fixed: Record<string, number>,
): MessageKey | null {
  const fixedSum = sum(fixed)
  if (split.mode === 'exact') return fixedSum === amount ? null : 'errExactSum'
  if (fixedSum > amount) return 'errFixedTooHigh'
  if (amount - fixedSum > 0) {
    if (participantIds.length === 0) return 'errParticipants'
    if (split.mode === 'percent') {
      const total = participantIds.reduce((a, id) => a + (split.percents[id] ?? 0), 0)
      if (total !== 10000) return 'errPercent'
    }
  }
  return null
}

/** Equal percentages that add up to exactly 100%. */
export function equalPercents(ids: string[]): Record<string, number> {
  return splitEqual(10000, ids)
}

export const bpToText = (bp: number): string =>
  bp ? (bp / 100).toFixed(2).replace(/\.?0+$/, '') : ''

/** "33.33" or "33,3" -> basis points. Empty = 0, invalid = null. */
export function parseBp(text: string): number | null {
  const s = text.trim().replace(',', '.')
  if (!s) return 0
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null
  return Math.round(parseFloat(s) * 100)
}

/** Editable form state for a split (texts as typed). */
export type SplitDraft = {
  mode: SplitMode
  selected: string[]
  percentText: Record<string, string>
  fixedText: Record<string, string>
}

export function draftFromSplit(
  ids: string[],
  split: Split,
  participantIds?: string[],
  fixed: Record<string, number> = {},
): SplitDraft {
  const selected = participantIds ? participantIds.filter((id) => ids.includes(id)) : [...ids]
  const percents = Object.keys(split.percents).length ? split.percents : equalPercents(selected)
  const percentText: Record<string, string> = {}
  const fixedText: Record<string, string> = {}
  for (const id of ids) {
    percentText[id] = bpToText(percents[id] ?? 0)
    fixedText[id] = fixed[id] ? amountToInput(fixed[id]) : ''
  }
  return { mode: split.mode, selected, percentText, fixedText }
}

export type Resolved =
  | { ok: true; split: Split; participantIds: string[]; fixed: Record<string, number> }
  | { ok: false; error: MessageKey }

/** Turn the form state into data. Pass amountCents = null for a group's default split. */
export function resolveDraft(draft: SplitDraft, ids: string[], amountCents: number | null): Resolved {
  const fixed: Record<string, number> = {}
  for (const id of ids) {
    const v = parseAmountOrZero(draft.fixedText[id] ?? '')
    if (v === null) return { ok: false, error: 'errSplitAmount' }
    if (v > 0) fixed[id] = v
  }

  let split: Split = equalSplit()
  let participantIds: string[]
  if (draft.mode === 'exact') {
    // a group's default split (amountCents = null) can't be exact
    if (amountCents === null) return { ok: false, error: 'errExactSum' }
    split = { mode: 'exact', percents: {} }
    participantIds = []
  } else if (draft.mode === 'percent') {
    const percents: Record<string, number> = {}
    for (const id of ids) {
      const bp = parseBp(draft.percentText[id] ?? '')
      if (bp === null) return { ok: false, error: 'errPercent' }
      if (bp > 0) percents[id] = bp
    }
    split = { mode: 'percent', percents }
    participantIds = ids.filter((id) => id in percents)
  } else {
    participantIds = ids.filter((id) => draft.selected.includes(id))
  }

  const error =
    amountCents === null
      ? split.mode === 'percent' && sum(split.percents) !== 10000
        ? 'errPercent'
        : null
      : validateSplit(amountCents, participantIds, split, fixed)
  return error ? { ok: false, error } : { ok: true, split, participantIds, fixed }
}

/** The percent web moves in steps of 5%: 20 units add up to 100%. */
export const WEB_UNITS = 20
export const WEB_UNIT_BP = 10000 / WEB_UNITS

/**
 * Give `id` the share `units` (x 5%) and rebalance everybody else in proportion to what they have,
 * so the total stays exactly 100% and every share is a multiple of 5%.
 */
export function setShareStep(
  bps: Record<string, number>,
  ids: string[],
  id: string,
  units: number,
): Record<string, number> {
  const others = ids.filter((x) => x !== id)
  const own = others.length === 0 ? WEB_UNITS : Math.max(0, Math.min(WEB_UNITS, Math.round(units)))
  const weights: Record<string, number> = {}
  for (const o of others) weights[o] = bps[o] ?? 0
  if (others.length && Object.values(weights).every((w) => w === 0)) {
    for (const o of others) weights[o] = 1
  }
  const rest = splitByWeights(WEB_UNITS - own, weights)
  const out: Record<string, number> = { [id]: own * WEB_UNIT_BP }
  for (const o of others) out[o] = (rest[o] ?? 0) * WEB_UNIT_BP
  return out
}

/** True when a resolved split is exactly what the group suggests (so nothing was overridden). */
export function sameAsDefault(
  r: Extract<Resolved, { ok: true }>,
  def: Split,
  memberIds: string[],
): boolean {
  if (r.split.mode !== def.mode || Object.keys(r.fixed).length > 0) return false
  if (def.mode === 'equal') return r.participantIds.length === memberIds.length
  if (def.mode === 'percent') {
    return memberIds.every((id) => (r.split.percents[id] ?? 0) === (def.percents[id] ?? 0))
  }
  return false
}
