# Engineering & Product Review Handoff — Dean Strong Official Mobile App (iOS & Android)

> **Status, December 2026:** this handoff describes the app as first delivered. The Phase 0 changes on branch `claude/app-review` removed the seeded data, demo tools (Bench Loader, sample codes and barcodes, test push), fake "sent" flows and Always-location permission it mentions. See `CLAUDE_REVIEW.md` for the review and `PUBLISH_TO_APP_STORES.md` for how the app works now.

## 1. Business & Brand Context
- **Brand:** Dean Strong Watercraft Performance (`https://deanstrong.cc`, Shopify store `kfdzvu-ik.myshopify.com`, Winter Park, FL).
- **What We Do:** 8x Pro Stock World Championship PWC tuning shop (Yamaha WaveRunner SVHO/SHO/HO, Sea-Doo 300/325, Kawasaki Ultra 310) + authorized distributor for RIVA Racing, Worx Racing, Solas, Fizzle, Molnar Technologies, FuelTech, and genuine OEM parts. Core flagship high-margin service is our **$550 Mail-In Bench ECU Performance Reflash** (24-hour bench turnaround from Winter Park, FL) and turnkey Stage 1 to Level 6+ Performance Packages.
- **Goal of the App:** Official native iOS & Android app (`com.deanstrong.watercraft`, $0/mo SaaS middleman fees) that:
  1. Passes Apple App Store Review (Guideline 4.2) with genuine on-water & shop hardware utilities rather than a thin store wrapper.
  2. Visually matches `deanstrong.cc` ("OEM+ Motorsport Light Canvas" — clean, daylight-readable, Summit Racing / RIVA / OEM catalog clarity; NOT generic dark/neon AI UI).
  3. Drives repeat parts/reflash sales, dealer wholesale orders, GPS run bragging/social sharing, and customer loyalty.

---

## 2. Tech Stack & Build Status
- **Framework:** Expo SDK 58 (`expo ~58.1.2`), React Native `0.88.2`, React `19.3.0`, Expo Router `~58.0.35`, TypeScript `~6.0.3`.
- **Typecheck Status:** `npx tsc --noEmit` passes with **0 errors**.
- **Size:** ~22,743 lines of TypeScript/TSX across 41 source files (`app/` + `src/`), plus `eas.json` (`development`, `preview`, `production`) and `PUBLISH_TO_APP_STORES.md`.
- **Native Modules (`app.json`):**
  - `expo-location` + `expo-task-manager` (foreground + background iOS/Android location so riders can lock their phone in a waterproof pouch or ski glovebox during top-speed pulls)
  - `expo-camera` (dealer shop barcode scanning + ski photos)
  - `expo-image-picker` (attaching ski/run photos to GPS Speed Cards & Rider Club posts)
  - `expo-notifications` (ECU return tracking & Strong Points alerts)
  - `expo-web-browser`, `expo-haptics`, `@react-native-async-storage/async-storage`, `react-native-svg`

---

## 3. Design System (`src/theme/tokens.ts`)
- **Storefront / App Canvas (`COLORS`):** High-contrast outdoor-daylight OEM+ light palette aligned with `deanstrong.cc`:
  - Canvas `#FAFBFC`, Card `#FFFFFF`, Elevated `#F4F6F9`, Borders `#DCE3EC` / `#C3CDD9`
  - Ink `#0F172A`, Secondary `#334155`, Muted `#52627A`
  - Dark Carbon Chrome `#111317` (top command bar & active "My Ski" fitment bar)
  - Accents: Dean Strong Red `#C4301C` and Motorsport Navy `#1D349A` (`#0D8756` stock/gain green)
  - Fonts: `Teko` (display/headers), `Instrument Sans` (UI/body), `JetBrains Mono` (SKUs, MPH, RPM, ECU codes)
- **Telemetry Instrument Cluster (`COCKPIT`):** Dedicated dark `#0D1016` / `#141922` cockpit palette used **only** inside the live GPS Speed Recorder and Speed Card Graphic Studio.

---

## 4. Information Architecture & File Map

### Bottom Tab Navigator (`app/(tabs)/_layout.tsx` — 5 Tabs)
1. **Home (`app/(tabs)/index.tsx`, 1,541 LOC):** `CommandHeader`, Year/Make/Model `SkiFitmentModal.tsx`, Stage Packages, Custom Package Builder banner, RPM/MPH Estimator CTA, 24-Hour Mail-In ECU Reflash callout, and live Shopify product rails.
2. **Shop (`app/(tabs)/shop.tsx`, 941 LOC):** Live Shopify catalog browser with search, system/category pills, brand filters, "Exact Fit for My Ski" toggle (`src/lib/fitment.ts`), and Dealer Net pricing (`PartCard.tsx`).
3. **GPS (`app/(tabs)/gps.tsx`, 1,098 LOC + `src/lib/gpsRecorder.ts` + `src/lib/gpsTelemetry.ts` + `src/components/SpeedCardStudioModal.tsx`):**
   - Built-in GPS Speed Recorder (`deanstrong-gps-background-recorder` background task + `AsyncStorage` active-session recovery).
   - Tracks live MPH, Peak MPH, `0-60` / `0-75` / `0-80` splits, distance, horizontal accuracy filtering, speed curves/tracks, plus indoor "Simulate Water Pull" demo mode.
   - **Speed Card Studio (`SpeedCardStudioModal.tsx`, 922 LOC):** Build branded top-speed graphics with ski photo + setup/mods for Instagram, Facebook, or Rider Club posting.
4. **Club (`app/(tabs)/club.tsx`, 1,823 LOC + `src/lib/communityData.ts`):** Rider Profiles, photo/result/brag feed linked to verified GPS runs & setup specs, Top-Speed Leaderboard by hull class, and technical Message Board.
5. **Account (`app/(tabs)/account.tsx`, 2,094 LOC — 5 Segmented Sections):**
   - **`garage`:** Multi-hull garage, installed mods, engine hour logger, `25h / 50h / 100h` maintenance reminders with 1-tap Shopify maintenance reorders.
   - **`ecu` (`src/components/EcuReflashVaultPanel.tsx`, 917 LOC):** 4-digit ECU bench code vault so customers with one or multiple reflashes can pick their 4-digit code and view full tune specs (stage, rev limit RPM, target boost PSI, fuel octane, impeller rec, mods, spark plug gap, notes). Includes a Shop Bench Loader prototype form.
   - **`rewards` (`src/lib/rewards.ts`):** `5 Strong Points per $1`. **Zero cash options — Store Credit / Store Value ONLY.** Store Credit tiers (`1,000 pts = $10` on $100+, `2,500 = $25` on $250+, `5,000 = $50` on $500+, `10,000 = $100` on $1,000+) + In-House Rewards (`1,250 = Free Hat`, `15,000 = Free $160 Speed Limit Tune`, `25,000 = $275 Off $550 ECU Reflash`, **`50,000 = FREE $550 ECU Reflash`**).
   - **`dealer` (`src/components/DealerWorkbenchPanel.tsx`, 936 LOC + `src/lib/pricing.ts` + `src/lib/dealerAuth.ts`):** Wholesale Dealer Net pricing, barcode/SKU quick-order (`app/scanner.tsx`), margin calculator, and Pay Card vs. Request QuickBooks Invoice / PO. Computes strictly from public Shopify product tags (`dealer-ecu-400`, `dealer-20`, `dealer-kit-10`, `dealer-15`, `dealer-12`, `dealer-1075`) — zero distributor cost sheets or Admin tokens in client bundle.
   - **`profile`:** Rider bio, home water, notification toggles, and saved submissions.

### Stack & Utility Screens (`app/`)
- `app/product/[handle].tsx` (1,116 LOC), `app/cart.tsx` (641 LOC), `app/custom-package.tsx` (772 LOC), `app/packages.tsx` (640 LOC), `app/estimator.tsx` (515 LOC), `app/reflash.tsx` (669 LOC), `app/build-list.tsx` (322 LOC), `app/winners-circle.tsx` (223 LOC), `app/scanner.tsx` (38 LOC).

---

## 5. Live vs. Local-Prototype Status (Priority Review Areas)

### Already Live
1. **Shopify Storefront GraphQL (`src/lib/shopify.ts`):** Tokenless queries & cart mutations against `https://deanstrong.cc/api/2025-10/graphql.json` with offline fallback (`src/lib/storeCatalog.ts`).
2. **Native GPS Telemetry (`src/lib/gpsRecorder.ts`):** Real `expo-location` + `expo-task-manager` background recording + `AsyncStorage` recovery.
3. **Camera Barcode Scanner (`app/scanner.tsx`):** Real `expo-camera` barcode scanning.
4. **Local Persistence (`src/context/AppStateContext.tsx`):** `AsyncStorage` persistence across garage, runs, build list, Shopify `cartId`, drafts, and ECU codes.

### Needs Production Backend / Wiring Before App Store Release
1. **4-Digit ECU Reflash Vault & Bench Loader:** Move seeded codes (`3190`, `5512`, `6040`) + local storage to a real backend; gate Shop Bench Loader behind staff/admin auth.
2. **Rider Club Social Feed & UGC Compliance:** Move to multi-user backend + image storage + Apple Guideline 1.2 UGC compliance (EULA/terms, report post/comment, block user, moderation).
3. **Speed Card PNG Export (`SpeedCardStudioModal.tsx`):** Wire `react-native-view-shot` + `expo-sharing` / `expo-media-library` for true `1080x1350` PNG export to Instagram/Facebook/Photos.
4. **Customer Auth, Strong Points Sync & Account Deletion:** Wire Shopify Customer Account API OAuth, sync `customer.metafields.deanstrong.*`, and add Apple Guideline 5.1.1(v) in-app account deletion.
5. **Dealer Auth (`src/lib/dealerAuth.ts`):** Replace client format-only check with serverless Shopify `dealer` tag + shop code verification.
6. **Direct Form Submission & Remote Push:** Replace `mailto:`/SMS-copy fallbacks with HTTPS POST endpoints for Custom Package Requests, ECU Spec Forms, and QuickBooks POs, plus Shopify `orders/fulfilled` -> Expo Push API (`https://exp.host/--/api/v2/push/send`).
7. **Parity Sync with Dec 11 `deanstrong.cc` Web Overhaul:** Sync beginner WaveRunner onboarding strip, Stage vs. Level naming key, `GP1800R Level Up Kit` (`78-80 MPH GPS`), Worx ($1,099) vs. RIVA ($1,149) Starter Kit Solas prop/filter details, `Yamaha HO (1.8L/1.9L NA)` pump-gas speed estimator, and 2025-2026 fitment tables into `packages.tsx`, `estimator.tsx`, and `storeCatalog.ts`.

---

## 6. Review Questions for Claude
1. **Architecture & Modularization:** Best way to split large screens (`account.tsx`, `club.tsx`, `index.tsx`, `AppStateContext.tsx`) without over-engineering.
2. **Backend Stack ($0–$25/mo lowest ops):** Compare Supabase vs. Cloudflare Workers + D1/R2 + Shopify Metaobjects for the 4-Digit ECU Vault, Rider Club + UGC moderation, Dealer verification, form webhooks, and Expo Push.
3. **Apple App Store Review Audit:** Risks & exact mitigations for Guidelines `4.2`, `1.2` (UGC), `5.1.1`/`5.1.2` (background location / `Always` permission), `5.1.1(v)` (account deletion), and `3.1.1` (physical checkout & Strong Points).
4. **UX & Conversion Critique:** Improvements for first-time WaveRunner buyers, lake GPS/Speed Card riders, and B2B dealers.
5. **Prioritized Launch Roadmap:** Crisp Phase 1 (TestFlight & App Store v1.0) vs. Phase 2 scope.
