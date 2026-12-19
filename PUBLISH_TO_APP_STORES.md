# Publishing the Dean Strong App to the App Store and Google Play

Bundle / package ID: `com.deanstrong.watercraft`
URL scheme: `deanstrong://`
Run every command below from the repository root.

---

## 1. Accounts you need

| Platform | Cost | Where to register |
|---|---|---|
| **Expo / EAS** | Free tier | [expo.dev](https://expo.dev) |
| **Apple Developer Program** | $99 / year | [developer.apple.com](https://developer.apple.com) (needed for TestFlight and the App Store) |
| **Google Play Console** | $25 one-time | [play.google.com/console](https://play.google.com/console) |

Register both store accounts under the business name, so the listings belong to Dean Strong.

---

## 2. Build and submit with EAS

```bash
npx eas-cli@latest login
npx eas-cli@latest init        # once: links this folder to your Expo account

# Test builds first
npx eas-cli@latest build --platform android --profile preview   # installable APK
npx eas-cli@latest build --platform ios --profile preview       # registered test iPhones only

# Store builds, then upload to App Store Connect and Google Play
npx eas-cli@latest build --platform all --profile production
npx eas-cli@latest submit --platform ios --profile production
npx eas-cli@latest submit --platform android --profile production
```

`eas.json` already has `development`, `preview` and `production` profiles (`production` bumps the build number automatically). iOS preview builds install only on iPhones registered with `eas device:create`. For wider testing, submit a production build to TestFlight.

**Storefront token (recommended).** The app reads the live catalog without a token today. Shopify documents product tags (used for fitment and dealer pricing) as needing one, though, so create a public Storefront API token so this can't break without warning:
1. In Shopify admin, install the **Headless** sales channel and create a storefront. Copy its **public** access token.
2. `npx eas-cli@latest env:set --name EXPO_PUBLIC_SHOPIFY_STOREFRONT_TOKEN --value <token> --visibility plaintext --environment production --environment preview`

A public Storefront token is meant to ship inside apps. Never put an Admin API token in the app.

---

## 3. App Review

**What the app does on the phone (Guideline 4.2, "more than a website"):**
- **GPS speed runs:** live MPH, top speed, acceleration times and distance, saved on the phone.
- **Part scanner:** the camera reads part-number barcodes (Code 128, QR and similar labels that encode the part number) and looks them up in the live catalog. Box UPCs only match once barcodes are saved on the products in Shopify; none are today. After adding some (Products → variant → Barcode), scan one to confirm the app finds it before telling customers UPC scans work.
- **Ski Garage:** the rider's skis, suggested service intervals and parts matched to the ski.
- **Speed Cards:** a shareable card built from a saved GPS run.

**Permissions the build asks for (`app.json`):**
- **Location, While Using only.** The app declares the `location` background mode so a run keeps recording if the phone locks mid-run, and stops when the rider taps Stop. It never asks for Always.
- **Camera:** scanning part-number barcodes. The app asks for camera access before the camera view appears.
- **Photos:** picking a photo for a Speed Card.
- **Not requested:** microphone, motion, Android background location.

**Paste into the App Review notes:**

> No account is needed. To see GPS speed recording indoors, open the GPS tab and tap "Try a Demo Run" (simulated speeds; demo runs are not saved). A real run uses location While Using; the location background mode only keeps a run recording if the phone locks during the run. The part scanner is the barcode icon in the search bar on the Home and Shop tabs; it reads barcode labels that encode a part number; without one, type a part name such as "Solas" to search. All products are physical parts or in-shop ECU services, paid for in Shopify's web checkout. Account → Privacy has "Erase My Data".

**Rider Club** is read-only in v1 (see section 7), so the app has no user-generated content to moderate.

**App Privacy questionnaire:** the app contains no analytics or advertising SDKs. GPS runs, the garage and the rider profile stay on the phone. Checkout is Shopify's web checkout.

---

## 4. "Your ECU is on its way back" alerts (not built yet)

The app doesn't send or receive notifications yet. `expo-notifications` is installed, and its config plugin adds the push entitlement, so this can be added in Phase 1 without new store permissions:

1. In Shopify admin (**Settings → Notifications → Webhooks**), add a webhook for **Fulfillment creation**.
2. Point it at a small serverless endpoint (for example a Cloudflare Worker). The endpoint matches the order's email to the rider's saved Expo push token and posts to `https://exp.host/--/api/v2/push/send`.
3. In the app, ask for notification permission only after the rider sends in an ECU, and save the push token with their email.

---

## 5. How requests reach the shop

These open the rider's email app with a filled-in message to `support@deanstrong.cc`:
- custom package requests
- ECU spec sheets
- dealer invoice requests and dealer applications
- data-deletion requests

Nothing reaches the shop until the rider taps Send, and the app tells them so. If the phone has no email app set up, the app opens the share sheet instead. Custom package requests and spec sheets also stay saved on the phone. The shared code is in `src/lib/sendToShop.ts`.

---

## 6. Store setup the app reads

**Fitment.** The app shows "Exact Fit" only when a product has a `fit:<platform-id>` tag. Otherwise it says "Check fitment for your ski", and the ski filter hides parts whose titles name a different model. Platform IDs (`src/lib/pwcData.ts`):

| Tag | Ski |
|---|---|
| `fit:gp1800r-svho` | Yamaha GP1800 / GP1800R SVHO |
| `fit:fx-svho` | Yamaha FX SVHO / Cruiser |
| `fit:yamaha-ho` | Yamaha VX / FX HO & JetBlaster |
| `fit:seadoo-325` | Sea-Doo RXP-X / RXT-X 325 |
| `fit:seadoo-300` | Sea-Doo RXP-X / RXT-X 300 |

A part can carry several `fit:` tags. Kawasaki skis aren't in the garage yet.

**Dealer price preview.** The tier tags `dealer-ecu-400`, `dealer-20`, `dealer-kit-10`, `dealer-15`, `dealer-12` and `dealer-1075` drive estimated dealer prices (`src/lib/pricing.ts`). They're a preview only: checkout charges retail, and the app tells dealers the shop confirms dealer pricing on the invoice. Turning on the preview asks only for a shop name and billing email (used to fill in the invoice request) and checks nothing; the app says so. Phase 1 adds a real dealer check.

**Strong Points.** The earn rate and reward levels in `src/lib/rewards.ts` are copied from the website's Strong Points page. Update both together. Riders check balances and claim rewards on the website.

**Shop details.** Phone, hours, the ECU ship-to address and website links are in `SHOP_CONFIG` (`src/theme/tokens.ts`).

**API version.** `SHOPIFY_API_VERSION` in `src/theme/tokens.ts` is `2026-10`. Shopify supports each version for about a year, then quietly serves an older one. Move to the newest version at least once a year.

---

## 7. Feature switches

`src/config/features.ts`:
- `clubPosting` (`false`): keeps the Rider Club read-only. Turn it on only after posting has what App Store Guideline 1.2 requires: reporting, blocking, a content filter and a way to act on reports within 24 hours.

---

## 8. Before every release

```bash
npx tsc --noEmit
npx expo lint
npx expo-doctor
npx expo config --type introspect   # check the permissions listed in section 3
```
