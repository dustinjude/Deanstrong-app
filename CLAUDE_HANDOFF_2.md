# Handoff 2: Dean Strong app after Phase 0 and the second review

Read this first. It replaces `CLAUDE_HANDOFF.md` as the starting point. That file describes the app as first delivered and is kept for history.

## Where things stand

- **Repo:** `dustinjude/deanstrong-app`
- **Working branch:** `claude/app-review`. All work is committed and pushed. No pull request has been opened.
- **`main`** is still at `fc01fea`, the app as first delivered. Nothing has been merged.
- **Commits on the branch, oldest first:**
  - `d570ecf` First review (`CLAUDE_REVIEW.md`)
  - `4147cfe`, `76099a2`, `8b7a6fd`, `528b6f8` Phase 0 fixes
  - `8dbc16f` Expo ESLint config
  - `8107595`, `c36229a` Second review (`CLAUDE_REVIEW_2.md`)
- **Waiting on the owner:** whether to fix findings 1–7 from the second review (listed below). Don't start them without a yes.

## Documents in the repo

| File | What it is |
|---|---|
| `CLAUDE_REVIEW.md` | First review: launch blockers, backend choice, App Store audit, UX, and the phased roadmap |
| `CLAUDE_REVIEW_2.md` | Second review after Phase 0: what's still wrong, with file and line references |
| `PUBLISH_TO_APP_STORES.md` | How the app works now, App Review notes to paste, EAS build steps, `fit:` tags, dealer tags, release checklist |
| `AGENTS.md` | Repo conventions (routes live in `app/`) |
| `CLAUDE_HANDOFF.md` | The original brief, with a status note at the top |

## Stack in one paragraph

The app uses Expo SDK 58, React Native 0.88, React 19 and Expo Router, all in strict TypeScript. Routes are in `app/`; everything else is in `src/`. State lives in one context, `src/context/AppStateContext.tsx`, saved to AsyncStorage under the key `deanstrong_official_app_v4`. Older installs are migrated from `deanstrong_app_state_v1`. The catalog and cart come from the Shopify Storefront API, version `2026-10`, called without a token at `https://deanstrong.cc/api/2026-10/graphql.json`. An optional `EXPO_PUBLIC_SHOPIFY_STOREFRONT_TOKEN` adds a token. The client is `src/lib/shopify.ts`, with a 15-second timeout and typed errors. There is no backend yet. Anything that needs the shop to act (forms, ECU intake, dealer applications) is handed off by email to the shop's support address through `src/lib/sendToShop.ts`, and the app says plainly that this is what happened.

## What Phase 0 changed

The goal was that every screen says only what the app actually does.

- **No fake data:**
  - A fresh install starts empty and offers the "Add Your Watercraft" sheet once.
  - `sanitizePersisted` strips demo data from older installs.
  - No seeded skis, ECU codes, points, GPS runs, Club posts, sample barcodes or the two testimonials the website doesn't show.
- **No fake "sent" or "issued" messages:** forms hand off by email and say so. The staff Bench Loader and the test notification were removed.
- **Dealer:**
  - Dealer mode is a preview based on Shopify tags (`dealer-ecu-400`, `dealer-20`, `dealer-kit-10`, `dealer-15`, `dealer-12`, `dealer-1075`). Checkout always charges retail.
  - Build List, estimator and kits show retail totals.
  - This isn't finished on part cards and the product page; see finding 1.
- **Cart:**
  - The cart is only recreated when Shopify says it's gone.
  - Multi-variant or unavailable parts go to the product page instead of being added blindly.
- **Permissions (`app.json`):**
  - Location is While-Using only, with an Android foreground service for GPS runs.
  - Background location, microphone, `SYSTEM_ALERT_WINDOW` and motion are blocked or off.
  - iPad support is off. `usesNonExemptEncryption: false`.
- **Fitment:**
  - "Fits your ski" requires a `fit:<platform-id>` tag on the product. Platform IDs: `gp1800r-svho`, `fx-svho`, `yamaha-ho`, `seadoo-325`, `seadoo-300`.
  - Otherwise the app only says "Likely fits", with a note to confirm.
- **Other fixes:**
  - SKU search uses full-text search, because `sku:` isn't a valid Storefront filter.
  - The shop tab ignores stale search replies.
  - Erase-my-data now really erases.
- **Rider Club:** read-only for v1 (`FEATURES.clubPosting = false` in `src/config/features.ts`). This avoids Apple's moderation requirements.
- **Strong Points:** 5 points per $1 and a 250-point welcome bonus. Reward levels mirror the website (`src/lib/rewards.ts`).

## How to check your work

```bash
npm install
npx tsc --noEmit                         # must pass with 0 errors
EXPO_OFFLINE=1 CI=1 npx expo lint        # 12 errors / 16 warnings, all pre-existing React Compiler advisories; don't add new ones
npx expo export --platform ios           # also android, web
```

- `EXPO_OFFLINE=1` is only needed where api.expo.dev is blocked, as in the cloud sandbox.
- A web export plus Playwright is enough to click through screens. The sandbox blocks cdn.shopify.com, so product images won't load there; that's expected.
- Test carts against the live store are fine. Never start checkout, and never submit the website's contact forms.
- Background GPS, the barcode scanner, camera permission and the email hand-off need a real device build through EAS (`npx eas-cli@latest build`).

## Open findings from the second review

Details and line references are in `CLAUDE_REVIEW_2.md`.

**Fix before a store build**

1. **Dealer preview still headlines the dealer price where customers buy.**
   - Where: `src/components/PartCard.tsx` (about lines 198–209 and 338–346), `app/product/[handle].tsx` (about 104, 353–360, 556–558), `app/(tabs)/index.tsx:497`, `app/reflash.tsx:243`.
   - Fix: show retail first and the dealer price as "est. dealer net", as Build List already does.
2. **The barcode scanner can't match box barcodes.**
   - No product in the store has a barcode saved (0 of 1,313), so a UPC scan always ends in "No parts match".
   - The camera box also opens before camera permission is asked (`src/components/DealerWorkbenchPanel.tsx:47`).
   - Fix: ask for permission first. Then either load barcodes into Shopify or reword the scanner as a SKU or part-number scanner. The App Review notes list the scanner as a native feature, so it has to work.
3. **Two quick first adds can lose an item.**
   - If two parts are added before the first cart exists, two carts get created and the second replaces the first.
   - Where: `addLinesToCart` in `src/context/AppStateContext.tsx` (about lines 751–800).
   - Fix: queue the adds, and keep the cart creation in progress in a ref.

**Fix soon**

4. **"Likely fits" is often wrong.**
   - At least 84 of the 495 parts labelled for the GP1800R are named for other Yamaha models.
   - For Sea-Doo owners, 116 generic parts are labelled "Yamaha part" and hidden by the My Ski filter.
   - The real fix is `fit:` tags in Shopify. In the code, tighten the name matching in `src/lib/fitment.ts` and stop calling brand-neutral parts "Yamaha".
5. **GPS ghost run.** A session restored after the app was killed shows "recording" with frozen numbers. Demo sessions are restored too. Where: `src/lib/gpsRecorder.ts`.
6. **Top speed is a single GPS reading,** and saved runs keep only the last 40 samples. Smooth the speed (for example a rolling median over 3 readings), and keep a downsampled chart of the whole run that includes its peak.
7. **Dealer sign-in asks for an access code but accepts anything** (`src/lib/dealerAuth.ts`). Reword it as "request dealer access" until Phase 1 adds a real check.

**Smaller issues**
- Products with more than 15 variants are cut off.
- The "Service Parts" product type mislabels about ten ordinary parts as services.
- After erasing data, the ski sheet pops up again and the profile fields keep stale text.
- `app/cart.tsx:125` looks for the old `Fulfillment` attribute, so the ECU hand-off choice never shows.
- The dealer note is lost when a cart already exists.
- Dealer quick-add on the product page records the main SKU and price, not the chosen option.
- The 32 MPH/s spike filter may make 0–60 times longer than they were.
- Wording: an Android notification claim, "Apple Pay" shown on Android, and the web build says the email app opened.
- `pushTopics` and `rewardsEmail` are unused.

## Store and website facts the owner should know

- **STRONG10** applies only to some items, but the website banner says "10% off". The app says "select parts".
- **ECU turnaround:** the website says "Same-Day", but the Sea-Doo 325 product page says 5–7 days. The app shows each product's own turnaround (`REFLASH_TIERS` in `src/lib/storeCatalog.ts`).
- **No in-store pickup** at checkout, only shipping. The app's only drop-off option tells the customer to call first.
- **Payments accepted:** Visa, Mastercard, Amex, Discover, Diners, Shop Pay, Apple Pay, Google Pay.
- **Removed testimonials:** Scott R. and Wayne C. were removed because the website doesn't show them. Easy to restore if they're real.
- **`expo-notifications`** is installed but unused, ready for Phase 1's "your ECU is on its way back" alert. Its plugin adds the push entitlement.
- **Speed Card image sharing** on phones needs `react-native-view-shot` (Phase 1).

## Roadmap

The full plan is in `CLAUDE_REVIEW.md`, Q5.

- **Now:** findings 1–3, then 4–7, then a TestFlight build and an internal Android test build.
- **Phase 1 (v1.0):** a small backend on Cloudflare Workers and D1 (about $0–5 a month), with Shopify holding customers, dealer tags, store credit and ECU records.
  - Real form submission
  - Customer sign-in (Shopify Customer Account API)
  - In-app account deletion, which Apple requires once sign-in exists
  - ECU-shipped push alerts
  - Real dealer checks
  - Speed Card sharing
- **Phase 2:** points tied to orders, open Rider Club posting with moderation (report, block, filter), and a leaderboard.

## Rules for the next session

- Work on `claude/app-review`, or a new `claude/...` branch. Push with `git push -u origin <branch>`. Don't push to `main` or open a pull request unless asked.
- Never edit `ios/` or `android/`. The app uses Expo prebuild; all native config goes in `app.json`.
- Don't put model names in commits, code or docs.
- Keep the owner's email address out of anything sent to outside services.
- Test carts on the live store are fine. Don't start checkout or submit the website's forms.
- Keep every screen truthful: if the app can't do something yet, say what actually happens.
