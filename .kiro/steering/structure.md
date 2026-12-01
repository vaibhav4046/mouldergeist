---
inclusion: always
---

# Structure

```
.kiro/           steering, specs, hooks, agents (committed, never ignored)
crew/            Kiro Crew bot briefs and reviewer personas
docs/            strategy, evidence, design system, plans
public/data/     la-damp.json, la-boundaries.json, demo weather fixtures
src/
  engine/        psychro.ts  indoor.ts  vtt.ts  attribution.ts  index.ts
  data/          clients for geo, epc, weather
  app/           routes and pages
  components/    Map, Dewey, CauseBar, Sliders, Seance, Banner, SourceLine
  workers/       engine.worker.ts
tests/
  engine/        *.test.ts and *.property.test.ts
  e2e/           *.spec.ts
  fixtures/      reference inputs and outputs
video/           HyperFrames project and audio
```

## Naming

- Files: kebab-case. Components: PascalCase. Functions: camelCase.
- Units in names: `tempC`, `rhPct`, `vpPa`, `hours`.
- One exported function per physical idea, each with a doc comment naming its source.
