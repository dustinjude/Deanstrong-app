# Dean Strong App: Review & Launch Plan

*Response to `CLAUDE_HANDOFF.md`. Reviewed commit `fc01fea` on `main`, December 12, 2026. No code was changed in this review.*

## Summary

The foundation is good:
- TypeScript is strict and compiles with 0 errors.
- The Expo SDK 58 packages match the versions the SDK expects.
- The live Shopify catalog works.
- The GPS math lives in a pure, testable module.
- The GPS recorder, garage and barcode scanner are real device features, which is what Apple's guideline 4.2 asks for.

The main problem isn't the missing backend. **Several screens tell the customer something happened when it didn't**:
- quote requests and dealer POs that are never sent
- store-credit codes that Shopify will reject
- a "delete my data" button that deletes nothing
- "GPS VERIFIED" stamped on numbers that weren't measured

These lose real leads and orders today. They are also the most likely App Review rejections (guidelines 1.1.6 and 2.3.1).

Recommended path:
1. **Phase 0, no backend (~1 week):** make every screen truthful. Hide or rewire what isn't real, fix permissions, remove seeded data.
2. **Phase 1, v1.0:** one small serverless backend (a Cloudflare Worker, $0–5/mo) with Shopify as the system of record. It covers:
   - form and PO intake
   - Shopify sign-in and account deletion
   - the "your ECU is on its way back" push
   - dealer verification

   Speed Card image export is in Phase 1 too, but needs no backend.
3. **Phase 2:** the Strong Points ledger and redemption, an open Rider Club with moderation, and the leaderboard.

## What was checked

| Check | Result |
|---|---|
| `npx tsc --noEmit` | 0 errors (confirms the handoff) |
| `npx expo-doctor` | 18/20 passed. The 2 failures happened only because the review sandbox couldn't reach Expo's servers; re-run it locally. |
| Package versions vs. `expo/bundledNativeModules.json` | All match. Nit: `react-native-web` uses `^` where the SDK expects `~`. |
| Resolved native config (`npx expo config --type introspect`) | Findings in sections 1C and Q3 |
| Live Storefront API at deanstrong.cc (read-only queries) | Works. The 30-product page query costs 151 and the 15-handle batch costs 360, well under the 1,000 tokenless limit. |
| `expo-location` 58 native source | Background recording needs only "While Using" permission (blocker 13) |
| Code | All 41 source files read. Every high-severity finding below was checked against the code. |

Two Shopify findings from the live test:
- **The pinned API version is retired.** `src/theme/tokens.ts:99` pins `2025-10`, which Shopify retired on Oct 16, 2026. Responses come back with `x-shopify-api-version: 2026-01` plus a version warning: Shopify quietly serves the oldest supported version instead. Pin `2026-10` and bump it every quarter.
- **Product tags work without a token today, but Shopify documents them as token-only.** Dealer pricing and fitment both read product tags, and Shopify's Storefront API docs list *Product Tags* among the features that need an access token. Create a free public Storefront token (Headless channel) so this can't break silently.

---

## 1. Launch blockers

### A. Screens that claim something happened when it didn't

| # | What the customer sees | What actually happens | Where | Fix |
|---|---|---|---|---|
| 1 | Custom package request says "request sent to Dean Strong team", with status "Submitted · Winter Park Reviewing" | Saved on the phone only. Every "request a quote" button ends here, so these leads are lost. | `AppStateContext.tsx:935-955`, `custom-package.tsx:103-157` | Phase 0: make a prefilled email (`mailto:`) the main button and label it that way. Phase 1: POST to the backend and email the shop. |
| 2 | Dealer "Submit QuickBooks PO Request" says "Invoice request queued… Dustin will dispatch QuickBooks payment link" | Only sets a message on screen. Nothing is sent, so the order is lost. | `DealerWorkbenchPanel.tsx:429-434` | Same as #1. Phase 1: the backend creates a Shopify draft order and emails the invoice. |
| 3 | A fresh install has 2,750 Strong Points. "Redeem" issues a code like `DS-CREDIT25-1234` with "Apply it at deanstrong.cc checkout". The cart promises "+N Strong Points on this order". | Points are seeded (`AppStateContext.tsx:225`) and never earned: the only `awardPoints` calls are deductions (`account.tsx:307,333`). Codes are made up on the phone (`account.tsx:309,335`), so Shopify rejects them. | `account.tsx:304-343`, `cart.tsx:239-259` | Phase 0: start at 0, hide redemption, and explain the program ("earn 5 pts per $1 on orders from <launch date>"). Phase 2: a real ledger (Q2). |
| 4 | "Delete my account & data", then "Erase Local App Data Now", shows the toast "Cleared local app storage cleanly" | It removes the key `deanstrong_app_state_v1`, but the app stores everything under `deanstrong_official_app_v4`. Garage, runs, posts and ECU records all survive. | `account.tsx:380-391` vs. `AppStateContext.tsx:163` | Export the real key, clear it plus `deanstrong_gps_active_session_v1`, and reset in-memory state to defaults. |
| 5 | Reporting a post shows "our moderators review within 24h" | The post is hidden on this phone only. No one receives the report. | `AppStateContext.tsx:990-1001` | See Rider Club under Q3 (guideline 1.2). |
| 6 | The ECU spec form says to "slip the Spec ID inside your box" | The ID exists only on the customer's phone, so the shop can't look it up. | `reflash.tsx:243-246` | Phase 0: tell the customer to print or share the full spec sheet (Share already works) and include it in the box. Phase 1: submit it to the backend. |

### B. Data that isn't true

| # | Issue | Where | Fix |
|---|---|---|---|
| 7 | Every new user is "Shop Race GP1800R SVHO · ECU #4821" with a second ski in the garage. Fitment badges and form prefills describe someone else's ski. | `AppStateContext.tsx:165-243` | On first launch ask "What do you ride?" (`SkiFitmentModal` already exists). Start with an empty garage. |
| 8 | Speed Cards say "GPS VERIFIED" for any number: simulated pulls, and, when no runs are saved, the platform's *target* speed (`gps.tsx:239-241`) | `SpeedCardStudioModal.tsx:95,157,273,290,342` | Build Speed Cards only from saved runs. Show "VERIFIED" only when `verifiedGps === true`, and stamp simulated runs "SIMULATED". |
| 9 | The Club feed and message board are seeded with invented riders and claims ("crisp 90.2 MPH verified… with the Level 5 kit"). The default profile is `@lakemaverick` with "84.6 MPH verified". | `communityData.ts:191-335` | Remove them. Replace with real staff and team-rider posts used with permission. Invented customer posts praising your products could be treated as fake testimonials under the FTC's 2024 rule on fake reviews and testimonials. |
| 10 | "Exact Fit · Verified compatible with your {year} {model}" comes from keyword matching. Any Yamaha part not flagged HO-only or SVHO-only shows "Exact Fit" on every Yamaha hull. "300/325" in a Kawasaki Ultra title matches Sea-Doo. There is no Kawasaki platform at all. | `fitment.ts:31,35,104-115`, `pwcData.ts:56-307` | Show "Exact Fit" only when a product has an explicit fitment tag (for example `fit:yamaha-svho-gp`); show "Check fitment" otherwise. Add Kawasaki platforms, or stop marketing to Kawasaki owners. Wrong-fit orders become returns. |
| 11 | For builds with no hull override, including Sea-Doo 300/325 (Rotax ACE engines, not 4-TEC), the Estimator adds `sea-doo-4-tec-all-free-flow-exhaust-pipe` | `storeCatalog.ts:655-667` | Add per-hull overrides, and drop the mod where nothing fits. |
| 12 | The app says "Dealer Net Applied at Checkout" and "Automatic Dealer Segment discounts apply live at checkout". But anyone can turn on dealer mode with any email and a 4-character code, and checkout opens without a signed-in customer. | `dealerAuth.ts:20-38`, `estimator.tsx:222`, `cart.tsx:235`, `AppStateContext.tsx:652-655` | Phase 0: label dealer prices "preview, confirmed on your invoice". Phase 1: verify dealer sign-in on the server, and use authenticated checkout. |

### C. Store compliance and permissions (details under Q3)

| # | Issue | Fix |
|---|---|---|
| 13 | GPS asks for **"Always"** location on the first Start: lock-screen mode defaults on (`gps.tsx:203`), and background recording only starts if "Always" is granted (`gpsRecorder.ts:149-171`). This isn't needed. In `expo-location` 58, `startLocationUpdatesAsync` needs only "While Using" on iOS (`node_modules/expo-location/ios/LocationModule.swift:255-270`). On Android, with a foreground-service notification, it needs no background permission at all (`.../android/.../LocationModule.kt:316-330`). | Start the background task once "While Using" is granted and stop calling `requestBackgroundPermissionsAsync`. Set the plugin's `isAndroidBackgroundLocationEnabled: false` and remove `ACCESS_BACKGROUND_LOCATION` from `android.permissions`, which avoids Google Play's background-location review. Show one explainer screen before the system prompt. |
| 14 | The built app asks for permissions it doesn't use, with generic text. Microphone (iOS `NSMicrophoneUsageDescription` "Allow $(PRODUCT_NAME) to access your microphone", Android `RECORD_AUDIO`) comes from the `expo-camera` and `expo-image-picker` defaults. Motion (`NSMotionUsageDescription`) comes from `expo-location`. | Set these plugin options: <br>• `expo-camera`: `{ "microphonePermission": false, "recordAudioAndroid": false }` <br>• `expo-image-picker`: `{ "microphonePermission": false }`, plus explicit `photosPermission` and `cameraPermission` text <br>• `expo-location`: `{ "motionUsagePermission": false }` <br>Optionally add `android.blockedPermissions` for `RECORD_AUDIO`. |
| 15 | The staff "Winter Park Bench Loader" is open to every customer (`EcuReflashVaultPanel.tsx:273-290`). "Send test push" fires a fake "ECU passed bench verification" alert (`account.tsx:354-378`). | Remove both from the customer build. Staff data entry moves to Shopify admin (Q2). |
| 16 | `supportsTablet: true` means Apple reviews the app on iPad and requires iPad screenshots, and the iPad build also rotates to landscape | Set `supportsTablet: false` for v1 unless you design for iPad. |

### D. Cart reliability

| # | Issue | Where | Fix |
|---|---|---|---|
| 17 | A failed add still shows "Added ✓" or "Added to cart", and every error says "check your connection" | `PartCard.tsx:73`, `product/[handle].tsx:126`, `AppStateContext.tsx:585-586` | Show success only after Shopify confirms. |
| 18 | If adding to the existing cart fails for any reason, a new cart is created and the earlier items silently disappear | `AppStateContext.tsx:561-566` | Recreate the cart only when Shopify says it is gone or already checked out. |
| 19 | The cart is fetched only at launch, so paid items stay in it after checkout | `AppStateContext.tsx:432-435` | Refresh when the app returns to the foreground and after checkout. Checkout Kit provides a completion event (Q4). |
| 20 | Quick-add always adds the first variant, with no picker | `PartCard.tsx:63-72`, `packages.tsx:75`, `reflash.tsx:95`, `estimator.tsx:106` | Open the product page when a product has more than one variant. |
| 21 | Network calls have no timeout, and Shop doesn't discard stale responses, so a slow reply can overwrite the current filter's results | `shopify.ts:122-136`, `shop.tsx:94-153` | Add an `AbortController` timeout and per-request keys. TanStack Query (Q1) handles both. |

---

## 2. Answers to the review questions

### Q1. Architecture & modularization

**Where it hurts today**
- **One context for everything.** `AppStateContext.tsx` (1,251 lines) holds about 80 fields. Its value object is rebuilt on every render, and every `PartCard` subscribes to it (`AppStateContext.tsx:1141-1226`, `PartCard.tsx:28-35`). As a result, showing a toast re-renders every product card on screen.
- **One storage blob.** Everything persists as one JSON blob under one AsyncStorage key, rewritten on every change. Android AsyncStorage has a 6 MB default cap (`async-storage/android/config.gradle`). GPS tracks, posts and requests only grow, and one failed or oversized write loses everything at once.
- **Big screens.** Screens mix layout, data fetching and business rules: `account.tsx` is 2,094 lines, `club.tsx` 1,823, `index.tsx` 1,541, `product/[handle].tsx` 1,116 and `gps.tsx` 1,098.
- **Copy-pasted components.** `ProductRail` appears twice in `index.tsx` (lines 421-448 and 496-521). The reflash tier panel exists in both `index.tsx` and `reflash.tsx:165-236`.
- **No real routes for Account sections.** They're reached through an "intent" flag plus redirect screens (`app/account.tsx`, `app/garage.tsx`, `app/rewards.tsx`), so a push notification can't link straight to the ECU vault.
- **Leftovers.**
  - `App.tsx` and `index.ts` are unused Expo template files; the real entry point is `expo-router/entry`.
  - Run timestamps are stored as display strings with no year (`gpsRecorder.ts:348-353`), so they can't be sorted or synced.

**Keep:** the pure modules (`gpsTelemetry.ts`, `pricing.ts`, `rewards.ts`, `fitment.ts`), the central design tokens, and the single Shopify client.

**Recommended structure (incremental, no rewrite)**
1. **Split state by domain:** cart, garage (skis, hours, runs), build list, dealer, rewards, club, and UI (toast). Zustand is the lightest option: no provider, components subscribe only to the fields they use, and each store persists on its own. With zero new dependencies, split the context into per-domain providers with memoized values instead. Do this first, because the backend wiring lands here.
2. **Fetch server data through TanStack Query.** That covers the catalog, products and cart, and later ECU records and the Club feed. It puts caching, retries, timeouts, stale-response protection and an offline cache in one place.
3. **Storage:** give each store its own key. Move GPS runs to `expo-sqlite`; its `kv-store` export is an AsyncStorage-compatible API without the 6 MB cap. Store ISO timestamps.
4. **Feature folders, with screens of about 300 lines or less.** The route file only lays things out:
   - `src/features/account/{GarageSection,EcuSection,RewardsSection,DealerSection,ProfileSection}.tsx`
   - `src/features/club/{Feed,PostCard,Composer,BoardThread,RulesGate}.tsx`
   - `src/features/home/{Hero,ToolsGrid,ProductRail,ReflashTierPanel}.tsx`
   - `src/features/product/{Gallery,VariantPicker,StickyBuyBar}.tsx`
5. **Real routes for the Account sections:** `app/(tabs)/account/_layout.tsx` with `garage`, `ecu`, `rewards`, `dealer` and `profile`. Then delete the redirect screens and the intent plumbing.
6. **Tests where the business rules live.** Add `jest-expo` unit tests for telemetry, pricing, rewards and fitment; those tests would have caught the fitment and points bugs above. Set up `npx expo lint` too, since there's no ESLint config yet.

Don't refactor everything before launch. Do steps 1–3 while wiring the backend, and split each big screen the next time you change it. Install new packages with `npx expo install`.

### Q2. Backend: Supabase vs. Cloudflare Workers + D1/R2 + Shopify

**First, shrink what v1 needs.** If the Rider Club stays read-only for v1 (Q3), the backend only has to do five things:
1. **Forms:** take in quote requests, ECU spec sheets and dealer POs, store them, and email the shop.
2. **Push:** turn Shopify webhooks into Expo pushes ("your ECU is on its way back").
3. **Sign-in:** support Shopify customer accounts (Customer Account API with PKCE). This also enables account deletion and authenticated checkout.
4. **Dealer verification:** confirm the customer has the `dealer` tag.
5. **ECU vault:** customers read their own records, and staff write them.

The Strong Points ledger, open posting with images and moderation, and the leaderboard come later.

| | Supabase | Cloudflare Workers + D1/R2, with Shopify as system of record |
|---|---|---|
| Cost | Free projects **pause after 1 week of inactivity**, so production needs Pro at **$25/mo**, the whole budget | Free tier, or **$5/mo** for Workers Paid. D1's free tier allows 5M row reads and 100k row writes per day. R2 has no egress fees. |
| Identity | Shopify is the identity either way, so Supabase Auth would be a second user system to keep in sync | The Worker checks the Shopify customer token on each request |
| Staff tools | **Built-in dashboard** for moderation and data entry, Supabase's biggest advantage here | No dashboard. Staff enter ECU records in Shopify admin (metaobjects); anything else goes on a small page behind Cloudflare Access |
| Webhooks, cron, push | Edge Functions (fine) | What Workers do best |
| Images (Phase 2 posting) | Storage, with image transforms on paid plans | R2; resize on the phone before upload |
| Data rules | Postgres with row-level security | SQLite, with checks in code |

**Recommendation: Cloudflare Workers + D1 for v1, with Shopify holding everything it already knows.** Almost all of v1's backend work is webhooks and glue, it fits in the free tier, and nothing pauses.

**What lives where**
- **Shopify:**
  - Customers and sign-in, the `dealer` tag, and orders.
  - **Store credit.** Shopify's native store credit is issued through the Admin API mutation `storeCreditAccountCredit` and applied by signed-in customers at checkout. That matches "store credit only" and avoids discount codes, which helps with MAP.
  - **ECU records as metaobjects.** An `ecu_flash` type holds stage, rev limit, boost, octane, impeller, mods, bench date, technician and notes, attached to the customer through a customer metafield. The staff "Bench Loader" becomes a Shopify admin form you already use: nothing to build, and nothing exposed in the app.
- **Worker + D1:** form submissions, push tokens, processed-webhook IDs (so a repeated webhook isn't counted twice), and later the points ledger. The Shopify Admin API token lives here as a Worker secret, never in the app.
- **Endpoints:**
  - `POST /forms/{quote|ecu-spec|dealer-po}`
  - `POST /push/register`
  - `POST /webhooks/shopify`, HMAC-verified. `orders/paid` awards points; `fulfillments/create` sends the push.
  - `GET /me/ecu`
  - `GET /me/dealer`
  - `POST /me/delete`: deletes app data and calls `customerRequestDataErasure`, which needs the `write_customer_data_erasure` scope.
  - Later, `POST /rewards/redeem`

**ECU codes:** a 4-digit code has only 10,000 possible values, so treat it as a label, not a password. Return records only to the signed-in customer who owns them (or to code plus order number for guests), and rate-limit lookups. Otherwise anyone can step through the codes and read your tune specs, which are your IP.

Choose Supabase Pro instead if you'd rather pay $25/mo for a ready-made admin dashboard than use Shopify admin plus a small staff page. Look at this again when the Rider Club opens to posting (Phase 2). Postgres, file storage and dashboard moderation are a reasonable reason to switch then.

### Q3. App Store audit (and Google Play)

Apple's guidelines were last revised on October 16, 2026. The risk levels assume the Phase 0 fixes haven't been made yet.

| Guideline | Risk | Evidence | Mitigation |
|---|---|---|---|
| **4.2** Minimum functionality | Low | The GPS recorder, garage and service tracker, and barcode scanner are real device features | Keep "Simulate Water Pull" and the sample barcodes, and write out the test steps in Review Notes. |
| **1.1.6** False information ("inaccurate device data"), **2.3.1(a)** misleading claims | **High** | "GPS VERIFIED" on simulated or target speeds; "sent", "queued", "issued" and "moderators review" claims (blockers 1–6 and 8) | The Phase 0 fixes. |
| **2.1** App completeness | Med | Seeded identity and points, the staff Bench Loader, the fake "test push", and local-only forms read as demo or prototype features | Remove or gate them. Once dealer sign-in is real, put a demo dealer login in Review Notes. |
| **1.2** User-generated content | **High** if posting ships | Apple requires filtering objectionable content, reporting with a timely response, blocking abusive users, published contact info, and removing violating content. Today the rules gate (`club.tsx:93`) and report, block and hide exist, but only on the device: there's no filter, nobody receives reports, and blocks never reach a server. | **For v1, ship the Club read-only:** staff-curated posts, Winners Circle, and Speed Cards shared to Instagram or Facebook. Open posting in Phase 2, with a server-side filter, a report queue, server-side blocks, stored rules acceptance, and someone checking reports daily. |
| **5.1.1(v)** Account deletion | Med now, **High** once sign-in ships | Deletion today is a broken local wipe plus an email request (`account.tsx:1214-1380`, blocker 4) | Fix the wipe now. With Shopify sign-in, add an in-app "Delete account" that removes app data and requests Shopify customer erasure. |
| **5.1.1 / 5.1.2** Permissions and data | Med | "Always" location requested when it isn't needed; an unused microphone permission; generic purpose strings | Blockers 13–14, plus one explainer screen before the location prompt. |
| **2.5.4** Background modes | Low | Location is an allowed background purpose, and recording stops when the user taps Stop | Keep `showsBackgroundLocationIndicator: true`, which is already set. |
| **3.1.1 / 3.1.3(e)** Payments | Low | Physical goods and bench services must be paid outside in-app purchase, so Shopify checkout is correct. Points earned on physical purchases and redeemed for store credit are fine. | Never sell points, and never let points unlock digital features inside the app. |
| **4.5.4** Push | Low | Notification topic toggles exist | Turn marketing topics off by default, with clear consent text and an in-app opt-out. |
| **4.8** Login services | Low | Shopify's email sign-in is your own account system | If you enable Google or Facebook sign-in on Shopify's login page, check 4.8 again. |
| **5.2** Intellectual property | Low | Named racers' photos (`assets/brand/race-*.jpg`), RIVA, Yamaha, Sea-Doo and Kawasaki names, and testimonials | Confirm permission for the photos and testimonials. Use OEM names only to describe fit. |
| iPad | Med | `supportsTablet: true` | Set `supportsTablet: false` for v1. |

**App Store Connect housekeeping**
- Set `ios.config.usesNonExemptEncryption: false`. It skips the export-compliance question on every build.
- Run `eas init`. It adds the project ID that Expo push tokens need.
- Answer the age-rating questionnaire's user-generated-content questions to match the Club version you ship.

**Google Play**
- Removing `ACCESS_BACKGROUND_LOCATION` (blocker 13) avoids Play's background-location declaration, demo video and review.
- Play's location policy describes this pattern: a foreground service that starts from the user's Start tap, keeps its notification visible, and ends at Stop. Complete the Play Console foreground-service declaration for the `location` type. Play may also ask you to justify precise location; a speedometer is a clear case.
- Show a short in-app disclosure before the location prompt, remove `RECORD_AUDIO`, and fill in the Data safety form (location stays on the device; contact details go out through the forms).

### Q4. UX & conversion

**First-time WaveRunner buyer**
- **First launch:** ask "What do you ride?": year, then model, 3 taps, with help for "Not sure". Today the app assumes they own a Level 5 race ski.
- **Home:** the first live product sits below about six merchandising blocks (`index.tsx:421-448`). Give new riders three plain-language starting points, each with an outcome ("typically +X–Y MPH") instead of Stage/Level jargon:
  - **More speed:** 24-hour mail-in ECU reflash, $550
  - **Starter kits for my ski**
  - **Maintenance parts**
- **Reflash:** make it a guided flow (pick ski, pick tune, how to ship it, status), because it's the highest-margin product. Today the spec sheet never leaves the phone.
- **Estimates:** show ranges, plus one line on what changes results (weight, water, fuel, prop). Today per-mod gains are added up as facts, with no disclaimer (`estimator.tsx:91-94,252`).
- **Checkout:** replace `WebBrowser.openBrowserAsync` with Shopify **Checkout Kit for React Native**. The package is `@shopify/checkout-kit-react-native` and needs RN 0.77+ with the New Architecture; the app is on 0.88. It gives you:
  - a native checkout sheet with Shop Pay and Apple Pay
  - preloading
  - a completion event, which clears the cart and shows "points pending"
  - authenticated checkout for signed-in customers and dealers

**Lake GPS / Speed Card rider**
- **Speed Card sharing.** The Speed Card image is the growth loop, but on iPhone and Android "Share" sends only text (`SpeedCardStudioModal.tsx:272-275`).
  - Wire up `react-native-view-shot` and `expo-sharing`.
  - Add a 1080×1920 size for Stories.
  - Put deanstrong.cc and a rider code on the card so shares can be attributed.
- **Measurement credibility.** This matters before any leaderboard exists.
  - *Duplicate fixes:* the background task and the foreground watcher both feed the same reducer (`gpsRecorder.ts:153,178`), and `processGpsFix` never drops duplicate or older timestamps (`gpsTelemetry.ts:162-170`). Fixes get counted twice, and late batches can add distance. Skip any fix with `timestamp <= lastFix.t`.
  - *Splits:* they start at the first fix at or above 5 MPH and use raw 1–2 Hz samples (`gpsTelemetry.ts:220-245`). Interpolate the threshold crossings and label splits "approx.".
  - *Peak speed:* it's a single sample. Use a 2-sample (about 1 s) sustained peak for anything public.
  - *Glovebox mode:* field-test it. Fixes worse than 18 m are discarded (`gpsTelemetry.ts:2,150-155`), and a closed glovebox may lose many of them. A handlebar mount or chest pouch may be the better recommendation.
- **Leaderboard.** There isn't one in the code yet, although the handoff lists it. Build it in Phase 2 with the rules above plus server-side plausibility checks.
- **Retention.** Tie runs to garage mods ("+3.1 MPH since your Level 2 install") and suggest the next upgrade from real runs.

**B2B dealer**
- **What dealers need:** real net prices, fast reorder, and an invoice they can pay on terms. Today sign-in only checks the format, prices are a preview, and the PO goes nowhere.
- **Phase 1:**
  - A dealer is a Shopify customer tagged `dealer`. They sign in, and the app shows net prices only after the server confirms the tag.
  - "Pay by invoice" creates a Shopify draft order and emails the invoice, so the order sits in Shopify with your others.
  - Confirm that whatever applies dealer pricing on the website also applies when a signed-in dealer checks out in the app.
- **Scanner:** UPC lookups depend on storefront search (`shopify.ts:372-386`), which matches barcodes only on their first 3–10 characters, so a 12-digit UPC can miss or hit several products. Do exact lookups on the server (Admin API `productVariants(query: "barcode:…")`), and make sure variant barcodes are filled in.
- **Phase 2:** add "Reorder last order" and case-pack quantities.

**Everywhere**
- **Readability:** about 100 font sizes are below 12 pt (the smallest is 9.5), which works against the "daylight-readable" goal. Use 12 pt minimum and 13 pt for body text, and test with large text sizes.
- **Accessibility:** two icon-only close buttons have no accessibility label (`shop.tsx:443,494`), and several tap targets are smaller than 44 pt.
- **Internal language:** some of it reaches customers. "10% MAP Max" (`rewards.ts:54,63`) should read "Orders $100+".

### Q5. Prioritized launch roadmap

**Phase 0: honesty and compliance pass (no backend, about 1 week)**
1. Fresh installs start empty: no seeded skis, points, profile or ECU codes. Add the first-run ski picker.
2. Rewire every fake "sent", "queued" or "issued" to a real exit (prefilled email, or call/text) with matching copy. Hide points redemption.
3. Fix "Erase Local App Data".
4. Build Speed Cards only from saved runs, show "VERIFIED" only when verified, and label simulated runs.
5. In the Club, remove the invented users and posts and show a read-only feed of real posts.
6. Remove the Bench Loader and "Send test push" from the customer build.
7. Permissions: "While Using" only, the plugin options from blockers 13–14, `supportsTablet: false`, and `usesNonExemptEncryption: false`.
8. Show "Exact Fit" only with explicit fitment tags; everything else says "Check fitment".
9. Cart: truthful add and failure states, cart refresh, and a variant picker.
10. Housekeeping:
    - Move the Storefront API to `2026-10` and add a public Storefront token.
    - Delete `App.tsx` and `index.ts`.
    - Fix `PUBLISH_TO_APP_STORES.md`: it still has old `/home/antigravity` paths and mentions `app/(tabs)/rewards.tsx`, which no longer exists.

**Phase 1: TestFlight to App Store v1.0**
1. A Cloudflare Worker + D1, plus a Shopify custom app whose Admin token is stored as a Worker secret.
2. Forms and dealer POs go to D1 and email; dealer POs also become Shopify draft-order invoices.
3. Shopify customer sign-in (Customer Account API with PKCE), optional for browsing.
4. In-app account deletion.
5. Push: register tokens, and turn the fulfillment webhook into "Your ECU is on its way back".
6. Dealer verification, plus authenticated checkout through Checkout Kit.
7. The ECU vault reads from Shopify metaobjects; staff enter records in Shopify admin.
8. Speed Card PNG export.
9. The state split (Q1 steps 1–3) as each piece gets wired, unit tests for telemetry, pricing and fitment, and crash reporting (for example Sentry).
10. On-water device testing: GPS in a pouch and in the glovebox, on iOS and Android, then TestFlight with a few customers and one dealer.

**Phase 2**
1. Strong Points: `orders/paid` adds 5 points per $1, `refunds/create` claws points back, and redemption goes into Shopify store credit.
2. Rider Club posting with moderation (guideline 1.2). Consider Supabase at this point.
3. A leaderboard by hull class, with verified-run rules.
4. Maintenance reminders as scheduled local notifications, by date or engine hours.
5. Dealer reorder, inventory display and case packs.
6. The remaining screen splits and an offline catalog cache.

---

## Sources

- Shopify: [API versioning (dates and fall-forward)](https://shopify.dev/docs/api/usage/versioning), [Storefront API authentication (tokenless vs. token)](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api), [search syntax (SKU/barcode matching)](https://shopify.dev/docs/api/usage/search-syntax), [storeCreditAccountCredit](https://shopify.dev/docs/api/admin-graphql/2026-10/mutations/storeCreditAccountCredit), [Checkout Kit](https://shopify.dev/docs/agents/carts-and-checkout/checkout-kit), [Authenticate checkouts (Customer Account API, mobile)](https://shopify.dev/docs/storefronts/mobile/checkout-kit/authenticate-checkouts?extension=swift), [customerRequestDataErasure](https://shopify.dev/docs/api/admin-graphql/2027-01/mutations/customerRequestDataErasure)
- Apple: [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), [October 2026 guideline update](https://developer.apple.com/news/?id=vvzx6cul), [Offering account deletion in your app](https://developer.apple.com/support/offering-account-deletion-in-your-app)
- Google Play: [Location permissions policy](https://support.google.com/googleplay/android-developer/answer/9799150?hl=en), [Foreground service requirements](https://support.google.com/googleplay/android-developer/answer/13392821)
- Pricing: [Supabase pricing](https://supabase.com/pricing), [Supabase project pausing](https://supabase.com/docs/guides/platform/free-project-pausing), [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Cloudflare D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)
- Code: `node_modules/expo-location` (SDK 58) native sources, `node_modules/@react-native-async-storage/async-storage/android/config.gradle`
