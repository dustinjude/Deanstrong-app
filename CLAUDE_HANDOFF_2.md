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
- **Findings 1–7 from the second review are fixed** on this branch (December 19, 2026; see "Fixes" below). The smaller issues listed under them are still open, except the cart ECU note.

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

## Fixes for the second review's findings

Details of each problem are in `CLAUDE_REVIEW_2.md`. All seven are fixed:

1. **Retail is the headline price everywhere you buy.**
   - Part cards, the product page, the Add to Cart bar, the home reflash list, the reflash page and the garage's suggested part show retail.
   - With the dealer preview on, "Est. dealer net $X" appears as a second line.
2. **Scanner:**
   - The camera view only appears after camera permission is granted; until then the panel shows an "Allow Camera" button.
   - The wording is now "scan a part-number label".
   - A UPC that matches nothing says the catalog has no UPCs yet and asks for the part number.
   - Box UPCs still won't match until barcodes are saved on products in Shopify (`PUBLISH_TO_APP_STORES.md` says how to check after adding some).
3. **Cart:**
   - Cart changes run one at a time (`runCartOp` in `AppStateContext.tsx`), and each reads the newest cart id from a ref.
   - Tested on the web build: two Add taps at once both landed in one cart.
4. **Fitment (`src/lib/fitment.ts`):**
   - Make and model come from the part's name only; store tags are ignored.
   - "Likely fits" only when the name names the rider's hull or engine.
   - A part naming only other hulls is flagged "Named for other Yamaha models".
   - Model-year ranges such as "2017~20" or "'14-'19" are checked against the ski's year.
   - A same-make part with no model says "Yamaha part · check your model".
   - Parts that name no make (handlebars, FuelTech) are no longer hidden by the My Ski filter.
   - Measured against the catalog for a 2024 GP1800R, the "Likely fits" list went from 495 parts to about 130.
5. **GPS ghost run:**
   - Demo runs are never restored.
   - A real run is only picked up again if location updates are still running.
   - Otherwise the GPS tab offers to save or discard the cut-off run, timed to its last GPS reading.
6. **Top speed:**
   - Top speed is the median of the readings in a 2.5-second window, and needs at least 3 readings. In a test, a single 93 MPH spike in a 77 MPH run left the top speed at 77.
   - Saved runs chart the whole run (60 points), always including the fastest point.
7. **Dealer sign-in:**
   - The access-code field is gone.
   - The sheet asks for a shop name and billing email, and says the preview doesn't check the dealer account yet.

Checks:
- `npx tsc --noEmit` passes.
- Lint shows 12 errors, the same ones already on `main`.
- The iOS, Android and web exports build.
- Playwright checks on the web build ran with no page errors.

**Smaller issues still open**
- Products with more than 15 variants are cut off.
- The "Service Parts" product type mislabels about ten ordinary parts as services.
- After erasing data, the ski sheet pops up again and the profile fields keep stale text.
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

- **Now:** the smaller issues above, adding `fit:` tags and barcodes in Shopify, then a TestFlight build and an internal Android test build. On a phone, check the camera permission prompt, a part-label scan, a locked-screen GPS run, and closing the app mid-run.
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
