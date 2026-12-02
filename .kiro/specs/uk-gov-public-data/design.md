# Design: UK Government Public Data, Air Quality & Council Triage

## Architecture
1. **`src/lib/types.ts` & `src/lib/connectors/postcode-client.ts`**:
   - Extend `PostcodeInfo` with optional ONS/IMD/NHS fields (`adminDistrictCode`, `lsoa`, `lsoaCode`, `parliamentaryConstituency`, `nhsHealthBoard`, `imdRank`, `imdScaleTotal`, `imdDecile`, `imdScaleName`).
   - Parse all fields directly from the existing `api.postcodes.io/postcodes/{compact}` response (`0 ms` added latency).
   - Export helper `computeImdSummary(rank, country)` with verified nation denominators (`32844`, `1909`, `6976`, `890`).
2. **`src/lib/uk-open-data.ts`**:
   - Add `AirQualitySchema` (`available`, `europeanAqi`, `pm25UgM3`, `pm10UgM3`, `no2UgM3`, `band`, `windowAdvice`) and fetch `air-quality-api.open-meteo.com/v1/air-quality` inside the existing `Promise.all` (timeout `3000 ms`, ~`200 ms` typical latency).
   - Also expose nearest EA station label (`nearestStationName`) from the already-fetched EA station list.
   - Bump cache key from `uk-ctx-v3:` to `uk-ctx-v4:`.
3. **`src/lib/uk-grants.ts`**:
   - Pure deterministic module matching country (`England` / `Wales` / `Scotland` / `Northern Ireland`), `epcBand`, `imdDecile`, `role`, and `cleanEnergyPct` to indicative UK public schemes with official GOV.UK / gov.wales / homeenergyscotland.org references.
4. **`src/lib/council-triage.ts`**:
   - Pure deterministic module exporting:
     - `rankCouncilTriage(properties, postcode, ukContext)`: returns sorted rows with priority tier (`Immediate`, `Priority`, `Monitor`), rationale tags (`VTT >= 3`, `Below 2030 C`, `Assumed Fabric`, `IMD Decile 1-2`), and street summary totals.
     - `buildCouncilTriageCsv(rows, postcode, weather, ukContext)`: escapes quotes/commas/newlines and prevents spreadsheet formula injection (`=`, `+`, `-`, `@` cell prefix guard).
5. **UI Components**:
   - `HygrothermalHud.tsx`: Display live Outdoor Air Quality (`PM2.5` / `NO2` / EAQI band) and IMD Decile badge cleanly inside the compact glass HUD without widening or overlapping map chrome.
   - `ExorcismDrawer.tsx`:
     - Pass `postcode` (`PostcodeInfo`) and `ukContext` (`UkOpenContext | null`) from `MoulderGeistCockpit.tsx`.
     - Reset `researchResult` & `researchError` whenever `selected.property.certificateNumber` changes.
     - Pass `postcode.country === "England"` and `postcode.country` into `computeAwaabDeadlines`. Render England Awaab's Law deadlines only for England; render Wales Renting Homes Act 2016 or Scotland Repairing Standard honestly otherwise.
     - Render Civic Context card (Ward, LSOA, MP Constituency, IMD Decile, NHS ICB, Outdoor Air Quality check) and Indicative UK Grant Matches inside Rights & Letter, and include them in the downloadable Markdown Evidence Pack.
   - `CouncilTriagePanel.tsx` (rendered cleanly in `MoulderGeistCockpit.tsx` when `role === "council"` or toggled from the Council bar):
     - Compact toggleable Priority Triage Ledger listing ranked homes on the scanned street, quick filter chips (`All`, `High Risk`, `Below EPC C`, `Assumed Fabric`), click-to-inspect row selection, and one-click `Export Council CSV`.
   - `LandingPage.tsx`: Update count from `Eight` to `Nine live British subsystems` and mention live ONS IMD deprivation, NHS ICB, and outdoor air quality telemetry.
