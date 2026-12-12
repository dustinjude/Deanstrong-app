# Publishing the Official **Dean Strong** iOS & Android App

Codebase Location: `/home/antigravity/deanstrong-app`  
Bundle / Package ID: `com.deanstrong.watercraft`  
URL Scheme: `deanstrong://`  
Monthly SaaS App Fee: **$0/mo**

---

## 1. Accounts Needed (100% Under Your Official Name)

| Platform | Cost | Where to Register |
|---|---|---|
| **Expo / EAS** | **$0 Free Tier** | [expo.dev](https://expo.dev) |
| **Apple Developer Program** | **$99 / year** | [developer.apple.com](https://developer.apple.com) (required for App Store & iPhone TestFlight) |
| **Google Play Console** | **$25 one-time** | [play.google.com/console](https://play.google.com/console) |

> Because there is zero third-party app-builder middleman, you keep 100% ownership of your Apple & Google store listings and $0/mo recurring SaaS fees.

---

## 2. Build Real Native iOS `.ipa` & Android `.aab` Binaries (`eas.json`)

From `/home/antigravity/deanstrong-app`:

```bash
npm install -g eas-cli
eas login

# 1. Initialize project ID once (links this folder to your Expo account)
eas build:configure

# 2. Build TestFlight / Internal Android APK preview first
eas build --platform android --profile preview
eas build --platform ios --profile preview

# 3. Build Store-Ready Production Releases (.ipa + .aab)
eas build --platform ios --profile production
eas build --platform android --profile production

# 4. Upload straight to App Store Connect & Google Play Console
eas submit --platform ios --profile production
eas submit --platform android --profile production
```

`eas.json` is already configured with `development`, `preview` (Android APK + iOS simulator/internal), and `production` (`autoIncrement: true`) profiles.

---

## 3. Passing Apple App Review (Guideline 4.2 Compliance)

Apple rejects apps that only wrap a Shopify website. **Dean Strong Official** ships four genuine native utilities backed by device hardware permissions (`app.json`):

1. **Live GPS Top-Speed & Run Logger (`GPS Runs`)** — Uses `NSLocationWhenInUseUsageDescription` (`expo-location`) for on-water speed telemetry, `0–60` / `0–75` acceleration splits, SVG speed curves, and Ski Garage speed-gap diagnostics.
2. **My Ski Garage & Service Hour Tracker (`Garage`)** — Tracks per-hull engine hours, `25h / 50h / 100h` service intervals, 1-tap matched Shopify maintenance reorders, and the Winter Park ECU shipping worksheet.
3. **Dealer Shop Barcode Scanner (`Dealer`)** — Uses `NSCameraUsageDescription` (`expo-camera`) to scan RIVA / Fizzle / Worx / OEM cartons in a dealer's bay, calculate live Dealer Net pricing from public Shopify tier tags, and dispatch QuickBooks PO requests or Pay Card checkout.
4. **Push Notifications & Strong Points Wallet (`Rewards`)** — Uses `expo-notifications` for Winter Park ECU return alerts, restocks, and Strong Points Store Credit vouchers (`5 pts / $1`, `50,000 pts` Free `$550` Championship ECU Reflash).

> **Tip for Apple App Review Notes:** Tell the reviewer to tap **"Simulate Water Pull"** on `GPS Runs` and **"Quick Sample Barcodes"** on `Dealer` so they can test full telemetry and scanner workflows indoors at Apple HQ.

---

## 4. Wiring Live Remote Push Alerts (`orders/fulfilled` -> Expo Push)

On-device notification permissions and local alerts are already built in `app/(tabs)/rewards.tsx`. To trigger remote lock-screen alerts whenever a mail-in ECU leaves Winter Park:

1. In Shopify Admin (**Settings → Notifications → Webhooks**), create webhooks for **`Fulfillment creation`** (`orders/fulfilled`) and **`Order update`**.
2. Point the webhook URL to a lightweight serverless endpoint (Cloudflare Worker or Netlify Function) that matches the order email to saved Expo Push Tokens (`ExponentPushToken[...]`) and POSTs to:
   - Endpoint: `https://exp.host/--/api/v2/push/send`
   - Payload:
     ```json
     {
       "to": "ExponentPushToken[...]",
       "sound": "default",
       "title": "Your Dean Strong ECU Is Returning!",
       "body": "Tracking #1Z... just left Winter Park, FL. Open Garage for break-in notes."
     }
     ```

---

## 5. Security & Pricing Notes Verified

- Connected strictly to `https://deanstrong.cc/api/2025-10/graphql.json` via tokenless public Storefront GraphQL (`CartCreate`, `CartLinesAdd`, `Collection`, `Search`).
- **Zero private distributor cost sheets or Admin tokens** are bundled anywhere in client code. Dealer Net previews rely strictly on public catalog tier tags (`dealer-20`, `dealer-ecu-400`, `dealer-kit-10`, `dealer-15`, `dealer-12`, `dealer-1075`).
