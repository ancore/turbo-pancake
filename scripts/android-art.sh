#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Andreas Cordsen
# Draws every Android picture from the pancake artwork (public/pancake.svg), crisp at the sizes Android needs:
#   - the launcher icon (adaptive foreground at the right resolution, plus background and legacy icon)
#   - the splash image of Android 11 and older (pancake and the app's name)
#   - the splash icon of Android 12 and newer, which the system shows on a flat colour
# Needs rsvg-convert (brew install librsvg). Run from anywhere: scripts/android-art.sh
set -euo pipefail
cd "$(dirname "$0")/.."
command -v rsvg-convert >/dev/null || { echo "rsvg-convert is needed: brew install librsvg" >&2; exit 1; }

RES=android/app/src/main/res
CREAM='#FFF6E5'; NIGHT='#1F1410'
inner=$(sed '1d;$d' public/pancake.svg)
# the loading screens (not the icons or the logo) show the pancake throwing the horns
inner_metal=$(sed '1d;$d' public/pancake-metal.svg)
[ -n "$inner" ] || { echo "public/pancake.svg is empty" >&2; exit 1; }
tmp=$(mktemp -d "${TMPDIR:-/tmp}/android-art.XXXXXX"); trap 'rm -rf "$tmp"' EXIT

# The artwork fills x 14..186 and y 39..186 of its 200 x 200 box; its centre is (100, 113).
art() { # canvas scale [shift-up] [artwork, default: the plain pancake]
  local tx ty
  tx=$(awk "BEGIN{print $1/2-100*$2}")
  ty=$(awk "BEGIN{print $1/2-113*$2-${3:-0}}")
  printf '<g transform="translate(%s %s) scale(%s)">%s</g>' "$tx" "$ty" "$2" "${4:-$inner}"
}
svg() { # canvas background-or-none body
  local bg=""
  [ "$2" != none ] && bg="<rect width=\"$1\" height=\"$1\" fill=\"$2\"/>"
  printf '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="%s" height="%s" viewBox="0 0 %s %s">%s%s</svg>' "$1" "$1" "$1" "$1" "$bg" "$3"
}
png() { # svg-file png-file
  grep -q '<g transform' "$1" || [ "$(basename "$1")" = bg.svg ] || { echo "no artwork in $1" >&2; exit 1; }
  rsvg-convert "$1" -o "$2"
}

mkdir -p assets

# --- sources for @capacitor/assets ---
svg 1024 "$CREAM" '' > "$tmp/bg.svg";                png "$tmp/bg.svg" assets/icon-background.png
svg 1024 none "$(art 1024 4.6)" > "$tmp/fg.svg";     png "$tmp/fg.svg" assets/icon-foreground.png
svg 1024 "$CREAM" "$(art 1024 4.4)" > "$tmp/only.svg"; png "$tmp/only.svg" assets/icon-only.png

title() { # canvas colour
  printf '<text x="%s" y="%s" text-anchor="middle" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="800" font-size="170" fill="%s">Turbo Pancake</text>' "$(($1/2))" "$(($1/2+640-130))" "$2"
}
svg 2732 "$CREAM" "$(art 2732 6.2 130 "$inner_metal")$(title 2732 '#9C4A1A')" > "$tmp/splash.svg"
svg 2732 "$NIGHT" "$(art 2732 6.2 130 "$inner_metal")$(title 2732 '#F7C873')" > "$tmp/splash-dark.svg"
png "$tmp/splash.svg" assets/splash.png
png "$tmp/splash-dark.svg" assets/splash-dark.png

# --- the standard generator: legacy splash images and launcher icons ---
npx capacitor-assets generate --android

# --- what the generator gets wrong: the adaptive icon foreground is drawn inside a 16.7% inset, so
#     it is shown at 72 dp and needs 72 dp x density pixels, not the 48 dp legacy size it writes ---
for pair in mdpi:72 hdpi:108 xhdpi:144 xxhdpi:216 xxxhdpi:288; do
  rsvg-convert -w "${pair#*:}" -h "${pair#*:}" "$tmp/fg.svg" -o "$RES/mipmap-${pair%%:*}/ic_launcher_foreground.png"
done

# --- the splash icon of Android 12 and newer: shown on a flat colour inside a circle of 2/3 of its
#     width (192 dp of 288 dp), so the pancake has to fit that circle ---
mkdir -p "$RES/drawable-nodpi"
svg 1152 none "$(art 1152 3.2)" > "$tmp/splash-icon.svg"
png "$tmp/splash-icon.svg" "$RES/drawable-nodpi/splash_icon.png"
echo "done"
