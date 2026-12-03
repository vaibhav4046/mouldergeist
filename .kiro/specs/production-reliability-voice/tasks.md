# Tasks: Production Reliability, Layout Polish & Natural Full-Duplex Voice

- [x] **PRV-1**: Upgrade `src/lib/cache.ts` (true LRU, single-flight `cacheGetOrLoad`, 30s Redis circuit recovery) and add `src/lib/api-guard.ts` (rate limiting, request IDs, standard error helper).
- [x] **PRV-2**: Harden all API routes (`/api/radar`, `/api/radar/nearby`, `/api/uk-context`, `/api/epc/certificate/[certificateNumber]`, `/api/autoresearch`, `/api/voice/assistant`, `/api/voice/transcribe`, `/api/briefing/audio`, `/api/health`) and bound `postcode-client.ts` caches.
- [x] **PRV-3**: Upgrade natural full-duplex voice in `src/lib/duplex-voice.ts`, `src/lib/speech-sync.ts`, `src/lib/voice-intent.ts`, and `/api/voice/assistant/route.ts`.
- [x] **PRV-4**: Redesign `VoiceConciergeDock.tsx` header & expanded controls to eliminate Stop button overlap across all states + fix map alert / chip clearances in `MoulderGeistCockpit.tsx` and compact tab labels in `ExorcismDrawer.tsx`.
- [x] **PRV-5**: Add Vitest unit tests (`98/98` green across 8 suites) and Playwright E2E geometric non-overlap assertions (`5/5` green) for Stop button & expanded Voice Dock.
- [x] **PRV-6**: Merge PR #18 after green GitHub Actions CI, deploy live to Vercel, and probe production.
- [x] **PRV-7**: Upgrade full-duplex voice to multilingual 99+ language auto-detect, adaptive pause tolerance, 1818 Frankenstein companion persona, and close all 5-panel judge audit findings.
