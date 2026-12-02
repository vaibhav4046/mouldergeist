# Devpost Submission Draft — MoulderGeist (Kiroween 2026)

**Category:** Frankenstein *(Bonus Eligibility: Best Student Project — solo MSc entrant, University of Liverpool)*  
**Live App:** https://mouldergeist.vercel.app  
**Repository:** https://github.com/vaibhav4046/mouldergeist (MIT License)

---

## Inspiration
Every winter, tenants across Britain who report black mould hear the same dismissive line: *"It's your lifestyle — open a window."* Meanwhile, cold snaps and energy affordability push indoor temperatures below 18 °C, driving cold-corner condensation on uninsulated solid-brick Victorian walls. With **Awaab's Law Phase 2** (in force 30 November 2026 for England social housing) and the **1 October 2030 EPC-C MEES** deadline ahead, families, homeowners, landlords, and councils need transparent building physics — not blame.

## What It Does
- **1818 Mary Shelley Book-Atlas Landing (`/`) with Progressive No-JS Support:** Opens on a clothbound gothic hero over a bespoke copperplate street engraving, leading into cream vellum editorial spreads with an interactive room-warmth experiment, three audience views (Families & Tenants, Homeowners & Landlords, Councils & Researchers), and spoken Archivist audio — with full native `GET /radar?postcode=...` submission even without JS.
- **SSR-Hydrated Real UK Satellite Hybrid 3D Atlas (`/radar`):** Stitches real aerial photography (**Esri World Imagery Clarity** cross-fading to **Esri World Imagery** at `z18–z19`), **OpenFreeMap** street labels & toggleable **3D Roofs**, **AWS Terrarium 3D DEM** terrain, and an embedded **Three.js `CustomLayerInterface`** rendering real-time physics-driven rooftop condensation mist plumes, a 3D brass surveyor halo, and weather motes. Hydrates real EPCs and KPIs on the server (including a `<noscript>` street risk ledger) and supports central-city postcodes like `L1 1JD` via transparent 1.2 km residential terrace expansion.
- **Full-Duplex Archivist Voice Guide (`Web Speech / Whisper STT + VAD Barge-In + Groq Qwen + ElevenLabs TTS`):** Ask plain questions or commands (*"Check Manchester M14 6PR"*, *"Drop temp to 15 degrees"*, *"Run Fix-It Plan"*) and interrupt naturally mid-sentence with voice-activity barge-in.
- **Instant Client-Side Thermal Simulator (`<5 ms`):** Dragging indoor warmth from `19 °C` to `14 °C` recalculates ISO 13788 interior corner surface temperatures, simplified VTT-inspired mould risk (`0–6`), the 3D corner thermal-bridge cutaway (`ThermalWallCrossSection`), and rooftop mist plumes live in the browser.
- **Fabric-Guarded £10k Fix-It Planner (`Karpathy-Style Autoresearch + Groq qwen/qwen3.8-27b`):** Evaluates real retrofits inside the £10,000 MEES cap while enforcing strict building-physics guards: solid brick never receives cavity fill, 270 mm lofts and mid-floor flats skip loft wool, double-glazed homes skip glazing, glazing never degrades wall U-values, draught-proofing honestly adds `+2%` indoor RH (BS 5250 airtightness), and any measure that raises damp risk is discarded.
- **Awaab's Law Phase 2 Working-Day Clock & Evidence Pack:** Computes exact England & Wales working-day deadlines (skipping 2026/2027 bank holidays) and exports a printable A4 / Markdown evidence pack.
- **Radical Data Honesty:** Scotland/NI postcodes (`EH1 1YZ`) trigger a Regional Boundary Honesty Notice with zero fabricated EPCs; Wales postcodes (`CF24 4AJ`) report **NRW Wales** rather than querying England-only Environment Agency gauges; offline flood gauges display **EA Offline** instead of `"0 Alerts"`; soil wetness is displayed honestly in volumetric `m³/m³`; and `(assumed)` EPC fabric fields carry an explicit audit badge.

## Frankenstein Architecture
We stitched 7 disparate live systems into one cohesive street atlas:
1. ISO 13788 thermal-bridge physics & simplified VTT-inspired mould risk engine (`src/lib/vtt-engine.ts`)
2. GOV.UK MHCLG Beta EPC API (`/api/domestic/search` + `/api/certificate`, UPRN deduplicated)
3. Postcodes.io + Open-Meteo 72-hour hygrothermal & volumetric soil moisture (`m³/m³`) telemetry
4. Environment Agency Flood Monitoring API (England) + UK National Grid Carbon Intensity API
5. England & Wales statutory working-day holiday calendar + 2030 MEES £10k cap engine
6. Fabric-guarded Karpathy-style KEEP/DISCARD retrofit loop orchestrated by Groq `qwen/qwen3.8-27b`
7. Real UK aerial satellite + Three.js WebGL `CustomLayerInterface` + ElevenLabs `eleven_flash_v2_5` British voice synthesis

## How We Built It (Honest Kiro Crew + Antigravity Split)
We built MoulderGeist using Kiro's native primitives (`.kiro/specs/`, `.kiro/steering/`, `.kiro/hooks/`, `.kiro/agents/`, `.kiro/settings/mcp.json`) and a custom stdio MCP bridge (`kirocrew`) driving **Kiro Crew (`v0.14.0`, `KAS 0.66.117`)**, alongside **Antigravity** for visual design, geospatial 3D rendering, final hardening, and deployment. We present each tool's real contribution without inflating Kiro's role:
- **Kiro Crew Conductor & Workers (recorded sessions `chat-2` through `chat-10`, `chat-5-1796218062`, `chat-7-1796221146`):**
  - Authored `.kiro/steering/{product,tech}.md` and `.kiro/specs/mouldergeist/`.
  - Built `vtt-engine.ts`, `awaab-clock.ts`, `mees-2030.ts`, `autoresearch.ts` scaffold, `radar-builder.ts` + `/api/radar/nearby`, hybrid Redis/LRU `cache.ts` + `k8s/redis.yaml`, `/api/voice/assistant`, `/api/voice/transcribe`, and expanded `physics.pbt.test.ts` to 10 `fast-check` invariants.
  - Audited React components against `.kiro/steering/legal-tone.md` and caught a truncated disclaimer in the Markdown export.
- **Antigravity (orchestration, visual craft, final judge hardening & deployment):**
  - Built the 1818 Frankenstein book-atlas landing page (`LandingPage.tsx`, `HeroThreeScene.tsx`, copperplate plates), unified MapLibre satellite + Three.js `CustomLayerInterface` (`RadarMap.tsx`, `three-satellite-layer.ts`), `GoogleSpooky3DMap.tsx`, full-duplex voice UI (`VoiceConciergeDock.tsx`, `speech-sync.ts`), and `GuidedTour.tsx`.
  - Executed `.kiro/specs/first-place-hardening/`: Fix-It physical fabric guards, central-Liverpool `radar-service.ts` 1.2 km fallback, England-only EA / Wales NRW / volumetric `m³/m³` soil strip, `/radar` SSR hydration + `<noscript>` ledger, 87% hero-art compression (`4.3 MB → 578.7 KB`), `.kiro/` hook/steering path repairs, Playwright E2E verification, and Vercel production deployment.

## Real Bugs Caught by Testing & Adversarial Review
1. **Condensation Clamping Bug (`fast-check` PBT #4):** Dropping indoor temperature from `20 °C` to `14 °C` at constant vapour load surfaced counterexample `rhAt20 = 49.51%, Tout = 0 °C` where clamping `surfaceRhPct` at `100%` *before* subtracting `RH_crit` masked liquid condensation severity. Scoring against unclamped `rawSurfaceRhPct` resolved it across all 120 runs.
2. **Adversarial Building-Physics & Data-Honesty Audit:** Independent review caught cavity fill offered on solid brick, glazing overwriting wall U-value, draught-proofing reducing RH, central-Liverpool postcodes (`L1 1JD`) returning empty atlases, England-only EA queries firing on Cardiff, volumetric `m³/m³` soil shown as `"% Soggy"`, and two `.kiro/` hooks pointing at a non-existent `src/engine/` directory. Every defect was fixed with regression tests in `.kiro/specs/first-place-hardening/`.

## Verified Quality Metrics
- **73/73 Vitest + `fast-check` unit & property tests** passing across 6 test files (`physics.pbt.test.ts`, `autoresearch.test.ts`, `uk-open-data.test.ts`, `nearby-stream.test.ts`, `voice-and-cache.test.ts`, `tests/engine/smoke.test.ts`)
- **5/5 Chromium Playwright live E2E tests** passing against production build (desktop `1440×900`, laptop `1280×720`, mobile `390×844`, raw SSR HTML check, central Liverpool `L1 1JD`, Wales `NRW Wales`, Scotland `EH1 1YZ`, zero HUD overlap)
- **Automated `repo-guard.mjs` + `wording-check.mjs`** passing cleanly; Docker Compose + Kubernetes HPA manifests included
