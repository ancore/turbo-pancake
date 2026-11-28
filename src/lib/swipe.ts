// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

/** The rules for swiping between groups. Kept apart from the screens so they can be tested. */
export const SWIPE = {
  /** Shortest horizontal movement that counts, in pixels. */
  minDistance: 70,
  /** A swipe starting this close to the screen edge is left to Android's back gesture. */
  edge: 28,
  /** The movement must be this many times wider than tall, so scrolling is never taken for a swipe. */
  ratio: 1.6,
}

export type SwipeMove = {
  /** Horizontal and vertical movement from touch down to touch up. */
  dx: number
  dy: number
  /** Where the touch started, and the width of the screen. */
  startX: number
  viewport: number
}

/** 1 = next group (swiped left), -1 = previous group (swiped right), 0 = not a swipe. */
export function swipeDirection(m: SwipeMove): 1 | -1 | 0 {
  if (m.startX < SWIPE.edge || m.startX > m.viewport - SWIPE.edge) return 0
  if (Math.abs(m.dx) < SWIPE.minDistance) return 0
  if (Math.abs(m.dx) < Math.abs(m.dy) * SWIPE.ratio) return 0
  return m.dx < 0 ? 1 : -1
}

/** The neighbour of the current item in the given direction. There is no wrap-around at the ends. */
export function adjacent<T extends { id: string }>(
  items: T[],
  currentId: string | undefined,
  dir: 1 | -1,
): T | undefined {
  const i = items.findIndex((x) => x.id === currentId)
  if (i < 0) return undefined
  return items[i + dir]
}
