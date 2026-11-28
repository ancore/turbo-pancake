// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { Capacitor } from '@capacitor/core'
import { Share } from '@capacitor/share'

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed'

const isCancel = (e: unknown) => /cancel|abort/i.test(`${(e as Error)?.name ?? ''} ${(e as Error)?.message ?? e}`)

/** Share text through the Android share sheet. In a browser it falls back to the clipboard. */
export async function shareText(title: string, text: string): Promise<ShareOutcome> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({ title, text, dialogTitle: title })
      return 'shared'
    }
    if (typeof navigator.share === 'function') {
      await navigator.share({ title, text })
      return 'shared'
    }
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch (e) {
    return isCancel(e) ? 'cancelled' : 'failed'
  }
}
