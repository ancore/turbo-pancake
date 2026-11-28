// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

/**
 * Screens that can be closed with the Android back button (an open form, a group's detail view)
 * register a handler. The most recently opened one is asked first.
 */
const stack: (() => boolean)[] = []

/** Register a back handler; returns a function that unregisters it. The handler returns true when it dealt with the press. */
export function pushBack(handler: () => boolean): () => void {
  stack.push(handler)
  return () => {
    const i = stack.lastIndexOf(handler)
    if (i >= 0) stack.splice(i, 1)
  }
}

/** Ask the topmost screen to handle "back". False means nothing was open. */
export function handleBack(): boolean {
  const top = stack[stack.length - 1]
  return top ? top() : false
}
