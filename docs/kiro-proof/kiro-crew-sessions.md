# Kiro Crew Proof & Audit Log - MoulderGeist (Kiroween 2026)

MoulderGeist was engineered using a verified dual-agent architecture: **Antigravity** (main architect, data connectors, UI/UX, Playwright QA) orchestrating **Kiro Crew (`v0.14.0`, `KAS 0.66.117`)** directly over a custom stdio MCP bridge (`kirocrew-mcp/server.py` → `kiro_run_task(mode="conductor")`).

All session transcripts below are recorded by Kiro Crew's local gateway (`~/.kiro/crew/sessions/`) and remain available in Kiro Crew Desktop for live video verification.

---

## 1. Verified Kiro Crew Conductor & Worker Sessions

| Session Slot | Role / Phase | Created (UTC) | Tool Calls | Credits | Wall Time | Verified Output |
|---|---|---|---|---|---|---|
| `chat-2-1796171588` | **PR 2:** Steering & EARS Specs | `2026-12-02T00:33Z` | 39+ | N/A | - | Rewrote `.kiro/steering/product.md`, `.kiro/steering/tech.md`, and `.kiro/specs/mouldergeist/{requirements,design,tasks}.md` |
| `chat-4-1796172383` + worker `chat-5-1796172463` | **PR 4:** Deterministic Physics & Statutory Clock | `2026-12-02T00:46:23Z` | 14 + 14 (28 total) | `3.6118` | `152.7s` | Conductor spawned a live Kiro Crew worker (`chat-5-1796172463`) to implement `src/lib/vtt-engine.ts`, `src/lib/awaab-clock.ts`, and `src/lib/mees-2030.ts` |
| `chat-6-1796172678` | **PR 5:** Karpathy Autoresearch Ratchet | `2026-12-02T00:51:18Z` | 23 | `3.5732` | `126.9s` | Implemented `src/lib/autoresearch.ts`, `src/app/api/autoresearch/route.ts`, and `src/lib/__tests__/autoresearch.test.ts` (14 unit tests passing) |
| `chat-7-1796173224` | **PR 9:** Legal-Tone & Product Audit | `2026-12-02T01:00:25Z` | 25 | `2.7308` | `73.9s` | Audited `ExorcismDrawer.tsx`, `RegionalBoundaryBanner.tsx`, `MoulderGeistCockpit.tsx`; caught and fixed truncated evidence-pack disclaimer banner; ticked `.kiro/specs/mouldergeist/tasks.md` |
| `chat-8-1796175337` | **GTA Stream:** Nearby Postcode Roam API & Specs | `2026-12-02T01:35:37Z` | N/A | - | `195s` | Implemented `lookupNearbyPostcodes`, `src/lib/radar-builder.ts`, `/api/radar/nearby`, adjacent-block enrichment in `/api/radar`, `.kiro/specs/haunted-map/` updates, and 9 unit tests in `src/lib/__tests__/nearby-stream.test.ts` |
| `chat-9-1796177022` + worker `chat-10-1796177167` | **Google 3D & PBT:** Dual-Engine Satellite Switcher & 10 PBTs | `2026-12-02T02:03:42Z` | N/A | - | `195s` | Wired `GoogleSpooky3DMap` dual-engine toggle (`map-engine-toggle`) into `RadarMap.tsx`, added Properties 9–10 in `physics.pbt.test.ts`, paired with `.kiro/settings/mcp.json` |
| `chat-5-1796218062` | **PR 11:** Redis Cache, K8s Scaling, Whisper STT & Voice AI | `2026-12-02T13:15Z` | N/A | - | N/A | Built `src/lib/cache.ts` (`ioredis` + 500-entry LRU fallback), updated `/api/health`, `docker-compose.yml` + `k8s/redis.yaml`, `/api/voice/assistant` (`qwen/qwen3.8-27b` intent router), `/api/voice/transcribe` (Groq Whisper STT), `/api/briefing/audio` (`customScript`), and `src/lib/__tests__/voice-and-cache.test.ts` (25 tests passing) |
| `chat-5-1796220389` + worker `chat-6-1796220447` | **PR 12:** Expanded UK Open-Data Connector & API | `2026-12-02T14:06Z` | N/A | - | `180s` | Built `src/lib/uk-open-data.ts` (Environment Agency flood & river monitoring + Open-Meteo soil/rain/wind + National Grid regional carbon intensity), `src/app/api/uk-context/route.ts`, and 4 unit tests in `src/lib/__tests__/uk-open-data.test.ts` |
| `chat-7-1796221146` | **Judge Audit (`claude-sonnet-4.5`):** Civic Impact Review | `2026-12-02T14:19Z` | N/A | - | `240s` | Audited landing story, universal 5-year-old clarity, live UK public APIs & Scotland honesty; authored Judge 1 (`18.4/20`) in `docs/kiro-proof/judge-panel-audit.md` and flagged Scottish EPC/SEPA referral links |

---

## 2. Real Bugs Caught by Property-Based Testing & Kiro Audit

### Bug #1 - Surface Condensation Clamping Anomaly (Caught by `fast-check` PBT #4)
- **Property Tested (`src/lib/__tests__/physics.pbt.test.ts`):** Dropping indoor temperature from `20°C` to `14°C` at constant indoor vapour pressure (simulating heating turned off due to fuel poverty) must never decrease surface condensation risk or `hauntScore`.
- **Counterexample Found by `fast-check`:** `rhAt20 = 49.51387042778607%`, `outdoorTempC = 0°C` (`seed: 1291554879`, shrunk 26 times) → `expected 56 >= 57`.
- **Root Cause:** `assessVttRisk()` clamped `surfaceRhPct` to `100%` *before* subtracting `rhCritCurvePct(Tsi)`. Because `rhCrit` rises as `Tsi` drops from `9.5°C` (`90.5%`) to `6.65°C` (`93.35%`), clamping `surfaceRhPct` at `100%` made the excess `100 - 93.35 = 6.65` slightly smaller than `97.6 - 90.5 = 7.1`, even though liquid condensation (`118.4%` saturation ratio) had already formed on the colder corner.
- **Fix Applied (`src/lib/vtt-engine.ts`):** Retained `rawSurfaceRhPct` for VTT excess computation while clamping displayed `surfaceRhPct` to `[0, 100]`. Re-ran all 120 property iterations → green.

### Bug #2 - Truncated Legal Disclaimer in Markdown Evidence Export (Caught by Kiro Crew Audit `chat-7-1796173224`)
- **Finding:** Kiro Crew audited `src/components/ExorcismDrawer.tsx` against `.kiro/steering/legal-tone.md` and found the downloadable `.md` Evidence Pack omitted the final sentence (`"For help, contact Shelter, Citizens Advice or your council's environmental health team."`).
- **Fix Applied:** Kiro Crew patched line 186 of `ExorcismDrawer.tsx` directly and updated `.kiro/specs/mouldergeist/tasks.md`.

---

## 3. Tracked `.kiro/` Artifacts in Repo
- `.kiro/steering/`: `product.md`, `tech.md`, `science.md` (bound to `src/lib/**`), `design.md`, `legal-tone.md`, `structure.md`
- `.kiro/specs/`: `mouldergeist`, `mould-engine`, `haunted-map`, `exorcism-pack`, `first-place-hardening`, `uk-gov-public-data`, `production-reliability-voice` (each with `requirements.md`, `design.md`, `tasks.md`)
- `.kiro/hooks/`: `engine-quality.json` (bound to `src/lib/`), `repo-guards.json`
- `.kiro/agents/`: `building-physicist.md`, `ghost-director.md`, `housing-caseworker.md`
- `.kiro/settings/`: `mcp.json`
