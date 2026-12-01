---
inclusion: fileMatch
fileMatchPattern: "src/engine/**"
---

# Science

This file is the single source of truth for the physics. **Status: DRAFT.** The values below were written from memory of the sources. Before any of them ships, open the source, confirm the value, and change its status to VERIFIED with a page or equation reference. An agent must never invent or "tidy" a constant.

## Rules

1. Step **hour by hour**. Never score a daily or monthly mean.
2. Every numeric constant in code has a comment: `// source: <short ref>, status: VERIFIED|UNVERIFIED`.
3. Units are SI: °C, %, Pa, hours.
4. Clamp relative humidity to 0–100 and the mould index to 0–6.
5. The model describes a **surface**, not room air.

## Saturation vapour pressure (Magnus form) — UNVERIFIED

`e_sat(T) = 610.94 × exp(17.625 × T / (T + 243.04))` Pa, T in °C.
Source to check: Alduchov & Eskridge (1996).

## Indoor moisture excess — UNVERIFIED

`e_i = e_o + Δe(To)`. Δe depends on occupancy scenario and tapers linearly to 0 as monthly outdoor temperature rises to 20 °C (internal humidity class approach, ISO 13788 Annex A; BS 5250).

| Scenario | Δe at To ≤ 0 °C (Pa) | Reads as |
|----------|----------------------|----------|
| Low | 270 | Dry household, good ventilation |
| Typical | 540 | Ordinary dwelling |
| High | 810 | Crowded, clothes dried indoors, poor extraction |

Check these class boundaries against a citable summary of ISO 13788. BS 5250 is reported to treat excess above about 600 Pa as "wet" occupancy.

## Surface temperature factor — UNVERIFIED

`Tsi = To + fRsi × (Ti − To)`.

| Building profile | fRsi | Note |
|------------------|------|------|
| Well insulated, no bridges | 0.85 | Reference "good" case |
| Design minimum for dwellings | 0.75 | Reported UK criterion to avoid mould (BRE IP 1/06) |
| Uninsulated cavity wall, corner | 0.65 | Estimate |
| Solid brick wall, corner | 0.55 | Estimate |

The last two rows are placeholders. Find published values or label the profiles as illustrative in the UI.

## Indoor air temperature scenarios

| Scenario | Ti (°C) |
|----------|---------|
| Well heated | 20 |
| Typical | 18 |
| Under-heated | 15 |

These are scenario labels for the user to choose, not claims about any household.

## VTT mould growth model (Hukka & Viitanen, 1999) — UNVERIFIED

Mould index M from 0 to 6. Reported meaning: 0 none; 1 microscopic start; 3 visible to the eye; 6 heavy, near-total coverage.

- Critical humidity: `RH_crit = −0.00267T³ + 0.160T² − 3.13T + 100` for T ≤ 20 °C, else `RH_min` (80% for pine sapwood).
- Growth when `RH > RH_crit` and `0 < T < 50`, per **day**:
  `dM/dt = k1 × k2 / (7 × exp(−0.68 ln T − 13.9 ln RH + 0.14 W − 0.33 SQ + 66.02))`
  with W = wood species (0 pine, 1 spruce) and SQ = surface quality (0 sawn, 1 kiln-dried).
- `k1` moderates growth after M = 1; `k2 = max(1 − exp(2.3 × (M − M_max)), 0)`.
- `M_max = 1 + 7 × (RH_crit − RH)/(RH_crit − 100) − 2 × ((RH_crit − RH)/(RH_crit − 100))²`.
- Decline when conditions are unfavourable: about −0.032 per day for the first 6 h, 0 from 6 to 24 h, about −0.016 per day after 24 h.

**Do not implement from this text.** Implement from the paper or wrap the reference port (`Oversites-io/vtt-mould-model`; confirm it exists, its licence and its test vectors), and prove parity on fixtures.

## Known limits to surface in the UI

- Fitted on timber; indicative on plaster and paint.
- Indoor state is assumed unless the user uploads readings.
- Attribution shares interact and are indicative.
