---
inclusion: always
---

# Tech

## Stack

- **Next.js 15** App Router, **TypeScript** strict mode
- **Tailwind CSS** for styling
- **MapLibre GL JS** with OpenFreeMap dark tiles (`https://tiles.openfreemap.org/styles/dark`)
- **Zod** for all runtime schema validation (API inputs and EPC/weather response shapes)

## Testing

- **Vitest** for unit tests
- **fast-check** for property-based tests
- **Playwright** for end-to-end tests

## Commands

```
npm run dev      # local server
npm test         # unit + property tests
npm run e2e      # Playwright
npm run build    # production build
```

## External Services (server-side only)

| Service | Key | Notes |
|---|---|---|
| Groq -- ``qwen/qwen3.8-27b`` reasoning | ``GROQ_API_KEY`` | Autoresearch ratchet orchestrator |
| ElevenLabs TTS -- ``eleven_flash_v2_5`` | ``ELEVENLABS_API_KEY`` | Role-tailored voice briefing |
| GOV.UK MHCLG Beta EPC API | ``EPC_API_KEY`` (Bearer token) | Building fabric data, deduplicated by latest ``registrationDate`` per UPRN |
| Postcodes.io | none | Postcode to coordinates / admin district lookup |
| Open-Meteo | none | Live + 72h outdoor weather telemetry |

**All API keys are server-side only.** Nothing secret behind ``NEXT_PUBLIC_``.

## Server Routes

Routes exist only to hide keys, orchestrate live reasoning, and cache upstream calls:

- ``/api/radar`` -- unified postcode → Postcodes.io + Open-Meteo + MHCLG EPC + VTT + Awaab + MEES 2030 payload
- ``/api/epc/certificate/[certificateNumber]`` -- single certificate deep inspection
- ``/api/autoresearch`` -- Groq ``qwen/qwen3.8-27b`` Karpathy autoresearch ratchet loop
- ``/api/briefing/audio`` -- ElevenLabs ``eleven_flash_v2_5`` persona voice briefing
- ``/api/health`` -- liveness probe

## Scaling & Deployment

- Multi-stage ``Dockerfile`` (Next.js standalone) + ``docker-compose.yml``
- Kubernetes manifests in ``k8s/`` (Deployment, ClusterIP Service, HPA 2–10 replicas)
- Pure deterministic modules in ``src/lib/`` (``vtt-engine.ts``, ``awaab-clock.ts``, ``mees-2030.ts``) are zero-network and client-safe.

## Autoresearch (``/api/autoresearch``)

Runs a ``karpathy/autoresearch``-style propose -> evaluate -> keep/discard ratchet loop:
1. Groq ``qwen/qwen3-32b`` proposes an intervention.
2. The deterministic VTT engine in ``src/lib/vtt-engine.ts`` evaluates it against live building + weather evidence.
3. The ratchet keeps improvements and discards regressions.

``src/lib/`` pure modules stay strictly zero-network and deterministic.

## Pure Physics / Compliance Modules (``src/lib/``)

| File | Responsibility |
|---|---|
| ``vtt-engine.ts`` | Deterministic VTT mould index + ISO 13788 corner surface temperature |
| ``awaab-clock.ts`` | Awaab's Law Phase 2 working-day statutory clock |
| ``mees-2030.ts`` | 2030 EPC-C MEES PS10,000 cap calculator |

**Zero-network, zero-DOM, zero system clock.** Inputs in, numbers out. These modules never import anything outside ``src/lib/``.

## Production Scaling

- **Dockerfile** -- Next.js standalone build
- **``k8s/``** manifests -- Deployment, ClusterIP Service, HPA
- Supports multi-user horizontal scaling alongside Vercel deployment.

## Privacy

No database. No address or postcode is stored. Every data panel renders a ``<SourceLine>`` with provider and licence text.

## Accessibility

Keyboard navigable, visible focus indicators, ``prefers-reduced-motion`` respected, AA contrast, text equivalent for every ghost state.

## Dependencies

Prefer the platform. Add a dependency only if it removes more risk than it adds. No paid services without the owner's say-so.
