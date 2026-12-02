# Tasks: First-Place Judge Hardening

- [x] FPH-1. Fix Fix-It retrofit physics (`isInterventionEligible`, glazing U-value guard, draught-proofing `+2% RH`, strict `deltaHaunt < 0` KEEP rule, `reasoning_effort: "none"`, `VERIFIED` constant citations) and add regression unit tests (`src/lib/__tests__/autoresearch.test.ts`).
- [x] FPH-2. Extract shared `src/lib/radar-service.ts` with 1.2 km nearby residential EPC fallback for commercial/central England & Wales postcodes (`L1 1JD`, `L1 8JQ`, `L3 5TR`) while preserving strict zero-EPC boundary honesty for Scotland/NI.
- [x] FPH-3. Fix UK ground-data strip (`src/lib/uk-open-data.ts`, `/api/uk-context`, `HygrothermalHud.tsx`): England-only EA queries (`NRW Wales` / `SEPA` outside England), `EA Offline` on failure, volumetric `m³/m³` soil moisture thresholds, and unit tests.
- [x] FPH-4. Compress `public/art/*.jpg` by 87% (`4.3 MB → 578.7 KB`), hydrate `/radar` via Next.js Server Component SSR with `<noscript>` ledger, and add progressive GET form + lazy image loading on `/`.
- [x] FPH-5. Remove invented `"Esri World Imagery Ultra"` and overstated `"pure Finnish VTT"` naming across code and docs.
- [x] FPH-6. Repair `.kiro/hooks/engine-quality.json`, `.kiro/steering/science.md`, and `.kiro/agents/building-physicist.md` to match real `src/lib/` paths and rewrite `README.md`, `docs/DEVPOST_SUBMISSION.md`, `docs/DEMO_SCRIPT.md`, and `docs/kiro-proof/judge-panel-audit.md` with honest attribution and the 10 named Kiroween 2026 judges.
- [x] FPH-7. Verify locally (`tsc`, `guard`, `vitest`, `next build`, `playwright e2e`, raw SSR curl) and verify live production after PR merge and Vercel deploy.
