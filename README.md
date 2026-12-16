# ClearStatement — Bank Statement Analyser

A React website and a React Native (Expo) app that read a bank statement **on the device** and show where the money
went: totals in and out, spending by category, month-by-month trends, balance over time, top merchants, recurring
payments (rent, EMIs, SIPs, subscriptions) and plain-language insights. Nothing is uploaded to a server.

Both apps share one TypeScript package for parsing, categorisation and analytics, so a fix there fixes both.

## What it reads

| Format | How |
| --- | --- |
| **PDF** (text PDFs from net banking) | pdf.js extracts positioned text; the core rebuilds rows from lines that start with a date, matches amounts to the Debit / Credit / Balance header columns, and confirms each row's direction with the running balance. Handles wrapped narrations, value-date columns, multi-page statements, newest-first statements and `Amount + Dr/Cr` layouts. |
| **Password-protected PDF** | The app asks for the password (banks often use date of birth or customer ID). |
| **CSV** | Auto-detects delimiter and header row (Withdrawal/Deposit columns, a signed Amount column, or Amount + Dr/Cr). |
| **Excel** (.xlsx / .xls) | Via SheetJS, every sheet is tried and the best one kept. Excel date serials are converted. |

Dates are read day-first (dd/mm/yyyy, dd-MMM-yyyy, etc.) as Indian banks print them. Scanned or photographed PDFs
have no text layer and are not supported (no OCR).

## Project layout

```
bank-statement-analyser/
├── packages/core/        Shared TypeScript: parsers, categoriser, analytics (no platform code)
│   ├── src/
│   │   ├── pdf.ts        PDF text items -> transactions
│   │   ├── tabular.ts    CSV / Excel rows -> transactions
│   │   ├── categorize.ts Category rules, merchant + payment-mode extraction
│   │   ├── analytics.ts  Summary, monthly, recurring, insights
│   │   └── ...
│   └── test/             21 tests against the sample statements
├── apps/web/             Vite + React website
├── apps/mobile/          Expo SDK 54 (React Native 0.81) app for Android and iOS
├── samples/              Synthetic statements to try (CSV, XLSX, PDF, locked PDF)
└── scripts/make_samples.py
```

## Getting started

Requires Node 18+ (20 or 22 recommended).

```bash
npm install            # installs all workspaces
npm test               # run the core tests
npm run e2e            # browser smoke tests against the web build (run npm run web:build first;
                       # once: npx playwright install chromium)
npm run web            # website at http://localhost:5173
npm run mobile         # starts Expo; scan the QR code with Expo Go
```

For the mobile app, after the first install run this once inside `apps/mobile` so Expo pins native module versions
that match your Expo SDK:

```bash
cd apps/mobile && npx expo install --fix
```

The two apps share one `node_modules`, so they must use the **same React version** (19.1.0, the one Expo SDK 54
expects). Two copies of React would crash the app. When you upgrade Expo, set `react` and `react-dom` to its version
in both `apps/mobile/package.json` and `apps/web/package.json`. Google Play needs the Android build to target a recent
API level: SDK 54 targets API 36 (Android 16).

Try it with the files in `samples/`. The locked PDF's password is `test1234`.

### Building for release

- **Website:** `npm run web:build` produces `apps/web/dist/`, a static site you can host on Netlify, Vercel,
  Cloudflare Pages, GitHub Pages or any web server.
  Every push to `main` deploys it to GitHub Pages (`.github/workflows/deploy-web.yml`) once the core tests and the
  Playwright smoke tests in `e2e/` pass. The smoke tests upload every sample, check the totals and exports, try the
  locked PDF's password, and fail on any error, CSP violation or third-party request.
  The build uses relative paths, so it works at a domain root or under a sub-path. GitHub Pages ignores
  `public/_headers`; the Content Security Policy still applies through the page's <meta> tag, but `frame-ancestors`
  and the other headers need a host that supports custom headers.
- **Mobile:** use [EAS Build](https://docs.expo.dev/build/introduction/): `cd apps/mobile && npx eas build -p android`
  (or `-p ios`). The package name and bundle identifier are `io.github.drsutar08.spendscope` (in `app.json`); they cannot change after the first store release.

## Features

- Upload one or many statements; overlapping rows are de-duplicated.
- Headline summary, net, average monthly spend, share of income kept, closing balance.
- "Where it went" strip: every rupee spent split by category; tap a category to filter transactions.
- Money in vs out by month, balance (or running total) over time.
- Top merchants, recurring payments at a steady monthly or weekly cadence, insights.
- Transaction list with search, filters and sorting; change a category for one transaction or every payment to that
  merchant (remembered on the device).
- Export or share the filtered transactions as CSV.
- Light and dark mode.

## Privacy

The user-facing privacy policy is `apps/web/privacy.html`, published at
<https://spendscope-4fe.pages.dev/privacy> (Cloudflare Pages; also on GitHub Pages as
<https://drsutar08.github.io/spendscope/privacy.html>) and linked from the website footer and the app's statements
screen. Use that URL for the Google Play and App Store listings. The terms of service, `apps/web/terms.html`, are at
<https://spendscope-4fe.pages.dev/terms>. Update it, and its effective date, whenever data
handling changes.


- **Web:** files are read with the browser File API. Saved results (statements, category changes, budgets, savings
  goal) are encrypted with AES-256-GCM under a non-extractable Web Crypto key; key and data live in IndexedDB for
  the site (`apps/web/src/lib/vault.ts`). Only the theme and "hide amounts" settings stay in plain `localStorage`.
  "Clear data" removes the statements and category changes.
- **Mobile:** files are read with `expo-file-system`. The same data is sealed with AES-256-GCM (`@noble/ciphers`,
  since Hermes has no Web Crypto) and kept in AsyncStorage; the key is in Android Keystore / iOS Keychain via
  `expo-secure-store`, this device only and excluded from backups (`apps/mobile/src/lib/vault.ts`). A backup restored
  on another phone therefore starts empty.
- **Sealed format:** shared in `packages/core/src/vault.ts` and tested in `packages/core/test/vault.test.ts`. Data
  saved in the clear by older versions is encrypted on first start, and the plain copy deleted.
- **PDF on mobile:** React Native has no PDF text extractor, so a hidden WebView runs pdf.js. pdf.js (the
  `pdfjs-dist` legacy build) ships inside the app: `npm install` runs `scripts/bundle-pdfjs-mobile.mjs`, which writes
  `apps/mobile/src/lib/pdfjs.generated.ts` and `pdfjsAssets.generated.ts` (generated, not checked in). The second
  holds pdf.js's character maps and standard fonts; the reader page asks the app for one over the message bridge
  when a PDF needs it (the website serves the same files at `pdfjs/`). The reader page's Content Security Policy
  blocks all network access, so PDFs are read fully offline. To upgrade pdf.js, change the `pdfjs-dist` version in
  both apps and run `npm install`.
- **Web:** no third-party requests. The Inter and Space Grotesk fonts are self-hosted, and the production build carries a Content
  Security Policy that allows only this origin, so statement data cannot be sent elsewhere even by injected script.
  `apps/web/public/_headers` sends the same policy plus `frame-ancestors` and other security headers on Netlify and
  Cloudflare Pages; set the same headers on other hosts.
- **Exports:** CSV text cells that start with `=`, `+`, `-` or `@` get a leading apostrophe so a spreadsheet
  never runs them as formulas (a UPI sender chooses the remark that lands in your narration).
- **If a screen crashes:** both apps show a recovery screen with "Try again" and "Clear saved statements" instead of
  a blank page. Errors are logged to the console only; nothing is reported anywhere.

## Customising

- **Categories:** edit the ordered rules in `packages/core/src/categorize.ts`. First match wins; `only` limits a rule
  to credits or debits. Add a test in `packages/core/test/core.test.ts`.
- **Icons:** every web and mobile icon comes from one SVG in `scripts/make_icons.mjs`; edit it and run `npm run icons`.
- **Look ("Clarity"):** soft grey page, white rounded cards, one dark hero card, an indigo accent, teal for money in
  and orange for money out; Space Grotesk for headings and big numbers, Inter for text. Colours live in
  `packages/core/src/palette.ts` (categories), `apps/web/src/styles.css` and `apps/mobile/src/theme.ts`; keep the
  last two in step. The mobile app loads its fonts with `expo-font` and falls back to the system font if they fail.
- **A bank layout that doesn't parse:** run its text through `itemsToLines()` in `pdf.ts` to see how lines are
  reconstructed; most issues are a header word not recognised in `headerColumns()` or an extra stop phrase in
  `STOP_LINE`.

## Notes

- SheetJS is installed from its official CDN tarball (`cdn.sheetjs.com`), as the SheetJS team recommends; the
  version on the npm registry (0.18.5) is outdated and has a known vulnerability.
- Sample data in `samples/` is fictional, generated by `scripts/make_samples.py` (needs `reportlab` and `openpyxl`).
