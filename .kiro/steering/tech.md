---
inclusion: always
---

# Tech

## Stack

- **Next.js 15** App Router (`output: "standalone"`), **TypeScript** strict mode
- **Tailwind CSS** + Motion (`motion/react`) for accessible animations
- **MapLibre GL JS** + Esri Clarity/World Imagery satellite + AWS Terrarium DEM + unified **Three.js** CustomLayer condensation mist
- **Zod** for runtime validation of all API inputs and upstream responses
- **Hybrid Redis + bounded true-LRU in-memory cache** (`src/lib/cache.ts`) with single-flight coalescing (`src/lib/single-flight.ts`) and per-IP rate limiting (`src/lib/api-guard.ts`)

## Testing

- **Vitest** + **fast-check** property-based tests (`npm test`)
- **Playwright Chromium** end-to-end tests (`npm run e2e` after `npm run build`)

## Commands

```
npm run dev      # local server
npm test         # unit + property-based tests
npm run build    # production build
npm run e2e      # Playwright Chromium suite
```

## External Services (server-side only)

| Service | Key | Notes |
|---|---|---|
| Groq (`qwen/qwen3.8-27b` + `whisper-large-v3-turbo`) | `GROQ_API_KEY` | Fix-It ratchet, multilingual Frankenstein companion, 99+ language auto-detect STT |
| ElevenLabs TTS (`eleven_flash_v2_5`) | `ELEVENLABS_API_KEY` | Low-latency 32-language Archivist voice synthesis |
| GOV.UK MHCLG Beta EPC API | `EPC_API_KEY` | Raw Bearer token (code prepends `Bearer `); latest registration deduplication |
| Postcodes.io / ONS Postcode Directory | none | Coordinates, GSS codes, Ward, LSOA, IMD/WIMD/SIMD/NIMDM, NHS ICB |
| Open-Meteo (Forecast + Air Quality) | none | 72h weather, volumetric soil moisture, live PM2.5/NO2/EAQI |
| Environment Agency Flood Monitoring | none | Live England river gauges and alerts |
| National Grid Carbon Intensity API | none | Regional GB clean energy share |

**All API keys are server-side only.** Nothing secret behind `NEXT_PUBLIC_`.

## Server Routes (9 Routes)

- `GET /api/radar` - unified postcode -> Postcodes.io + Open-Meteo + MHCLG EPC + VTT + Awaab + MEES payload
- `GET /api/radar/nearby` - streaming neighbouring England & Wales EPC streets while panning
- `GET /api/uk-context` - EA floods + Open-Meteo soil + Open-Meteo NO2/PM2.5 + National Grid carbon
- `GET /api/epc/certificate/[certificateNumber]` - single EPC certificate deep enrichment
- `POST /api/autoresearch` - Karpathy-style propose -> ISO 13788 verify -> keep/discard £10k retrofit loop
- `POST /api/briefing/audio` - ElevenLabs `eleven_flash_v2_5` nation-aware spoken briefing
- `POST /api/voice/assistant` - multilingual 1818 Frankenstein Archivist companion + typed UI actions
- `POST /api/voice/transcribe` - Groq `whisper-large-v3-turbo` multilingual auto-detect STT
- `GET /api/health` - liveness and cache status probe

## Pure Physics & Statutory Modules (`src/lib/`)

`vtt-engine.ts`, `awaab-clock.ts`, `mees-2030.ts`, `council-triage.ts`, `uk-grants.ts`, `notice-letter.ts`, `duplex-voice.ts`, `voice-intent.ts` are pure, zero-network, zero-DOM deterministic modules.

## Scaling, Security & Deployment

- Multi-stage `Dockerfile` (Next.js standalone + `public/` assets) + `docker-compose.yml` + `k8s/` manifests (Deployment, Service, HPA 2-10 replicas) alongside Vercel production deployment.
- Security headers in `next.config.ts`: `poweredByHeader: false`, CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy: microphone=(self)`.
- Privacy: No database; no user accounts; full Open-Meteo and OGL v3.0 attributions surfaced.
