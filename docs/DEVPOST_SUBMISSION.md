# Devpost Submission Draft - MoulderGeist (Kiroween 2026)

**Category:** Frankenstein *(Bonus Eligibility: Best Student Project - solo MSc entrant, University of Liverpool)*  
**Live App:** https://mouldergeist.vercel.app  
**Repository:** https://github.com/vaibhav4046/mouldergeist (MIT License)  
**Demo video:** https://youtu.be/L9XP4xVM6BM (2:31 live walkthrough)

> **This is a model, not an inspection.** Mouldergeist estimates mould risk from public weather and building data and the assumptions shown. It cannot see inside a home. It is information, not legal or professional advice.

---

## The loop in one line
Type a postcode. See every home's mould risk on a real satellite map. Get a fabric-guarded fix plan inside the £10,000 cap, with the Awaab's Law clock and a printable evidence pack. Everything else, the nine live data systems, the voice Archivist, the council triage, exists to make that one loop true.

---

## Inspiration
Every winter, tenants across Britain who report black mould hear the same dismissive line: *"It's your lifestyle - open a window."* Meanwhile, cold snaps and energy affordability push indoor temperatures below 18 °C, driving cold-corner condensation on uninsulated solid-brick Victorian walls. With **Awaab's Law** (Phase 1 damp and mould duties in force for England social housing since 27 October 2025; Phase 2 in force 30 November 2026) and the **1 October 2030 EPC-C MEES** deadline ahead, families, homeowners, landlords, and councils need transparent building physics, not blame.

## What It Does
- **1818 Mary Shelley Book-Atlas Landing (`/`) with Progressive No-JS Support:** Opens on a clothbound gothic hero over a bespoke copperplate street engraving, leading into cream vellum editorial spreads with an interactive room-warmth experiment, three audience views (Families & Tenants, Homeowners & Landlords, Councils & Researchers), and spoken Archivist audio, with full native `GET /radar?postcode=...` submission even without JS.
- **SSR-Hydrated Real UK Satellite Hybrid 3D Atlas (`/radar`):** Stitches real aerial photography (**Esri World Imagery Clarity** cross-fading to **Esri World Imagery** at `z18–z19`), **OpenFreeMap** street labels & toggleable **3D Roofs**, **AWS Terrarium 3D DEM** terrain, and an embedded **Three.js `CustomLayerInterface`** rendering real-time physics-driven rooftop condensation mist plumes, a 3D brass surveyor halo, and weather motes. Hydrates real EPCs and KPIs directly on the server (including a `<noscript>` street risk ledger) and supports central-city postcodes like `L1 1JD` via transparent 1.2 km residential terrace expansion.
- **Full-Duplex Archivist Voice Guide (`Web Speech / Whisper STT + VAD Barge-In + Groq Qwen + ElevenLabs TTS`):** Ask plain questions or commands (*"Check Manchester M14 6PR"*, *"Drop temp to 15 degrees"*, *"Run Fix-It Plan"*) and interrupt naturally mid-sentence with voice-activity barge-in.
- **Instant Client-Side Thermal Simulator:** Dragging indoor warmth from `19 °C` to `14 °C` recalculates ISO 13788 interior corner surface temperatures, the simplified VTT-inspired mould risk index (`0–6`), the 3D corner thermal-bridge cutaway (`ThermalWallCrossSection`), and rooftop mist plumes live in the browser.
- **Fabric-Guarded £10k Fix-It Planner (`Karpathy-Style Autoresearch + Groq qwen/qwen3.8-27b`):** Evaluates real retrofits inside the £10,000 MEES cap while enforcing strict building-physics guards: solid brick never receives cavity fill, 270 mm lofts and mid-floor flats skip loft wool, double-glazed homes skip glazing, PIV and MVHR are never combined, glazing never degrades wall U-values, draught-proofing honestly adds `+2%` indoor RH (BS 5250 airtightness), non-fabric EPC gain is capped, residual risk never falsely drops to absolute zero, and any measure that raises damp risk is discarded.
- **Awaab's Law Phase 2 Working-Day Clock, UK Grant Signposting & Evidence Pack:** Computes exact England working-day deadlines (skipping 2026/2027 bank holidays; gated strictly to England so Wales displays **Renting Homes (Wales) Act 2016** and Scotland displays the **Scottish Repairing Standard**), surfaces indicative nation-gated UK retrofit schemes (**Warm Homes: Local Grant**, **Warm Homes: Social Housing Fund**, **Boiler Upgrade Scheme**, **Warm Homes Nest Wales**, **Home Energy Scotland**), and exports a printable A4 / Markdown evidence pack.
- **Council & UK Government Street Priority Triage (`Council` Mode):** Ranks every scanned home on a street (`Immediate / Priority / Monitor`) with ONS Local Authority GSS code, Ward, LSOA21, 2024 Parliamentary Constituency, official **IMD/WIMD/SIMD Deprivation Decile**, **NHS Integrated Care Board / Health Board**, live outdoor `NO2` / `PM2.5` air quality (evaluating "just open a window" against WHO 2021 guidelines), and one-click RFC-4180 formula-safe **Council CSV Export**.
- **Radical Data Honesty:** Scotland/NI postcodes (`EH1 1YZ`) trigger a Regional Boundary Honesty Notice with zero fabricated EPCs; Wales postcodes (`CF24 4AJ`) report **NRW Wales** rather than querying England-only Environment Agency gauges; offline flood gauges display **EA Offline** instead of `"0 Alerts"`; soil wetness is displayed honestly in volumetric `m³/m³`; and `(assumed)` EPC fabric fields carry an explicit audit badge.

## Frankenstein Architecture
We stitched 9 disparate live systems into one cohesive street atlas:
1. Real satellite 3D terrain atlas - MapLibre GL + Esri World Imagery Clarity / Esri World Imagery + OpenFreeMap Liberty + AWS Terrarium DEM, with an embedded Three.js WebGL layer (`src/lib/three-satellite-layer.ts`)
2. ISO 13788 thermal-bridge physics & simplified VTT-inspired mould risk engine (`src/lib/vtt-engine.ts`)
3. GOV.UK MHCLG Beta EPC API (`/api/domestic/search` + `/api/certificate`, UPRN deduplicated)
4. Postcodes.io + ONS Geographies (Ward, LSOA21, Local Authority GSS, 2024 Parliamentary Constituency, official IMD/WIMD/SIMD Deprivation Deciles, NHS ICB / Health Board)
5. Open-Meteo 72-hour hygrothermal weather, volumetric soil wetness (`m³/m³`), and live outdoor air quality (`NO2`, `PM2.5`, EAQI)
6. Environment Agency Flood Monitoring API (England) + UK National Grid Carbon Intensity API
7. Nation-accurate UK statutory housing clocks (England Awaab's Law Phase 2 / Renting Homes Wales Act 2016 / Scottish Repairing Standard) + 2030 MEES £10k cap + UK Grant Signposting + Council CSV Triage
8. Fabric-guarded Karpathy-style KEEP/DISCARD retrofit loop orchestrated by Groq `qwen/qwen3.8-27b`
9. ElevenLabs `eleven_flash_v2_5` British voice synthesis + committed Kiro Crew (`v0.14.0`) MCP bridge (`kirocrew-mcp/server.py`)

A gothic book-atlas interface, building physics, English housing law, live government registers, satellite mapping, and voice AI - stitched together at the postcode. That unlikely combination is the Frankenstein.

## Data Sources (All Live, All Sourced)
- **EPC certificates:** GOV.UK MHCLG "Get Energy Performance Data" API, England & Wales (~30.4 million domestic certificates covering 20.4 million homes; MHCLG register file, 13 Oct 2026).
- **Geocoding:** Postcodes.io.
- **Weather, dew point, soil wetness:** Open-Meteo (CC BY 4.0), volumetric `m³/m³`.
- **Flood alerts & river gauges:** Environment Agency Flood Monitoring API - England only (1,400 river gauging stations + 1,800 river-level-only sites; 3,200 total). Wales = NRW; Scotland = SEPA.
- **Grid carbon intensity:** National Grid ESO Carbon Intensity API.
- **Map tiles:** Esri World Imagery Clarity, Esri World Imagery, OpenFreeMap Liberty, AWS Terrarium DEM.
- **AI:** Groq `qwen/qwen3.8-27b`; ElevenLabs `eleven_flash_v2_5`.
- **Physics:** ISO 13788 thermal-bridge model + simplified VTT-inspired risk index (Hukka & Viitanen 1999 `RH_crit`), implemented fresh in TypeScript.
- **Problem evidence:** English Housing Survey 2024–25 - damp in 6% of homes (~1.4 million households); 11% of private renters.

## Awaab's Law in 30 Seconds
Named for two-year-old Awaab Ishak, who died in December 2020 after prolonged mould exposure. Phase 1 (27 October 2025) placed emergency-hazard and damp-and-mould duties on England's social landlords. Phase 2 (30 November 2026) extends them to excess cold and heat, falls, structural collapse, fire, electrical hazards, and domestic hygiene. Clocks: emergency make-safe within 24 hours; significant-hazard investigation within 10 working days; written summary +3 working days; safety work +5 working days; preventative work to start within 5 working days (12-week backstop). Awaab's Law does **not** yet apply to private renting - the government consultation closes at 11:59pm on 18 December 2026. Separately, since 22 June 2026 councils can fine up to £7,000 for a Category 1 hazard not removed when reasonably practicable.

## How We Built It (Honest Kiro Crew + Antigravity Split)
We built MoulderGeist using Kiro's native primitives (`.kiro/specs/`, `.kiro/steering/`, `.kiro/hooks/`, `.kiro/agents/`, `.kiro/settings/mcp.json`) and a custom stdio MCP bridge (`kirocrew`) driving **Kiro Crew (`v0.14.0`, `KAS 0.66.117`)**, alongside **Antigravity** for visual design, geospatial 3D rendering, hardening, and deployment:
- **Kiro Crew Conductor & Workers (recorded sessions `chat-2` through `chat-10`, `chat-5-1796218062`, `chat-5-1796220389`, `chat-7-1796221146`):**
  - Authored `.kiro/steering/{product,tech}.md` and `.kiro/specs/mouldergeist/`.
  - Built `vtt-engine.ts`, `awaab-clock.ts`, `mees-2030.ts`, `autoresearch.ts` scaffold, `radar-builder.ts` + `/api/radar/nearby`, `uk-open-data.ts` scaffold, hybrid Redis/LRU `cache.ts` + `k8s/redis.yaml`, `/api/voice/assistant`, `/api/voice/transcribe`, and expanded `physics.pbt.test.ts` to 10 `fast-check` invariants.
  - Audited React components against `.kiro/steering/legal-tone.md` and caught a truncated disclaimer in the Markdown export.
- **Antigravity (orchestration, visual craft, final judge hardening & deployment):**
  - Built the 1818 Frankenstein book-atlas landing page (`LandingPage.tsx`, `HeroThreeScene.tsx`, copperplate plates), unified MapLibre satellite + Three.js `CustomLayerInterface` (`RadarMap.tsx`, `three-satellite-layer.ts`), `GoogleSpooky3DMap.tsx`, full-duplex voice UI (`VoiceConciergeDock.tsx`, `speech-sync.ts`), and `GuidedTour.tsx`.
  - Executed `.kiro/specs/first-place-hardening/`: Fix-It physical fabric guards, central-Liverpool `radar-service.ts` 1.2 km fallback, England-only EA / Wales NRW / volumetric `m³/m³` soil strip, `/radar` direct SSR hydration + `<noscript>` ledger, 87% hero-art compression (`4.3 MB → 578.8 KB`), `.kiro/` hook/steering path repairs, Playwright E2E verification, and Vercel production deployment.

## What Kiro surprised us with
Kiro did not just write the code we asked for. During PR 4, `fast-check` property-based testing (Property #4, fuel-poverty shock) tested dropping indoor temperature from `20 °C` to `14 °C` at constant vapour load and returned a concrete counterexample (`rhAt20 = 49.51%`, `Tout = 0 °C`, `expected 56 >= 57`) that proved our spec wrong: clamping `surfaceRhPct` to `100%` *before* subtracting `RH_crit` masked liquid condensation intensity. We had written the clamp as the safe thing to do; the property test showed it was the bug. Computing excess against unclamped `rawSurfaceRhPct` and clamping only the display output fixed the physics across all 120 property runs. That is the moment Kiro stopped being a code generator for us and became the reviewer that catches the mistake we were confident about.

## Measured friction saved
Timed 3 Dec 2026 on the local production build (keyless sandbox, deterministic Fix-It fallback; warm numbers are cache hits):

| Workflow | Steps | API time measured |
|---|---|---|
| Tenant printable evidence pack from a postcode | 4 clicks | Radar load 1.5 s cold, 0.01 s warm |
| Council officer triaged CSV for a 24-home street | 3 clicks | Same radar load; CSV builds client-side in milliseconds |
| Homeowner Fix-It plan inside the £10,000 cap | 3-4 clicks | Autoresearch 0.01 s fallback; with live Groq, a handful of iterations at roughly 1-3 s each |

Measured Fix-It example (solid brick, no insulation, EPC 73/C, 19 C, 62% RH, outdoor 5 C, £10,000 cap): haunt 70 to 8, EPC 73 to 80, spend £6,450, MEES-compliant. Manual baselines are estimates, not measurements: the same evidence pack by hand is an estimated 30+ minutes across four sites (EPC register, postcodes.io/ONS, EA flood service, writing the letter); triaging 24 homes by hand is an estimated 1-2 hours of opening certificates and copying fields; a retrofit plan by hand is an estimated 30+ minutes of supplier research per measure.

## What the Archivist may do (autonomy levels)
| Capability | Level | What it means |
|---|---|---|
| Postcode lookup, weather and EPC fetch | AUTO | Runs on page load and postcode search, no prompt. |
| Voice navigation (open tabs, change view, set warmth) | AUTO | The Archivist acts on a spoken command immediately. |
| Drafting a Fix-It plan | NOTIFY | The plan is built and shown with its fabric-guard report; nothing is applied to a home. |
| Voice-initiated postcode change | NOTIFY | The Archivist says the new postcode aloud and shows it before scanning. |
| Downloading or exporting a plan or evidence pack | APPROVE | Only when the user taps Download or Export. |
| Legal claims, statements that a home has damp | BLOCK | Never stated; the product shows modelled estimates and refers to a human caseworker or surveyor. |
| Applying any retrofit to a home | BLOCK | The product never books work or changes a home; a human decides. |

The same table is shown in the app on the landing page ("What the Archivist may do"), and a test asserts the BLOCK list can never reach the UI (`src/lib/__tests__/autonomy-copy.test.ts`).

## Real Bugs Caught by Testing & Adversarial Review
1. **Condensation Clamping Bug (`fast-check` PBT #4):** Dropping indoor temperature from `20 °C` to `14 °C` at constant vapour load surfaced counterexample `rhAt20 = 49.51%, Tout = 0 °C` where clamping `surfaceRhPct` at `100%` *before* subtracting `RH_crit` masked liquid condensation severity. Scoring against unclamped `rawSurfaceRhPct` resolved it across all 120 runs.
2. **Adversarial Building-Physics & Data-Honesty Audit:** Independent review caught cavity fill offered on solid brick, duplicate loft/glazing recommendations, PIV+MVHR stacking, glazing overwriting wall U-value, draught-proofing reducing RH, absolute-zero risk claims, central-Liverpool postcodes (`L1 1JD`, `L1 8JQ`) returning empty atlases, Awaab deadlines showing outside England, England-only EA queries firing on Cardiff, volumetric `m³/m³` soil shown as `"% Soggy"`, and two `.kiro/` hooks pointing at a non-existent `src/engine/` directory. Every defect was fixed with regression tests in `.kiro/specs/first-place-hardening/`.

## Pre-Existing Code Disclosure (Kiroween Rules)
All application code in this repository was written on 1–2 December 2026, inside the Kiroween Submission Period (30 October – 4 December 2026). The only pre-existing elements are standard open-source frameworks and libraries (Next.js 15, React 19, MapLibre GL, Three.js, Tailwind CSS, fast-check, Vitest, Playwright, ioredis - see `package.json`), the published science the physics engine implements (ISO 13788 + Hukka & Viitanen 1999 `RH_crit` - implemented fresh in TypeScript during the hackathon, no third-party VTT port used), and live public data accessed through the APIs listed above. The first commit (1 December 2026) is a starter kit of docs, `.kiro` steering/specs and crew briefs created for this project inside the Submission Period. No other pre-existing application code, template project, or earlier project was incorporated.
