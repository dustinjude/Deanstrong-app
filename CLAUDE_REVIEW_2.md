# Second review: the app after Phase 0

Branch `claude/app-review` at `8dbc16f`, reviewed December 12, 2026. This is a fresh pass over the code as it stands now, including the Phase 0 changes. Nothing was changed in this pass.

> **Update, December 19, 2026:** findings 1–7 and the `cart.tsx` ECU-note issue are fixed on this branch. See "Fixes" in `CLAUDE_HANDOFF_2.md` for what changed. The other smaller issues are still open.

## Verdict

Phase 0 did what it set out to do: no seeded data, no fake "sent" flows, working erase, While-Using-only location. Three things should still be fixed before a store build (findings 1–3), and four more are worth fixing soon after (4–7).

## How this was checked

- Read the state, cart, Shopify, GPS, fitment, dealer and scanner code, and the logic of the product, cart and account screens.
- Ran the app's own fitment and fulfillment rules over the whole live catalog (1,313 products, read-only).
- Findings 3, 5 and the camera half of 2 come from reading the code. They were not reproduced on a phone.

## Fix before a store build

| # | Problem | Evidence | Fix |
|---|---|---|---|
| 1 | **Dealer preview still headlines the dealer price where you buy.** Part cards and the product page show the dealer price large, retail struck through, with "Wholesale Net". The Add to Cart bar shows the dealer total. Checkout charges retail. Anyone can turn the preview on. | `PartCard.tsx:198-209, 338-346`; `product/[handle].tsx:104, 353-360, 556-558`; also `index.tsx:497`, `reflash.tsx:243` | Show retail as the price everywhere, with "est. dealer net $X" as a secondary line, as the Build List, estimator and kits already do. |
| 2 | **The barcode scanner can't match box barcodes.** No product in the store has a barcode saved (0 of 1,313), so a UPC scan always ends in "No parts match". It only works when a label's barcode is the part number itself. Separately, opening the scanner screen shows a black camera box without asking for camera permission. | Catalog sweep; `DealerWorkbenchPanel.tsx:47` (opens the camera before permission is granted); `scanner.tsx:14` says "Scan Box UPC/QR" | Add barcodes to products in Shopify (search then finds them), or reword to "scan a part-number label". Ask for permission before showing the camera. The App Review notes list the scanner as a native feature, so it has to work. |
| 3 | **Two quick first adds can lose an item.** If two parts are added before the first cart exists, each call creates its own cart. The second replaces the first, and the first part is gone after the app said "Added to cart". | `AppStateContext.tsx:751-800` (each call reads the cart id from its own render) | Run cart changes one at a time through a queue, and keep the cart id in a ref. |

## Fix soon

| # | Problem | Evidence | Fix |
|---|---|---|---|
| 4 | **"Likely fits your GP1800R" is often wrong.** Of 495 parts labelled that way for a GP1800R owner, at least 84 are named for other Yamaha models (FZS seat covers, EX/EXR air filters, 2002–2008 FX grates), and 2 are Sea-Doo parts. For a Sea-Doo owner, 116 generic parts (handlebars, FuelTech ECUs) are labelled "Yamaha part", so the My Ski filter hides them. No product has a `fit:` tag yet, so "Fits your ski" never appears. | Catalog sweep with `fitment.ts` | Until `fit:` tags exist, say only what the name supports: "Yamaha part · check your model". Say "likely fits" only when the title names the rider's model. Don't classify by store tags alone. |
| 5 | **A run cut off by the app closing comes back as a ghost.** The in-progress run is restored as "recording", but nothing is feeding it: the numbers are frozen and the timer keeps counting. The same happens to a demo run. | `gps.tsx:216`, `gpsRecorder.ts:109-123` | On launch, check whether location updates are still running. If not, end the restored run and offer to save or discard it. Never restore demo runs. |
| 6 | **Top speed is one reading, and the saved chart misses the peak.** The peak is the single highest GPS reading, so one noisy reading sets a "GPS-recorded" record. Saved runs keep only the last 40 readings, so the chart of a longer run usually shows the slow-down, not the top speed. | `gpsTelemetry.ts:236`, `gpsRecorder.ts:395` | Use the best 2-second average for top speed. Save a downsampled curve of the whole run. |
| 7 | **Dealer sign-in still looks like a real check.** It asks for "the dealer email Dean Strong has on file" and an "access code from your welcome email", then accepts any email and any 4 characters. | `dealerAuth.ts:27-31` | Drop the code field until Phase 1 verifies dealers, or say plainly that nothing is checked yet. |

## Smaller issues

- **More than 15 options:** three products have more than 15 options and the app loads only the first 15 (`shopify.ts:73`).
- **Wrong shipping label:** about ten ordinary parts with the product type "Service Parts" (stud kits, a spark plug) show "Service · see the details" instead of the shipping time (`fitment.ts:245`).
- **After Erase My Data:** the "Add Your Watercraft" sheet pops up over the Account screen, and the profile edit boxes still show the old text until the screen reloads.
- **Cart details dropped:** the cart never shows the ECU mail-in or drop-off choice, because it looks for the old attribute name (`cart.tsx:125`). The dealer order note is lost when a cart already exists (`AppStateContext.tsx:759`).
- **Dealer quick-add:** on a part with options, it records the product's main SKU and price, not the chosen option's (`product/[handle].tsx:141-146`).
- **Launch filter:** readings that jump more than 32 MPH per second are rejected. A hard launch on a race ski can reach that, so some 0–60 times may read slightly long (`gpsTelemetry.ts:4`).
- **Wording:**
  - Android says "a notification shows while it records", which isn't true if the rider has notifications off.
  - The cart header says "Apple Pay" on Android.
  - On the web build, the app says the email app opened even when the browser has none.
- **Leftovers:** notification topics and the rewards email are still stored but nothing uses them.

## What held up

- Saved data loads safely, strips the old demo data, and can't be overwritten by an early save.
- A cart is replaced only when Shopify says it's gone. Offline is never treated as "gone".
- Store errors and timeouts are reported as what they are.
- The GPS recorder asks only for While Using, ignores duplicate readings from its two location feeds, and starts 0–60 timing only from a near stop.
- All four mail-in ECU listings are detected as bench services, and nothing else is.
- 1,243 of 1,313 products carry dealer tier tags, so the dealer preview has real data behind it.
