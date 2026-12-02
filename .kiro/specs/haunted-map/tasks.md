# Tasks: haunted map

Seed draft. Let Kiro regenerate, then keep numbering stable.

- [ ] 1. Weather
  - [ ] 1.1 `/api/weather` with validation, rounding, cache, rate limit (Req 1.1–1.2)
  - [ ] 1.2 Demo fixtures for three places and the fallback path (Req 1.3)
  - [ ] 1.3 `SourceLine` with provider attribution (Req 1.4)
- [ ] 2. Map
  - [ ] 2.1 Choose a tile source; record its terms in the README
  - [ ] 2.2 Build `la-damp.json` and `la-boundaries.json` with committed scripts
  - [ ] 2.3 `Map` with dark style, LA layer, legend, text on hover and focus (Req 2.1–2.4)
  - [ ] 2.4 No-WebGL fallback list (Req 2.5)
- [ ] 3. Search
  - [ ] 3.1 `/api/geo` and `SearchBox` with inline errors (Req 3.1–3.3)
- [ ] 4. Home panel
  - [ ] 4.1 `Dewey` SVG with five states and text equivalents (Req 4.1–4.2)
  - [ ] 4.2 `CauseBar`, `Banner`, assumptions display (Req 4.3–4.5)
  - [ ] 4.3 Coverage note outside England and Wales (Req 4.6)
- [ ] 5. What-if
  - [ ] 5.1 `Sliders` wired to the worker; reset (Req 5.1–5.3)
- [ ] 6. Séance (should)
  - [ ] 6.1 Replay with pause and scrub; reduced-motion chart (Req 6)
- [ ] 7. EPC (should)
  - [ ] 7.1 `/api/epc` with address stripping and tests (Req 7.1–7.2)
  - [ ] 7.2 Trait → profile mapping, fallback picker (Req 7.3)
- [ ] 8. End-to-end smoke test on fixtures

## GTA Open-World Roaming

- [x] NPC-1. `lookupNearbyPostcodes` in postcode-client.ts with 30-min TTL cache
- [x] NPC-2. `GET /api/radar/nearby` route with Zod validation, Scotland/NI guard, exclusion filter
- [x] NPC-3. Adjacent postcode enrichment in `/api/radar` (up to 2 adjacent, capped at 24 total)
- [x] NPC-4. `NearbyStreamResponse` type exported from `src/lib/types.ts`
- [x] NPC-5. `src/lib/__tests__/nearby-stream.test.ts` unit tests
- [x] NPC-6. `src/lib/radar-builder.ts` shared jitter + property builder (zero duplication)
- [x] GMP-1. `@vis.gl/react-google-maps` Photorealistic 3D Satellite engine (`GoogleSpooky3DMap.tsx`) with extruded hexagonal `Polygon3D` spires, crown `Marker3D` pins, playable Dewey marker, and `gmp_git_agentskills_v1` attribution
- [x] GMP-2. Dual-engine `Google 3D Sat` / `Kiro 3D Vector` switcher & graceful fallback in `RadarMap.tsx`
- [x] GTA-1. Dual-engine map toggle: Google Photorealistic 3D Satellite + Kiro 3D Vector (`RadarMap.tsx`)
- [x] THREE-1. Pure Three.js Interactive 3D Haunted Street World (`ThreeHauntedCity.tsx`) with textured Victorian brick homes, risk-glowing windows, live condensation mist plumes, `OrbitControls`, fly-to camera, `Explore Next Street` live `/api/radar/nearby` streaming, and 1-click toggle to Geo 3D Map
- [x] VOICE-1. Lip-syncing Dewey AI Concierge (`DeweyDoodle.tsx` + `VoiceConciergeDock.tsx` + `speech-sync.ts` + `/api/voice/assistant` + `/api/voice/transcribe`) and 4-step interactive onboarding (`GuidedTour.tsx`)
- [x] SCALE-1. Hybrid Redis + bounded memory LRU cache (`src/lib/cache.ts`), `docker-compose.yml` Redis, and `k8s/redis.yaml`
