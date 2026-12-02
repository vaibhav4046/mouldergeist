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
  Landing[\"1818 Gothic Book Atlas (/) + Cream Vellum Spreads + Copperplate Plates\"] -->|Postcode / Role| RadarUI[\"/radar — Real UK Satellite Hybrid 3D Terrain Atlas (MapLibre + Esri Clarity + OpenFreeMap + AWS DEM)\"]
  Voice[\"Full-Duplex Archivist Voice AI (Web Speech / Whisper STT + VAD Barge-In + Groq Qwen + ElevenLabs TTS)\"] --> RadarUI
  RadarUI --> Radar[\"GET /api/radar & /api/radar/nearby (Redis/Memory Cache + Pan-to-Stream)\"]
  RadarUI --> UkCtx[\"GET /api/uk-context (EA Floods + Open-Meteo Soil + National Grid Clean %)\"] 
  Radar --> Postcodes[\"Postcodes.io (Forward + Reverse Geocode)\"]
  Radar --> Weather[\"Open-Meteo (Live + 72h T, RH, Dew Point)\"]
  Radar --> EPC[\"GOV.UK MHCLG Beta EPC API (UPRN Dedup + Assumed Fabric Audit)\"]
  Postcodes -->|Scotland / NI| Honesty[\"Regional Boundary Honesty Banner (Zero Fabricated EPCs)\"]
  Weather --> VTT[\"ISO 13788 surface-condensation model with a VTT-style 0–6 risk index\"]
  EPC --> VTT
  VTT --> RadarUI
  RadarUI --> Auto[\"POST /api/autoresearch -> Groq qwen/qwen3.8-27b (KEEP/DISCARD Fix Plan)\"]
  Auto --> VTT
  RadarUI --> Audio[\"POST /api/briefing/audio -> ElevenLabs eleven_flash_v2_5 (Web Speech fallback)\"]
```

### Unified Real-Time Satellite + Three.js Geospatial Engine (Zero Toy Blocks)
- **Dual-Zoom High-Resolution UK Aerial Photography:** Esri World Imagery Clarity (`z0–z18`) seamlessly cross-fading into Esri World Imagery (high-zoom, `z18–z19`, smooth overzoom to `z20.8`) so zooming onto any house reveals individual skylights, chimneys, garden walls, zebra crossings, trees, and cars.
- **Embedded Three.js WebGL `CustomLayerInterface` (`src/lib/three-satellite-layer.ts`):** Shares MapLibre's live 3D camera matrix to render real-time physics-driven volumetric condensation mist plumes rising from high-risk rooftops, a rotating 3D brass surveyor halo on the inspected home, and live weather dew/rain motes driven by Open-Meteo telemetry.
- **Live Hybrid Roads, Readable Street Labels & Optional 3D Roof Relief:** OpenFreeMap (`openmaptiles`) high-contrast white-on-obsidian street names, landmark labels, instant rich pin hover inspection cards, AWS Terrarium 3D DEM terrain, and toggleable **`3D Roofs`** real OSM building volumes.
- **Optional Google Photorealistic 3D Tiles Upgrade:** Setting `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` unlocks `GoogleSpooky3DMap` (`@vis.gl/react-google-maps/3d`) automatically.
- **Build history note:** this satellite atlas replaced the earlier pure-Three.js blocky street world (PR #8, 2 Dec 2026) and the Dewey mascot was removed (PR #7). The git history shows the change; the current build is the satellite atlas described here, and the Devpost draft matches it.

### The Frankenstein Stitch — Why These Parts Don't Belong Together
Each piece below comes from a different world, and the app only works because they are joined at the postcode:
1. **1818 gothic book-atlas presentation** — cream vellum spreads, copperplate plates, woodcut art — wrapped around live government registers.
2. **Real satellite 3D terrain** (MapLibre + Esri + OpenFreeMap + Terrarium DEM) with an embedded **Three.js WebGL layer** painting condensation mist over real rooftops.
3. **Finnish wood science** — the VTT mould-growth model (Hukka & Viitanen 1999) plus ISO 13788 surface-condensation physics — running client-side in under 5 ms.
4. **Live MHCLG EPC register data** for England & Wales, deduplicated by UPRN with an assumed-fabric audit.
5. **English housing law as code** — Awaab's Law working-day clocks and the 2030 MEES £10,000 cap engine.
6. **Live environmental context** — Environment Agency flood gauges, Open-Meteo soil and weather, National Grid carbon intensity.
7. **Voice AI** — a full-duplex Archivist (Whisper STT + Groq Qwen + ElevenLabs TTS + voice-activity barge-in).
8. **Karpathy-style autoresearch ratchet** — an LLM proposes retrofits, a deterministic physics engine keeps or discards each one.
9. **Kiro Crew spec-driven build** — specs, steering, hooks, custom agents and an MCP bridge — with Antigravity as the 3D operator.
A ghost-story interface, building physics, housing statutes, live public registers and voice AI in one app: that unlikely combination is the Frankenstein.

---

## Deep Kiro Engineering & Spec-Driven Workflow

This project is driven by Kiro's native engineering primitives under `.kiro/` alongside Kiro Crew (`v0.14.0`) conductor/worker sessions:

- **EARS Specs (`.kiro/specs/`):** `mouldergeist`, `mould-engine`, `haunted-map`, and `exorcism-pack` (requirements, design, and task ledgers).
- **Steering Rules (`.kiro/steering/`):** `design.md`, `legal-tone.md`, `product.md`, `science.md`, `structure.md`, and `tech.md` (`legal-tone.md` is enforced by `scripts/wording-check.mjs`).
- **Automated Verification Hooks (`.kiro/hooks/`):** `verify-physics-and-guard.json`, `engine-quality.json`, and `repo-guards.json`.
- **Custom Kiro Agents & MCP Config:** `.kiro/agents/` (`building-physicist.md`, `ghost-director.md`, `housing-caseworker.md`) and `.kiro/settings/mcp.json`.
- **Property-Based Testing (`fast-check`):** 10 mathematical physics invariants + 70 Vitest unit/integration tests + 5 Playwright E2E tests (4 scenario tests in `tests/e2e/mouldergeist.spec.ts` + 1 smoke test in `tests/e2e/smoke.spec.ts`) (`docs/kiro-proof/judge-panel-audit.md`).

---

## Grounded 2026 UK Statutory Context

Mouldergeist is built around the law as it actually stands on 2 December 2026. Awaab's Law is named for two-year-old Awaab Ishak, who died in December 2020 after prolonged exposure to mould in his family's social housing home.

- **Awaab's Law — Phase 1 (England social housing, in force 27 October 2025):** social landlords must act on **all emergency hazards** and **all damp and mould hazards** presenting a significant risk of harm. (Hazards in Social Housing (Prescribed Requirements) (England) Regulations 2025.)
- **Awaab's Law — Phase 2 (England social housing, in force 30 November 2026):** the same duties extend to significant hazards from **excess cold, excess heat, falls, structural collapse, fire and explosions, electrical hazards, and domestic hygiene** (including personal hygiene and food safety). Phase 3 (all remaining HHSRS hazards except overcrowding) is expected in 2027.
- **The clocks the app computes:**
  - Emergency hazard investigation & make-safe: **24 hours**
  - Significant hazard investigation: **10 working days** (skipping England & Wales bank holidays)
  - Written summary to tenant: **+3 working days** after investigation
  - Safety work completion: **+5 working days** after investigation
  - Preventative work start: **+5 working days** (12-week hard backstop)
- **Private rented sector — not covered yet:** Awaab's Law does **not** currently apply to private tenancies. The government consultation *"Extending Awaab's Law to private rented tenancies and to licences"* (opened 9 October 2026) **closes at 11:59pm on 18 December 2026**; the earliest it could start is 2027.
- **£7,000 Category 1 fines (in force since 22 June 2026):** councils can impose a civil penalty of **up to £7,000** where a Category 1 hazard has not been removed when it would have been reasonably practicable to do so (Housing Act 2004 s.6A, inserted by the Renters' Rights Act 2025).
- **2030 EPC-C PRS MEES (England & Wales):**
  - Single compliance deadline: **1 October 2030** (score ≥ 69 on the proposed single-metric check — indicative only: the confirmed regime is dual-metric under the Home Energy Model and legislation is still awaited)
  - Cost cap: **£10,000** (or 10% of property value, whichever is lower); qualifying spend since **1 October 2025** counts toward the cap.

Sources: [Awaab's Law Phase 2 guidance for social landlords (GOV.UK)](https://www.gov.uk/government/publications/awaabs-law-phase-2-guidance-for-social-housing-landlords/awaabs-law-phase-2-guidance-for-social-landlords) · [Extending Awaab's Law to private rented tenancies — consultation (GOV.UK)](https://www.gov.uk/government/consultations/extending-awaabs-law-to-private-rented-tenancies-and-to-licences/extending-awaabs-law-to-private-rented-tenancies-and-to-licences) · [Crack down on dangerous rented homes as new £7k fines kick in (GOV.UK, 21 June 2026)](https://www.gov.uk/government/news/crack-down-on-dangerous-rented-homes-as-new-7k-fines-kick-in) · [What's changing under phase 2 of Awaab's law (Shelter England)](https://england.shelter.org.uk/professional_resources/news_and_updates/whats_changing_under_phase_2_of_awaabs_law)

---

## Data Sources — Every Engine, With Its Source

| Engine | Provider / source | What it powers | Coverage |
|---|---|---|---|
| Energy Performance Certificates | GOV.UK MHCLG "Get Energy Performance Data" API (`api.get-energy-performance-data.communities.gov.uk`) | Certificates, fabric descriptions, UPRN dedup, assumed-fabric audit | England & Wales |
| Postcode geocoding | Postcodes.io ([postcodes.io](https://postcodes.io)) | Forward + reverse geocode, country detection | UK |
| Weather, dew point, soil wetness | Open-Meteo ([open-meteo.com](https://open-meteo.com), CC BY 4.0) | Live + 72-hour temperature, RH, dew point; soil moisture, rain, wind | Worldwide |
| Flood alerts & river gauges | Environment Agency Flood Monitoring API ([environment.data.gov.uk/flood-monitoring](https://environment.data.gov.uk/flood-monitoring/doc/reference)) | Flood alerts and monitoring stations near the postcode | England |
| Grid carbon intensity | National Grid ESO Carbon Intensity API ([api.carbonintensity.org.uk](https://api.carbonintensity.org.uk)) | Regional CO₂ intensity and clean-energy share | Great Britain |
| Satellite & map tiles | Esri World Imagery (Clarity + Ultra), OpenFreeMap Liberty, AWS Terrarium DEM | The satellite 3D terrain atlas | Worldwide |
| Fix-It planning & voice intent | Groq `qwen/qwen3.8-27b` ([groq.com](https://groq.com)) | Retrofit proposals, voice-command parsing | — |
| Voice synthesis | ElevenLabs `eleven_flash_v2_5` ([elevenlabs.io](https://elevenlabs.io)) | Archivist voice, spoken briefings | — |
| Mould-growth physics | VTT model, Hukka & Viitanen (1999); Ojanen critical-humidity curves; ISO 13788 | VTT Mould Index (0–6), corner surface temperature, surface RH | Implemented in TypeScript in `src/lib/vtt-engine.ts` |
| Problem evidence | English Housing Survey 2024–25 (GOV.UK) | Damp in 6% of homes (~1.4 million households); 11% of private renters | England |

**Sourced landing-page figures.** The landing page quotes "27M+ Public Energy Certificates" and "3,000+ River & Flood Gauges". Both check out: the MHCLG domestic EPC register holds **~30.4 million certificates covering 20.4 million homes** (MHCLG register file, 13 October 2026 — so "27M+" is conservative; the page copy in `src/components/LandingPage.tsx` should be updated to "30M+"), and the Environment Agency publishes **1,400 river gauging stations plus 1,800 river-level-only monitoring sites in England — 3,200 in total** ([data.gov.uk dataset](https://www.data.gov.uk/dataset/0cad51d1-f428-4823-bf67-d19dba9a33ac/realtime-flood-data-river-levels)). Sources for the register total: [MHCLG Energy Performance of Buildings Certificates statistical release, April–June 2026 (GOV.UK)](https://www.gov.uk/government/statistics/energy-performance-of-building-certificates-in-england-and-wales-april-to-june-2026/energy-performance-of-buildings-certificates-statistical-release-april-to-june-2026-england-and-wales) and the [EPCGuide analysis of the 13 October 2026 register file](https://www.epcguide.co.uk/research).

---

## Honest Scope & Data Caveats

- **England & Wales EPC Register Only:** `api.get-energy-performance-data.communities.gov.uk` covers England & Wales domestic certificates. Searching Scotland (`EH1 1YZ`) or Northern Ireland displays a **Regional Boundary Honesty Notice** with live Open-Meteo telemetry, Scottish EPC Register & SEPA links, and **zero fabricated EPC records**.
- **Assumed Fabric Transparency:** Missing EPC fields marked `(assumed)` in official certificates are parsed and surfaced with an **Assumed Fabric** audit badge.
- **The VTT model was fitted on timber.** On plaster and paint it is an indicator, not a prediction — the app says so next to every result.
- **Without a sensor, indoor conditions are assumed from scenarios.** The app shows the assumption next to every result.
- **An EPC can be up to ten years old and may be wrong.**
- **No Database / Zero Query Logging:** Secrets stay server-side in environment variables; no resident addresses or queries are persisted.

---

## Pre-Existing Code Disclosure (Kiroween Rules)

All application code in this repository was written on 1–2 December 2026, inside the Kiroween Submission Period (30 October – 4 December 2026). The only pre-existing elements are:

- **Standard open-source frameworks and libraries** — Next.js 15, React 19, MapLibre GL, Three.js, Tailwind CSS, fast-check, Vitest, Playwright, ioredis (full list in `package.json`).
- **Published science the physics engine implements** — the VTT mould-growth model (Hukka & Viitanen 1999) and ISO 13788 surface-condensation equations, implemented fresh in TypeScript during the hackathon in `src/lib/vtt-engine.ts`. No third-party VTT port is used and no pre-existing application code was reused.
- **Live public data** accessed through the APIs listed in [Data Sources](#data-sources--every-engine-with-its-source) above.
- **The first commit (1 December 2026)** is a starter kit of docs, `.kiro` steering/specs and crew briefs created for this project inside the Submission Period, followed by a standard Next.js + Tailwind + Vitest + fast-check + Playwright + Docker/Kubernetes scaffold — also created inside the period.

No other pre-existing application code, template project, or earlier project was incorporated.

---

## Local Setup & Verification

```bash
npm install
cp .env.example .env.local
# Fill in EPC_API_KEY (Bearer <redacted>), GROQ_API_KEY, GROQ_MODEL=qwen/qwen3.8-27b, ELEVENLABS_API_KEY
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
