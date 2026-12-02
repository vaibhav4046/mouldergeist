# MoulderGeist — Task Checklist

- [x] PR 1 — Project scaffold: Next.js 15 App Router, TypeScript strict, Tailwind, Zod, Vitest, fast-check, Playwright, Dockerfile, k8s manifests
- [x] PR 2 — Pure physics modules: `src/lib/vtt-engine.ts`, `src/lib/awaab-clock.ts`, `src/lib/mees-2030.ts` with full unit + PBT suites (8 invariants)
- [x] PR 3 — Data clients: `src/data/geo.ts` (Postcodes.io), `src/data/epc.ts` (MHCLG EPC search + certificate, UPRN deduplication), `src/data/weather.ts` (Open-Meteo 72h)
- [x] PR 4 — `/api/radar` route: unified orchestration, Zod-validated response, Regional Boundary Honesty flag, Assumed Fabric confidence score
- [x] PR 5 — `/api/autoresearch` route: Groq `qwen/qwen3.8-27b` Karpathy ratchet × 5 iterations with KEEP/DISCARD ledger
- [x] PR 6 — `/api/briefing/audio` route: ElevenLabs `eleven_flash_v2_5` persona script proxy + Web Speech API fallback
- [x] PR 7 — UI components: Map (MapLibre GL JS dark tiles), Dewey (3 states), CauseBar, Sliders, Seance, Banner, SourceLine; engine.worker.ts for real-time slider recalculation
- [x] PR 8 — Accessibility, `prefers-reduced-motion`, AA contrast, keyboard navigation, Regional Boundary Honesty Banner wiring, Assumed Fabric badge wiring
- [x] PR 9 — End-to-end Playwright suite, CI pipeline, production build verification, k8s HPA smoke test
- [x] PR 10 — GTA Open-World Roam + Pixar-lit 3D motion-graphics assets (`DeweyDoodle`, `SpookyAssets`) + Google Maps Photorealistic 3D Satellite dual-engine mode (`GoogleSpooky3DMap`) + 10 `fast-check` PBT invariants
- [x] PR 10 -- Google Photorealistic 3D Satellite dual-engine support in `RadarMap.tsx`; 10 PBT invariants in `physics.pbt.test.ts`
- [x] PR 11 — Ultra-frictionless UX & scale: Kiroween 3D Landing Page (`/` + `HeroThreeScene.tsx`), Three.js Haunted Victorian 3D Street World (`/radar` + `ThreeHauntedCity.tsx`), Lip-syncing Dewey Voice Concierge (`VoiceConciergeDock.tsx` + `speech-sync.ts` + Whisper STT + Groq Qwen Intent + ElevenLabs TTS), 4-step Guided Tour (`GuidedTour.tsx`), and Redis + Docker + K8s caching (`src/lib/cache.ts`, `k8s/redis.yaml`)
- [x] PR 12 — Mary Shelley 1818 Bookish Gothic Redesign & UK Open-Data Atlas: Kiro Crew `chat-5-1796220389` / `chat-6-1796220447` (`src/lib/uk-open-data.ts` + `/api/uk-context` + `uk-open-data.test.ts` integrating Environment Agency flood/river stations, Open-Meteo soil wetness, National Grid clean energy), bespoke `MoulderGeistLogo` + `FrankensteinArt` woodcuts, `@phosphor-icons/react`, Fontshare Satoshi + Fraunces typography, GPU-instanced outer gothic streets & 80 carved pumpkins in `ThreeHauntedCity.tsx`, global `stopAllSpeech()` + `isLikelySelfEcho()` voice guard, Scottish register links on `RegionalBoundaryBanner`, and 5-Judge Panel Audit (`docs/kiro-proof/judge-panel-audit.md`)
