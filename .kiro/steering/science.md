---
inclusion: fileMatch
fileMatchPattern: "src/lib/**"
---

# Science

This file is the single source of truth for the hygrothermal building-physics model implemented in `src/lib/vtt-engine.ts` and the physical fabric eligibility guards in `src/lib/autoresearch.ts`. **Status: VERIFIED (implementation-matched).** Every constant below matches the live engine code with explicit source citations; do not invent, silently tidy, or overclaim constants beyond what is implemented.

## Scope & Honest Framing

MoulderGeist implements an **ISO 13788 thermal-bridge condensation model paired with a simplified VTT-inspired mould risk index (0-6)**. It is **not** a full multi-month timber differential-equation solver from Hukka & Viitanen (1999) - rather, it evaluates every hour of a 72-hour Open-Meteo window using Magnus saturation vapour pressure, ISO 13788 interior corner surface temperatures, Hukka & Viitanen's cubic critical humidity curve (`RH_crit`), and a monotonic VTT-inspired peak-excess + 72h persistence index scaled to `0-6` and a `0-100` street risk score.

## Rules

1. Evaluate **hour by hour** across the 72-hour forecast window. Never score a daily or monthly mean.
2. Every numeric constant in `src/lib/vtt-engine.ts` and `src/lib/autoresearch.ts` carries a comment: `// source: <short ref>, status: VERIFIED|UNVERIFIED`.
3. Units are SI: °C, %, Pa, W/m²K, m³/m³, hours.
4. Clamp displayed relative humidity to `0-100%` and mould index to `0-6`, while retaining unclamped `rawSurfaceRhPct` internally so sub-dewpoint condensation severity remains strictly monotonic when indoor temperature drops.
5. The model evaluates an **interior cold-corner surface**, not room bulk air.

## Saturation Vapour Pressure (Magnus Form) - VERIFIED

`e_sat(T) = 610.94 * exp(17.625 * T / (T + 243.04))` Pa, `T` in °C.
Source: Alduchov & Eskridge (1996), *Improved Magnus Form Approximation of Saturation Vapor Pressure*, Journal of Applied Meteorology 35(4), Eq. 21.

## Indoor Thermal-Bridge Surface Temperature (`BS EN ISO 13788:2012`) - VERIFIED

`T_si = T_in - R_si * U * (T_in - T_out)` (equivalently `T_out + (1 - R_si * U) * (T_in - T_out)`) where `R_si = 0.25 m²K/W` for internal corners per BS EN ISO 13788:2012 Sec. 5.3 / Table 1.

### Wall U-Value Priors (`BRE SAP 10.2` Table S6) - VERIFIED (`src/lib/vtt-engine.ts`)

| Wall description | U-value (W/m²K) | Note |
|---|---|---|
| Solid brick, solid stone (sandstone/granite/cob/limestone), or system built with no insulation | 2.1 | Pre-1966 uninsulated solid masonry |
| System built (unspecified insulation) | 1.8 | System-built uninsulated prior |
| Uninsulated cavity wall | 1.5 | Pre-1980 empty cavity |
| Filled cavity or insulated wall (`/\binsulated\b/` excluding `uninsulated`/`no insulation`) | 0.45 | Retrofitted masonry |
| Modern insulated / timber frame | 0.28 | UK Building Regs Part L modern wall |
| Fallback default when EPC omits wall field | 1.4 | Conservative pre-1980 default, flagged with `Assumed Fabric` badge |

## Critical Humidity & VTT-Inspired Mould Risk Index (`Hukka & Viitanen, 1999`) - VERIFIED

- Critical humidity cubic polynomial (`T_si < 20 °C`, `t = max(0, T_si)`): `RH_crit = clamp(80, 100, -0.00267 * t^3 + 0.160 * t^2 - 3.13 * t + 100)`, returning `80%` for `T_si >= 20 °C`.
- 72-hour exposure risk index (`src/lib/vtt-engine.ts`): combines peak relative-humidity excess above `RH_crit` (`(maxExcess / 20) * 4`, up to 4 of 6 points) and 72-hour persistence (`(hoursInExcess / N) * 2`, up to 2 of 6 points), clamped to `[0, 6]`.
- Canonical street risk bands (`RISK_THRESHOLDS` in `src/lib/vtt-engine.ts`, shared across Map pins, KPI Strip, Drawer Verdict, Council Triage, and Audio Briefings):
  - `hauntScore = round((vttIndex / 6) * 100)`
  - Low Risk (`calm`): `0-34`
  - Watch (`warn`): `35-69`
  - High Damp Risk (`breach` / Council `Immediate`): `70-100` (`vttIndex >= 4.2`)

## Retrofit Eligibility & Physics Guards (`src/lib/autoresearch.ts`) - VERIFIED

1. **Cavity wall insulation (£1,400, U -> 0.45)** is forbidden on solid brick, sandstone/granite/cob, system built, timber frame, or already-filled cavity walls (`isInterventionEligible`).
2. **Loft insulation 270 mm (£900, +0.6 °C)** is forbidden when the EPC already records `>= 250 mm` loft wool or `"another dwelling above"` (mid/ground-floor flats).
3. **Double glazing (£5,200, +0.6 °C, -1% RH)** is forbidden when the EPC already states `"fully double glazed"` or `"triple glazed"`, and never degrades a home's wall U-value (wall U-value only ever improves via `Math.min`).
4. **Humidistat extractor fans (£450, -6% RH)** and **PIV (£1,250, -11% RH)** / **MVHR (£4,800, -15% RH)** (mutually exclusive whole-house ventilation siblings); elevated outdoor NO2 (> 25 µg/m³) or PM2.5 (> 15 µg/m³) boosts filtered PIV/MVHR ranking.
5. **Draught-proofing (£450)** raises indoor heat retention (`+0.6 °C`) while slightly *increasing* indoor RH (`+2%`, never decreasing it - BS 5250 airtightness principle).
6. **Monotonic damp ratchet:** An iteration is marked `KEEP` only when `deltaHaunt < 0` (or `deltaHaunt === 0 && deltaEpc > 0` once at the residual floor `min(currentHaunt, 8)`) and cumulative cost stays within budget.

## UK Ground-Data Units (`src/lib/uk-open-data.ts`) - VERIFIED

- **Open-Meteo `soil_moisture_0_to_1cm`:** Volumetric water content in `m³/m³` (`< 0.20` = `Dry soil`, `0.20-0.43` = `Moist soil`, `> 0.43` = `Waterlogged`; unavailable returns `null` / `Unavailable`, never `0`).
- **Environment Agency Flood Monitoring API:** Covers **England only**. Wales displays `"NRW Wales"`, Scotland displays `"SEPA Scotland"`, Northern Ireland displays `"NI Direct"`; failed live fetches display `"EA Offline"`, never `"0 Alerts"`.
- **Open-Meteo Outdoor Air Quality (`air-quality-api.open-meteo.com`):** Live `pm2_5`, `pm10`, `nitrogen_dioxide` (`µg/m³`), and `european_aqi`. WHO 2021 24-hour guideline thresholds: `PM2.5 <= 15 µg/m³`, `NO2 <= 25 µg/m³`. Unavailable fetches return `available: false` and `null`, never `0`.

## UK Deprivation Index Denominators (`src/lib/connectors/postcode-client.ts`) - VERIFIED

- **England IMD (2019, ONS Postcode Directory via Postcodes.io):** `32,844` LSOAs (`1` = most deprived, decile `ceil(rank / 32844 * 10)` clamped to `1..10`).
- **Wales WIMD (2019):** `1,909` LSOAs.
- **Scotland SIMD (2020):** `6,976` Data Zones.
- **Northern Ireland NIMDM (2017):** `890` Super Output Areas.
