---
inclusion: fileMatch
fileMatchPattern: "src/lib/**"
---

# Science

This file is the single source of truth for the hygrothermal building-physics model implemented in `src/lib/vtt-engine.ts` and the physical fabric eligibility guards in `src/lib/autoresearch.ts`. **Status: VERIFIED (implementation-matched).** Every constant below matches the live engine code with explicit source citations; do not invent, silently tidy, or overclaim constants beyond what is implemented.

## Scope & Honest Framing

MoulderGeist implements an **ISO 13788 thermal-bridge condensation model paired with a simplified VTT-inspired mould risk index (0–6)**. It is **not** a full multi-month timber differential-equation solver from Hukka & Viitanen (1999) - rather, it steps hourly across a 72-hour Open-Meteo window using Magnus saturation vapour pressure, ISO 13788 interior corner surface temperatures (`fRsi`), Hukka & Viitanen's critical humidity polynomial (`RH_crit`), and a monotonic VTT-inspired accumulation/decline rate scaled to a 0–6 mould index and 0–100 street risk score.

## Rules

1. Step **hour by hour** across the forecast window. Never score a daily or monthly mean.
2. Every numeric constant in `src/lib/vtt-engine.ts` and `src/lib/autoresearch.ts` carries a comment: `// source: <short ref>, status: VERIFIED|UNVERIFIED`.
3. Units are SI: °C, %, Pa, W/m²K, m³/m³, hours.
4. Clamp displayed relative humidity to `0–100%` and mould index to `0–6`, while retaining unclamped `rawSurfaceRhPct` internally so sub-dewpoint condensation severity remains strictly monotonic when indoor temperature drops.
5. The model evaluates an **interior cold-corner surface**, not room bulk air.

## Saturation Vapour Pressure (Magnus Form) - VERIFIED

`e_sat(T) = 610.94 × exp(17.625 × T / (T + 243.04))` Pa, `T` in °C.  
Source: Alduchov & Eskridge (1996), *Improved Magnus Form Approximation of Saturation Vapor Pressure*, Journal of Applied Meteorology 35(4), Eq. 21.

## Indoor Thermal-Bridge Surface Temperature (`BS EN ISO 13788:2012`) - VERIFIED

`T_si = T_out + f_Rsi × (T_in − T_out)` where `f_Rsi = 1 − U × R_si` (`R_si = 0.25 m²K/W` for internal corners per BS EN ISO 13788:2012 Table 2, clamped to `[0.45, 0.94]` for physical masonry envelopes).

### Wall U-Value Priors (`BRE SAP 10.2` Appendix S) - VERIFIED

| Wall description | U-value (W/m²K) | Note |
|---|---|---|
| Solid brick, no insulation | 2.1 | Pre-1930 uninsulated solid masonry |
| Uninsulated cavity wall | 1.5 | Pre-1980 empty cavity |
| Solid brick with internal/external insulation | 0.6 | Retrofitted solid masonry |
| Filled cavity wall | 0.5 | Retrofitted cavity masonry |
| Modern insulated cavity / timber frame | 0.3 | Post-2002 building regulations |
| Fallback default when EPC omits wall field | 1.7 | Flagged with `assumedFabric` badge |

## Critical Humidity & VTT-Inspired Mould Risk Index (`Hukka & Viitanen, 1999`) - VERIFIED

- Critical humidity polynomial (`T_si <= 20 °C`): `RH_crit = −0.00267 × T_si³ + 0.160 × T_si² − 3.13 × T_si + 100`, floored at `80%` (`RH_min` for sensitive substrates) for `T_si > 20 °C`.
- Hourly accumulation (`vtt-engine.ts`): when `rawSurfaceRhPct > RH_crit` and `T_si > 0 °C`, growth increments proportionally to `(rawSurfaceRhPct - RH_crit) / 20`, modulated by thermal sensitivity `max(0.2, min(1.5, T_si / 15))`; when dry (`surfaceRhPct < RH_crit - 5`), mould index decays slowly (`-0.015 / hr`), clamped to `[0, 6]`.
- Known limitations surfaced in the UI: VTT `RH_crit` was originally fitted on pine sapwood and is indicative on plaster/emulsion paint; indoor temperature and relative humidity are modelled user-controlled scenarios unless actual sensor data is known.

## Retrofit Eligibility & Physics Guards (`src/lib/autoresearch.ts`) - VERIFIED

1. **Cavity wall insulation** is forbidden on solid brick, stone, timber frame, or already-filled cavity walls (`isInterventionEligible`).
2. **Loft insulation (270 mm)** is forbidden when the EPC already records `≥ 250 mm` loft wool or `"another dwelling above"` (mid/ground-floor flats).
3. **Double glazing** is forbidden when the EPC already states `"fully double glazed"` or `"triple glazed"`, and never degrades a home's wall U-value (wall U-value only ever improves via `Math.min`).
4. **Draught-proofing** raises indoor heat retention (`+0.8 °C`) while slightly *increasing* indoor RH (`+2%`, never decreasing it - BS 5250 airtightness principle: reducing background infiltration traps moisture unless paired with ventilation).
5. **Monotonic damp ratchet:** An iteration is marked `KEEP` only when `deltaHaunt < 0` and cost stays within the £10,000 MEES cap.

## UK Ground-Data Units (`src/lib/uk-open-data.ts`) - VERIFIED

- **Open-Meteo `soil_moisture_0_to_1cm`:** Volumetric water content in `m³/m³` (NOT a percentage of saturation). UK topsoils normally read `0.20–0.43 m³/m³` (`Moist soil`); `< 0.20` is `Dry soil`; `> 0.43` is `Waterlogged`; unavailable fetches return `null` (`Unavailable`), never `0`.
- **Environment Agency Flood Monitoring API:** Covers **England only**. Wales postcodes display `"NRW Wales"` (Natural Resources Wales) and Scotland displays `"SEPA / Regional"`; failed live fetches display `"EA Offline"`, never `"0 Alerts"`.
- **Open-Meteo Outdoor Air Quality (`air-quality-api.open-meteo.com`):** Live `pm2_5` (`µg/m³`), `pm10` (`µg/m³`), `nitrogen_dioxide` (`µg/m³`), and `european_aqi`. WHO Global Air Quality Guidelines (2021) 24-hour guideline values: `PM2.5 <= 15 µg/m³`, `NO2 <= 25 µg/m³`. Unavailable fetches return `available: false` and `null`, never `0`.

## UK Deprivation Index Denominators (`src/lib/connectors/postcode-client.ts`) - VERIFIED

- **England IMD (2019, ONS Postcode Directory via Postcodes.io):** `32,844` LSOAs (`1` = most deprived, decile `ceil(rank / 32844 * 10)` clamped to `1..10`).
- **Wales WIMD (2019):** `1,909` LSOAs.
- **Scotland SIMD (2020):** `6,976` Data Zones.
- **Northern Ireland NIMDM (2017):** `890` Super Output Areas.
