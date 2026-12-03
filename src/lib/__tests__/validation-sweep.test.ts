// Physics validation sweep: the ISO 13788 surface-condensation implementation
// in vtt-engine.ts is checked against an independent closed-form derivation
// written inline here (not by reusing the engine's own helpers).
// Closed form (BS EN ISO 13788:2012, corner Rsi 0.25 m2K/W):
//   Tsi = Tin - Rsi * U * (Tin - Tout)
//   e_in = RHin/100 * p_sat(Tin)
//   RH_surface = 100 * e_in / p_sat(Tsi), clamped to [0, 100]
// p_sat is the Magnus-Tetens form (Alduchov & Eskridge 1996, Eq. 21),
// reimplemented below from the published constants.
// Wall: solid brick, no insulation (U = 2.1 W/m2K per BRE SAP 10.2 Table S6).
// Grid: indoor 14-21 C x indoor RH 40-90% x outdoor 0 C and 5 C.
import { describe, it, expect } from "vitest";
import { assessVttRisk } from "../vtt-engine";

const RSI_CORNER = 0.25;
const U_SOLID_BRICK_UNINSULATED = 2.1;

function saturationVapourPressurePaClosedForm(tempC: number): number {
  const C0 = 610.94;
  const A = 17.625;
  const B = 243.04;
  return C0 * Math.exp((A * tempC) / (tempC + B));
}

function closedFormSurface(Tin: number, RHin: number, Tout: number): {
  surfaceTempC: number;
  surfaceRhPct: number;
} {
  const Tsi = Tin - RSI_CORNER * U_SOLID_BRICK_UNINSULATED * (Tin - Tout);
  const eIn = (RHin / 100) * saturationVapourPressurePaClosedForm(Tin);
  const raw = (100 * eIn) / saturationVapourPressurePaClosedForm(Tsi);
  return { surfaceTempC: Tsi, surfaceRhPct: Math.min(100, Math.max(0, raw)) };
}

describe("ISO 13788 validation sweep", () => {
  it("engine matches the independent closed form across the full grid (max deviation under 0.01)", () => {
    let maxTempDev = 0;
    let maxRhDev = 0;
    let worstCase = "";
    let cases = 0;
    for (let Tin = 14; Tin <= 21; Tin += 1) {
      for (let RHin = 40; RHin <= 90; RHin += 5) {
        for (const Tout of [0, 5]) {
          cases += 1;
          const expected = closedFormSurface(Tin, RHin, Tout);
          const got = assessVttRisk({
            wallDescription: "Solid brick, no insulation",
            indoor: { indoorTempC: Tin, indoorRhPct: RHin },
            outdoorTempC: Tout,
            outdoorRhPct: 80,
            hourlyForecast: [],
          });
          const tempDev = Math.abs(got.surfaceTempC - expected.surfaceTempC);
          const rhDev = Math.abs(got.surfaceRhPct - expected.surfaceRhPct);
          if (tempDev > maxTempDev || rhDev > maxRhDev) {
            worstCase = `Tin=${Tin}C RHin=${RHin}% Tout=${Tout}C`;
          }
          maxTempDev = Math.max(maxTempDev, tempDev);
          maxRhDev = Math.max(maxRhDev, rhDev);
        }
      }
    }
    expect(cases).toBe(176);
    expect(maxTempDev).toBeLessThan(0.01);
    expect(maxRhDev).toBeLessThan(0.01);
    // Measured values, recorded in docs/validation.md.
    console.info(
      `validation sweep: ${cases} cases, max surface-temp deviation ${maxTempDev.toExponential(2)} C, max surface-RH deviation ${maxRhDev.toExponential(2)} pp, worst case ${worstCase}`,
    );
  });

  it("fuel-poverty shock at constant vapour load: 14 C is worse than 19 C", () => {
    // Same absolute indoor moisture (e_in from 19 C at 62% RH), colder air.
    const eInPa = 0.62 * saturationVapourPressurePaClosedForm(19);
    const rhAt14 = (100 * eInPa) / saturationVapourPressurePaClosedForm(14);
    const warm = assessVttRisk({
      wallDescription: "Solid brick, no insulation",
      indoor: { indoorTempC: 19, indoorRhPct: 62 },
      outdoorTempC: 0,
      outdoorRhPct: 80,
      hourlyForecast: [],
    });
    const cold = assessVttRisk({
      wallDescription: "Solid brick, no insulation",
      indoor: { indoorTempC: 14, indoorRhPct: rhAt14 },
      outdoorTempC: 0,
      outdoorRhPct: 80,
      hourlyForecast: [],
    });
    expect(cold.surfaceTempC).toBeLessThan(warm.surfaceTempC);
    expect(cold.hauntScore).toBeGreaterThanOrEqual(warm.hauntScore);
  });
});
