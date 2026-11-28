// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

/**
 * Read the text in a picture with Tesseract, free software (Apache-2.0) that runs on the phone. The engine
 * and the language data are part of the app (public/ocr/, copied by scripts/ocr-assets.mjs), so nothing is
 * downloaded and nothing leaves the phone. The engine is loaded only when a receipt is read.
 */

/** Tesseract's names for the languages the app has data for. */
const TESSERACT: Record<string, string> = { de: 'deu', fr: 'fra', it: 'ita', rm: 'deu', en: 'eng' }

/** The app's language first, then a second one: English for the others, German for English users. */
export function ocrLanguages(appLang: string): string[] {
  const own = TESSERACT[appLang] ?? 'eng'
  return [own, own === 'eng' ? 'deu' : 'eng']
}

export async function recognizeText(image: HTMLCanvasElement, appLang: string): Promise<string> {
  const { createWorker } = await import('tesseract.js')
  const at = (file: string) => new URL(`ocr/${file}`, document.baseURI).href
  const worker = await createWorker(ocrLanguages(appLang), 1, {
    workerPath: at('worker.min.js'),
    corePath: at('core.wasm.js'),
    langPath: new URL('ocr', document.baseURI).href,
    gzip: true,
    cacheMethod: 'none',
  })
  try {
    const { data } = await worker.recognize(image)
    return data.text
  } finally {
    await worker.terminate()
  }
}
