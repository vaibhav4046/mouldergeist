# How Kiro Was Used — MoulderGeist (Kiroween 2026)

## Summary

MoulderGeist was built spec-first using **4 specs** (`mouldergeist`, `mould-engine`, `haunted-map`, `exorcism-pack`), **6 steering files**, **3 agent hooks**, **3 custom agent personas**, **`.kiro/settings/mcp.json`**, **10 `fast-check` property-based tests**, **70 Vitest unit tests** (`autoresearch.test.ts`, `nearby-stream.test.ts`, `voice-and-cache.test.ts`, `uk-open-data.test.ts`, `smoke.test.ts`), and **5 Playwright E2E tests** (4 scenario tests in `tests/e2e/mouldergeist.spec.ts` + 1 smoke test in `tests/e2e/smoke.spec.ts`) across `.kiro/`, `src/lib/__tests__/`, and `tests/`. Kiro surfaces used: **Kiro Crew (`v0.14.0`, `KAS 0.66.117`)** across **8 conductor/worker sessions** (`chat-2`, `chat-4`+`chat-5`, `chat-6`, `chat-7`, `chat-8`, `chat-9`+`chat-10`, `chat-5-1796218062`, `chat-5-1796220389`+`chat-6-1796220447`, `chat-7-1796221146`) orchestrated live over a custom stdio MCP bridge (`kirocrew` → `kiro_run_task(mode="conductor")`), paired with **Antigravity** as 3D Three.js/WebGL operator and Playwright verifier (disclosed openly for full honesty).

## Kiro IDE, CLI, Web, Crew

| Surface | Used for | What was different |
|---------|----------|--------------------|
| Crew (`kiro_run_task`) | PR 2 `.kiro/` specs & steering, PR 4 physics & statutory clock (`vtt-engine.ts`, `awaab-clock.ts`, `mees-2030.ts`), PR 5 Karpathy Autoresearch ratchet (`autoresearch.ts`, `/api/autoresearch`, 14 tests), PR 9 `legal-tone.md` audit, GTA Nearby Postcode Streaming (`lookupNearbyPostcodes`, `/api/radar/nearby`, `src/lib/radar-builder.ts`, 9 tests), and Google Photorealistic 3D dual-engine wiring (`RadarMap.tsx` + PBTs 9–10) | Conductor automatically delegated parallel worker sub-agents (`chat-4`→`chat-5`, `chat-9`→`chat-10`) and produced auditable `.jsonl` session transcripts (`docs/kiro-proof/kiro-crew-sessions.md`) rather than ad-hoc chat edits |
| Antigravity (paired via MCP) | Photorealistic 3D `GoogleSpooky3DMap` (`@vis.gl/react-google-maps/3d`), Kiro-purple OpenFreeMap Liberty 3D fallback (`maplibre-gl`), GTA WASD/click roam controller & minimap HUD, Pixar-lit 3D SVG assets (`DeweyDoodle`, `ThermalWallCrossSection`, `ExorcismWaveBanner`, `SpookyDistrictToast`), ElevenLabs TTS route, Docker/K8s, Vercel deploy, Playwright visual checks | Antigravity kept `.kiro/` constraints in sync with real-time browser rendering and verified every screenshot pixels-first |

## Spec-driven development

- Structure: four specs in `.kiro/specs/` — `mouldergeist` (end-to-end radar + MCP cockpit), `mould-engine` (VTT + ISO 13788 physics), `haunted-map` (3D geospatial radar + regional boundary honesty), and `exorcism-pack` (Awaab's Law clock, 2030 MEES cap, Evidence Pack) — each with `requirements.md` (EARS notation), `design.md`, and `tasks.md`.
- Seed drafts in `/.kiro` were refined by Kiro Crew (`d42722f`) to ground 2026 England & Wales statutes (Awaab's Law Phase 2 effective 30 Nov 2026; 2030 EPC-C £10,000 cap).
- **A place the spec & PBT stopped a bug:** During PR 4 (`src/lib/__tests__/physics.pbt.test.ts`, Property #4), `fast-check` tested lowering indoor air temperature from `20 °C` to `14 °C` at constant vapour pressure and returned a concrete counterexample (`rhAt20 = 49.51%`, `Tout = 0 °C`, `expected 56 >= 57`). Clamping `surfaceRhPct` to `100%` *before* subtracting `rhCrit` masked liquid condensation intensity; computing excess against `rawSurfaceRhPct` and clamping only the display output fixed the physics across all 120 property runs (`04ee8c7`).

## Steering

- Files in `.kiro/steering/`: `product.md`, `tech.md`, `structure.md`, `science.md`, `legal-tone.md`, `design.md`.
- **The ones that mattered most:** `science.md` and `legal-tone.md`. `science.md` locked in ISO 13788 `f_Rsi` internal corner factor (`0.75`), Magnus vapour pressure calibration, and Ojanen VTT critical humidity curves before implementation. `legal-tone.md` caught a truncated disclaimer inside the Markdown Evidence Pack download during Kiro Crew's PR 9 audit (`chat-7-1796173224`), alongside automated CI scanning in `scripts/wording-check.mjs` so no banned blame/diagnostic terms (`proves`, `detects`, `diagnoses`, `guaranteed`, `100% accurate`, `your fault`) ever appear in UI components.

## Agent hooks

| Hook | Trigger | What it does | Did it earn its keep? |
|------|---------|--------------|-----------------------|
| `engine-quality.json` | `.kiro/hooks/` test quality gate | Validates physics/engine unit + PBT suites | Yes — paired with `npm test` after every physics change |
| `repo-guards.json` | `.kiro/hooks/` repository guard | Verifies `/.kiro` is tracked, `LICENSE` exists, and no `.env*` secrets are staged | Yes — mirrored by `scripts/repo-guard.mjs` before every git commit |
| `verify-physics-and-guard.json` | Save on `src/lib/**/*.ts` | Runs `npx tsc --noEmit && npm test && node scripts/repo-guard.mjs` | Yes — caught type/invariant drift immediately when iterating on `vtt-engine.ts` and `autoresearch.ts` |

## Property-based testing

- Engine invariants enforced via `fast-check` (`src/lib/__tests__/physics.pbt.test.ts`, 10 properties × 100–120 runs each):
  1. Bounds: `0 <= hauntScore <= 100` and `0 <= vttIndex <= 6` for all valid inputs
  2. Monotonicity: higher wall U-value with outdoor colder than indoor never increases surface temperature
  3. Monotonicity: higher indoor RH never decreases surface RH or haunt score
  4. Fuel-poverty shock: dropping indoor temperature from 20 °C to 14 °C at constant vapour load increases surface RH (found the real clamping bug described above)
  5. Deduplication invariant: latest registration date always wins per UPRN regardless of shuffle
  6. Assumed-fabric audit: any field containing "(assumed)" is surfaced by the audit
  7. Awaab's Law 10 working-day deadline strictly skips weekends and England & Wales bank holidays
  8. Regional boundary guard & MEES cap bounds: non-England/Wales returns empty EPC and MEES cap >= 0
  9. `buildRadarProperty` keeps coordinate jitter within 0.003° of the postcode anchor
  10. `assessVttRisk` handles arbitrary hourly-forecast lengths (0–12) and extreme outdoor temperatures (−10 to 20 °C)

## Custom agents

| Agent | Role | Where used | Effect |
|-------|------|------------|--------|
| `building-physicist.md` | Reviews VTT & ISO 13788 changes against `science.md` | Physics & PBT verification | Prevented unit/clamping mistakes in corner surface RH |
| `housing-caseworker.md` | Reviews resident/landlord/council wording against `legal-tone.md` | PR 9 UI & export audit (`chat-7-1796173224`) | Restored full statutory non-diagnostic banner inside downloadable `.md` pack |
| `ghost-director.md` | Governs motion budget, `DeweyDoodle`, and 3D radar presentation | Procedural SVG character + Kiro-purple frosted glass 3D UI | Guided transition from static PNGs to live eye-tracking SVG doodle & 3D spires |

## MCP

- Custom stdio MCP server `kirocrew` (`kiro_run_task`, `kiro_status`, `kiro_models`, `kiro_chat_list`) bridging Antigravity directly into **Kiro Crew (`v0.14.0`)**, plus Playwright MCP/runner for headless Chromium 3D WebGL screenshot auditing. Without `kirocrew`, Kiro Crew conductor/worker runs could not have been orchestrated programmatically as reproducible build stages with saved `.jsonl` transcripts (`docs/kiro-proof/kiro-crew-sessions.md`).

## What I would do differently

- Wire automated Visual + 3D WebGL tile assertions into Playwright from PR 1 so dark basemap inversion bugs (and external CDN rate limits) are caught on day one rather than mid-sprint, and replace static character sprites with cursor-reactive procedural SVG earlier so character expressiveness scales natively with live telemetry.
