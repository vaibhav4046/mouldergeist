import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { assessVttRisk, classifyRiskBand, estimateWallUValue, rhCritCurvePct } from "../../src/lib/vtt-engine";

describe("vtt-engine smoke & constant alignment", () => {
  it("maps BRE SAP 10.2 wall descriptions accurately including sandstone and uninsulated brick", () => {
    expect(estimateWallUValue("Solid brick, as built, no insulation (assumed)")).toBe(2.1);
    expect(estimateWallUValue("Uninsulated solid brick wall")).toBe(2.1);
    expect(estimateWallUValue("Sandstone, as built, no insulation (assumed)")).toBe(2.1);
    expect(estimateWallUValue("Cavity wall, as built, no insulation (assumed)")).toBe(1.5);
    expect(estimateWallUValue("Cavity wall, filled cavity")).toBe(0.45);
    expect(estimateWallUValue("Timber frame, as built")).toBe(0.28);
  });

  it("keeps Hukka & Viitanen cubic RH_crit monotonic and bounded in [80, 100]", () => {
    fc.assert(
      fc.property(
        fc.double({ min: -5, max: 25, noNaN: true }),
        fc.double({ min: -5, max: 25, noNaN: true }),
        (a, b) => {
          const low = Math.min(a, b);
          const high = Math.max(a, b);
          const rhLow = rhCritCurvePct(low);
          const rhHigh = rhCritCurvePct(high);
          expect(rhLow).toBeGreaterThanOrEqual(80);
          expect(rhLow).toBeLessThanOrEqual(100);
          expect(rhLow).toBeGreaterThanOrEqual(rhHigh - 0.15);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("aligns canonical risk bands across score thresholds", () => {
    expect(classifyRiskBand(34)).toBe("low");
    expect(classifyRiskBand(35)).toBe("watch");
    expect(classifyRiskBand(69)).toBe("watch");
    expect(classifyRiskBand(70)).toBe("high");
    const winterSolid = assessVttRisk({
      wallDescription: "Solid brick, as built, no insulation",
      indoor: { indoorTempC: 14, indoorRhPct: 78 },
      outdoorTempC: 3,
      outdoorRhPct: 88,
      hourlyForecast: [],
    });
    expect(winterSolid.hauntScore).toBeGreaterThanOrEqual(70);
    expect(winterSolid.mascotState).toBe("breach");
  });
});
