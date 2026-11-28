# Third-party software

Turbo Pancake is licensed under the GPL-3.0-or-later (see `LICENSE`). It contains the following free software, each under its own license. All of these licenses allow use in a GPL-3.0 program.

| Part | Used for | License |
|---|---|---|
| [Svelte](https://svelte.dev) | the user interface | MIT |
| [Capacitor](https://capacitorjs.com) (core, Android, app, camera, clipboard, filesystem, preferences, share) | the Android app around the web app | MIT |
| [jsQR](https://github.com/cozmo/jsQR) | reading QR codes | Apache-2.0 |
| [Tesseract.js](https://github.com/naptha/tesseract.js) and `tesseract.js-core` | reading text on receipts, on the phone | Apache-2.0 |
| [Tesseract language data](https://github.com/naptha/tessdata) (German, French, Italian, English; from `@tesseract.js-data`) | the same | Apache-2.0 (the npm packages say MIT) |
| `idb-keyval`, `wasm-feature-detect` (inside Tesseract.js) | the same | Apache-2.0 |
| `bmp-js`, `is-url`, `node-fetch`, `regenerator-runtime`, `zlibjs` (inside Tesseract.js) | the same | MIT |

Tools used only to build and test the app (Vite, Vitest, TypeScript, `qrcode` and others) are not part of the app.

The full license texts are in the packages: after `npm install`, see `node_modules/<package>/LICENSE`.
