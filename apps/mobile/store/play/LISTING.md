# Google Play listing: Spendscope

Everything the Play Console asks for, ready to paste. The graphics in this folder come from
`scripts/make_icons.mjs` (`npm run icons`); the screenshots were taken from the app with the bundled HDFC
sample statement (`samples/hdfc_style_statement.csv`), so every figure in them is real app output, not a real
customer's data.

## Store listing (Grow > Store presence > Main store listing)

**App name** (30 characters max)

```
Spendscope: Statement Analyser
```

**Short description** (80 characters max)

```
See where your money went. Bank statements analysed on your phone, not uploaded.
```

**Full description** (4,000 characters max)

```
See where your money went.

Pick a bank statement and Spendscope shows what came in, what went out, and which payments repeat. Everything is worked out on your phone. Your statement is never uploaded, and there is no account to create.

WHAT YOU SEE
• Money in and money out, your net for the period, average spend a month and your latest balance
• Where it went: spending by category in a chart. Tap a category to see its payments
• Month by month: in against out for every month, and what you kept or overspent
• Every month, without fail: rent, EMIs, SIPs, bills and subscriptions, found and totalled
• Worth knowing: short notes such as your biggest category and how this month compares with the last
• Paid most to: the merchants and people you paid the most
• Balance over time, and a look ahead at where your balance is heading
• Loan statements: what you still owe and what you have repaid

TAKE CONTROL
• Monthly budgets per category, and a savings goal for what you keep each month
• Unusual payments flagged: possible duplicate charges and large one-off payments
• Change any category. Apply it to one payment or to every payment from that merchant
• Search, filter by month, category or direction, and sort your transactions
• Combine several months, or several accounts, in one analysis. Rows that appear in two statements are kept once
• Export your transactions as CSV, or a summary as Excel or PDF, and share it where you like
• Hide amounts with one tap when someone is looking at your screen
• Light and dark themes

WORKS WITH YOUR STATEMENTS
• PDF, CSV and Excel statements
• Statements from SBI, HDFC, ICICI, Axis, Kotak and most other banks
• Password-protected PDFs: enter the password once to open the file. It is not saved
• A statement downloaded from net banking works best. Scanned or photographed statements have no text to read

PRIVATE BY DESIGN
• No server: statements are read and analysed on your phone
• No sign-up, no ads, no analytics, no tracking
• Saved data is encrypted on your phone with a key kept in Android's secure key store
• Clear all data from the app at any time

Spendscope is free, and its source code is public on GitHub. It is not affiliated with any bank. Automatic categories are a best guess, so check them before relying on the figures.
```

**App category:** Finance. **Tags:** pick from Play's list, for example Budgeting, Personal finance, Expense tracking.

**Contact details**

- Email: required. Use an address you are happy to show publicly (Play displays it on the listing).
- Website: `https://drsutar08.github.io/spendscope/`
- Privacy policy: `https://spendscope-4fe.pages.dev/privacy`
- Terms of service: `https://spendscope-4fe.pages.dev/terms`

## Graphics

| Asset | File | Play's requirement |
| --- | --- | --- |
| App icon | `icon-512.png` | 512 x 512 PNG, up to 1 MB. Play rounds the corners. |
| Feature graphic | `promo/feature-graphic.png` (recommended, same style as the promo screenshots; `npm run store-screens`), or the plain `feature-graphic.png` (`npm run icons`) | 1024 x 500 PNG or JPEG. |
| Phone screenshots | `promo/01-home.png` to `06-dark.png` (recommended), or the plain `screenshots/01-home.png` to `06-dark.png` | 2 to 8; these are 1080 x 1920 (9:16). The promo images put each screenshot in a phone frame with a headline; rebuild them with `npm run store-screens` after retaking the screenshots. |
| Foldable screenshots (optional) | `foldable-promo/` (recommended: the same five, framed with a headline like the promo phone screenshots; `npm run store-screens`) or the plain `foldable/01-unfolded-1x1-overview.png` (1440 x 1440, 1:1), `02-unfolded-4x3-where-it-went.png` (1680 x 1260, 4:3), `03-folded-10x16-home.png` (1080 x 1728, 10:16, outer screen), `04-unfolded-3x4-month-by-month.png` (1440 x 1920, 3:4), `05-unfolded-1x1-home.png` (1440 x 1440, 1:1) | 3 to 8: one unfolded 1:1, one unfolded 4:3 and one folded outer screen in portrait 10:16; extras in 4:3, 3:4, 16:10, 10:16, 1:1, 16:9 or 9:16. Each side 960 to 3840 px. |
| Tablet screenshots, 7-inch and 10-inch (optional) | `tablet-promo/01-home.png` to `06-dark.png` (2560 x 1440, 16:9), framed with a headline; the plain screens are in `tablet/` (2560 x 1600, captured at 1280 x 800) | Up to 8 per type, 16:9 or 9:16, each side 1080 to 7680 px. The same six work for both the 7-inch and the 10-inch slot. Rebuild with `npm run store-screens`. |

Suggested captions if you add them in a graphics tool: 1 "Pick a statement", 2 "Money in and out at a glance",
3 "See where it went", 4 "Month by month, and what repeats", 5 "Every transaction, searchable", 6 "Dark theme".

The screenshots come from Expo's web preview at phone size, which runs the same screens as the app. Before you
publish, compare them with the app on a real phone and replace any that look different.

## App content (Policy > App content)

| Section | Answer |
| --- | --- |
| Privacy policy | `https://spendscope-4fe.pages.dev/privacy` |
| App-level trader status | **Not a trader** for this app: free, no ads, no purchases, made by an individual, not as a business. Change it if you start earning from the app. |
| Ads | No, the app does not contain ads. |
| App access | All functionality is available without special access (no login). |
| Content rating | Fill in the IARC questionnaire: category Utility / productivity. Answer No to violence, sexual content, language, controlled substances, gambling and user interaction. Users cannot talk to each other or share content inside the app. Expect a rating of Everyone / 3+. |
| Target audience | 18 and over. The app handles bank statements, and choosing only 18+ keeps it out of the Families programme. |
| News app | No. |
| Health apps | No. |
| Government app | No. |
| Financial features | The app analyses statements the user already has. It does not offer banking, loans, payments, money transfers, investments, insurance or crypto. Choose the option for personal finance or budgeting tools if the form lists one, otherwise the option that the app provides none of the listed services. Read the form's wording when you fill it in, because Google updates the list. |
| Data safety | See below. |

### Data safety form

Spendscope sends nothing off the phone, so under Play's definitions it collects and shares no user data.

- Does your app collect or share any of the required user data types? **No.**
- Is all of the user data collected by your app encrypted in transit? Not asked once you answer No above. If
  asked: the app transmits no user data.
- Do you provide a way for users to request that their data is deleted? Not asked when nothing is collected.
  In-app, **Clear** removes every statement and category change, and uninstalling removes everything.

Why this is accurate: statements, results, budgets and the goal stay in the app's own storage, encrypted, and
are never transmitted. Exports go to the system share sheet only when the user chooses, and data that the user
sends on, for example by email, is not collection by the app. The app contains no analytics, crash reporting or
ads SDKs. If any of these change, update this form and the privacy policy before releasing.

### Permissions

The app never shows a permission prompt. The production bundle (version code 3) declares only normal,
install-time permissions:

- `INTERNET` and `ACCESS_NETWORK_STATE`, added by React Native and Expo. The app sends no data; the PDF reader
  runs with all network access blocked.
- `USE_BIOMETRIC` and `USE_FINGERPRINT`, added by `expo-secure-store` for its optional fingerprint lock.
  Spendscope does not use that lock, and never asks for a fingerprint.

There is no advertising ID (`AD_ID`). Storage, overlay, vibration and microphone permissions that libraries might
add are blocked in `app.json` (`android.blockedPermissions`). Files are opened through the system file picker,
which needs no permission.

## Build and upload

1. **Check on a real phone first:** reading a PDF and a locked PDF, encryption across a restart, the fonts,
   the privacy policy link, and CSV, Excel and PDF sharing. Do this on a preview build:
   `npx eas build -p android --profile preview` gives an APK you can install directly.
2. **Build the release bundle:** from `apps/mobile`, run `npx eas build -p android --profile production`.
   It makes an `.aab`, and `autoIncrement` raises `android.versionCode` in `app.json` on every build. EAS
   creates and keeps the upload key the first time; answer yes when it offers to generate one.
3. **Create the app in Play Console:** app name as above, default language English (United States) or English
   (India), App, Free. Fill in the store listing and every App content section above.
4. **First upload by hand:** upload the `.aab` to Testing > Internal testing and roll it out to yourself. Google's
   API only accepts uploads after the first one, so `eas submit` works from the second build onwards.
   Opt in to Play App Signing when asked.
5. **Personal developer accounts:** Google requires a closed test with at least 12 testers who stay opted in
   for 14 days before you can apply for production access. Check the Play Console dashboard for the exact
   requirement on your account.
6. **Later releases:** set up a Google service account key for EAS (see Expo's "Submit to the Google Play Store"
   guide), then run `npx eas submit -p android --profile production`. It uploads to the internal track as a draft.
   Raise `version` in `app.json` (shown to users as 1.0.1, 1.1.0, and so on) whenever you release a new version.
