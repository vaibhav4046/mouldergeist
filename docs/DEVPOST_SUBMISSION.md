# Devpost Submission Draft — MoulderGeist (Kiroween 2026)

**Category:** Frankenstein *(Target Bonus: Best Student Project — Frankenstein, Best Demo)*

> **This is a model, not an inspection.** Mouldergeist estimates mould risk from public weather and building data and the assumptions shown. It cannot see inside a home. It is information, not legal or professional advice.

---

## Inspiration
Every winter, tenants across Britain who report black mould hear the same dismissive line: *"It's your lifestyle — open a window."* Meanwhile, cold snaps and energy affordability force households to turn heating down below 18 °C, driving cold-corner condensation on uninsulated solid-brick Victorian walls. With **Awaab's Law** (damp and mould duties in force for England social housing since 27 October 2025, Phase 2 from 30 November 2026) and the **1 October 2030 EPC-C MEES** deadline approaching, renters, landlords, and councils need transparent building physics — not blame.

## What It Does
- **Kiroween 3D Landing Page (`/`) & Guided 4-Step Onboarding:** Introduces renters, landlords, and councils in plain English with an atmospheric Three.js gothic roofline (`HeroThreeScene`), an instant UK postcode launcher (`→ /radar`), 3 persona entry cards, interactive cold-snap preview controls, and a **`Hear the Archivist`** spoken audio introduction (ElevenLabs).
- **Real UK Satellite 3D Terrain Atlas (`/radar`):** A live satellite hybrid atlas — MapLibre GL + Esri World Imagery Clarity/Ultra + OpenFreeMap Liberty labels + AWS Terrarium 3D DEM — with toggleable **3D Roofs** (real OSM building volumes), Gothic Dusk mode, and an embedded Three.js WebGL layer (`src/lib/three-satellite-layer.ts`) painting physics-driven condensation mist plumes, a brass surveyor halo and live weather motes over real rooftops. Stream adjacent streets live via `Explore Next Street` (`/api/radar/nearby`), or toggle in one click to the optional Google Photorealistic 3D Tiles engine (`GoogleSpooky3DMap`).
- **Full-Duplex Voice Concierge (`Whisper STT + Groq Qwen 3.8 + ElevenLabs TTS`):** Speak or type plain commands like *"Check Manchester M14 6PR"*, *"Drop heating to 14°C"*, or *"Run Fix-It Plan"*. Audio is transcribed via Groq `whisper-large-v3-turbo`, parsed into validated UI actions by `qwen/qwen3.8-27b`, and spoken back by the Archivist with voice-activity barge-in and multi-turn history.
- **Zero-Jargon Plain-English Simulator (<5 ms):** Dragging the indoor warmth slider down from `19 °C` to `14 °C` recalculates VTT Mould Index (`0–6`), ISO 13788 corner surface temperature, the **3D Corner Thermal Bridge Cutaway** (`ThermalWallCrossSection`), and every 72-hour condensation point instantaneously client-side.
- **£10k Fix-It Planner (`Karpathy Autoresearch + Groq qwen/qwen3.8-27b`):** Runs 5 rapid `Propose → Deterministic VTT Evaluate → KEEP/DISCARD` iterations within the £10,000 MEES cap, refusing any LLM-invented numbers — the physics engine, not the model, scores every proposal.
- **Awaab's Law Phase 2 Working-Day Clock & Evidence Pack:** Computes exact England & Wales working-day deadlines (skipping 2026/2027 bank holidays) and exports a printable A4 / Markdown evidence pack.
- **Production Scalability & Radical Data Honesty:** Hybrid Redis (`ioredis`) + bounded LRU cache across Docker Compose and Kubernetes HPA manifests; Scotland/NI postcodes trigger a Regional Boundary Honesty Notice with zero fabricated EPCs; `(assumed)` EPC fabric fields are explicitly badged.

## Frankenstein Architecture
We stitched 8 disparate systems into one cohesive instrument:
1. Real satellite 3D terrain atlas — MapLibre GL + Esri World Imagery Clarity/Ultra + OpenFreeMap Liberty + AWS Terrarium DEM, with an embedded Three.js WebGL layer (`src/lib/three-satellite-layer.ts`)
2. Finnish VTT mould growth index & ISO 13788 surface condensation physics (`src/lib/vtt-engine.ts`)
3. GOV.UK MHCLG Beta EPC API (`/api/domestic/search` + `/api/certificate`)
4. Postcodes.io + Open-Meteo 72-hour hygrothermal forecast
5. England & Wales statutory working-day holiday calendar + 2030 MEES cap engine
6. Karpathy-inspired `autoresearch` ratchet loop orchestrated by Groq `qwen/qwen3.8-27b`
7. ElevenLabs `eleven_flash_v2_5` British voice synthesis
8. Antigravity connected directly to Kiro Crew (`v0.14.0`) via a custom stdio MCP server

A ghost-story interface, Finnish wood science, English housing law, live government registers, satellite mapping and voice AI — stitched together at the postcode. That unlikely combination is the Frankenstein.

## Data Sources (All Live, All Sourced)
- **EPC certificates:** GOV.UK MHCLG "Get Energy Performance Data" API, England & Wales. The register holds ~30.4 million domestic certificates covering 20.4 million homes (MHCLG register file, 13 Oct 2026).
- **Geocoding:** Postcodes.io.
- **Weather, dew point, soil wetness:** Open-Meteo (CC BY 4.0).
- **Flood alerts & river gauges:** Environment Agency Flood Monitoring API — 1,400 river gauging stations + 1,800 river-level-only sites in England (3,200 total).
- **Grid carbon intensity:** National Grid ESO Carbon Intensity API.
- **Map tiles:** Esri World Imagery, OpenFreeMap Liberty, AWS Terrarium DEM.
- **AI:** Groq `qwen/qwen3.8-27b`; ElevenLabs `eleven_flash_v2_5`.
- **Physics:** VTT mould-growth model (Hukka & Viitanen 1999) + ISO 13788, implemented in TypeScript during the hackathon.
- **Problem evidence:** English Housing Survey 2024–25 — damp in 6% of homes (~1.4 million households); 11% of private renters.

## Awaab's Law in 30 Seconds
Named for two-year-old Awaab Ishak, who died in December 2020 after prolonged mould exposure. Phase 1 (27 October 2025) put emergency-hazard and damp-and-mould duties on England's social landlords. Phase 2 (30 November 2026) extends them to excess cold and heat, falls, structural collapse, fire, electrical hazards and domestic hygiene. The clocks: emergency make-safe within 24 hours; significant-hazard investigation within 10 working days; written summary +3 working days; safety work +5 working days; preventative work to start within 5 working days (12-week backstop). Awaab's Law does **not** yet apply to private renting — the government consultation on extending it closes 11:59pm on 18 December 2026. Separately, since 22 June 2026 councils can fine up to £7,000 for a Category 1 hazard not removed when reasonably practicable. Sources: GOV.UK Phase 2 guidance, GOV.UK consultation, GOV.UK £7k fines news, Shelter England.

## How We Built It (Kiro Crew + Antigravity)
To keep our Kiro usage genuine and auditable, we built a stdio MCP bridge (`kirocrew`) connecting Antigravity directly to **Kiro Crew (`v0.14.0`, `KAS 0.66.117`)** across 7 conductor/worker runs alongside `.kiro/specs/`, `.kiro/steering/`, `.kiro/hooks/`, `.kiro/agents/`, and `.kiro/settings/mcp.json`:
- **Kiro Crew Conductor (`chat-2-1796171588`)** authored `.kiro/steering/{product,tech}.md` and the EARS specs in `.kiro/specs/mouldergeist/`.
- **Kiro Crew Conductor + Worker (`chat-4-1796172383` → `chat-5-1796172463`)** built `vtt-engine.ts`, `awaab-clock.ts`, and `mees-2030.ts`.
- **Kiro Crew Conductor (`chat-6-1796172678`)** built `autoresearch.ts`, `/api/autoresearch`, and 14 passing unit tests.
- **Kiro Crew Conductor (`chat-7-1796173224`)** audited our React components against `.kiro/steering/legal-tone.md`, caught a truncated disclaimer in the Markdown export, and patched it.
- **Kiro Crew Conductor (`chat-8-1796175337`)** built `lookupNearbyPostcodes`, `/api/radar/nearby`, `src/lib/radar-builder.ts`, and 9 nearby-stream unit tests.
- **Kiro Crew Conductor + Worker (`chat-9-1796177022` → `chat-10-1796177167`)** wired the `GoogleSpooky3DMap` dual-engine switcher into `RadarMap.tsx` and expanded `physics.pbt.test.ts` to 10 `fast-check` invariants.
- **Kiro Crew Conductor (`chat-5-1796218062`)** engineered `src/lib/cache.ts` (Redis + LRU fallback), `docker-compose.yml` Redis, `k8s/redis.yaml`, `/api/voice/assistant`, `/api/voice/transcribe` (Whisper STT), and 25 unit tests.
- **Antigravity** implemented the Kiroween Three.js landing page (`HeroThreeScene`, `LandingPage`), the real satellite hybrid 3D terrain atlas (`RadarMap`, `three-satellite-layer.ts`, dual-zoom z19 ultra satellite, 3D roofs, hover cards), Web Audio speech sync (`speech-sync.ts`, `VoiceConciergeDock`), 4-step `GuidedTour`, dual Geo 3D engine (`GoogleSpooky3DMap`, `MapLibre`), Vercel deployment, and Playwright E2E visual verification. (Build history: the earlier pure-Three.js blocky street world and the Dewey mascot were replaced/removed in PR #7–#8 on 2 Dec 2026; the current build is the satellite atlas above.)

## Real Bug Caught by Property-Based Testing
Our `fast-check` PBT suite (`src/lib/__tests__/physics.pbt.test.ts`, Property #4) tested dropping indoor temperature from `20 °C` to `14 °C` at constant vapour load and surfaced a real counterexample (`rhAt20 = 49.51%`, `Tout = 0 °C`, `expected 56 >= 57`). Clamping `surfaceRhPct` at `100%` *before* subtracting the cold-temperature `rhCrit` curve masked liquid condensation severity. Computing excess against `rawSurfaceRhPct` while clamping only the display value resolved the bug across all 120 property runs.

## Accomplishments & Verification
- **70 Vitest tests** (including 10 property invariants × 100–120 runs each, 31 voice/duplex/cache tests, 14 autoresearch tests, 9 nearby-stream tests, and 4 UK open-data tests)
- **5 Playwright E2E tests** (4 scenario tests + 1 smoke test) written against the production build with real MHCLG EPC, Environment Agency flood gauges, Open-Meteo weather/soil, National Grid carbon intensity, and Groq `qwen/qwen3.8-27b` responses
- **Production-ready Docker standalone + Redis + Kubernetes HPA (2–10 replicas)** manifests validated

## Pre-Existing Code Disclosure (Kiroween Rules)
All application code in this repository was written on 1–2 December 2026, inside the Kiroween Submission Period (30 October – 4 December 2026). The only pre-existing elements are standard open-source frameworks and libraries (Next.js 15, React 19, MapLibre GL, Three.js, Tailwind CSS, fast-check, Vitest, Playwright, ioredis — see `package.json`), the published science the physics engine implements (VTT mould-growth model, Hukka & Viitanen 1999; ISO 13788 — implemented fresh in TypeScript during the hackathon, no third-party VTT port used), and live public data accessed through the APIs listed above. The first commit (1 December 2026) is a starter kit of docs, `.kiro` steering/specs and crew briefs created for this project inside the Submission Period. No other pre-existing application code, template project, or earlier project was incorporated.
