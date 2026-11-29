# Turbo Pancake 🥞

Split shared expenses between friends: lunches, taxis, tickets, anything. An Android app.
Everything stays on your phone. There is no account, no server and no tracking.

> Split the bill, one slice at a time.

## What it does

- **Groups** of friends, each with its own currency (CHF by default). A group can be closed, and a closed group can be archived.
- **Expenses** with a date, a time, a place, who paid and how it is split: equally, by percent (on a draggable spider web, in 5% steps), or exact amounts, plus fixed extras for one person.
- **Who owes whom**, with the fewest possible payments, in every group.
- **Fill in an expense** from a photo of a receipt or of a Swiss QR-bill (read on the phone with free software), from pasted text, or from text another app shares with Turbo Pancake.
- **Share** a group as a short summary, a text report, or a styled HTML page that ends with who pays whom.
- **Back up** everything to one file and restore it on another phone.
- German, French, Italian, Romansh and English, with Swiss number and date formats as a choice.
- Seven colour themes, left-handed mode, and a few pancake jokes.

## Privacy

All data is kept on the device. The app has no accounts and sends nothing anywhere. The app has no Google libraries. Photos are read on the phone and are not stored or uploaded. Backups are files you create and keep yourself.
If Android's own device backup is switched on, Android may include the app's data in your Google backup.

## Install

1. Download `turbo-pancake-<version>.apk` and `turbo-pancake-<version>.apk.sha256` from the [latest release](https://github.com/ancore/turbo-pancake/releases/latest).
2. To check that the file arrived unchanged, put the `.sha256` file next to the APK and run `shasum -a 256 -c turbo-pancake-<version>.apk.sha256` (Mac or Linux).
3. On the phone (Android 7 or newer), allow installing apps from your browser or file manager when Android asks, then open the APK and install it.
4. A later version installs over the old one, because every release is signed with the same key.

You can also build the app yourself (see Develop below).

## Develop

Needs Node 24 and, for the Android app, Android Studio (with its JDK 21 and the Android 16 / API 36 SDK).

```bash
npm install
npm run dev          # the web app in the browser
npm test             # unit tests
npm run check        # type check
npm run android      # build, sync and open Android Studio
```

Pictures for the launcher icon and the splash screens are drawn from `public/pancake.svg` by
`npm run android:art` (needs `brew install librsvg`).

## Release

A signed release APK is built on GitHub: **Actions > Release APK > Run workflow** (on `main`). It runs the checks and tests, builds the app, signs it with your own key, and attaches `turbo-pancake-<version>.apk` and its `.sha256` file to a new release `v<version>`. The key comes from four repository secrets (`KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`) and is deleted after the build. To build on your own computer instead, use `npm run release:apk` with `android/keystore.properties`.

## Documentation

- [`CHANGELOG.md`](CHANGELOG.md): what changed in each version.

## Contact

Questions and bug reports: turbopancake@cordsen.ch

## License

Turbo Pancake is free software under the [GNU General Public License, version 3 or later](LICENSE). You may use, study, change and share it, and share your changes under the same license. Copyright © 2026 Andreas Cordsen. The pictures (the pancake and the icons) are covered by the same license.

The libraries inside the app have their own free licenses, listed in [`THIRD-PARTY.md`](THIRD-PARTY.md).
