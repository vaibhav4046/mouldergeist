# Design: First-Place Judge Hardening

## Architecture Changes

1. **Shared Server-Side Radar Service (`src/lib/radar-service.ts`):**
   - Extracts core postcode geocode → Open-Meteo 72h weather → MHCLG domestic EPC lookup → VTT scoring pipeline out of `src/app/api/radar/route.ts` into a pure server module callable from both `/api/radar` and Next.js Server Component `src/app/radar/page.tsx`.
   - Adds progressive fallback: if `country` is England or Wales and exact postcode EPC count is `0`, fetches up to 14 nearby postcodes within `1200 m` via `lookupNearbyPostcodes()`, queries MHCLG EPCs in parallel, deduplicates by UPRN/LMK, scores each home, and attaches `radiusExpansionNote`.
   - Caches resolved payloads under `radar-v2:<postcode>` in the hybrid Redis/LRU cache (`src/lib/cache.ts`).

2. **SSR Hydration + `<noscript>` Ledger (`src/app/radar/page.tsx` + `src/components/MoulderGeistCockpit.tsx`):**
   - `RadarPage` (`async` Server Component) reads `searchParams` (`postcode`, `role`, `skipTour`), awaits `buildRadarData(postcode)` and `fetchUkOpenDataContext(lat, lng, country)` in parallel, and passes `initialRadar` + `initialUkContext` directly into `MoulderGeistCockpit`.
   - `MoulderGeistCockpit` initializes state directly from server props (skipping redundant initial fetch when `initialRadar` matches the URL postcode) and renders a clean `<noscript>` street risk table when JS is disabled.

3. **Physics Eligibility & Monotonic Ratchet (`src/lib/autoresearch.ts` + `src/lib/vtt-engine.ts`):**
   - Adds `isInterventionEligible(intervention, { wallDescription, roofDescription, windowDescription })` checked before LLM proposals and during fallback selection.
   - Removes `newWallUValue` from `double-glazing`, sets `draught-proofing` to `deltaRhPct: +2`, clamps `newUValue = Math.min(currentUValue, candidate.newWallUValue)`, and enforces `decision = deltaHaunt < 0 ? "KEEP" : "DISCARD"`.
   - Adds `reasoning_effort: "none"` to Groq Qwen calls to prevent empty content / wasted reasoning tokens.
   - Adds `VERIFIED` source comments matching `.kiro/steering/science.md` to every numeric constant in `vtt-engine.ts` and `autoresearch.ts`.

4. **Honest UK Ground-Data Strip (`src/lib/uk-open-data.ts` + `src/components/HygrothermalHud.tsx`):**
   - Adds `country` query parameter to `/api/uk-context` and `fetchUkOpenDataContext()`.
   - Skips Environment Agency API outside England (`regionAgency` = `"NRW Wales"` / `"SEPA / Regional"`).
   - Tracks `liveReachable: boolean` and `activeCount: number | null` so timeouts never display `"0 Alerts"`.
   - Replaces pseudo-percentage soil moisture with `soilMoistureM3: number | null` (`m³/m³`) and UK agronomic bands (`Dry < 0.20`, `Moist 0.20–0.43`, `Waterlogged > 0.43`, `Unavailable` when `null`).

5. **Hero Art Compression & Naming Integrity:**
   - Re-encodes all 4 `public/art/*.jpg` plates via `sharp` progressive mozjpeg (`4,288.2 KB → 578.7 KB`, 87% reduction) and adds `loading="lazy" decoding="async"` on below-the-fold plates.
   - Replaces all `"Esri World Imagery Ultra"` references with `"Esri World Imagery"` (`RadarMap.tsx`, `README.md`, `docs/`).
   - Repairs `.kiro/hooks/engine-quality.json`, `.kiro/steering/science.md`, and `.kiro/agents/building-physicist.md` to target `src/lib/` and `src/lib/__tests__`.
