# Devpost Submission Draft — MoulderGeist (Kiroween 2026)

**Category:** Frankenstein *(Target Bonus: Best Student Project — Frankenstein, Best Demo)*

---

## Inspiration
Every winter, tenants across Britain who report black mould hear the same dismissive line: *"It's your lifestyle — open a window."* Meanwhile, cold snaps and energy affordability force households to turn heating down below 18 °C, driving cold-corner condensation on uninsulated solid-brick Victorian walls. With **Awaab's Law Phase 2** (in force 30 November 2026 for England social housing) and the **1 October 2030 EPC-C MEES** deadline approaching, renters, landlords, and councils need transparent building physics — not blame.

## What It Does
- **Kiroween 3D Landing Page (`/`) & Guided 4-Step Onboarding:** Introduces renters, landlords, and councils in plain English with an atmospheric Three.js gothic roofline (`HeroThreeScene`), an instant UK postcode launcher (`→ /radar`), 3 persona entry cards, interactive cold-snap preview controls, and a **`Hear Dewey Explain`** lip-synced audio introduction.
- **Three.js Hyper-Realistic 3D UK Street World + Geo 3D Map Toggle (`/radar`):** Explore textured Victorian brick terraces, pitched slate roofs, chimney pots, glowing risk-coded sash windows, animated condensation mist plumes, wet road reflections, and floating Dewey in pure Three.js (`ThreeHauntedCity`). Stream adjacent streets live via `Explore Next Street` (`/api/radar/nearby`) or toggle in one click to geospatial **Geo 3D Map** (`MapLibre` / `Google Maps Photorealistic 3D`).
- **Lip-Syncing Voice Concierge (`Whisper STT + Groq Qwen 3.8 + ElevenLabs TTS`):** Speak or type plain commands like *"Check Manchester M14 6PR"*, *"Drop heating to 14°C"*, or *"Run Fix-It Plan"*. Audio is transcribed via Groq `whisper-large-v3-turbo`, parsed into validated UI actions by `qwen/qwen3.8-27b`, and spoken back by Dewey (`DeweyDoodle`) with real-time Web Audio RMS lip-sync.
- **Zero-Jargon Plain-English Simulator (<5 ms):** Dragging the indoor warmth slider down from `19 °C` to `14 °C` recalculates VTT Mould Index (`0–6`), ISO 13788 corner surface temperature, the **3D Corner Thermal Bridge Cutaway** (`ThermalWallCrossSection`), and every 3D house condensation plume instantaneously client-side.
- **£10k Fix-It Planner (`Karpathy Autoresearch + Groq qwen/qwen3.8-27b`):** Runs 5 rapid `Propose → Deterministic VTT Evaluate → KEEP/DISCARD` iterations within the £10,000 MEES cap, refusing any LLM-invented numbers.
- **Awaab's Law Phase 2 Working-Day Clock & Evidence Pack:** Computes exact England & Wales working-day deadlines (skipping 2026/2027 bank holidays) and exports a printable A4 / Markdown evidence pack.
- **Production Scalability & Radical Data Honesty:** Hybrid Redis (`ioredis`) + bounded LRU cache across Docker Compose and Kubernetes HPA manifests; Scotland/NI postcodes trigger a Regional Boundary Honesty Notice with zero fabricated EPCs; `(assumed)` EPC fabric fields are explicitly badged.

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
To keep our Kiro usage genuine and auditable, we built a stdio MCP bridge (`kirocrew`) connecting Antigravity directly to **Kiro Crew (`v0.14.0`, `KAS 0.66.117`)** across 7 conductor/worker runs alongside `.kiro/specs/`, `.kiro/steering/`, `.kiro/hooks/`, `.kiro/agents/`, and `.kiro/settings/mcp.json`:
- **Kiro Crew Conductor (`chat-2-1796171588`)** authored `.kiro/steering/{product,tech}.md` and the EARS specs in `.kiro/specs/mouldergeist/`.
- **Kiro Crew Conductor + Worker (`chat-4-1796172383` → `chat-5-1796172463`)** built `vtt-engine.ts`, `awaab-clock.ts`, and `mees-2030.ts`.
- **Kiro Crew Conductor (`chat-6-1796172678`)** built `autoresearch.ts`, `/api/autoresearch`, and 14 passing unit tests.
- **Kiro Crew Conductor (`chat-7-1796173224`)** audited our React components against `.kiro/steering/legal-tone.md`, caught a truncated disclaimer in the Markdown export, and patched it.
- **Kiro Crew Conductor (`chat-8-1796175337`)** built `lookupNearbyPostcodes`, `/api/radar/nearby`, `src/lib/radar-builder.ts`, and 9 nearby-stream unit tests.
- **Kiro Crew Conductor + Worker (`chat-9-1796177022` → `chat-10-1796177167`)** wired the `GoogleSpooky3DMap` dual-engine switcher into `RadarMap.tsx` and expanded `physics.pbt.test.ts` to 10 `fast-check` invariants.
- **Kiro Crew Conductor (`chat-5-1796218062`)** engineered `src/lib/cache.ts` (Redis + LRU fallback), `docker-compose.yml` Redis, `k8s/redis.yaml`, `/api/voice/assistant`, `/api/voice/transcribe` (Whisper STT), and 25 unit tests.
- **Antigravity** implemented the Kiroween Three.js landing page (`HeroThreeScene`, `LandingPage`), pure Three.js interactive 3D Victorian street world (`ThreeHauntedCity`), Web Audio lip-sync (`speech-sync.ts`, `DeweyDoodle`, `VoiceConciergeDock`), 4-step `GuidedTour`, dual Geo 3D engine (`GoogleSpooky3DMap`, `MapLibre`), Vercel deployment, and Playwright E2E visual verification.

## Real Bug Caught by Property-Based Testing
Our `fast-check` PBT suite (`src/lib/__tests__/physics.pbt.test.ts`, Property #4) tested dropping indoor temperature from `20 °C` to `14 °C` at constant vapour load and surfaced a real counterexample (`rhAt20 = 49.51%`, `Tout = 0 °C`, `expected 56 >= 57`). Clamping `surfaceRhPct` at `100%` *before* subtracting the cold-temperature `rhCrit` curve masked liquid condensation severity. Computing excess against `rawSurfaceRhPct` while clamping only the display value resolved the bug across all 120 property runs.

## Accomplishments & Verification
- **70 Vitest + `fast-check` tests** (including 10 property invariants × 100–120 runs each, 31 voice/duplex/cache tests, 14 autoresearch tests, 9 nearby-stream tests, and 4 UK open-data tests) passing
- **4 Playwright live E2E & visual proof tests** passing against production build with real MHCLG EPC, Environment Agency flood gauges, Open-Meteo weather/soil, National Grid carbon intensity, and Groq `qwen/qwen3.8-27b` responses
- **Production-ready Docker standalone + Redis + Kubernetes HPA (2–10 replicas)** manifests validated
