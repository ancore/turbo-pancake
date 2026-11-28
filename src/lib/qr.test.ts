// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import QRCode from 'qrcode'
import { describe, expect, it } from 'vitest'
import { decodeQr } from './qr'

// A Swiss QR-bill payload, with umlauts as real bills have.
const bill = [
  'SPC', '0200', '1', 'CH4431999123000889012',
  'S', 'Max Muster & Söhne', 'Musterstrasse', '123', '8000', 'Seldwyla', 'CH',
  '', '', '', '', '', '', '',
  '1949.75', 'CHF',
  'S', 'Pia-Maria Rütschmann', 'Marktgasse', '28', '9400', 'Rorschach', 'CH',
  'QRR', '210000000003139471430009017', 'Order of 15 June 2020', 'EPD',
].join('\r\n')

/** Draw a QR code as picture data: `scale` pixels per module, a quiet zone around it. */
function draw(text: string, scale: number, options: { invert?: boolean; quiet?: number; ecc?: 'L' | 'M' | 'Q' | 'H' } = {}) {
  const { invert = false, quiet = 4, ecc = 'M' } = options
  const qr = QRCode.create(text, { errorCorrectionLevel: ecc })
  const size = qr.modules.size
  const side = (size + 2 * quiet) * scale
  const rgba = new Uint8ClampedArray(side * side * 4)
  const dark = invert ? 255 : 0
  const light = invert ? 0 : 255
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const mx = Math.floor(x / scale) - quiet
      const my = Math.floor(y / scale) - quiet
      const isDark = mx >= 0 && my >= 0 && mx < size && my < size && qr.modules.data[my * size + mx] === 1
      const v = isDark ? dark : light
      const i = (y * side + x) * 4
      rgba[i] = rgba[i + 1] = rgba[i + 2] = v
      rgba[i + 3] = 255
    }
  }
  return { rgba, side, modules: size }
}

describe('decodeQr', () => {
  it('reads a Swiss QR-bill, umlauts included', () => {
    const { rgba, side } = draw(bill, 6)
    expect(decodeQr(rgba, side, side)).toBe(bill)
  })

  it('reads a short code', () => {
    const { rgba, side } = draw('hello', 8)
    expect(decodeQr(rgba, side, side)).toBe('hello')
  })

  it.each([5, 4, 3])('reads a bill drawn with %i pixels per module', (scale) => {
    const { rgba, side } = draw(bill, scale)
    expect(decodeQr(rgba, side, side)).toBe(bill)
  })

  it('reads a light code on a dark ground', () => {
    const { rgba, side } = draw(bill, 5, { invert: true })
    expect(decodeQr(rgba, side, side)).toBe(bill)
  })

  it('reads a code with the smallest allowed quiet zone', () => {
    const { rgba, side } = draw(bill, 5, { quiet: 2 })
    expect(decodeQr(rgba, side, side)).toBe(bill)
  })

  it('finds a code that sits in a bigger picture', () => {
    const code = draw(bill, 4)
    const width = code.side + 300
    const height = code.side + 200
    const rgba = new Uint8ClampedArray(width * height * 4).fill(255) // a white page
    for (let y = 0; y < code.side; y++) {
      for (let x = 0; x < code.side; x++) {
        const from = (y * code.side + x) * 4
        const to = ((y + 120) * width + (x + 170)) * 4
        rgba.set(code.rgba.subarray(from, from + 4), to)
      }
    }
    expect(decodeQr(rgba, width, height)).toBe(bill)
  })

  it('says null when there is no code', () => {
    const blank = new Uint8ClampedArray(200 * 200 * 4).fill(255)
    expect(decodeQr(blank, 200, 200)).toBeNull()
    const noise = new Uint8ClampedArray(200 * 200 * 4)
    for (let i = 0; i < noise.length; i += 4) {
      const v = (i * 2654435761) % 256 > 127 ? 255 : 0
      noise[i] = noise[i + 1] = noise[i + 2] = v
      noise[i + 3] = 255
    }
    expect(decodeQr(noise, 200, 200)).toBeNull()
  })
})
