# MoulderGeist

**British Satellite Street Atlas of Damp, Cold Walls & Home Warmth**  
*Built for Kiroween 2026 (Frankenstein Category) · Live at [mouldergeist.vercel.app](https://mouldergeist.vercel.app)*

> **This is a model, not an inspection.** Mouldergeist estimates mould risk from public weather and building data and the assumptions shown. It cannot see inside a home. It is information, not legal or professional advice. For help, contact Shelter, Citizens Advice or your council's environmental health team.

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

Cold external brick and hidden thermal bridges pull ordinary indoor air below dew point long before anyone notices a leak. MoulderGeist replaces guesswork and resident-blame with an interactive **real-world UK satellite street atlas** stitched live from seven public data & science instruments:

- **Families & Tenants:** Enter any UK postcode (even commercial city centres such as `L1 1JD` — which transparently expand to nearby residential terraces within 1.2 km) to inspect real rooftops, test how heating temperature affects interior wall corners in real time (`<5 ms`), track **Awaab's Law Phase 2** statutory repair deadlines, and export a calm printable evidence letter.
- **Homeowners & Landlords:** Run the AI **Fix-It Upgrade Planner** (`Groq qwen/qwen3.8-27b`) constrained by physical fabric eligibility guards (never offering cavity fill on solid brick, never degrading wall U-values via glazing, never discarding BS 5250 draught-proofing moisture physics, and never keeping a measure that worsens damp) inside the £10,000 **2030 EPC-C MEES** cap.
- **Councils & Researchers:** Screen terraced streets alongside live **Environment Agency flood gauges (England only — NRW Wales / SEPA outside England)**, **Open-Meteo volumetric soil wetness (`m³/m³`) & 72-hour dew-point forecasts**, **National Grid clean power mix**, and explicit **Assumed Fabric** flags.

---

## Frankenstein Architecture (7 Live Data & AI Subsystems Stitched Together)

```mermaid
flowchart LR
  Landing["1818 Gothic Book Atlas (/) + Cream Vellum Spreads + Progressive No-JS Form"] -->|Postcode / Role| RadarUI["/radar — SSR-Hydrated Real UK Satellite Hybrid 3D Atlas (MapLibre + Three.js Mist/Halo + <noscript> Ledger)"]
  Voice["Full-Duplex Archivist Voice AI (Web Speech / Whisper STT + VAD Barge-In + Groq Qwen + ElevenLabs TTS)"] --> RadarUI
  RadarUI --> Radar["Shared radar-service.ts + GET /api/radar & /api/radar/nearby (Redis/LRU Cache + 1.2km Fallback)"]
  RadarUI --> UkCtx["GET /api/uk-context (England EA Floods + Open-Meteo m3/m3 Soil + National Grid Clean %)"]
  Radar --> Postcodes["Postcodes.io (Forward + Reverse Geocode)"]
  Radar --> Weather["Open-Meteo (Live + 72h T, RH, Dew Point)"]
  Radar --> EPC["GOV.UK MHCLG Beta EPC API (UPRN Dedup + Assumed Fabric Audit)"]
  Postcodes -->|Scotland / NI| Honesty["Regional Boundary Honesty Banner (Zero Fabricated EPCs)"]
  Weather --> VTT["ISO 13788 Thermal-Bridge + Simplified VTT-Inspired Mould Risk Engine (<5ms client recalculation)"]
  EPC --> VTT
  VTT --> RadarUI
  RadarUI --> Auto["POST /api/autoresearch -> Groq qwen/qwen3.8-27b (Fabric-Guarded KEEP/DISCARD Fix Plan)"]
  Auto --> VTT
  RadarUI --> Audio["POST /api/briefing/audio -> ElevenLabs eleven_flash_v2_5 (Web Speech fallback)"]
```

### Unified Real-Time Satellite + Three.js Geospatial Engine
- **Dual-Zoom UK Aerial Photography:** Esri World Imagery Clarity (`z0–z18`) smoothly cross-fading into Esri World Imagery (`z18–z19`, smooth overzoom to `z20.8`) so zooming onto any street reveals individual rooftops, chimneys, gardens, roads, and trees.
- **Embedded Three.js WebGL `CustomLayerInterface` (`src/lib/three-satellite-layer.ts`):** Shares MapLibre's live 3D camera matrix to render physics-driven volumetric condensation mist plumes rising from high-risk rooftops, a rotating 3D brass surveyor halo on the inspected home, and live weather dew/rain motes driven by Open-Meteo telemetry.
- **Live Hybrid Roads, Readable Street Labels & Optional 3D Roof Relief:** OpenFreeMap (`openmaptiles`) high-contrast street labels, instant pin hover inspection cards, AWS Terrarium 3D DEM terrain, and toggleable **`3D Roofs`** real OSM building volumes.
- **Server-Hydrated SSR & Progressive No-JS:** `/radar` hydrates real EPCs, KPIs, and weather on the server (eliminating cold `"Loading..."` / zeroed KPIs) and ships a `<noscript>` street risk ledger; `/` works natively without JS via standard `GET /radar?postcode=...` submission; all 4 editorial art plates in `public/art/` are progressive mozjpeg compressed (`578.7 KB` total, down 87% from `4.3 MB`).
- **Optional Google Photorealistic 3D Tiles Upgrade:** Setting `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` unlocks `GoogleSpooky3DMap` (`@vis.gl/react-google-maps/3d`) automatically.

---

## Kiro Engineering & Honest Tooling Attribution

We built MoulderGeist with **Kiro** (`.kiro/` specs, steering, hooks, custom agents, MCP config, and **Kiro Crew `v0.14.0`** conductor/worker sessions) alongside **Antigravity** as the orchestrator/UI builder. Every tool's actual contribution is documented transparently:

### Native `.kiro/` Artefacts (All Tracked & Verified)
- **5 EARS Specs (`.kiro/specs/`):** `mouldergeist`, `mould-engine`, `haunted-map`, `exorcism-pack`, and `first-place-hardening` (each with `requirements.md`, `design.md`, and `tasks.md`).
- **6 Steering Rules (`.kiro/steering/`):** `product.md`, `tech.md`, `science.md` (bound to `src/lib/**` with VERIFIED constant citations), `legal-tone.md` (enforced automatically by `scripts/wording-check.mjs`), `design.md`, and `structure.md`.
- **3 Automated Verification Hooks (`.kiro/hooks/`):**
  - `engine-quality.json` — triggers `npx vitest run src/lib/__tests__ tests/engine` + constant-citation check on saves to `src/lib/(vtt-engine|autoresearch|awaab-clock|mees-2030|uk-open-data|radar-builder|radar-service).ts`.
  - `verify-physics-and-guard.json` — runs `tsc --noEmit`, `npm test`, and `repo-guard.mjs` on `src/lib/*.ts` saves.
  - `repo-guards.json` — runs `repo-guard.mjs` on stop and `wording-check.mjs` on `src/{app,components}` saves.
- **3 Custom Kiro Agents (`.kiro/agents/`):** `building-physicist.md`, `ghost-director.md`, and `housing-caseworker.md`, plus `.kiro/settings/mcp.json`.

### Honest Split: Kiro Crew vs Antigravity
- **Built by Kiro Crew (`v0.14.0`, `KAS 0.66.117`) across recorded conductor/worker sessions (`chat-2` through `chat-10`, `chat-5-1796218062`, `chat-7-1796221146`):**
  - `.kiro/steering/{product,tech}.md` and `.kiro/specs/mouldergeist/`
  - Core physics & statutory engines (`src/lib/vtt-engine.ts`, `src/lib/awaab-clock.ts`, `src/lib/mees-2030.ts`)
  - Autoresearch scaffold & route (`src/lib/autoresearch.ts`, `src/app/api/autoresearch/route.ts`) + initial unit tests
  - Nearby-postcode roaming (`src/lib/radar-builder.ts`, `/api/radar/nearby`) + unit tests
  - Hybrid Redis + LRU cache (`src/lib/cache.ts`, `k8s/redis.yaml`), voice backend (`/api/voice/assistant`, `/api/voice/transcribe`), and `fast-check` PBT invariants (`physics.pbt.test.ts` — which caught a real condensation clamping bug!)
  - Legal-tone audit & initial judge rubric review (`chat-7-1796173224`, `chat-7-1796221146`)
- **Built by Antigravity (orchestrator + visual/frontend hardening & deployment):**
  - 1818 Frankenstein book-atlas landing page (`LandingPage.tsx`, `HeroThreeScene.tsx`, copperplate plates)
  - Unified MapLibre real-satellite + embedded Three.js `CustomLayerInterface` (`RadarMap.tsx`, `three-satellite-layer.ts`), `GoogleSpooky3DMap.tsx`, full-duplex voice UI (`VoiceConciergeDock.tsx`, `speech-sync.ts`), and `GuidedTour.tsx`
  - First-place hardening pass (`.kiro/specs/first-place-hardening/`: Fix-It physical fabric guards, central-Liverpool `radar-service.ts` 1.2 km fallback, Wales/offline ground-data strip honesty, SSR hydration + `<noscript>`, 87% art compression, `.kiro/` hook path repair)
  - Playwright E2E verification, PR management, and Vercel production deployment

---

## Grounded 2026 UK Statutory Context

- **Awaab's Law Phase 2 (England social housing, in force 30 November 2026):**
  - Emergency hazard investigation & make-safe: **24 hours**
  - Significant hazard investigation: **10 working days** (skipping England & Wales bank holidays)
  - Written summary to tenant: **+3 working days** after investigation
  - Safety work completion: **+5 working days** after investigation
  - Preventative work start: **+5 working days** (12-week hard backstop)
  - Councils can fine private landlords up to **£7,000** for Category 1 hazards (in force since 22 June 2026).
- **2030 EPC-C PRS MEES (England & Wales):**
  - Single compliance deadline: **1 October 2030** (score ≥ 69)
  - Cost cap: **£10,000** (or 10% of property value, whichever is lower); qualifying spend since **1 October 2025** counts toward the cap.

---

## Honest Scope & Data Caveats

- **ISO 13788 + Simplified VTT-Inspired Model:** Uses Alduchov & Eskridge (1996) Magnus vapour pressure, BS EN ISO 13788:2012 interior corner surface temperatures (`fRsi`), and Hukka & Viitanen (1999) `RH_crit` polynomial with a simplified hourly VTT-inspired accumulation index over the 72-hour Open-Meteo window — **not** a full multi-month timber differential-equation solver.
- **England & Wales EPC Register Only:** `api.get-energy-performance-data.communities.gov.uk` covers England & Wales domestic certificates. Searching Scotland (`EH1 1YZ`) or Northern Ireland displays a **Regional Boundary Honesty Notice** with live Open-Meteo telemetry, Scottish EPC Register & SEPA links, and **zero fabricated EPC records**.
- **England-Only EA Flood Monitoring:** Environment Agency flood alerts are queried only for England postcodes; Wales shows **NRW Wales** and Scotland shows **SEPA / Regional**; live API timeouts display **EA Offline** rather than `"0 Alerts"`.
- **Volumetric Soil Moisture (`m³/m³`):** Open-Meteo `soil_moisture_0_to_1cm` is displayed honestly in volumetric `m³/m³` (`Dry < 0.20`, `Moist 0.20–0.43`, `Waterlogged > 0.43`, `Unavailable` when offline).
- **Assumed Fabric Transparency:** Missing EPC fields marked `(assumed)` in official certificates are parsed and surfaced with an **Assumed Fabric** audit badge.
- **No Database / Zero Query Logging:** Secrets stay server-side in environment variables; no resident addresses or queries are persisted.

---

## Local Setup & Verification

```bash
npm install
cp .env.example .env.local
# Fill in EPC_API_KEY (Bearer token), GROQ_API_KEY, GROQ_MODEL=qwen/qwen3.8-27b, ELEVENLABS_API_KEY
# Optional: NEXT_PUBLIC_GOOGLE_MAPS_API_KEY for Google Photorealistic 3D Tiles

npx tsc --noEmit
npm run guard
npm test       # 73/73 Vitest + fast-check tests across 6 test files
npm run build
npm run e2e    # 5/5 Chromium Playwright live E2E + SSR + geometry tests
```

## Production Scaling (Docker & Kubernetes)

```bash
# Docker Compose (Next.js Standalone + Redis 7 Cache)
docker compose up --build

# Kubernetes (Redis + Deployment + Service + HPA 2-10 replicas)
kubectl apply -f k8s/redis.yaml -f k8s/deployment.yaml -f k8s/service.yaml -f k8s/hpa.yaml
```
