// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { svelte } from '@sveltejs/vite-plugin-svelte'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

// https://vite.dev/config/
export default defineConfig({
  plugins: [svelte()],
  // the version shown on the About page
  define: { __APP_VERSION__: JSON.stringify(version) },
  test: {
    // The logic under test (money, splits, receipts, balances, data) runs in plain Node.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
