# MoulderGeist

**British Satellite Street Atlas of Damp, Cold Walls & Home Warmth**  
*Built for Kiroween 2026 (Frankenstein Category) · Live at [mouldergeist.vercel.app](https://mouldergeist.vercel.app) · Demo video: [2:31 live walkthrough](https://youtu.be/L9XP4xVM6BM)*

> **This is a model, not an inspection.** MoulderGeist estimates mould risk from public weather and building data and the assumptions shown. It cannot see inside a home. It is information, not legal or professional advice. For help, contact Shelter, Citizens Advice or your council's environmental health team.

---

## Visual Overview

| 1818 Frankenstein Book Atlas Landing (`/`) | Real UK Satellite 3D Terrain Atlas (`/radar`) |
|---|---|
| ![MoulderGeist Landing Hero](docs/screenshots/landing-hero.png) | ![Liverpool L15 3JA Real Satellite Atlas](docs/screenshots/desktop-radar.png) |

| Gothic Dusk Satellite Mode | £10k Fix-It Upgrade Planner | Mobile Responsive (`390×844`) |
|---|---|---|
| ![Gothic Dusk Real Satellite](docs/screenshots/desktop-radar-dusk.png) | ![Autoresearch Fix Plan](docs/screenshots/desktop-autoresearch.png) | ![Mobile Satellite View](docs/screenshots/mobile-radar.png) |

---

## What MoulderGeist Solves (For Every UK Reader)

Cold external brick and hidden thermal bridges pull ordinary indoor air below dew point long before anyone notices a leak. MoulderGeist replaces guesswork and resident-blame with an interactive **real-world UK satellite street atlas** stitched live from nine public data, physics, law, and AI subsystems:

- **Families & Tenants:** Enter any UK postcode (even commercial or campus centres such as `L1 1JD`, `L1 8JQ`, and `L3 5TR`, which transparently expand to nearby residential terraces within 1.2 km) to inspect real rooftops, test how heating temperature affects interior wall corners in real time, check live outdoor `NO2`/`PM2.5` air quality against "open a window" advice, track **Awaab's Law Phase 2** statutory repair deadlines (England only, with **Renting Homes (Wales) Act 2016** for Wales and **Scottish Repairing Standard** for Scotland), see indicative UK grant signposting, and export a calm printable evidence letter.
- **Homeowners & Landlords:** Run the AI **Fix-It Upgrade Planner** (`Groq qwen/qwen3.8-27b`) constrained by physical fabric eligibility guards (never offering cavity fill on solid brick, never duplicating existing 270 mm loft wool or double glazing, never combining PIV + MVHR, never degrading wall U-values via glazing, modelling BS 5250 draught-proofing `+2% RH` honestly, keeping a realistic non-zero residual risk floor, and never keeping a measure that worsens damp) inside the £10,000 **2030 EPC-C MEES** cap, paired with indicative **Warm Homes** and **Boiler Upgrade Scheme** grant links.
- **Councils & UK Government (MHCLG / Environmental Health / NHS ICB):** Switch to **Council** mode to open the ranked **Street Priority Triage Ledger** (`Immediate / Priority / Monitor`), enriched with live **ONS Ward, LSOA21, Local Authority GSS code, 2024 Parliamentary Constituency, official IMD/WIMD/SIMD Deprivation Decile, and NHS Health Board / ICB**, **Environment Agency flood gauges (England only - NRW Wales / SEPA outside England, `EA Offline` on timeout)**, **Open-Meteo volumetric soil wetness (`m³/m³`) & live `NO2`/`PM2.5` air quality**, and **National Grid clean power mix** - plus one-click RFC-4180 formula-safe **Council CSV Export**.

---

## Frankenstein Architecture (9 Live Data, Physics, Law & AI Subsystems Stitched Together)

```mermaid
flowchart LR
  Landing["1818 Gothic Book Atlas (/) + Cream Vellum Spreads + Progressive No-JS Form"] -->|Postcode / Role| RadarUI["/radar - SSR-Hydrated Real UK Satellite Hybrid 3D Atlas (MapLibre + Three.js Mist/Halo + Council Triage CSV + <noscript> Ledger)"]
  Voice["Full-Duplex Archivist Voice AI (Web Speech / Whisper STT + VAD Barge-In + Groq Qwen + ElevenLabs TTS)"] --> RadarUI
  RadarUI --> Radar["Shared radar-service.ts + GET /api/radar & /api/radar/nearby (Redis/LRU Cache + 1.2km Fallback)"]
  RadarUI --> UkCtx["GET /api/uk-context (England EA Floods + Open-Meteo m3/m3 Soil + Live NO2/PM2.5 Air Quality + National Grid Clean %)"]
  Radar --> Postcodes["Postcodes.io + ONS Geographies (Ward, LSOA21, GSS, Constituency, IMD/WIMD/SIMD Decile, NHS ICB)"]
  Radar --> Weather["Open-Meteo (Live + 72h T, RH, Dew Point)"]
  Radar --> EPC["GOV.UK MHCLG Beta EPC API (UPRN Dedup + Assumed Fabric Audit)"]
  Postcodes -->|Scotland / NI| Honesty["Regional Boundary Honesty Banner (Zero Fabricated EPCs)"]
  Weather --> VTT["ISO 13788 Thermal-Bridge + Simplified VTT-Inspired Mould Risk Engine"]
  EPC --> VTT
  VTT --> RadarUI
  RadarUI --> Auto["POST /api/autoresearch -> Groq qwen/qwen3.8-27b (Fabric-Guarded KEEP/DISCARD Fix Plan + UK Grants)"]
  Auto --> VTT
  RadarUI --> Audio["POST /api/briefing/audio -> ElevenLabs eleven_flash_v2_5 (Web Speech fallback)"]
```

### Unified Real-Time Satellite + Three.js Geospatial Engine
- **Dual-Zoom UK Aerial Photography:** Esri World Imagery Clarity (`z0–z18`) smoothly cross-fading into Esri World Imagery (`z18–z19`, smooth overzoom to `z20.8`) so zooming onto any street reveals individual rooftops, chimneys, gardens, roads, and trees.
- **Embedded Three.js WebGL `CustomLayerInterface` (`src/lib/three-satellite-layer.ts`):** Shares MapLibre's live 3D camera matrix to render physics-driven volumetric condensation mist plumes rising from high-risk rooftops, a rotating 3D brass surveyor halo on the inspected home, and live weather dew/rain motes driven by Open-Meteo telemetry.
- **Live Hybrid Roads, Readable Street Labels & Optional 3D Roof Relief:** OpenFreeMap (`openmaptiles`) high-contrast street labels, instant pin hover inspection cards, AWS Terrarium 3D DEM terrain, and toggleable **`3D Roofs`** real OSM building volumes.
- **Server-Hydrated SSR & Progressive No-JS:** `/radar` hydrates real EPCs, KPIs, and weather directly on the server via `src/lib/radar-service.ts` (eliminating cold `"Loading..."` / zeroed KPIs) and ships a `<noscript>` street risk ledger; `/` works natively without JS via `GET /radar?postcode=...`; all 4 editorial art plates in `public/art/` are progressive mozjpeg compressed (`578.8 KB` total, down 87% from `4.3 MB`).
- **Optional Google Photorealistic 3D Tiles Upgrade:** Setting `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` unlocks `GoogleSpooky3DMap` (`@vis.gl/react-google-maps/3d`) automatically.
- **Build history note:** this real satellite atlas replaced an earlier pure-Three.js blocky street world (PR #8, 2 Dec 2026) and removed the earlier Dewey mascot (PR #7).

### The Frankenstein Stitch - Why These Parts Don't Belong Together
Each subsystem comes from a different discipline, joined live at the UK postcode:
1. **1818 gothic book-atlas presentation** (cream vellum spreads, copperplate plates, woodcut art) wrapped around live government registers.
2. **Real satellite 3D terrain** (MapLibre + Esri + OpenFreeMap + Terrarium DEM) with an embedded **Three.js WebGL layer** painting condensation mist over real rooftops.
3. **Building physics** - ISO 13788 internal-corner surface condensation paired with a simplified VTT-inspired mould risk index (`src/lib/vtt-engine.ts`) updating immediately in the browser.
4. **Live MHCLG EPC register data** for England & Wales, deduplicated by UPRN with an assumed-fabric audit.
5. **UK housing law as code** - Awaab's Law working-day clocks (gated strictly to England) and the 2030 MEES £10,000 cap engine.
6. **Live environmental context** - England Environment Agency flood gauges, Open-Meteo volumetric soil wetness (`m³/m³`), and National Grid carbon intensity.
7. **Voice AI** - a full-duplex Archivist (Web Speech / Whisper STT + Groq Qwen + ElevenLabs TTS + voice-activity barge-in).
8. **Karpathy-style autoresearch ratchet** - an LLM proposes retrofits while deterministic fabric guards and physics keep or discard each experiment.
9. **Kiro spec-driven build** - specs, steering, hooks, custom agents, and Kiro Crew MCP sessions paired with Antigravity for UI/3D hardening.

---

## Kiro Engineering & Honest Tooling Attribution

We built MoulderGeist with **Kiro** (`.kiro/` specs, steering, hooks, custom agents, MCP config, and **Kiro Crew `v0.14.0`** conductor/worker sessions) alongside **Antigravity** as the orchestrator/UI builder. Every tool's real contribution is documented transparently:

### Native `.kiro/` Artefacts (All Tracked & Verified)
- **7 EARS Specs (`.kiro/specs/`):** `mouldergeist`, `mould-engine`, `haunted-map`, `exorcism-pack`, `first-place-hardening`, `uk-gov-public-data`, and `production-reliability-voice` (each with `requirements.md`, `design.md`, and `tasks.md`).
- **6 Steering Rules (`.kiro/steering/`):** `product.md`, `tech.md`, `science.md` (bound to `src/lib/**` with `VERIFIED` constant citations synced 1:1 with `vtt-engine.ts` and `autoresearch.ts`), `legal-tone.md` (enforced automatically by `scripts/wording-check.mjs`), `design.md`, and `structure.md`.
- **2 Automated Verification Hooks (`.kiro/hooks/`):**
  - `engine-quality.json` - runs `tsc --noEmit`, `npm test`, `repo-guard.mjs`, and constant-citation verification against `science.md` on `src/lib/` saves.
  - `repo-guards.json` - runs `repo-guard.mjs` on stop and `wording-check.mjs` on `src/{app,components,lib}` saves.
- **3 Custom Kiro Agents (`.kiro/agents/`):** `building-physicist.md`, `ghost-director.md`, and `housing-caseworker.md`, plus `.kiro/settings/mcp.json` pointing to the committed stdio MCP server `kirocrew-mcp/server.py`.

### Honest Split: Kiro Crew vs Antigravity
- **Built by Kiro Crew (`v0.14.0`, `KAS 0.66.117`) across recorded conductor/worker sessions (`chat-2` through `chat-10`, `chat-5-1796218062`, `chat-5-1796220389`, `chat-7-1796221146` - see `docs/kiro-proof/kiro-crew-sessions.md`):**
  - `.kiro/steering/{product,tech}.md` and `.kiro/specs/mouldergeist/`
  - Core physics & statutory engines (`src/lib/vtt-engine.ts`, `src/lib/awaab-clock.ts`, `src/lib/mees-2030.ts`)
  - Autoresearch scaffold & route (`src/lib/autoresearch.ts`, `src/app/api/autoresearch/route.ts`) + initial unit tests
  - Nearby-postcode roaming (`src/lib/radar-builder.ts`, `/api/radar/nearby`) + unit tests
  - Hybrid Redis + LRU cache (`src/lib/cache.ts`, `k8s/redis.yaml`), voice backend (`/api/voice/assistant`, `/api/voice/transcribe`), UK open-data connector scaffold (`src/lib/uk-open-data.ts`), and `fast-check` PBT invariants (`physics.pbt.test.ts`, which caught a real condensation clamping bug)
  - Legal-tone audit & initial judge rubric review (`chat-7-1796173224`, `chat-7-1796221146`)
- **Built by Antigravity (orchestrator, visual/geospatial craft, hardening & deployment):**
  - 1818 Frankenstein book-atlas landing page (`LandingPage.tsx`, `HeroThreeScene.tsx`, copperplate plates)
  - Unified MapLibre real-satellite + embedded Three.js `CustomLayerInterface` (`RadarMap.tsx`, `three-satellite-layer.ts`), `GoogleSpooky3DMap.tsx`, full-duplex voice UI (`VoiceConciergeDock.tsx`, `speech-sync.ts`), and `GuidedTour.tsx`
  - First-place hardening pass (`.kiro/specs/first-place-hardening/`: Fix-It physical fabric guards, central-Liverpool `radar-service.ts` 1.2 km fallback, England-only EA / Wales NRW / volumetric `m³/m³` soil strip, direct SSR hydration + `<noscript>`, 87% art compression, `.kiro/` hook path repair)
  - Playwright E2E verification, PR management, and Vercel production deployment

---

## Grounded 2026 UK Statutory Context

MoulderGeist is built around the law as it actually stands on 2 December 2026. Awaab's Law is named for two-year-old Awaab Ishak, who died in December 2020 after prolonged exposure to mould in his family's social housing home.

- **Awaab's Law - Phase 1 (England social housing, in force 27 October 2025):** social landlords must act on **all emergency hazards** and **all damp and mould hazards** presenting a significant risk of harm. (Hazards in Social Housing (Prescribed Requirements) (England) Regulations 2025.)
- **Awaab's Law - Phase 2 (England social housing, in force 30 November 2026):** extends the same duties to significant hazards from **excess cold, excess heat, falls, structural collapse, fire and explosions, electrical hazards, and domestic hygiene**.
- **The clocks the app computes (England only - gated off for Scotland, Wales, and NI):**
  - Emergency hazard investigation & make-safe: **24 hours**
  - Significant hazard investigation: **10 working days** (skipping England & Wales bank holidays)
  - Written summary to tenant: **+3 working days** after investigation
  - Safety work completion: **+5 working days** after investigation
  - Preventative work start: **+5 working days** (12-week hard backstop)
- **Private rented sector, not covered yet:** Awaab's Law does **not** currently apply to private tenancies. The government consultation *"Extending Awaab's Law to private rented tenancies and to licences"* closes at **11:59pm on 18 December 2026**.
- **£7,000 Category 1 fines (in force since 22 June 2026):** councils can impose a civil penalty of **up to £7,000** where a Category 1 hazard has not been removed when reasonably practicable (Housing Act 2004 s.6A, inserted by the Renters' Rights Act 2025).
- **2030 EPC-C PRS MEES (England & Wales):**
  - Single compliance deadline: **1 October 2030** (score ≥ 69 on the proposed single-metric check - indicative only: the confirmed regime is dual-metric under the Home Energy Model and legislation is still awaited)
  - Cost cap: **£10,000** (or 10% of property value, whichever is lower); qualifying spend since **1 October 2025** counts toward the cap.

Sources: [Awaab's Law Phase 2 guidance for social landlords (GOV.UK)](https://www.gov.uk/government/publications/awaabs-law-phase-2-guidance-for-social-housing-landlords/awaabs-law-phase-2-guidance-for-social-housing-landlords) · [Extending Awaab's Law to private rented tenancies - consultation (GOV.UK)](https://www.gov.uk/government/consultations/extending-awaabs-law-to-private-rented-tenancies-and-to-licences/extending-awaabs-law-to-private-rented-tenancies-and-to-licences) · [Crack down on dangerous rented homes as new £7k fines kick in (GOV.UK, 21 June 2026)](https://www.gov.uk/government/news/crack-down-on-dangerous-rented-homes-as-new-7k-fines-kick-in) · [What's changing under phase 2 of Awaab's law (Shelter England)](https://england.shelter.org.uk/professional_resources/news_and_updates/whats_changing_under_phase_2_of_awaabs_law)

---

## Data Sources - Every Engine, With Its Source

| Engine | Provider / source | What it powers | Coverage |
|---|---|---|---|
| Energy Performance Certificates | GOV.UK MHCLG "Get Energy Performance Data" API (`api.get-energy-performance-data.communities.gov.uk`) | Certificates, fabric descriptions, UPRN dedup, assumed-fabric audit | England & Wales |
| Postcode geocoding | Postcodes.io ([postcodes.io](https://postcodes.io)) | Forward + reverse geocode, country detection | UK |
| Weather, dew point, soil wetness | Open-Meteo ([open-meteo.com](https://open-meteo.com), CC BY 4.0) | Live + 72-hour temperature, RH, dew point; volumetric `m³/m³` soil moisture, rain, wind | Worldwide |
| Flood alerts & river gauges | Environment Agency Flood Monitoring API ([environment.data.gov.uk/flood-monitoring](https://environment.data.gov.uk/flood-monitoring/doc/reference)) | Flood alerts and monitoring stations near the postcode | England only (Wales = NRW, Scotland = SEPA) |
| Grid carbon intensity | National Grid ESO Carbon Intensity API ([api.carbonintensity.org.uk](https://api.carbonintensity.org.uk)) | Regional CO₂ intensity and clean-energy share | Great Britain |
| Satellite & map tiles | Esri World Imagery Clarity, Esri World Imagery, OpenFreeMap Liberty, AWS Terrarium DEM | Real satellite 3D terrain atlas | Worldwide |
| Fix-It planning & voice intent | Groq `qwen/qwen3.8-27b` ([groq.com](https://groq.com)) | Retrofit proposals, voice-command parsing | N/A |
| Voice synthesis | ElevenLabs `eleven_flash_v2_5` ([elevenlabs.io](https://elevenlabs.io)) | Archivist voice, spoken briefings | N/A |
| Mould-growth physics | ISO 13788 thermal-bridge model + simplified VTT-inspired risk index (Hukka & Viitanen 1999 `RH_crit`) | Corner surface temperature, surface RH, 0–6 mould risk index | `src/lib/vtt-engine.ts` |
| Problem evidence | English Housing Survey 2024–25 (GOV.UK) | Damp in 6% of homes (~1.4 million households); 11% of private renters | England |

**Sourced landing-page figures:** The MHCLG domestic EPC register holds **~30.4 million certificates covering 20.4 million homes** (MHCLG register file, 13 October 2026, matching "30M+" on the landing page), and the Environment Agency publishes **1,400 river gauging stations plus 1,800 river-level-only monitoring sites in England (3,200 in total)** ([data.gov.uk](https://www.data.gov.uk/dataset/0cad51d1-f428-4823-bf67-d19dba9a33ac/realtime-flood-data-river-levels)).

---

## Honest Scope & Data Caveats

- **ISO 13788 + Simplified VTT-Inspired Model:** Uses Alduchov & Eskridge (1996) Magnus vapour pressure, BS EN ISO 13788:2012 interior corner surface temperatures (`fRsi`), and Hukka & Viitanen (1999) `RH_crit` curve with a simplified hourly VTT-inspired risk index over the 72-hour Open-Meteo window - **not** a full multi-month timber differential-equation solver.
- **England & Wales EPC Register Only:** Searching Scotland (`EH1 1YZ`) or Northern Ireland displays a **Regional Boundary Honesty Notice** with live Open-Meteo telemetry, Scottish EPC Register & SEPA links, and **zero fabricated EPC records**.
- **England-Only EA Flood Monitoring:** Environment Agency flood alerts are queried only for England postcodes; Wales displays **NRW Wales** and Scotland displays **Regional** (SEPA); live API timeouts display **EA Offline** rather than `"0 Alerts"`.
- **Volumetric Soil Moisture (`m³/m³`):** Open-Meteo `soil_moisture_0_to_1cm` is displayed honestly in volumetric `m³/m³` (`Dry < 0.20`, `Moist 0.20–0.43`, `Waterlogged > 0.43`, `Unavailable` when offline).
- **Assumed Fabric Transparency:** Missing EPC fields marked `(assumed)` in official certificates are parsed and surfaced with an **Assumed Fabric** audit badge.
- **Timber Calibration & Indoor Scenarios:** VTT critical humidity was fitted on timber (indicative on plaster/paint), indoor conditions are user-controlled scenarios without a physical sensor, and an EPC can be up to 10 years old.
- **No Database / Zero Query Logging:** Secrets stay server-side in environment variables; no resident addresses or queries are persisted.

---

## Pre-Existing Code Disclosure (Kiroween Rules)

All application code in this repository was written on 1–2 December 2026, inside the Kiroween Submission Period (30 October – 4 December 2026). The only pre-existing elements are:

- **Standard open-source frameworks and libraries** - Next.js 15, React 19, MapLibre GL, Three.js, Tailwind CSS, fast-check, Vitest, Playwright, ioredis (full list in `package.json`).
- **Published science the physics engine implements** - ISO 13788 surface-condensation equations and the Hukka & Viitanen (1999) VTT critical humidity curve, implemented fresh in TypeScript during the hackathon in `src/lib/vtt-engine.ts`. No third-party VTT port is used and no pre-existing application code was reused.
- **Live public data** accessed through the APIs listed in [Data Sources](#data-sources---every-engine-with-its-source) above.
- **The first commit (1 December 2026)** is a starter kit of docs, `.kiro` steering/specs and crew briefs created for this project inside the Submission Period, followed by a standard Next.js + Tailwind + Vitest + fast-check + Playwright + Docker/Kubernetes scaffold - also created inside the period.

No other pre-existing application code, template project, or earlier project was incorporated.

---

## Use the mould-risk engine in your own project

The physics engine (`src/lib/vtt-engine.ts`) is a standalone pure-TypeScript module with no I/O. See the full learner guide in [`docs/engine-learner-guide.md`](docs/engine-learner-guide.md) and the validation record in [`docs/validation.md`](docs/validation.md).

```typescript
import { assessVttRisk } from "./src/lib/vtt-engine";

const result = assessVttRisk({
  wallDescription: "Solid brick, no insulation",
  indoor: { indoorTempC: 19, indoorRhPct: 62 },
  outdoorTempC: 5,
  outdoorRhPct: 80,
  hourlyForecast: [], // empty means: use the current outdoor conditions
});

result.surfaceTempC; // 11.65, coldest corner in C
result.surfaceRhPct; // 99.4, surface humidity in %
result.rhCritPct; // 88.3, critical humidity in %
result.vttIndex; // 4.2, simplified VTT index 0-6
result.hauntScore; // 70, normalised score 0-100
result.mascotState; // "breach" | "warn" | "calm"
result.physicalDrivers; // plain-English reasons
```

Inputs: `wallDescription` (a free-text EPC wall string), `indoor`
`{ indoorTempC, indoorRhPct }`, `outdoorTempC`, `outdoorRhPct`, and an
optional `hourlyForecast` array of `{ time, tempC, rhPct, dewPointC,
precipitationMm }` for the 72-hour persistence part of the index.
`overrideWallUValue` accepts a measured U-value instead of the SAP default.
Outputs (`VttAssessment` in `src/lib/types.ts`): `wallUValue`,
`surfaceTempC`, `indoorDewPointC`, `surfaceRhPct`, `rhCritPct`,
`vttIndex`, `hauntScore`, `mascotState`, `physicalDrivers`,
`hourlyTrajectory`.

Validation: a 176-case closed-form sweep matches the engine against an
independent ISO 13788 derivation with max deviation 0.00
(`docs/validation.md`), and 13 `fast-check` property-based tests guard the
invariants. It is a screening estimate, not an inspection, and not a full
multi-month timber solver. Contributions welcome; see
[`CONTRIBUTING.md`](CONTRIBUTING.md).

## Local Setup & Verification

```bash
npm install
npx playwright install chromium
cp .env.example .env.local
# Fill in EPC_API_KEY (raw token only; app prepends "Bearer "), GROQ_API_KEY, GROQ_MODEL=qwen/qwen3.8-27b, ELEVENLABS_API_KEY
# Optional: NEXT_PUBLIC_GOOGLE_MAPS_API_KEY for Google Photorealistic 3D Tiles

npx tsc --noEmit
npm run guard
npm test       # 126 Vitest + 13 fast-check PBT invariants across 14 test files
npm run build  # Required before running Playwright against the production server
npm run e2e    # 7 Chromium Playwright live E2E + SSR + geometry tests
```

## Production Scaling (Docker & Kubernetes)

```bash
# Docker Compose (Next.js Standalone + Redis 7 Cache)
docker compose up --build

# Kubernetes (Redis + Deployment + Service + HPA 2-10 replicas)
kubectl apply -f k8s/redis.yaml -f k8s/deployment.yaml -f k8s/service.yaml -f k8s/hpa.yaml
```

## What the numbers mean (measured, not claimed)

- **Radar load:** 1.5 s cold, 0.01 s warm on a local production build. Autoresearch fallback returns in 0.01 s.
- **Fix-It, measured example:** a solid-brick home with no insulation (EPC 73/C, 19 C, 62% RH, outdoor 5 C) goes from haunt 70 to 8, EPC 73 to 80, spend £6,450, MEES compliant. Measured 3 Dec 2026 on a local production build with the deterministic fallback reasoner. The demo script's 331 Smithdown Road example (risk 47 to 8, EPC 73 to 91, £8,850) is a different property and is not verified for that address; the example above is the measured one.
- **Manual baselines, estimated and labelled as such:** building the same evidence pack by hand across four sites is estimated at 30+ minutes; triaging 24 homes by hand is estimated at 1-2 hours; planning one retrofit measure by hand is estimated at 30+ minutes.

## Deploy

- Push to `main` auto-deploys to Vercel (`vercel.json` pins the framework, install and build commands). `vercel --prod` deploys on demand. Node 22 in CI.
- A fresh deploy is verified by `GET /api/health` returning 200 with the live cache backend, plus a radar probe for `L15 3JA`.

## Cache posture

Production runs the in-memory LRU cache (600 entries, true LRU promotion, single-flight coalescing, 30-second Redis retry cooldown) because `REDIS_URL` is not set on Vercel. Redis activates automatically when `REDIS_URL` is set; `k8s/redis.yaml` is the self-host path for anyone deploying outside Vercel. `GET /api/health` reports the live backend (`memory` or `redis`).

## Roadmap (what stays live, what breaks first)

- **Stays live:** the app, the radar, the engine, the voice dock, and the public-data feeds, as long as Vercel hosting and the upstream APIs are up.
- **Breaks first if an API changes:** the EPC fetch (MHCLG token format), the Environment Agency flood feed (it already goes honestly offline when unreachable), and the Groq/ElevenLabs voice calls (the dock falls back to text and browser speech).
- **Monthly check the maintainer runs:** probe `GET /api/health`, one radar postcode, one uk-context postcode, and the voice health endpoint; check the usage ledger for unexpected paid-call volume; confirm the Kiroween freeze is still respected (no repo or link edits during judging).
- **Hosting cost and who pays it:** Vercel free tier plus the Groq and ElevenLabs pay-as-you-go usage in `GET /api/usage`; the maintainer (Vaibhav Lalwani) pays it while the app is live.
