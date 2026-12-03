# Third-party files served by the app

Everything the app runs is served from this repository, so opening it contacts no CDN.

| File | What | Version | License |
|---|---|---|---|
| `anthropic-sdk.js` | Anthropic TypeScript SDK, bundled into one ES module with esbuild (`export * from "@anthropic-ai/sdk"`). Loaded only when the user connects their own Claude API key. | `@anthropic-ai/sdk` 1.8.0 (npm) | MIT / Apache-2.0, see `licenses/anthropic-sdk-*` |
| `xlsx.full.min.js` | SheetJS Community Edition, used only inside `xlsx-worker.js` to read credit-card Excel files. It runs in a worker, isolated from the page, so the known parsing issues of this version (CVE-2023-30533, CVE-2024-22363) cannot reach the app's data, and a stuck file is stopped after 20 s. | `xlsx` 0.18.5 (npm, the latest SheetJS release on npm) | Apache-2.0, see `licenses/sheetjs-Apache-2.0.txt` |
| `ocr/tesseract.min.js`, `ocr/worker.min.js` | Tesseract.js, reads receipt photos inside the phone when no Claude key is connected (`scan.js`). Downloaded only the first time someone scans a receipt, not when the app opens. Source maps removed. | `tesseract.js` 7.0.0 (npm) | Apache-2.0, see `licenses/tesseract.js-LICENSE`, `licenses/tesseract.min.js.LICENSE.txt`, `licenses/worker.min.js.LICENSE.txt` |
| `ocr/tesseract-core-simd-lstm.js/.wasm`, `ocr/tesseract-core-lstm.js/.wasm` | The Tesseract engine compiled to WebAssembly: the faster build for phones with WebAssembly SIMD, and a plain build for older ones | `tesseract.js-core` 7.0.0 (npm) | Apache-2.0, see `licenses/tesseract.js-core-LICENSE` |
| `ocr/heb.traineddata.gz`, `ocr/eng.traineddata.gz` | Hebrew and English recognition models (English reads the digits and Latin names) | `@tesseract.js-data/heb` and `@tesseract.js-data/eng` 1.0.0 (npm), folder `4.0.0_best_int` | The models are Tesseract's `tessdata_best` (Apache-2.0); the npm packages around them are MIT |
| `fonts/rubik-*.woff2` | Rubik variable font, Hebrew and Latin subsets | `@fontsource-variable/rubik` 5.3.0 | SIL OFL 1.1, see `licenses/rubik-OFL.txt` |
| `fonts/heebo-*.woff2` | Heebo variable font, Hebrew and Latin subsets | `@fontsource-variable/heebo` 5.3.0 | SIL OFL 1.1, see `licenses/heebo-OFL.txt` |

The shared household (Firebase) SDK is still loaded from `www.gstatic.com` when that feature is turned on.
