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
