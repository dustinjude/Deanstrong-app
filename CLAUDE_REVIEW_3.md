# Third review — December 22, 2026

Reviewed: `claude/app-review` at `072f6af`. No app code changed in this pass.

**How it was checked.** The screens and core code were read again, except the parts of the Rider
Club that are switched off. The GPS math was run with made-up runs of known speed. The shop's collections were loaded
live (read-only). Type check passes; lint is unchanged at 12 errors and 16 warnings. Builds and
browser tests were not repeated, because the code hasn't changed since they passed on December 19.
Nothing was tested on a phone.

Each finding says whether it was **reproduced** or **read** (found in code only).

## Fix before a store build

### 1. 0–60 times come out too fast when the ski is drifting — reproduced
`src/lib/gpsTelemetry.ts:166-175, 279-284`

The clock is meant to start when the ski leaves rest (0.5 MPH). If the last slow reading is already
above 0.5 MPH, `crossingTime` returns the time of the *next* reading, so up to a second of the launch
is dropped. A ski on water is rarely below 0.5 MPH, so this is the normal case.

Steady 15 MPH-per-second launch, one reading per second, start time varied:

| Speed before launch | True 0–60 | Measured, average (range) |
|---|---|---|
| 0 MPH | 4.00 s | 4.00 s (2.80–4.65) |
| 0.6 MPH | 3.96 s | 3.19 s (2.76–3.66) |
| 1.5 MPH | 3.90 s | 3.13 s (2.70–3.60) |
| 3 MPH | 3.80 s | 3.12 s (2.70–3.60) |

0–75 and 0–80 share the same start time. These numbers go on Speed Cards.

Even at rest, a single run can be about a second off, because phones report roughly once per second.
**Fix:** estimate the start from the slope of the first moving readings, never later than the last slow
reading plus that estimate; show splits to 0.1 s and label them estimates.

### 2. A real run can be thrown away as "too short" — reproduced (GPS math)
`src/lib/gpsTelemetry.ts:259-267`, `src/lib/gpsRecorder.ts:419`

**Introduced by the top-speed fix in `072f6af`.** Top speed now needs three readings within 2.5
seconds. With readings 1.3 s or more apart, or with every third reading lost, three never fit, top
speed stays 0, and `finalizeSnapshot` refuses to save a run under 5 MPH. In the test, an 80 MPH run was
recorded with top speed 0 at 1.3, 1.5 and 2 second spacing, and with every third reading missing.

How often phones report that slowly on the water is unknown.
**Fix:** use the last three readings, with a wider time limit (about 6 s), and fall back to the
second-highest reading when there are too few.

### 3. The interrupted-run fix may not trigger on phones — read
`src/lib/gpsRecorder.ts:129-148`

**Also from `072f6af`.** The app decides whether a run is still recording by asking
`hasStartedLocationUpdatesAsync`. That only says the location task is *registered*. Expo saves
registered tasks and registers them again at launch (`EXTaskService.m` `_restoreTasks`,
`TaskService.java` `restoreTasks`). So after the app is killed mid-run and reopened, the answer can be
"yes", location tracking starts again, and the old run shows as recording, with the timer counting
from the original start, even the next day.

**Fix:** if the last reading is more than about a minute old, stop location updates and offer the run
as interrupted. Needs a phone to confirm.

## Fix soon

### 4. The personal best can be deleted — read
`src/context/AppStateContext.tsx:745` and `:648`. Only the newest 25 runs are kept. Saving a 26th
removes the oldest without saying so, even if it's the fastest, and "Top GPS MPH" then drops.
**Fix:** always keep the fastest run, and raise the limit.

### 5. An unanswered interrupted run is lost — read
`src/lib/gpsRecorder.ts:146-149`. The run is deleted from storage before the rider picks Save or
Discard. Closing the app first loses it. **Fix:** delete it only after the choice.

### 6. Kits and parts with options show one price as if it were the price — checked against the catalog
`src/components/PartCard.tsx:199, 329`. 46 products have options at different prices, and cards show a
single price with no "From". Examples: GP1800R Level 5 Kit $4,669–$4,999, FuelTech FT600
$2,999–$4,443. **Fix:** show "From $X" with the lowest price.

### 7. Dealer estimates never show on the reflash screen — confirmed in code and catalog
`app/reflash.tsx:223` passes a tag named `ecu`, which `computeDealerNet` doesn't know. The store's
Yamaha reflashes are tagged `dealer-ecu-400`, and the two Sea-Doo 325 services are tagged too.
**Fix:** use the live product's own tags.

### 8. The home screen says "SAME-DAY ECU Flash" for every ski — read
`app/(tabs)/index.tsx`, hero strip. The app's own ECU screen says Sea-Doo 325 unlocks take 5–7 days.
**Fix:** say "Same-day Yamaha ECU", or drop the claim.

## Smaller

- Paused time counts in a run's length (`gpsRecorder.ts:423`, `gps.tsx:242-247`).
- `refreshCart` and the startup cart load run outside the cart queue (`AppStateContext.tsx:578, 618`),
  so a late reply could briefly show an old cart. Narrow timing window.
- A saved run's chart spaces points evenly, not by time.
- With My Ski on, a page where every part is hidden says "No parts matched" even when more pages exist
  (`shop.tsx`). Today it affects three departments, all for the other make: Yamaha parts for a Sea-Doo
  rider, and Sea-Doo superchargers and props for a Yamaha rider.
- The Speed Estimator always opens on the GP1800R, not the rider's own ski (`estimator.tsx:32`).
- TR-1 (three-cylinder) parts can be labelled "Likely fits" for "Yamaha HO", because that one choice
  covers 1.8L, 1.9L and TR-1 skis. Splitting it would fix this.
- Deleting a saved ECU code happens on one tap, with no confirmation or undo.

The smaller issues listed in `CLAUDE_HANDOFF_2.md` are still open.

## What held up

- First-run flow, garage, build list, estimator cart adds, email hand-offs, and the read-only Rider Club.
- Retail price leads and matches what checkout charges, apart from the missing "From" in finding 6.
- All 108 handles tried loaded without a server error; every department returned products.
- Permissions in `app.json` match what the app does, and background location is blocked on Android.
- With readings up to 1.25 s apart, top speed matched the true 80 MPH.

## Still needs a phone

Camera prompt and a real label scan, a run with the screen locked, killing the app mid-run (finding 3),
and how often real GPS readings arrive (finding 2).
