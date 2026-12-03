# How Kiro Was Used - MoulderGeist (Kiroween 2026)

## Summary

MoulderGeist was built spec-first using **7 EARS specs** (`mouldergeist`, `mould-engine`, `haunted-map`, `exorcism-pack`, `first-place-hardening`, `uk-gov-public-data`, `production-reliability-voice`), **6 steering files**, **2 agent hooks** (`engine-quality.json`, `repo-guards.json`), **3 custom agent personas**, **`.kiro/settings/mcp.json`** (pointing to committed `kirocrew-mcp/server.py`), **13 `fast-check` property-based tests**, **126 Vitest tests** (`autoresearch.test.ts`, `nearby-stream.test.ts`, `voice-and-cache.test.ts`, `uk-open-data.test.ts`, `uk-gov-public-data.test.ts`, `production-reliability.test.ts`, `perfection-pass.test.ts`, `radar-fallback.test.ts`, `usage.test.ts`, `voice-health.test.ts`, `autonomy-copy.test.ts`, `validation-sweep.test.ts`, `physics.pbt.test.ts`, `tests/engine/smoke.test.ts`), and **7 live Chromium Playwright E2E tests** (`tests/e2e/mouldergeist.spec.ts` + `tests/e2e/smoke.spec.ts` + `tests/e2e/layout-overlap.spec.ts`), all green in GitHub Actions CI. Kiro surfaces used: **Kiro Crew (`v0.14.0`, `KAS 0.66.117`)** across **9 recorded conductor/worker runs** (`chat-2`, `chat-4`+`chat-5`, `chat-6`, `chat-7`, `chat-8`, `chat-9`+`chat-10`, `chat-5-1796218062`, `chat-5-1796220389`+`chat-6-1796220447`, `chat-7-1796221146` - exhausting the monthly Kiro account quota) orchestrated over our committed stdio MCP bridge (`kirocrew` -> `kiro_run_task(mode="conductor")`), paired transparently with **Antigravity** for the 1818 gothic book-atlas UI, unified MapLibre + Three.js satellite rendering, final judge hardening, UK public-data/Council triage expansion, multilingual full-duplex companion voice, and Vercel deployment.

## Kiro Crew + Antigravity (Honest Split)

| Surface | Used for | What was different |
|---------|----------|--------------------|
| **Kiro Crew (`kiro_run_task`)** | `.kiro/steering/{product,tech}.md` & `.kiro/specs/mouldergeist/`; core physics & statutory clocks (`vtt-engine.ts`, `awaab-clock.ts`, `mees-2030.ts`); Karpathy Autoresearch scaffold (`autoresearch.ts`, `/api/autoresearch`); legal-tone audit (`chat-7-1796173224`); nearby postcode streaming (`lookupNearbyPostcodes`, `/api/radar/nearby`, `radar-builder.ts`); Redis/LRU cache (`cache.ts`, `k8s/redis.yaml`); voice backend (`/api/voice/assistant`, `/api/voice/transcribe`); UK open-data scaffold (`uk-open-data.ts`); `fast-check` PBT invariants 1–10; initial civic-impact audit (`chat-7-1796221146`) | Conductor automatically delegated parallel worker sub-agents (`chat-4`→`chat-5`, `chat-9`→`chat-10`, `chat-5`→`chat-6`) and recorded auditable `.jsonl` transcripts (`docs/kiro-proof/kiro-crew-sessions.md`) rather than ad-hoc edits |
| **Antigravity (orchestrator + UI/3D & hardening)** | 1818 Frankenstein book-atlas landing page (`LandingPage.tsx`, `HeroThreeScene.tsx`, copperplate plates); unified MapLibre real-satellite + embedded Three.js `CustomLayerInterface` (`RadarMap.tsx`, `three-satellite-layer.ts`); `GoogleSpooky3DMap.tsx`; full-duplex voice UI (`VoiceConciergeDock.tsx`, `speech-sync.ts`); `GuidedTour.tsx`; final hardening pass (`.kiro/specs/first-place-hardening/`: Fix-It fabric guards, central-Liverpool `radar-service.ts` 1.2 km fallback, England-only EA / Wales NRW / volumetric `m³/m³` soil strip, direct SSR + `<noscript>`, 86.5% hero-art compression, `.kiro/` hook path repair); Playwright E2E verification and Vercel production deploy | Kept `.kiro/` specs/guards synchronized with real-world satellite rendering, verified bounding-box non-overlap in live Chromium, and executed adversarial pre-submission hardening |

## Spec-driven development

- Structure: seven specs in `.kiro/specs/` - `mouldergeist` (end-to-end radar + cockpit), `mould-engine`, `haunted-map`, `exorcism-pack`, `first-place-hardening`, `uk-gov-public-data` (ONS IMD, NHS ICB, outdoor air quality, UK grants, Council triage), and `production-reliability-voice` (caching, rate limits, security headers, multilingual full-duplex companion voice) - each with `requirements.md`, `design.md`, and `tasks.md`.
- Seed drafts in `.kiro/` were refined by Kiro Crew (`chat-2-1796171588`) to ground 2026 UK statutes (Awaab's Law Phase 1 Oct 2025 / Phase 2 30 Nov 2026; 2030 EPC-C £10,000 cap).
- **A place the spec & PBT stopped a real bug:** During PR 4 (`src/lib/__tests__/physics.pbt.test.ts`, Property #4), `fast-check` tested lowering indoor air temperature from `20 °C` to `14 °C` at constant vapour pressure and returned a concrete counterexample (`rhAt20 = 49.51%`, `Tout = 0 °C`, `expected 56 >= 57`). Clamping `surfaceRhPct` to `100%` *before* subtracting `rhCrit` masked liquid condensation intensity; computing excess against `rawSurfaceRhPct` and clamping only the display output fixed the physics across all 120 property runs.

## Steering

- Files in `.kiro/steering/`: `product.md`, `tech.md`, `structure.md`, `science.md`, `legal-tone.md`, `design.md`.
- **The ones that mattered most:** `science.md` and `legal-tone.md`. `science.md` (bound to `src/lib/**`) documents exact `VERIFIED` constants (`Alduchov & Eskridge 1996`, `BS EN ISO 13788:2012`, `BRE SAP 10.2`, `Hukka & Viitanen 1999`, `BS 5250`) and honestly frames the engine as ISO 13788 + a simplified VTT-inspired risk index (not a full multi-month timber differential-equation solver). `legal-tone.md` caught a truncated disclaimer inside the Markdown Evidence Pack download during Kiro Crew's audit (`chat-7-1796173224`), reinforced by automated CI scanning in `scripts/wording-check.mjs` so no banned blame/diagnostic terms (`proves`, `detects`, `diagnoses`, `guaranteed`, `your fault`) ship in UI code.

## Agent hooks

| Hook | Trigger | What it does | Did it earn its keep? |
|------|---------|--------------|-----------------------|
| `engine-quality.json` | `PostFileSave` on `src/lib/(vtt-engine\|autoresearch\|awaab-clock\|mees-2030\|uk-open-data\|uk-grants\|council-triage\|notice-letter\|radar-builder\|radar-service\|duplex-voice\|voice-intent\|cache\|api-guard).ts` | Runs `tsc --noEmit && npm test && node scripts/repo-guard.mjs` + checks constant source citations against `science.md` | Yes - consolidated duplicate save hooks and caught constant/physics drift immediately |
| `repo-guards.json` | `Stop` and `PostFileSave` on `src/{app,components,lib}` | Verifies `.kiro/` is tracked, `LICENSE` exists, no `.env*` secrets are staged (`repo-guard.mjs`), and runs `wording-check.mjs` | Yes - blocked banned wording and prevented accidental secret staging before every PR |

- **What Kiro surprised us with:** the counterexample above is the surprise. We had written the clamp as the safe thing to do, and the property test proved the spec wrong: the clamp was the bug. Kiro stopped being a code generator for us in that moment and became the reviewer that catches the mistake we were confident about. The same property suite now guards the fix, and an independent closed-form sweep (`src/lib/__tests__/validation-sweep.test.ts`, 176 cases across indoor 14-21 °C and RH 40-90%) checks the engine against ISO 13788 with zero deviation; see `docs/validation.md`.

## Autonomy levels (what the Archivist may do)

| Capability | Level |
|---|---|
| Postcode lookup, weather and EPC fetch | AUTO |
| Voice navigation (open tabs, change view, set warmth) | AUTO |
| Drafting a Fix-It plan | NOTIFY (shown with its fabric-guard report; nothing applied) |
| Voice-initiated postcode change | NOTIFY (announced before scanning) |
| Downloading or exporting a plan or evidence pack | APPROVE (only on user tap) |
| Legal claims, statements that a home has damp | BLOCK (modelled estimates only; refer to a human caseworker) |
| Applying any retrofit to a home | BLOCK (the product never books work) |

The same table is shown in the app on the landing page and in `docs/DEVPOST_SUBMISSION.md`. A test (`src/lib/__tests__/autonomy-copy.test.ts`) asserts the panel states all four levels and that the banned wording list (`scripts/banned-wording.mjs`, the same list CI enforces) never reaches the UI.

## Cost accounting

Every paid AI call is logged in memory (`src/lib/usage.ts`) with tokens or characters, and cost is estimated from the providers' published API rates (verified 3 Dec 2026). Totals are live on `GET /api/usage` and summarised in `/api/health` under `usage`.

| Call | Model | Why this model | Cost per 1,000 calls (worked example) |
|---|---|---|---|
| `POST /api/voice/assistant` | Groq `qwen/qwen3.8-27b`, max 180 tokens, temp 0.65, JSON mode | Short spoken replies with a machine-readable action | About $0.72 at ~600 input + ~60 output tokens per call |
| `POST /api/autoresearch` (per candidate iteration) | Groq `qwen/qwen3.8-27b`, max 220 tokens, temp 0.2, JSON mode | One stable proposal per eligible retrofit | About the same per call; a full Fix-It plan runs a handful of iterations |
| `POST /api/voice/transcribe` | Groq `whisper-large-v3-turbo` | Speech-to-text for the voice dock | Counted by calls only; no cost estimated (Whisper rate not verified) |
| `POST /api/briefing/audio` | ElevenLabs `eleven_flash_v2_5`, cache-first by script hash | Low-latency British voice; Flash is half the price of the standard models | A 400-character briefing is about $0.016; 1,000 uncached briefings about $16, $0 from cache |

Rates: Groq `qwen/qwen3.8-27b` $0.80 input / $4.00 output per 1M tokens; ElevenLabs Flash v2.5 $0.04 per 1,000 characters. TTS is capped at 10,000 characters a day per street (about 20 briefings); over the cap the written script is served instead. Totals reset on server restart, and total build-time spend is not measurable retroactively, so it is not claimed.

## Cache posture

Production runs the in-memory LRU cache (600 entries, true LRU promotion, single-flight coalescing, 30-second Redis retry cooldown) because `REDIS_URL` is not set on Vercel. Redis activates automatically when `REDIS_URL` is set; `k8s/redis.yaml` is the self-host path for anyone deploying outside Vercel. `GET /api/health` reports the live backend (`memory` or `redis`). `GET /api/uk-context` carries `Cache-Control: public, s-maxage=300, stale-while-revalidate=600` and `GET /api/radar` carries `s-maxage=120, stale-while-revalidate=300`.

## Property-based testing

- **13 `fast-check` property-based tests** across 3 files (`src/lib/__tests__/physics.pbt.test.ts` x10, `src/lib/__tests__/uk-gov-public-data.test.ts` x2, `tests/engine/smoke.test.ts` x1):
  1. Bounds: `0 <= hauntScore <= 100` and `0 <= vttIndex <= 6` for all valid inputs
  2. Monotonicity: higher wall U-value with outdoor colder than indoor never increases surface temperature
  3. Monotonicity: higher indoor RH never decreases surface RH or haunt score
  4. Fuel-poverty shock: dropping indoor temperature from 20 °C to 14 °C at constant vapour load increases surface RH (found the real clamping bug above)
  5. Deduplication invariant: latest registration date always wins per UPRN regardless of shuffle
  6. Assumed-fabric audit: any field containing "(assumed)" is surfaced by the audit
  7. Awaab's Law 10 working-day deadline strictly skips weekends and England & Wales bank holidays
  8. Regional boundary guard & MEES cap bounds: non-England/Wales returns empty EPC and MEES cap >= 0
  9. `buildRadarProperty` keeps coordinate jitter tightly within the postcode footprint
  10. `assessVttRisk` handles arbitrary hourly-forecast lengths (0-12) and extreme outdoor temperatures (-10 to 25 °C)
  11. `computeImdSummary` clamps deciles strictly to 1..10 across all four UK nations for any positive rank
  12. `escapeCsvCell` neutralises spreadsheet formula injection while preserving valid negative numeric readings
  13. Smoke-test clamp invariant: clamping an integer 0-100 stays within `[0, 100]` (the engine's `rhCritCurvePct` is a linear approximation of the Hukka & Viitanen (1999) curve, not a cubic; see `src/lib/vtt-engine.ts`)

## Custom agents

| Agent | Role | Where used | Effect |
|-------|------|------------|--------|
| `building-physicist.md` | Reviews `src/lib/` hygrothermal & retrofit code against `science.md` | Physics, fabric guards & PBT verification | Prevented unit/clamping mistakes and enforced solid-wall/glazing/draught-proofing physical constraints |
| `housing-caseworker.md` | Reviews resident/landlord/council wording against `legal-tone.md` | UI, statutory clocks & Markdown evidence export audit | Restored full non-diagnostic banner and kept Awaab's Law strictly gated to England |
| `ghost-director.md` | Governs motion budget, accessible state text, and visual discipline | Early mascot prototype → refined 1818 Frankenstein book atlas & Archivist portrait | Enforced reduced-motion respect and data-driven state indicators |

## MCP

- Custom stdio MCP server `kirocrew` committed in `kirocrew-mcp/server.py` and referenced via repo-relative path in `.kiro/settings/mcp.json` (`kiro_run_task`, `kiro_status`, `kiro_models`, `kiro_chat_list`), bridging Antigravity directly into **Kiro Crew (`v0.14.0`)**, plus Playwright MCP/CI (`npm run e2e` in `.github/workflows/ci.yml`) for live Chromium WebGL & layout-overlap verification. Without `kirocrew`, Kiro Crew conductor/worker sessions could not have been orchestrated programmatically with auditable transcripts (`docs/kiro-proof/kiro-crew-sessions.md`).

## What I would do differently

- Verify `.kiro/hooks/` and `.kiro/steering/` file matchers in CI from commit 1 (two early hooks still pointed at `src/engine/` after the code moved into `src/lib/`, caught during our pre-submission adversarial audit and fixed in `first-place-hardening`).
- Build the real satellite 3D atlas and compressed editorial plates from day one rather than spending early iterations on a blocky Three.js prototype and cartoon mascot that had to be replaced in PR #7–#8.
