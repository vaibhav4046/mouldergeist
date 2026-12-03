# Learner guide: the mould-risk engine

The engine is `src/lib/vtt-engine.ts`. It is a pure TypeScript module with
no I/O: give it a wall, indoor conditions, and outdoor weather, and it
returns a corner surface temperature, a surface humidity, and a mould risk
score. You can use it in your own project without the rest of MoulderGeist.

## The physics in four lines

1. **Wall heat loss.** Every wall type maps to a U-value (W/m2K) from BRE
   SAP 10.2 Table S6: solid brick with no insulation is 2.1, filled cavity
   is 0.45, modern timber frame is 0.28.
2. **Coldest corner.** The inside corner surface temperature is
   `Tsi = Tin - 0.25 * U * (Tin - Tout)`, where 0.25 is the corner thermal
   resistance `Rsi` from BS EN ISO 13788:2012. Corners are colder than flat
   walls, which is why mould starts there.
3. **Surface humidity.** Indoor vapour pressure is
   `e_in = RHin/100 * p_sat(Tin)`, and surface humidity is
   `RH_surface = 100 * e_in / p_sat(Tsi)`. Saturation pressure `p_sat` is
   the Magnus-Tetens form (Alduchov & Eskridge 1996). Cold surface, same
   moisture: the relative humidity at the surface climbs.
4. **Risk index.** Surface humidity is compared with the critical humidity
   curve `RH_crit` (Hukka & Viitanen 1999: 80% at 20 C and warmer, rising
   to 100% at 0 C). The excess above the curve, plus how many hours it
   persists, gives a simplified VTT-inspired index from 0 to 6, normalised
   to a 0-100 haunt score. Bands: 0-34 calm, 35-69 watch, 70-100 high.

## Worked example: solid brick terrace at 14 C vs 19 C

Same vapour load in both cases (`e_in = 1359.6 Pa`, the moisture in a room
at 19 C and 62% RH), outdoor 5 C, solid brick with no insulation. Numbers
measured from the engine (see `docs/validation.md`):

| Indoor temp | Indoor RH | Corner temp | Surface RH | RH_crit | Haunt score |
|---|---|---|---|---|---|
| 19 C | 62.0% | 11.65 C | 99.4% | 88.3% | 70 |
| 14 C | 85.2% | 9.27 C | 100% (raw 116%) | 90.7% | 100 |

Cooling the room without removing moisture drops the corner by 2.4 C and
moves the home from 70 to 100. That is the fuel-poverty mechanism: less
heating, same moisture, colder corners. Note the comparison holds vapour
load constant, not relative humidity: at constant RH the moisture content
would fall as the air cools, which hides the effect.

## Use the engine in your own project

```typescript
import { assessVttRisk } from "./src/lib/vtt-engine";

const result = assessVttRisk({
  wallDescription: "Solid brick, no insulation",
  indoor: { indoorTempC: 19, indoorRhPct: 62 },
  outdoorTempC: 5,
  outdoorRhPct: 80,
  hourlyForecast: [], // empty means: use the current outdoor conditions
});

console.log(result.surfaceTempC); // 11.65 (coldest corner, C)
console.log(result.surfaceRhPct); // 99.4 (surface humidity, %)
console.log(result.rhCritPct); // 88.3 (critical humidity, %)
console.log(result.vttIndex); // 4.2 (simplified VTT index, 0-6)
console.log(result.hauntScore); // 70 (normalised score, 0-100)
console.log(result.mascotState); // "breach" | "warn" | "calm"
console.log(result.physicalDrivers); // plain-English reasons, e.g. high U-value
```

Input shapes: `wallDescription` is a free-text EPC wall string (the engine
recognises solid brick, cavity, filled cavity, insulated, timber frame, and
system built); `indoor` is `{ indoorTempC, indoorRhPct }`; `outdoorTempC`
and `outdoorRhPct` are the current outdoor conditions; `hourlyForecast` is
an optional array of `{ time, tempC, rhPct, dewPointC, precipitationMm }`
for the 72-hour persistence part of the index. `overrideWallUValue` lets
you pass a measured U-value instead of the SAP default.

Output shape (`VttAssessment` in `src/lib/types.ts`): `wallUValue`,
`surfaceTempC`, `indoorDewPointC`, `surfaceRhPct`, `rhCritPct`,
`vttIndex`, `hauntScore`, `mascotState`, `physicalDrivers`,
`hourlyTrajectory` (per-hour surface temperature and humidity).

## Honesty notes

- This is an ISO 13788 surface-condensation model with a simplified
  VTT-inspired index. It is not a full multi-month timber
  differential-equation solver, and it must not be called "Pure Finnish
  VTT". The engine header says so.
- It is a screening estimate, not an inspection. A surveyor on site is
  the only way to confirm damp.
- Validation: a 176-case closed-form sweep matches the engine with zero
  deviation (`docs/validation.md`), and 10 `fast-check` property-based
  tests guard the invariants (`src/lib/__tests__/physics.pbt.test.ts`).
  There is no backtest against measured mould outcomes; no labelled
  dataset was available.
