# Devpost Submission Draft — MoulderGeist (Kiroween 2026)

**Category:** Frankenstein *(Target Bonus: Best Student Project — Frankenstein, Best Demo)*

---

## Inspiration
Every winter, tenants across Britain who report black mould hear the same dismissive line: *"It's your lifestyle — open a window."* Meanwhile, cold snaps and energy affordability force households to turn heating down below 18 °C, driving cold-corner condensation on uninsulated solid-brick Victorian walls. With **Awaab's Law Phase 2** (in force 30 November 2026 for England social housing) and the **1 October 2030 EPC-C MEES** deadline approaching, renters, landlords, and councils need transparent building physics — not blame.

## What It Does
- **GTA-Style 3D Open-World UK Spectral Roam (`OpenFreeMap Liberty` + `MapLibre GL JS`):** Fly or walk playable Pixar-lit **Dewey** across real UK streets (`WASD` / arrows, map-click glide, or D-pad controls) across 8 UK fast-travel cities (`L15 3JA`, `L7 4JW`, `LS6 1AB`, `M14 6PR`, `E1 4AA`, `BS2 8XJ`, `CF24 4AJ`, `EH1 1YZ`). As Dewey crosses street boundaries (`> 110 m`), `/api/radar/nearby` reverse-geocodes neighbouring postcodes via Postcodes.io and streams real MHCLG EPC certificates into live 3-tier extruded `mould-3d-spires`, volumetric `mould-heatmap` clouds, a rotating circular **GTA Minimap HUD**, and **ENTERING \<POSTCODE\>** district toasts.
- **Real-Time Fuel-Poverty Simulator (<5 ms):** Dragging the indoor temperature slider down from `19 °C` to `14 °C` conserves indoor vapour pressure and recalculates VTT Mould Index (`0–6`), ISO 13788 corner surface temperature, the **3D Corner Thermal Bridge Cutaway** (`ThermalWallCrossSection`), and every discovered 3D city spire instantaneously client-side.
- **Pixar-Lit 3D Volumetric Spooky Motion Graphics (`DeweyDoodle` & `SpookyAssets`):** Pure vector-lit 3-point shaded ghost character with cursor-tracking pupils, crown key-light & Fresnel bounce, wet slime drips across 5 severity bands (`Wisp`, `Damp`, `Bloom`, `Haunt`, `Infest`), animated `ExorcismWaveBanner` purification bar, and zero AI raster slop.
- **Karpathy Autoresearch Retrofit Ratchet (`Groq qwen/qwen3.8-27b`):** Runs 5 rapid `Propose → Deterministic VTT Evaluate → KEEP/DISCARD` iterations within the £10,000 MEES cap, refusing any LLM-invented numbers.
- **Awaab's Law Phase 2 Working-Day Clock & Evidence Pack:** Computes exact England & Wales working-day deadlines (skipping 2026/2027 bank holidays) and exports a printable A4 / Markdown evidence pack.
- **Persona Voice Briefings (`ElevenLabs eleven_flash_v2_5`):** Tailored spoken briefings for Tenant, Landlord, or Council roles with SHA-256 caching and Web Speech fallback.
- **Radical Data Honesty:** Scotland/Northern Ireland postcodes trigger a Regional Boundary Honesty Notice with zero fabricated EPCs; `(assumed)` EPC fabric fields are explicitly badged.

## Frankenstein Architecture
We stitched 7 disparate systems into one cohesive instrument:
1. Finnish VTT mould growth index & ISO 13788 surface condensation physics (`src/lib/vtt-engine.ts`)
2. GOV.UK MHCLG Beta EPC API (`/api/domestic/search` + `/api/certificate`)
3. Postcodes.io + Open-Meteo 72-hour hygrothermal forecast
4. England & Wales statutory working-day holiday calendar + 2030 MEES cap engine
5. Karpathy-inspired `autoresearch` ratchet loop orchestrated by Groq `qwen/qwen3.8-27b`
6. ElevenLabs `eleven_flash_v2_5` British voice synthesis
7. Antigravity connected directly to Kiro Crew (`v0.14.0`) via a custom stdio MCP server

## How We Built It (Kiro Crew + Antigravity)
To keep our Kiro usage genuine and auditable, we built a stdio MCP bridge (`kirocrew`) connecting Antigravity directly to **Kiro Crew (`v0.14.0`, `KAS 0.66.117`)** across 6 conductor/worker runs alongside `.kiro/specs/`, `.kiro/steering/`, `.kiro/hooks/`, `.kiro/agents/`, and `.kiro/settings/mcp.json`:
- **Kiro Crew Conductor (`chat-2-1796171588`)** authored `.kiro/steering/{product,tech}.md` and the EARS specs in `.kiro/specs/mouldergeist/`.
- **Kiro Crew Conductor + Worker (`chat-4-1796172383` → `chat-5-1796172463`)** built `vtt-engine.ts`, `awaab-clock.ts`, and `mees-2030.ts`.
- **Kiro Crew Conductor (`chat-6-1796172678`)** built `autoresearch.ts`, `/api/autoresearch`, and 14 passing unit tests.
- **Kiro Crew Conductor (`chat-7-1796173224`)** audited our React components against `.kiro/steering/legal-tone.md`, caught a truncated disclaimer in the Markdown export, and patched it.
- **Kiro Crew Conductor (`chat-8-1796175337`)** built `lookupNearbyPostcodes`, `/api/radar/nearby`, `src/lib/radar-builder.ts`, and 9 nearby-stream unit tests.
- **Kiro Crew Conductor + Worker (`chat-9-1796177022` → `chat-10-1796177167`)** wired the `GoogleSpooky3DMap` dual-engine switcher into `RadarMap.tsx` and expanded `physics.pbt.test.ts` to 10 `fast-check` invariants.
- **Antigravity** implemented Google Maps Photorealistic 3D Satellite (`@vis.gl/react-google-maps/3d`), 3D Kiro-purple MapLibre fallback, Pixar-lit 3D SVG assets (`DeweyDoodle`, `ThermalWallCrossSection`, `ExorcismWaveBanner`, `GtaMinimap`), ElevenLabs voice synthesis, Docker/Kubernetes manifests, and Playwright E2E visual verification.

## Real Bug Caught by Property-Based Testing
Our `fast-check` PBT suite (`src/lib/__tests__/physics.pbt.test.ts`, Property #4) tested dropping indoor temperature from `20 °C` to `14 °C` at constant vapour load and surfaced a real counterexample (`rhAt20 = 49.51%`, `Tout = 0 °C`, `expected 56 >= 57`). Clamping `surfaceRhPct` at `100%` *before* subtracting the cold-temperature `rhCrit` curve masked liquid condensation severity. Computing excess against `rawSurfaceRhPct` while clamping only the display value resolved the bug across all 120 property runs.

## Accomplishments & Verification
- **24 Vitest + `fast-check` tests** (including 8 property invariants × 100–120 runs each) passing
- **3 Playwright live E2E & visual proof tests** passing against production build with real MHCLG EPC, Open-Meteo, and Groq `qwen/qwen3.8-27b` responses
- **Production-ready Docker standalone + Kubernetes HPA (2–10 replicas)** manifests validated
