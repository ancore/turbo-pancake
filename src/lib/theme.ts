// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

export type ThemeId = 'syrup' | 'blueberry' | 'matcha' | 'strawberry' | 'night' | 'alpine' | 'snow'

/** The default. */
export const DEFAULT_THEME: ThemeId = 'syrup'

/** The palettes themselves live in app.css. The colours here only draw the little previews in Settings. */
export const THEMES: { id: ThemeId; name: string; swatch: [string, string, string] }[] = [
  { id: 'syrup', name: 'Syrup & Butter', swatch: ['#fff6e5', '#e8a33d', '#9c4a1a'] },
  { id: 'blueberry', name: 'Blueberry Stack', swatch: ['#f4f6ff', '#4a5ba8', '#2f3b7a'] },
  { id: 'matcha', name: 'Matcha Morning', swatch: ['#f3f8ec', '#7fa650', '#3f6b2f'] },
  { id: 'strawberry', name: 'Strawberry Cream', swatch: ['#fff5f6', '#e85d75', '#a02a45'] },
  { id: 'night', name: 'Chocolate Night', swatch: ['#1f1410', '#f0b24e', '#f7c873'] },
  { id: 'alpine', name: 'Alpine', swatch: ['#ffffff', '#d52b1e', '#8a1a12'] },
  { id: 'snow', name: 'Snowy Mountains', swatch: ['#f3f8fc', '#2f6fa6', '#1f4e79'] },
]

/** Apply a theme to the page. */
export function applyTheme(theme: ThemeId): void {
  document.documentElement.dataset.theme = theme
  // a copy where index.html can read it at once, so that the loading screen already has the right colours
  try {
    localStorage.setItem('tp-theme', theme)
  } catch {
    /* storage may be unavailable; the default theme is then used while loading */
  }
}

export type Hand = 'right' | 'left'

/** Right-handed people get the main buttons on the right, left-handed ones on the left (see app.css). */
export function applyHand(hand: Hand): void {
  document.documentElement.dataset.hand = hand
}
