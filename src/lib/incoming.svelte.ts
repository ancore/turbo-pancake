// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { Capacitor, registerPlugin } from '@capacitor/core'

/** Text that another app shared with Turbo Pancake (Android's share menu), waiting to be read. */
export const incoming = $state<{ text: string | null; refused: boolean }>({ text: null, refused: false })

type ShareTarget = {
  takePending(): Promise<{ text?: string }>
  addListener(event: 'shared', listener: () => void): Promise<{ remove: () => Promise<void> }>
}

/**
 * Start listening for shared text. Whatever arrived before the app was ready (a cold start from the share
 * menu) is picked up at once. Returns a function that stops listening. Does nothing outside the Android app.
 */
export function listenForShared(onshared: (text: string) => void): () => void {
  if (!Capacitor.isNativePlatform()) return () => {}
  const plugin = registerPlugin<ShareTarget>('ShareTarget')
  const take = async () => {
    const { text } = await plugin.takePending()
    if (text) onshared(text)
  }
  void take()
  const handle = plugin.addListener('shared', () => void take())
  return () => void handle.then((h) => h.remove())
}
