# Contributing to MoulderGeist

MoulderGeist is a Kiroween 2026 hackathon entry, built in public under the
MIT licence. Contributions are welcome, and the physics honesty rules below
are non-negotiable: this tool estimates mould risk for real homes, so a
wrong number is worse than a missing feature.

## Ground rules

- **Never fabricate data.** A missing value renders as unavailable, never
  as zero. A failed upstream API renders as offline, never as "0 alerts".
- **Never claim a diagnosis.** The product shows modelled estimates, not
  inspections. The banned-wording list in `scripts/banned-wording.mjs`
  (enforced by `node scripts/wording-check.mjs` in CI) blocks diagnostic
  and blame terms from UI copy.
- **Cite every constant.** Physics and law constants carry a `// source:`
  comment naming the standard and the verification status, per
  `.kiro/steering/science.md`.
- **Tests for every fix.** Run `npm test`, `npx tsc --noEmit`,
  `node scripts/repo-guard.mjs`, `node scripts/wording-check.mjs`, and
  `npm run build` before opening a PR. E2E: `npm run e2e`.

## Good first issues

- **Add a new nation grant source.** The grant signposting in
  `src/lib/uk-grants.ts` is nation-gated (England / Wales / Scotland).
  Add a real scheme with its official eligibility text, its source URL,
  and a test asserting it only appears for its nation.
- **Add a new fabric guard.** The Fix-It planner in `src/lib/autoresearch.ts`
  discards measures that worsen damp (for example cavity fill on solid
  brick). Add a guard for a real physical constraint, with a regression
  test proving a measure that breaks it is discarded.
- **Add a new assumed-fabric audit rule.** The EPC audit in
  `src/lib/radar-service.ts` flags `(assumed)` fabric fields. Extend it
  to a new EPC field, with a test proving the field is surfaced in the
  audit badge and the per-home confidence label.
- **Add a worked example to the learner guide.** Pick a real wall type and
  indoor condition, run `assessVttRisk`, and add the verified numbers to
  `docs/engine-learner-guide.md` with the inputs stated.

## How to run it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # Vitest suite
npm run e2e        # Playwright end-to-end (Chromium)
npm run build      # production build
```

Copy `.env.example` to `.env.local` for the optional keys (`EPC_API_KEY`
for live MHCLG EPC data, `GROQ_API_KEY` for the voice assistant and Fix-It
planner, `ELEVENLABS_API_KEY` for spoken briefings, `REDIS_URL` for the
shared cache). Without keys the app runs on cached snapshots and
deterministic fallbacks, clearly labelled.
