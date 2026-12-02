# Tasks: UK Government Public Data, Air Quality & Council Triage

- [x] **UGP-1**: Update `.kiro/steering/science.md` and `.kiro/hooks/engine-quality.json` with verified IMD denominators, WHO 2021 air-quality thresholds, and new engine file matchers.
- [x] **UGP-2**: Extend `src/lib/types.ts`, `src/lib/connectors/postcode-client.ts`, and `src/lib/uk-open-data.ts` with ONS administrative/IMD/NHS ICB fields and live Open-Meteo outdoor air quality (`PM2.5`, `NO2`, EAQI).
- [x] **UGP-3**: Implement `src/lib/uk-grants.ts` (indicative England/Wales/Scotland retrofit grant matching) and `src/lib/council-triage.ts` (street priority ranking + CSV injection-safe statutory export).
- [x] **UGP-4**: Add comprehensive Vitest unit + `fast-check` property-based tests covering IMD deciles, air quality failure honesty, nation-gated grants, CSV escaping/formula safety, and triage ordering (`92/92` Vitest green).
- [x] **UGP-5**: Wire ONS/IMD/NHS ICB, Air Quality, UK Grants, Wales/Scotland statutory accuracy fix, Fix-It reset bug fix, and Council Street Triage tab + CSV download into UI (`MoulderGeistCockpit.tsx`, `ExorcismDrawer.tsx`, `HygrothermalHud.tsx`, `LandingPage.tsx`, `src/app/radar/page.tsx`).
- [x] **UGP-6**: Add Playwright E2E assertions for Council Triage + CSV export, Wales statutory honesty (`CF24 4AJ`), and IMD/AQ HUD (`5/5` Playwright green locally); ship PR #17 and verify CI + Vercel live sub-2s cold TTFB.
- [ ] **UGP-7**: Record smooth full-walkthrough 1080p live demo video from `https://mouldergeist.vercel.app` with ElevenLabs Archivist narration covering problem discovery, solution, all 3 user workflows, UK government value, and live Kiro engineering proof.
