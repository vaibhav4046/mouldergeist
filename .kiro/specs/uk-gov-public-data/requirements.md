# Requirements: UK Government Public Data, Air Quality & Council Triage

## Overview
Upgrade MoulderGeist into a UK-government-ready civic housing intelligence platform by surfacing ONS administrative geographies, official Index of Multiple Deprivation (IMD/WIMD/SIMD) deciles, NHS Integrated Care Board / Health Board links, live outdoor air quality (`PM2.5` and `NO2`) to evaluate window-opening advice, nation-accurate statutory deadlines across England, Wales, and Scotland, indicative UK Warm Homes grant signposting, and a Council street-level priority triage table with one-click CSV export.

## EARS Requirements

### REQ-UGP-1: ONS Administrative Geography, IMD Deprivation & NHS ICB Provenance
- **WHEN** `lookupPostcode` resolves any UK postcode via `api.postcodes.io`, **THE SYSTEM SHALL** preserve ONS administrative metadata already present in the response without adding an extra network round-trip: `adminWard`, `adminDistrictCode` (ONS GSS), `lsoa`, `lsoaCode`, `parliamentaryConstituency` (2024 boundary), `nhsHealthBoard` (`icb` in England, `nhs_ha` in Wales/Scotland/NI), `imdRank`, `imdScaleTotal`, `imdDecile` (1 to 10, where 1 is most deprived), and `imdLabel`.
- **THE SYSTEM SHALL** compute `imdDecile` using the nation-specific official LSOA/DataZone denominator (`32,844` England IMD 2019, `1,909` Wales WIMD 2019, `6,976` Scotland SIMD 2020, `890` Northern Ireland NIMDM 2017) and clamp safely to `1..10`.

### REQ-UGP-2: Live Outdoor Air Quality & Respiratory Ventilation Check
- **WHEN** `fetchUkOpenContext` fetches surrounding UK open context for a postcode, **THE SYSTEM SHALL** query `air-quality-api.open-meteo.com/v1/air-quality` in parallel for live `european_aqi`, `pm2_5`, `pm10`, and `nitrogen_dioxide`.
- **IF** the air-quality endpoint times out or fails, **THE SYSTEM SHALL** return `available: false` with `null` numeric fields and `"Unavailable"` label rather than fabricating `0`.
- **WHEN** outdoor `no2UgM3 > 25` or `pm25UgM3 > 15` (WHO 2021 24-hour guideline) or outdoor relative humidity `>= 80%`, **THE SYSTEM SHALL** surface a factual non-diagnostic ventilation context note explaining why opening windows alone brings cold damp or traffic-polluted air indoors compared with mechanical extraction or PIV.

### REQ-UGP-3: Nation-Accurate Statutory Rights Across England, Wales & Scotland
- **WHEN** `ExorcismDrawer` renders the Rights & Letter tab or exports an Evidence Pack, **THE SYSTEM SHALL** pass `postcode.country` and `postcode.country === "England"` into `computeAwaabDeadlines`.
- **IF** the postcode is in Wales, **THE SYSTEM SHALL NOT** display England Awaab's Law deadlines and **SHALL** instead display accurate Renting Homes (Wales) Act 2016 Fitness for Human Habitation statutory context.
- **IF** the postcode is in Scotland or Northern Ireland, **THE SYSTEM SHALL NOT** display England Awaab's Law deadlines and **SHALL** display the Scottish Repairing Standard / NI context.

### REQ-UGP-4: Indicative UK Government Retrofit Grant Signposting
- **THE SYSTEM SHALL** implement `assessUkGrants` in `src/lib/uk-grants.ts` returning indicative, non-guaranteed UK retrofit grant matches strictly gated by nation:
  - England: **Warm Homes: Local Grant** (auto-qualifying IMD Deciles 1-2 postcode route + EPC Band D-G), **Warm Homes: Social Housing Fund (Wave 3)**, and **Boiler Upgrade Scheme** (up to £7,500 heat pump grant).
  - Wales: **Welsh Government Warm Homes Nest** + **Boiler Upgrade Scheme** (never England-only Warm Homes: Local Grant).
  - Scotland: **Home Energy Scotland Grant and Loan** (never England/Wales-only schemes).
- **THE SYSTEM SHALL** never use banned wording (`guaranteed`, `proves`, `detects`, `diagnoses`) in grant copy.

### REQ-UGP-5: Council & UK Government Street Priority Triage + CSV Export
- **THE SYSTEM SHALL** implement deterministic priority ranking (`rankCouncilTriage`) and RFC-4180-safe CSV export (`buildCouncilTriageCsv`) in `src/lib/council-triage.ts` ranking every scanned home by mould risk score, VTT index, 2030 MEES non-compliance, and assumed fabric flags.
- **WHEN** the user is in `Council` mode (or opens the Street Triage drawer), **THE SYSTEM SHALL** display a clickable ranked street priority table with risk filters and a one-click `Export Council CSV` button containing UPRN, certificate number, ONS LSOA/Ward/District GSS/Constituency, IMD Rank & Decile, NHS ICB, EPC band/score, wall fabric, corner temp, surface RH, risk score, VTT index, 2030 MEES status, and live outdoor PM2.5/NO2.

### REQ-UGP-6: Clean Home Switching State & Sub-2s Cold TTFB
- **WHEN** the selected property certificate changes in `ExorcismDrawer`, **THE SYSTEM SHALL** immediately clear any previous `researchResult` and `researchError` so the Fix Plan tab never shows another property's ledger.
- **THE SYSTEM SHALL** preserve cold SSR TTFB under `2,000 ms` across England, Wales, and Scotland postcodes, zero em dashes (`U+2014`), and green CI (`repo-guard.mjs`, `wording-check.mjs`, `tsc --noEmit`, Vitest, `next build`, Playwright E2E).
