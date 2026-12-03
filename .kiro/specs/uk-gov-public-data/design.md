# Design: UK Government Public Data, Air Quality & Council Triage

## Architecture
1. **`src/lib/types.ts` & `src/lib/connectors/postcode-client.ts`**:
   - Extend `PostcodeInfo` with optional ONS/IMD/NHS fields (`adminDistrictCode`, `lsoa`, `lsoaCode`, `parliamentaryConstituency`, `nhsHealthBoard`, `imdRank`, `imdScaleTotal`, `imdDecile`, `imdScaleName`).
   - Parse all fields directly from `api.postcodes.io/postcodes/{compact}` (`0 ms` added latency) and compute nation-verified deciles (`32844`, `1909`, `6976`, `890`).
2. **`src/lib/uk-open-data.ts`**:
   - Add `AirQualitySchema` (`available`, `europeanAqi`, `pm25UgM3`, `pm10UgM3`, `no2UgM3`, `band`, `windowAdvice`) fetching `air-quality-api.open-meteo.com/v1/air-quality` inside `Promise.all` (`3000 ms` timeout).
   - Expose nearest EA station label (`nearestStationName`) and accurate 4-nation flood/grid labels (`NRW Wales`, `SEPA Scotland`, `NI Direct`, `GB grid only`).
3. **`src/lib/uk-grants.ts`**:
   - Pure deterministic module matching country (`England`, `Wales`, `Scotland`, `Northern Ireland`), `epcBand`, `imdDecile`, `role`, and `cleanEnergyPct` to indicative UK public schemes.
4. **`src/lib/council-triage.ts`**:
   - Pure deterministic module exporting `rankCouncilTriage` (aligned to canonical `classifyRiskBand` thresholds in `vtt-engine.ts`) and RFC-4180 formula-safe `buildCouncilTriageCsv` (preserving negative numeric temperatures and tagging `Civic Context Scope` + `EPC Enriched`).
5. **`src/lib/notice-letter.ts` & `src/components/ExorcismDrawer.tsx`**:
   - Street Priority Triage tab inside `ExorcismDrawer.tsx` (auto-selected in Council mode) with quick filter chips (`All`, `Immediate`, `Below 2030 C`, `Assumed`) and one-click `Export CSV`.
   - Tenure selector (`Social Housing`, `Private Rented`, `Owner-Occupied`) + editable A4-printable inspection request letter (`notice-letter.ts`) + Nation Rights & Grants Sandbox so Scotland & Northern Ireland postcodes can open the drawer directly.
