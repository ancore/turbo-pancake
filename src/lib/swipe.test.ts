// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { describe, expect, it } from 'vitest'
import { adjacent, swipeDirection } from './swipe'

const move = (dx: number, dy = 0, startX = 200) => ({ dx, dy, startX, viewport: 400 })

describe('swipeDirection', () => {
  it('swiping left goes to the next group, swiping right to the previous', () => {
    expect(swipeDirection(move(-120))).toBe(1)
    expect(swipeDirection(move(120))).toBe(-1)
  })

  it('ignores short movements, such as a tap or a small wobble', () => {
    expect(swipeDirection(move(0))).toBe(0)
    expect(swipeDirection(move(-40))).toBe(0)
    expect(swipeDirection(move(69))).toBe(0)
  })

  it('ignores scrolling, even when it drifts sideways', () => {
    expect(swipeDirection(move(-100, 300))).toBe(0)
    expect(swipeDirection(move(-100, 90))).toBe(0)
    expect(swipeDirection(move(-100, 50))).toBe(1)
  })

  it("leaves the screen edges to Android's back gesture", () => {
    expect(swipeDirection(move(120, 0, 5))).toBe(0) // from the left edge
    expect(swipeDirection(move(-120, 0, 395))).toBe(0) // from the right edge
    expect(swipeDirection(move(120, 0, 40))).toBe(-1)
    expect(swipeDirection(move(-120, 0, 360))).toBe(1)
  })
})

describe('adjacent', () => {
  const groups = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

  it('finds the next and the previous item', () => {
    expect(adjacent(groups, 'b', 1)).toEqual({ id: 'c' })
    expect(adjacent(groups, 'b', -1)).toEqual({ id: 'a' })
  })

  it('stops at the ends instead of wrapping around', () => {
    expect(adjacent(groups, 'c', 1)).toBeUndefined()
    expect(adjacent(groups, 'a', -1)).toBeUndefined()
  })

  it('has nowhere to go from an unknown or missing group, or from an empty list', () => {
    expect(adjacent(groups, 'zzz', 1)).toBeUndefined()
    expect(adjacent(groups, undefined, 1)).toBeUndefined()
    expect(adjacent([], 'a', 1)).toBeUndefined()
  })
})
