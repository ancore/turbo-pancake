// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

const isCancel = (e: unknown) => /cancel|abort/i.test(`${(e as Error)?.name ?? ''} ${(e as Error)?.message ?? e}`)

/**
 * Hand a text file (a backup, a report page) to the user. On Android it opens the share sheet (save to Drive, send by mail,
 * and so on). In a browser it is downloaded. Returns false when the user cancels the share sheet.
 */
export async function saveTextFile(name: string, text: string, mime = 'application/json'): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({
      path: name,
      data: text,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    })
    try {
      await Share.share({ title: name, files: [uri], dialogTitle: name })
      return true
    } catch (e) {
      if (isCancel(e)) return false
      throw e
    }
  }
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}

/** Let the user pick a backup file and return its text, or null if nothing was picked. */
export function pickTextFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json,application/json'
    input.onchange = async () => {
      const file = input.files?.[0]
      resolve(file ? await file.text() : null)
    }
    input.oncancel = () => resolve(null)
    input.click()
  })
}

export const saveBackupFile = (name: string, text: string) => saveTextFile(name, text, 'application/json')
