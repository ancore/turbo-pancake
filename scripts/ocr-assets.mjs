// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

// Copies what the on-phone text recognition (Tesseract) needs into public/ocr/, so that the app can read
// receipts offline: the worker, the engine and the language data. The files come from npm packages and are
// not committed (public/ocr/ is in .gitignore); `npm run build` and `npm run dev` call this first.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'public', 'ocr')
const modules = join(root, 'node_modules')

// Receipts in Switzerland: German, French, Italian, and English. (Romansh receipts are printed in German.)
export const LANGUAGES = ['deu', 'fra', 'ita', 'eng']

const files = [
  [join(modules, 'tesseract.js/dist/worker.min.js'), 'worker.min.js'],
  [join(modules, 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js'), 'core.wasm.js'],
  ...LANGUAGES.map((l) => [join(modules, `@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`), `${l}.traineddata.gz`]),
]

mkdirSync(out, { recursive: true })
for (const [from, name] of files) {
  if (!existsSync(from)) {
    console.error(`ocr-assets: missing ${from}. Run "npm install" first.`)
    process.exit(1)
  }
  copyFileSync(from, join(out, name))
}
console.log(`ocr-assets: ${files.length} files in public/ocr/`)
