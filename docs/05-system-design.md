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

## Live architecture (December 2026)

```mermaid
flowchart TB
  Browser["Browser: LandingPage + MoulderGeistCockpit + RadarMap (MapLibre + Three.js) + VoiceConciergeDock"]
  Next["Next.js 15 App Router (SSR + API routes)"]
  Cache["Cache: in-memory LRU 600 entries, single-flight (Redis when REDIS_URL is set)"]
  RadarSvc["radar-service.ts: EPC + weather + ONS, UPRN dedup, 1.2 km fallback"]
  UkCtx["uk-open-data.ts: EA floods + Open-Meteo soil/air + National Grid"]
  Engine["vtt-engine.ts: ISO 13788 + simplified VTT index (pure, no I/O)"]
  Voice["Voice: /api/voice/assistant (Groq) + /api/voice/transcribe (Whisper) + /api/briefing/audio (ElevenLabs)"]
  Auto["autoresearch.ts: fabric-guarded Fix-It planner (Groq)"]

  Browser --> Next
  Next --> Cache
  Next --> RadarSvc
  Next --> UkCtx
  Next --> Voice
  Next --> Auto
  RadarSvc --> Engine
  UkCtx --> Cache

  subgraph Upstream ["Nine upstream systems, grouped by owner"]
    direction LR
    GovUK["GOV.UK MHCLG EPC API"]
    Postcodes["postcodes.io + ONS"]
    Meteo["Open-Meteo weather + air quality"]
    EA["Environment Agency floods"]
    Grid["National Grid carbon intensity"]
    Tiles["Esri + OpenFreeMap + Terrarium DEM"]
    Groq["Groq (Qwen + Whisper)"]
    Eleven["ElevenLabs TTS"]
  end

  RadarSvc --> GovUK
  RadarSvc --> Postcodes
  RadarSvc --> Meteo
  UkCtx --> EA
  UkCtx --> Meteo
  UkCtx --> Grid
  Browser --> Tiles
  Voice --> Groq
  Voice --> Eleven
  Auto --> Groq
```

## Data flow (live routes)

```
Browser
  ├─ map tiles ───────────────► Esri World Imagery + OpenFreeMap + Terrarium DEM (public)
  ├─ GET /radar?postcode= ────► SSR: lookupPostcode → buildRadarData + fetchUkOpenContext (1100 ms soft timeout)
  ├─ GET /api/radar ──────────► server route ─► radar-service.ts ─► MHCLG EPC + Open-Meteo + postcodes.io/ONS
  ├─ GET /api/radar/nearby ───► server route ─► nearby postcodes streaming (roaming)
  ├─ GET /api/uk-context ─────► server route ─► uk-open-data.ts ─► EA floods + Open-Meteo soil/air + National Grid
  ├─ POST /api/autoresearch ──► server route ─► autoresearch.ts ─► Groq qwen/qwen3.8-27b (fabric-guarded)
  ├─ POST /api/voice/assistant► server route ─► Groq qwen/qwen3.8-27b (JSON actions) or deterministic fallback
  ├─ POST /api/voice/transcribe► server route ─► Groq Whisper large-v3-turbo
  ├─ POST /api/briefing/audio ─► server route ─► ElevenLabs eleven_flash_v2_5 (cache-first, per-street daily cap)
  ├─ GET /api/health ─────────► process state only (no upstream calls); usage summary inline
  ├─ GET /api/health/voice ───► configuration only, or ?probe=1 for one tiny live Groq + ElevenLabs check
  ├─ GET /api/usage ──────────► in-memory Groq/ElevenLabs cost ledger
  └─ engine (vtt-engine.ts) runs in the browser and in Node: pure, no I/O
```

Why server routes at all: the EPC key, Groq key, and ElevenLabs key must stay off the client, and a small cache keeps you well under Open-Meteo's daily limit. The routes log nothing about the query.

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

## Failure behaviour (live, December 2026)

| Failure | What the user sees | Where it is handled |
|---------|--------------------|---------------------|
| Environment Agency flood feed down | Last good reading labelled "Last updated HH:MM", or "EA Offline" when none exists; never "0 Alerts" | `uk-open-data.ts` last-good cache + `describeFloods` |
| MHCLG EPC API down or no key | Cached EPC snapshot where one exists, clearly labelled `cached-snapshot`; empty streets fall back to nearby residential postcodes within 1.2 km | `radar-service.ts` |
| Postcodes.io down | Lookup fails open where safe; unknown postcodes get the explicit empty state with the raw reason | `src/app/api/uk-context/route.ts`, `src/app/radar/page.tsx` |
| Open-Meteo down | Soil and weather render "Unavailable"/"Offline" with nulls, never fabricated values | `uk-open-data.ts`, `HygrothermalHud.tsx` |
| National Grid down | Grid tile shows no intensity, never a guessed mix | `uk-open-data.ts` |
| Groq down or no key | Deterministic text fallback answers voice commands; Fix-It planner reports it cannot run | `/api/voice/assistant`, `autoresearch.ts` |
| ElevenLabs down or no key | Written script served instead of audio; voice dock falls back to speechSynthesis | `/api/briefing/audio`, `speech-sync.ts` |
| Redis down or unset | Silent fall back to the in-memory LRU cache; `/api/health` reports the live backend | `src/lib/cache.ts` |
| Map tiles blocked | Street list, KPIs, and risk scores still render; the map area stays empty rather than crashing | `RadarMap.tsx` |
| WebGL unavailable | 2D map and list still render; 3D roofs and mist are skipped | `RadarMap.tsx`, `three-satellite-layer.ts` |
| Postcode outside England/Wales | Regional Boundary Honesty Notice with zero fabricated EPCs | `MoulderGeistCockpit.tsx` |
