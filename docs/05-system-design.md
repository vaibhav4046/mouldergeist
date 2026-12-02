# System design

## Stack

| Layer | Choice | Why |
|-------|--------|-----|
| App | Next.js (App Router) + TypeScript | One repo for pages and the small server routes; deploys to Vercel in one step |
| Styling | Tailwind CSS + CSS variables for tokens | Tokens in one place (`docs/06-design-system.md`) |
| Map | MapLibre GL JS | Open source, vector tiles, no key for the library. Pick a free tile source and **read its terms** (candidates: OpenFreeMap, Protomaps) |
| Engine | Pure TypeScript modules in `src/lib/` (`vtt-engine.ts`, `autoresearch.ts`, `awaab-clock.ts`, `mees-2030.ts`), no I/O | Easy to property-test; runs in the browser and in Node |
| Tests | Vitest + fast-check (property-based) + Playwright (end to end) | fast-check is the PBT library Kiro can drive |
| Charts | Hand-rolled SVG | Small, themeable, printable |
| Report | Print stylesheet → browser "Save as PDF" | No PDF library to debug |
| Auth (stretch) | Auth.js with Google, JWT sessions, no database | Sign-in without storing anything server-side |
| Hosting | Vercel | Required deliverable is a working URL |

## Data flow

```
Browser
  ├─ map tiles ───────────────► tile host (public)
  ├─ /data/la-damp.json ──────► static file built from the EHS spreadsheet
  ├─ /data/la-boundaries.json ► static, simplified ONS boundaries
  ├─ GET /api/geo?postcode= ──► server route ─► postcode lookup (postcodes.io or ONS) ─► lat/lon
  ├─ GET /api/epc?postcode= ──► server route (holds EPC key) ─► EPC API ─► traits only, no addresses
  ├─ GET /api/weather?lat&lon ► server route ─► Open-Meteo archive ─► hourly T, RH for 10 winters (cached)
  └─ engine.run(weather, profile, scenario) in a Web Worker ─► results ─► ghost, bars, report
```

Why server routes at all: the EPC key must stay off the client, and a small cache keeps you well under Open-Meteo's daily limit. The routes log nothing about the query.

## The engine in four steps

All formulas and constants below are to be **verified against the cited sources** before shipping. `.kiro/steering/science.md` is the single source of truth once verified.

1. **Outdoor vapour pressure.** From outdoor temperature `To` and relative humidity `RHo`: `e_o = RHo/100 × e_sat(To)`. Saturation pressure by the Magnus form.
2. **Indoor vapour pressure.** `e_i = e_o + Δe`, where `Δe` is the moisture the household adds. It comes from the occupancy scenario (low / typical / high) and tapers to zero as the weather warms, following the internal humidity class idea in ISO 13788 / BS 5250.
3. **Surface condition.** Coldest inside surface temperature: `Tsi = To + fRsi × (Ti − To)`. `Ti` is the heating scenario. `fRsi` is the temperature factor of the building profile (lower = colder corners). Surface humidity: `RHs = 100 × e_i / e_sat(Tsi)`, capped at 100.
4. **Mould index.** Feed hourly `Tsi` and `RHs` into the VTT model. Output index M from 0 to 6; M ≥ 3 means growth visible to the eye.

### Cause split

Run the model three more times, changing one thing each time to a benign reference, and compare peak index:

| Run | Change | Reads as |
|-----|--------|----------|
| Building fixed | `fRsi` set to a well-insulated reference | How much the fabric contributes |
| Habits fixed | `Δe` set to the low class, `Ti` to the reference | How much moisture and heating contribute |
| Weather fixed | Replace the winter with the mildest of the ten | How much the weather contributes |

Show the three reductions as shares. State clearly that the effects interact, so shares are indicative.

## Modules

```
src/
  lib/           vtt-engine.ts  autoresearch.ts  awaab-clock.ts  mees-2030.ts  radar-service.ts  uk-open-data.ts  cache.ts
  lib/connectors/ epc-client.ts  weather-client.ts  postcode-client.ts
  app/           page.tsx  radar/page.tsx  api/*
  components/    LandingPage  MoulderGeistCockpit  RadarMap  ExorcismDrawer  HygrothermalHud  KpiStrip  VoiceConciergeDock
tests/
  e2e/*.spec.ts  engine/smoke.test.ts
```

## Performance budget

- Ten winters ≈ 43,700 hourly rows. One model run should take well under 50 ms; four runs for attribution under 200 ms. Run in a worker so sliders never block the page.
- Simplify boundary geometry to keep `la-boundaries.json` under ~1 MB.

## Failure behaviour

| Failure | What the user sees |
|---------|--------------------|
| Weather API down | Cached demo place loads, with a notice |
| EPC API down or no certificate | Manual building profile picker |
| Postcode outside England/Wales | Weather-based result, note on coverage |
| WebGL unavailable | Static map image with a place list |
