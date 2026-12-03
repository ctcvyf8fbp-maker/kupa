# Third-party files served by the app

Everything the app runs is served from this repository, so opening it contacts no CDN.

| File | What | Version | License |
|---|---|---|---|
| `anthropic-sdk.js` | Anthropic TypeScript SDK, bundled into one ES module with esbuild (`export * from "@anthropic-ai/sdk"`). Loaded only when the user connects their own Claude API key. | `@anthropic-ai/sdk` 1.8.0 (npm) | MIT / Apache-2.0, see `licenses/anthropic-sdk-*` |
| `xlsx.full.min.js` | SheetJS Community Edition, used only inside `xlsx-worker.js` to read credit-card Excel files. It runs in a worker, isolated from the page, so the known parsing issues of this version (CVE-2023-30533, CVE-2024-22363) cannot reach the app's data, and a stuck file is stopped after 20 s. | `xlsx` 0.18.5 (npm, the latest SheetJS release on npm) | Apache-2.0, see `licenses/sheetjs-Apache-2.0.txt` |
| `fonts/rubik-*.woff2` | Rubik variable font, Hebrew and Latin subsets | `@fontsource-variable/rubik` 5.3.0 | SIL OFL 1.1, see `licenses/rubik-OFL.txt` |
| `fonts/heebo-*.woff2` | Heebo variable font, Hebrew and Latin subsets | `@fontsource-variable/heebo` 5.3.0 | SIL OFL 1.1, see `licenses/heebo-OFL.txt` |

The shared household (Firebase) SDK is still loaded from `www.gstatic.com` when that feature is turned on.
