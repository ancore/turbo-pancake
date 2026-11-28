// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { Camera, MediaTypeSelection } from '@capacitor/camera'
import { Capacitor } from '@capacitor/core'
import { Clipboard } from '@capacitor/clipboard'
import { locale } from './i18n.svelte'
import { recognizeText } from './ocr'
import { isSwissQrBill, prefillFromQrText, prefillFromReceiptText, type Prefill } from './prefill'
import { decodeQr } from './qr'

/** Taking or picking a picture needs the Android app; pasting text works everywhere. */
export const scanAvailable = (): boolean => Capacitor.isNativePlatform()

const cancelled = (e: unknown) => /cancel/i.test(e instanceof Error ? e.message : String(e))

/** Where the picture comes from: the camera or the gallery. */
export type ScanKind = 'camera' | 'gallery'

/** Take a photo or pick a picture. Returns where it can be read from, or undefined when the user cancels. */
async function getPicture(source: 'camera' | 'gallery', quality: number, editable?: 'in-app'): Promise<string | undefined> {
  try {
    if (source === 'camera') {
      return (await Camera.takePhoto({ quality, correctOrientation: true, editable })).webPath
    }
    const { results } = await Camera.chooseFromGallery({
      mediaType: MediaTypeSelection.Photo,
      allowMultipleSelection: false,
      quality,
      editable,
    })
    return results[0]?.webPath
  } catch (e) {
    if (cancelled(e)) return undefined
    throw e
  }
}

/** Draw a picture on a canvas, at most `longest` pixels on the long side. */
function drawPicture(bitmap: ImageBitmap, longest: number, filter = 'none'): HTMLCanvasElement {
  const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.filter = filter
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas
}

/**
 * Look for a QR code in a picture. Big pictures are tried at several sizes: a dense code (a Swiss QR-bill
 * has about a hundred modules per side) needs enough pixels, but a huge photo can also confuse the reader.
 */
function findQr(bitmap: ImageBitmap): string | null {
  for (const size of [2800, 1600, 1100]) {
    const canvas = drawPicture(bitmap, size)
    const { data, width, height } = canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, canvas.width, canvas.height)
    const text = decodeQr(data, width, height)
    if (text) return text
  }
  return null
}

/**
 * Read a photo or a picture of a Swiss QR-bill or of a receipt, and turn it into form values. A Swiss
 * QR-bill is looked for first: it is exact and quick. Otherwise the text on the picture is read (Tesseract, on
 * the phone) and searched for the total, the place and the date. Returns null when the user cancelled.
 */
export async function scanForExpense(kind: ScanKind, groupCurrency: string): Promise<Prefill | null> {
  try {
    const webPath = await getPicture(kind, 90)
    if (!webPath) return null
    const bitmap = await createImageBitmap(await (await fetch(webPath)).blob())
    try {
      const qr = findQr(bitmap)
      if (qr !== null && isSwissQrBill(qr)) return prefillFromQrText(qr, groupCurrency)
      // grey and a bit more contrast help with receipts on thermal paper
      const page = drawPicture(bitmap, 2000, 'grayscale(1) contrast(1.4)')
      return prefillFromReceiptText(await recognizeText(page, locale.lang))
    } finally {
      bitmap.close()
    }
  } catch {
    return { candidates: [], note: { key: 'scanFailed', error: true } }
  }
}

/** The text on the clipboard, or an empty string if it cannot be read. */
export async function readClipboardText(): Promise<string> {
  try {
    return (await Clipboard.read()).value ?? ''
  } catch {
    return ''
  }
}

/**
 * A person's photo. The user can crop it in the camera plugin's editor first; what comes back is then
 * centre-cropped to a small square JPEG (a data URL of a few KB). Null on cancel.
 */
export async function pickAvatarPhoto(source: 'camera' | 'gallery'): Promise<string | null> {
  const webPath = await getPicture(source, 80, 'in-app')
  if (!webPath) return null
  const bitmap = await createImageBitmap(await (await fetch(webPath)).blob())
  const side = Math.min(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  canvas
    .getContext('2d')!
    .drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 128, 128)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.8)
}
