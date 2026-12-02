# Requirements: First-Place Judge Hardening (Kiroween 2026)

## Context

An independent five-criterion Devpost review on 2 Dec 2026 scored MoulderGeist at `27/50` and identified six concrete failure modes that would lose points or risk disqualification with the 10 published Kiroween 2026 judges. This spec captures the exact engineering requirements to close every product, physics, data-honesty, performance, and `.kiro/` artefact gap prior to demo video production.

## EARS Requirements

### REQ-FPH-1: Physically Sound Fix-It Retrofit Guardrails (`src/lib/autoresearch.ts`)
1. **WHEN** a property's EPC `wallDescription` indicates a solid brick, stone, timber-frame, or already-filled cavity wall, **THE SYSTEM SHALL** exclude `cavity-wall-insulation` from the eligible retrofit catalog.
2. **WHEN** a property's EPC `roofDescription` indicates `≥ 250 mm` loft insulation or `"another dwelling above"`, **THE SYSTEM SHALL** exclude `loft-insulation-270mm` from the eligible retrofit catalog.
3. **WHEN** a property's EPC `windowDescription` indicates `"fully double glazed"` or `"triple glazed"`, **THE SYSTEM SHALL** exclude `double-glazing` from the eligible retrofit catalog.
4. **THE SYSTEM SHALL** never degrade a property's wall U-value during any retrofit (`newUValue = Math.min(currentUValue, candidateUValue)`), and `double-glazing` **SHALL NOT** overwrite wall U-value.
5. **THE SYSTEM SHALL** model `draught-proofing` as slightly raising indoor humidity (`deltaRhPct >= 0`, reflecting reduced background air-change infiltration per BS 5250) alongside its heat-retention gain.
6. **WHEN** any candidate retrofit produces `deltaHaunt >= 0` (no reduction or increased mould risk), **THE SYSTEM SHALL** classify that iteration as `DISCARD` and never retain it in `keptInterventions`.

### REQ-FPH-2: Central-City & Commercial Postcode Nearby Residential Fallback (`src/lib/radar-service.ts`)
1. **WHEN** a user searches an England & Wales postcode (such as Liverpool city centre `L1 1JD`, `L1 8JQ`, or `L3 5TR`) whose exact postcode returns `0` domestic EPC certificates, **THE SYSTEM SHALL** progressively search nearby England & Wales postcodes within `1.2 km` (up to `14` nearby postcodes) and return real deduplicated residential EPC certificates.
2. **WHEN** nearby expansion supplies properties for a postcode, **THE SYSTEM SHALL** include a transparent `radiusExpansionNote` explaining the exact number of nearby residential homes loaded and the search radius.
3. **WHEN** a postcode is located in Scotland or Northern Ireland (e.g., `EH1 1YZ`), **THE SYSTEM SHALL** return `0` EPC certificates with `epcDataSource: "outside-england-wales"` and never invoke nearby expansion or fabricate records.

### REQ-FPH-3: Honest UK Ground-Data Strip (`src/lib/uk-open-data.ts`, `src/components/HygrothermalHud.tsx`)
1. **THE SYSTEM SHALL** query the Environment Agency Flood Monitoring API **only** when the resolved postcode lies in England; Wales postcodes **SHALL** display `"NRW Wales"` (Natural Resources Wales) and Scotland postcodes **SHALL** display `"Regional"` (SEPA) without querying the England-only endpoint.
2. **WHEN** the Environment Agency API times out or fails, **THE SYSTEM SHALL** return `liveReachable: false`, `activeCount: null`, and render `"EA Offline"` rather than `"0 Alerts"`.
3. **THE SYSTEM SHALL** report Open-Meteo `soil_moisture_0_to_1cm` in its true physical unit (`m³/m³` volumetric water content) with honest UK topsoil thresholds (`< 0.20` Dry, `0.20–0.43` Moist, `> 0.43` Waterlogged) and `"Unavailable"` when offline (never `"0% Dry"` or `"38% Soggy"`).

### REQ-FPH-4: SSR Hydration, No-JS Progressive Fallback & Hero Asset Budget (`src/app/radar/page.tsx`, `src/components/LandingPage.tsx`, `public/art/`)
1. **WHEN** `/radar` is requested over raw HTTP without executing client JavaScript, **THE SYSTEM SHALL** render server-hydrated KPI counts, live postcode metadata, real home count, average EPC rating, and a `<noscript>` street ledger — never `"Loading..."` or `"0 homes scanned"`.
2. **WHEN** `/` is used without client JavaScript, **THE SYSTEM SHALL** submit the postcode form natively via `GET /radar?postcode=...` and navigate quick-postcode shortcuts via standard `<Link>` elements.
3. **THE SYSTEM SHALL** keep total `public/art/*.jpg` payload under `700 KB` (down from `4.3 MB`) and mark below-the-fold editorial plates with `loading="lazy" decoding="async"`.

### REQ-FPH-5: Honest Naming, Citations & Model Framing
1. **THE SYSTEM SHALL** cite official public dataset names accurately (`Esri World Imagery` and `Esri World Imagery Clarity`, never invented names like `"Esri World Imagery Ultra"`).
2. **THE SYSTEM SHALL** describe the hygrothermal engine honestly as an **ISO 13788 thermal-bridge model paired with a simplified VTT-inspired mould risk index** (never overclaiming a full multi-month timber differential-equation solver).
3. **THE SYSTEM SHALL** carry `// source: ..., status: VERIFIED` comments on numeric constants in `src/lib/vtt-engine.ts` and `src/lib/autoresearch.ts` matching `.kiro/steering/science.md`.

### REQ-FPH-6: Working `.kiro/` Hooks, Steering & Honest Attribution
1. **THE SYSTEM SHALL** point `.kiro/hooks/engine-quality.json`, `.kiro/steering/science.md`, and `.kiro/agents/building-physicist.md` at the real `src/lib/` engine files and `src/lib/__tests__` test suite (zero references to the non-existent `src/engine/` directory).
2. **THE SYSTEM SHALL** list only real `.kiro/` files and real recorded Kiro Crew sessions in `README.md`, `docs/DEVPOST_SUBMISSION.md`, and `docs/kiro-proof/judge-panel-audit.md`, clearly distinguishing Kiro/Kiro Crew work from Antigravity work.
