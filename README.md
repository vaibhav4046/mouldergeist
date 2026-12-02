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

Cold external brick and hidden thermal bridges pull ordinary indoor air below dew point long before anyone notices a leak. MoulderGeist replaces guesswork and resident-blame with an interactive **real-world UK satellite street atlas** stitched live from seven public data & science engines:

- **Families & Tenants:** Enter any England & Wales postcode to inspect real rooftops, test how heating temperature affects interior wall corners in real time, track **Awaab's Law Phase 2** statutory repair deadlines, and export a calm printable evidence letter.
- **Homeowners & Landlords:** Run the AI **Fix-It Upgrade Planner** (`Groq qwen/qwen3.8-27b`) to evaluate real retrofits (loft insulation, cavity fill, trickle vents, extractor fans) inside a £10,000 cap ranked by damp drop per £1,000 spent, plus **2030 EPC-C MEES** readiness.
- **Councils & Researchers:** Screen terraced streets alongside live **Environment Agency flood/river gauges**, **Open-Meteo soil wetness & 72-hour dew-point forecasts**, **National Grid clean power mix**, and explicit **Assumed Fabric** flags.

---

## Frankenstein Architecture (7 Live Data & AI Subsystems Stitched Together)

```mermaid
flowchart LR
  Landing["1818 Gothic Book Atlas (/) + Cream Vellum Spreads + Copperplate Plates"] -->|Postcode / Role| RadarUI["/radar — Real UK Satellite Hybrid 3D Terrain Atlas (MapLibre + Esri Clarity + OpenFreeMap + AWS DEM)"]
  Voice["Full-Duplex Archivist Voice AI (Web Speech / Whisper STT + VAD Barge-In + Groq Qwen + ElevenLabs TTS)"] --> RadarUI
  RadarUI --> Radar["GET /api/radar & /api/radar/nearby (Redis/Memory Cache + Pan-to-Stream)"]
  RadarUI --> UkCtx["GET /api/uk-context (EA Floods + Open-Meteo Soil + National Grid Clean %)"]
  Radar --> Postcodes["Postcodes.io (Forward + Reverse Geocode)"]
  Radar --> Weather["Open-Meteo (Live + 72h T, RH, Dew Point)"]
  Radar --> EPC["GOV.UK MHCLG Beta EPC API (UPRN Dedup + Assumed Fabric Audit)"]
  Postcodes -->|Scotland / NI| Honesty["Regional Boundary Honesty Banner (Zero Fabricated EPCs)"]
  Weather --> VTT["Pure Finnish VTT + ISO 13788 Engine (<5ms client recalculation)"]
  EPC --> VTT
  VTT --> RadarUI
  RadarUI --> Auto["POST /api/autoresearch -> Groq qwen/qwen3.8-27b (KEEP/DISCARD Fix Plan)"]
  Auto --> VTT
  RadarUI --> Audio["POST /api/briefing/audio -> ElevenLabs eleven_flash_v2_5 (Web Speech fallback)"]
```

### Unified Real-Time Satellite + Three.js Geospatial Engine (Zero Toy Blocks)
- **Dual-Zoom High-Resolution UK Aerial Photography:** Esri World Imagery Clarity (`z0–z18`) seamlessly cross-fading into Esri World Imagery Ultra (`z18–z19`, smooth overzoom to `z20.8`) so zooming onto any house reveals individual skylights, chimneys, garden walls, zebra crossings, trees, and cars.
- **Embedded Three.js WebGL `CustomLayerInterface` (`src/lib/three-satellite-layer.ts`):** Shares MapLibre's live 3D camera matrix to render real-time physics-driven volumetric condensation mist plumes rising from high-risk rooftops, a rotating 3D brass surveyor halo on the inspected home, and live weather dew/rain motes driven by Open-Meteo telemetry.
- **Live Hybrid Roads, Readable Street Labels & Optional 3D Roof Relief:** OpenFreeMap (`openmaptiles`) high-contrast white-on-obsidian street names, landmark labels, instant rich pin hover inspection cards, AWS Terrarium 3D DEM terrain, and toggleable **`3D Roofs`** real OSM building volumes.
- **Optional Google Photorealistic 3D Tiles Upgrade:** Setting `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` unlocks `GoogleSpooky3DMap` (`@vis.gl/react-google-maps/3d`) automatically.

---

## Deep Kiro Engineering & Spec-Driven Workflow

This project is driven by Kiro's native engineering primitives under `.kiro/` alongside Kiro Crew (`v0.14.0`) conductor/worker sessions:

- **EARS Specs (`.kiro/specs/`):** `mouldergeist`, `mould-engine`, `haunted-map`, and `exorcism-pack` (requirements, design, and task ledgers).
- **Steering Rules (`.kiro/steering/`):** `legal-tone.md` (enforced by `scripts/wording-check.mjs`), `design-tokens.md`, `epc-honesty.md`, `physics-invariants.md`, `architecture.md`, and `testing-standards.md`.
- **Automated Verification Hooks (`.kiro/hooks/`):** `verify-physics-and-guard.json`, `engine-quality.json`, and `repo-guards.json`.
- **Custom Kiro Agents & MCP Config:** `.kiro/agents/` (`physics-engineer`, `ui-artisan`, `compliance-auditor`) and `.kiro/settings/mcp.json`.
- **Property-Based Testing (`fast-check`):** 10 mathematical physics invariants + 70 Vitest unit/integration tests + 4 live Chromium Playwright E2E tests (`docs/kiro-proof/judge-panel-audit.md`).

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

- **England & Wales EPC Register Only:** `api.get-energy-performance-data.communities.gov.uk` covers England & Wales domestic certificates. Searching Scotland (`EH1 1YZ`) or Northern Ireland displays a **Regional Boundary Honesty Notice** with live Open-Meteo telemetry, Scottish EPC Register & SEPA links, and **zero fabricated EPC records**.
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
npm test
npm run build
npm run e2e
```

## Production Scaling (Docker & Kubernetes)

```bash
# Docker Compose (Next.js Standalone + Redis 7 Cache)
docker compose up --build

# Kubernetes (Redis + Deployment + Service + HPA 2-10 replicas)
kubectl apply -f k8s/redis.yaml -f k8s/deployment.yaml -f k8s/service.yaml -f k8s/hpa.yaml
```
