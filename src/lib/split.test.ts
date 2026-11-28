// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { describe, expect, it } from 'vitest'
import {
  bpToText,
  computeShares,
  draftFromSplit,
  EQUAL_SPLIT,
  equalPercents,
  parseBp,
  resolveDraft,
  sameAsDefault,
  setShareStep,
  sum,
  validateSplit,
  WEB_UNITS,
  type Split,
} from './split'

const ids = ['a', 'b', 'c']
const percent = (percents: Record<string, number>): Split => ({ mode: 'percent', percents })
const exact: Split = { mode: 'exact', percents: {} }

describe('computeShares', () => {
  it('splits equally', () => {
    expect(computeShares(3000, ids, EQUAL_SPLIT, {})).toEqual({ a: 1000, b: 1000, c: 1000 })
  })

  it('charges a fixed extra first, then splits the rest', () => {
    // CHF 100 for four people, one pays CHF 10 extra
    const shares = computeShares(10000, ['a', 'b', 'c', 'd'], EQUAL_SPLIT, { a: 1000 })
    expect(shares).toEqual({ a: 3250, b: 2250, c: 2250, d: 2250 })
  })

  it('lets someone have an extra without sharing the rest', () => {
    expect(computeShares(5000, ['a', 'b'], EQUAL_SPLIT, { c: 500 })).toEqual({ a: 2250, b: 2250, c: 500 })
  })

  it('splits by percent and adds extras on top', () => {
    const shares = computeShares(10000, ['a', 'b'], percent({ a: 7000, b: 3000 }), { b: 1000 })
    expect(shares).toEqual({ a: 6300, b: 3700 })
  })

  it('uses typed amounts as they are', () => {
    expect(computeShares(4000, [], exact, { a: 1800, b: 2200 })).toEqual({ a: 1800, b: 2200 })
  })

  it('always adds up to the total', () => {
    const cases: [Split, string[], Record<string, number>][] = [
      [EQUAL_SPLIT, ['a', 'b', 'c'], {}],
      [EQUAL_SPLIT, ['a', 'b', 'c'], { a: 123 }],
      [percent(equalPercents(ids)), ids, {}],
      [percent({ a: 5000, b: 3000, c: 2000 }), ids, { c: 77 }],
    ]
    for (const [split, people, fixed] of cases) {
      for (const total of [1, 99, 1000, 3333, 123457]) {
        if (sum(fixed) > total) continue
        expect(sum(computeShares(total, people, split, fixed))).toBe(total)
      }
    }
  })
})

describe('validateSplit', () => {
  it('rejects extras above the total', () => {
    expect(validateSplit(1000, ['a'], EQUAL_SPLIT, { a: 2000 })).toBe('errFixedTooHigh')
  })
  it('needs somebody to share the rest', () => {
    expect(validateSplit(1000, [], EQUAL_SPLIT, {})).toBe('errParticipants')
  })
  it('lets everything be fixed amounts', () => {
    expect(validateSplit(1000, [], EQUAL_SPLIT, { a: 1000 })).toBeNull()
  })
  it('wants percentages to add up to 100%', () => {
    expect(validateSplit(1000, ['a', 'b'], percent({ a: 5000, b: 4000 }), {})).toBe('errPercent')
    expect(validateSplit(1000, ['a', 'b'], percent({ a: 5000, b: 5000 }), {})).toBeNull()
  })
  it('wants exact amounts to add up to the total', () => {
    expect(validateSplit(4000, [], exact, { a: 1800, b: 2100 })).toBe('errExactSum')
    expect(validateSplit(4000, [], exact, { a: 1800, b: 2200 })).toBeNull()
  })
})

describe('percent text', () => {
  it('reads and writes percentages', () => {
    expect(parseBp('33,3')).toBe(3330)
    expect(parseBp('')).toBe(0)
    expect(parseBp('abc')).toBeNull()
    expect(bpToText(3333)).toBe('33.33')
    expect(bpToText(5000)).toBe('50')
    expect(bpToText(10000)).toBe('100')
    expect(bpToText(0)).toBe('')
  })
  it('makes equal percentages that add up to exactly 100%', () => {
    expect(sum(equalPercents(['a', 'b', 'c']))).toBe(10000)
    expect(sum(equalPercents(['a', 'b', 'c', 'd', 'e', 'f', 'g']))).toBe(10000)
  })
})

describe('drafts', () => {
  it('starts with everybody sharing', () => {
    expect(draftFromSplit(ids, EQUAL_SPLIT).selected).toEqual(ids)
  })

  it('turns a percent draft into data', () => {
    const d = draftFromSplit(ids, EQUAL_SPLIT)
    d.mode = 'percent'
    d.percentText = { a: '50', b: '50', c: '' }
    const r = resolveDraft(d, ids, 1000)
    expect(r.ok && r.participantIds).toEqual(['a', 'b'])
  })

  it('reads extras with a comma and rejects junk', () => {
    const d = draftFromSplit(ids, EQUAL_SPLIT)
    d.fixedText.a = '1,50'
    const ok = resolveDraft(d, ids, 1000)
    expect(ok.ok && ok.fixed.a).toBe(150)
    d.fixedText.a = 'x'
    expect(resolveDraft(d, ids, 1000)).toEqual({ ok: false, error: 'errSplitAmount' })
  })

  it('reads typed exact amounts, and restores them when editing', () => {
    const d = draftFromSplit(ids, EQUAL_SPLIT)
    d.mode = 'exact'
    d.fixedText = { a: '18', b: '22,00', c: '' }
    const r = resolveDraft(d, ids, 4000)
    expect(r.ok && r.split.mode).toBe('exact')
    expect(resolveDraft(d, ids, 4100).ok).toBe(false)
    const back = draftFromSplit(ids, exact, [], { a: 1800, b: 2200 })
    expect(back.mode).toBe('exact')
    expect(back.fixedText.a).toBe('18.00')
  })

  it('never lets a group default be exact', () => {
    const d = draftFromSplit(ids, EQUAL_SPLIT)
    d.mode = 'exact'
    expect(resolveDraft(d, ids, null).ok).toBe(false)
  })
})

describe('sameAsDefault', () => {
  const same = (def: Split, edit: (d: ReturnType<typeof draftFromSplit>) => void) => {
    const d = draftFromSplit(ids, def)
    edit(d)
    const r = resolveDraft(d, ids, 3000)
    return r.ok && sameAsDefault(r, def, ids)
  }
  it('is true until something is changed', () => {
    expect(same(EQUAL_SPLIT, () => {})).toBe(true)
    expect(same(percent({ a: 5000, b: 3000, c: 2000 }), () => {})).toBe(true)
  })
  it('notices an overridden split', () => {
    expect(same(EQUAL_SPLIT, (d) => (d.selected = ['a', 'b']))).toBe(false)
    expect(same(EQUAL_SPLIT, (d) => (d.fixedText.a = '5'))).toBe(false)
    expect(same(EQUAL_SPLIT, (d) => (d.mode = 'percent'))).toBe(false)
    expect(
      same(percent({ a: 5000, b: 3000, c: 2000 }), (d) => {
        d.percentText.a = '40'
        d.percentText.b = '40'
      }),
    ).toBe(false)
  })
})

describe('setShareStep (the spider web)', () => {
  const four = ['a', 'b', 'c', 'd']
  const eq = { a: 2500, b: 2500, c: 2500, d: 2500 }

  it('moves one person and rebalances the others in proportion', () => {
    expect(setShareStep(eq, four, 'a', 8)).toEqual({ a: 4000, b: 2000, c: 2000, d: 2000 })
  })
  it('keeps the total at exactly 100% on the 5% grid, whatever is dragged', () => {
    for (let units = 0; units <= WEB_UNITS; units++) {
      const next = setShareStep({ a: 5000, b: 3000, c: 2000 }, ids, 'b', units)
      expect(sum(next)).toBe(10000)
      expect(Object.values(next).every((v) => v % 500 === 0)).toBe(true)
    }
  })
  it('gives everything to one person at 100%', () => {
    expect(setShareStep(eq, four, 'a', 20)).toEqual({ a: 10000, b: 0, c: 0, d: 0 })
  })
  it('shares the rest equally when the others had nothing', () => {
    const next = setShareStep({ a: 10000, b: 0, c: 0, d: 0 }, four, 'a', 0)
    expect(sum(next)).toBe(10000)
    expect(next.a).toBe(0)
  })
  it('gives a single person 100%', () => {
    expect(setShareStep({ a: 10000 }, ['a'], 'a', 3)).toEqual({ a: 10000 })
  })
})
