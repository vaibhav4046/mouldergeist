---
inclusion: always
---

# Structure

```
.kiro/
  specs/       7 EARS specs (requirements + design + tasks)
  steering/    product.md, tech.md, structure.md, science.md, design.md, legal-tone.md
  hooks/       engine-quality.json, legal-tone-check.json
  agents/      ghost-director.md, housing-caseworker.md, physics-auditor.md
  settings/    mcp.json (committed kirocrew stdio bridge + Context7/Fetch/Playwright)
src/
  app/
    page.tsx                  1818 cloth-and-vellum landing story page
    radar/page.tsx            SSR + client 3D satellite street atlas
    not-found.tsx, error.tsx  branded gothic recovery pages
    icon.svg                  bespoke copperplate lantern favicon
    api/
      radar/route.ts
      radar/nearby/route.ts
      uk-context/route.ts
      epc/certificate/[certificateNumber]/route.ts
      autoresearch/route.ts
      briefing/audio/route.ts
      voice/assistant/route.ts
      voice/transcribe/route.ts
      health/route.ts
  components/
    LandingPage.tsx, HeroThreeScene.tsx, MoulderGeistCockpit.tsx, RadarMap.tsx,
    GoogleSpooky3DMap.tsx, ExorcismDrawer.tsx, VoiceConciergeDock.tsx,
    HygrothermalHud.tsx, TelemetryHeader.tsx, KpiStrip.tsx, GuidedTour.tsx,
    RegionalBoundaryBanner.tsx, ArchivistPortrait.tsx, FrankensteinArt.tsx,
    SpookyAssets.tsx, MoulderGeistLogo.tsx
  lib/
    vtt-engine.ts, autoresearch.ts, awaab-clock.ts, mees-2030.ts,
    council-triage.ts, uk-grants.ts, uk-open-data.ts, notice-letter.ts,
    radar-service.ts, radar-builder.ts, three-satellite-layer.ts,
    duplex-voice.ts, voice-intent.ts, speech-sync.ts, cache.ts,
    single-flight.ts, api-guard.ts, motion-tokens.ts, types.ts
    connectors/
      postcode-client.ts, epc-client.ts, weather-client.ts
    __tests__/
      physics.pbt.test.ts, autoresearch.test.ts, nearby-stream.test.ts,
      uk-open-data.test.ts, uk-gov-public-data.test.ts,
      voice-and-cache.test.ts, production-reliability.test.ts
tests/
  engine/smoke.test.ts
  e2e/mouldergeist.spec.ts, smoke.spec.ts
kirocrew-mcp/server.py
scripts/repo-guard.mjs, wording-check.mjs
public/art/*.jpg, maplibre-gl-worker.js
```

## Boundaries

- Pure physics and statutory modules (`vtt-engine.ts`, `awaab-clock.ts`, `mees-2030.ts`, `council-triage.ts`, `uk-grants.ts`, `notice-letter.ts`) never import React, Next.js, DOM globals, or `fetch`.
- No database and no user account storage. All upstream secrets live in server-only environment variables.
