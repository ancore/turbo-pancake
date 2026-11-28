#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Andreas Cordsen
# Builds the signed release APK. It needs your own signing key, kept outside the repository, and
# android/keystore.properties (copy android/keystore.properties.example and fill it in).
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f android/keystore.properties ] || {
  echo "android/keystore.properties is missing: the APK would be unsigned." >&2
  echo "Copy android/keystore.properties.example to android/keystore.properties and fill it in." >&2
  exit 1
}

# never ship a release that does not pass
npm run check
npm test
npm run build
npx cap sync android
(cd android && ./gradlew assembleRelease)

version=$(node -p "require('./package.json').version")
out="release/turbo-pancake-$version.apk"
mkdir -p release
cp android/app/build/outputs/apk/release/app-release.apk "$out"
# the checksum file names the APK without a folder, so "shasum -a 256 -c <file>.sha256" works next to the APK
(cd release && shasum -a 256 "turbo-pancake-$version.apk" | tee "turbo-pancake-$version.apk.sha256")
echo "Done: $out"
