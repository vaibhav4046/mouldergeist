# Physics validation

## ISO 13788 closed-form sweep (measured 3 Dec 2026)

The engine in `src/lib/vtt-engine.ts` implements BS EN ISO 13788 surface
condensation for an internal corner (`Rsi = 0.25 m2K/W`) with a simplified
VTT-inspired 0-6 risk index (Hukka & Viitanen 1999 critical humidity curve).
The implementation is checked against an independent closed-form derivation
written inline in `src/lib/__tests__/validation-sweep.test.ts`, not by reusing
the engine's own helpers:

- `Tsi = Tin - Rsi * U * (Tin - Tout)`
- `e_in = RHin/100 * p_sat(Tin)`
- `RH_surface = 100 * e_in / p_sat(Tsi)`, clamped to [0, 100]
- `p_sat` is the Magnus-Tetens form (Alduchov & Eskridge 1996, Eq. 21)

Wall: solid brick, no insulation (`U = 2.1 W/m2K`, BRE SAP 10.2 Table S6).
Grid: indoor 14-21 C x indoor RH 40-90% x outdoor 0 C and 5 C = 176 cases.

Measured result: **max surface-temperature deviation 0.00 C, max surface-RH
deviation 0.00 percentage points** across all 176 cases. The sweep guards
against implementation drift; it does not validate the U-value choice (BRE
SAP 10.2) or the simplified VTT index itself, which are documented in
`.kiro/steering/science.md`.

## Worked example: solid brick terrace, same vapour load

Vapour load held constant at `e_in = 1359.6 Pa` (the moisture in a room at
19 C and 62% RH). Outdoor 5 C, solid brick with no insulation.

| Indoor temp | Indoor RH (same vapour load) | Corner surface temp | Surface RH | RH_crit | VTT index | Haunt score |
|---|---|---|---|---|---|---|
| 19 C | 62.0% | 11.65 C | 99.4% | 88.3% | 4.20 | 70 |
| 14 C | 85.2% | 9.27 C | 100% (raw 116%) | 90.7% | 6.00 | 100 |

Cooling the room at constant vapour load (the fuel-poverty case: the same
cooking, breathing and drying, less heating) drops the corner by 2.4 C and
moves the home from haunt 70 to haunt 100. At outdoor 0 C both cases hit
haunt 100 (corners 9.03 C and 6.65 C). This is why the engine scores excess
against unclamped `rawSurfaceRhPct`: clamping first hid exactly this
difference (see `fast-check` Property #4 in `docs/11-kiro-writeup.md`).

## What is NOT validated here

- No labelled real-home dataset was available, so there is no backtest
  against measured mould outcomes. A 200-home English Housing Survey
  backtest would need a licensed labelled dataset; none was used and none
  is claimed.
- The VTT index is a simplified 0-6 screening scale, not a full
  multi-month timber differential-equation solver. The engine says so in
  its own header comment.
