// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import jsQR from 'jsqr'

/**
 * Find a QR code in picture data (RGBA, as from a canvas) and return its text, or null if there is none.
 * jsQR is free software (Apache-2.0) and plain JavaScript. It also reads light-on-dark codes.
 */
export function decodeQr(rgba: Uint8ClampedArray, width: number, height: number): string | null {
  const found = jsQR(rgba, width, height, { inversionAttempts: 'attemptBoth' })
  return found && found.data ? found.data : null
}
