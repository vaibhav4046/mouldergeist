import { describe, expect, it } from "vitest";
import {
  runAutoresearchRatchet,
  RETROFIT_CATALOG,
  isInterventionEligible,
} from "@/lib/autoresearch";
import type { AutoresearchResult } from "@/lib/types";

// Shared fixture — solid-brick worst-case scenario
const BASE_PARAMS = {
  wallDescription: "Solid brick, no insulation",
  currentWallUValue: 2.1,
  epcScore: 42,
  epcBand: "E",
  indoor: { indoorTempC: 16, indoorRhPct: 72 },
  outdoorTempC: 4,
  outdoorRhPct: 88,
  hourlyForecast: [],
  budgetCapGBP: 10000,
  maxIterations: 5,
  disableNetwork: true,
} as const;

describe("runAutoresearchRatchet (disableNetwork=true)", () => {
  it("returns exactly 5 iterations", async () => {
    const result: AutoresearchResult = await runAutoresearchRatchet(BASE_PARAMS);
    expect(result.iterations).toHaveLength(5);
  });

  it("every iteration is KEEP or DISCARD", async () => {
    const result = await runAutoresearchRatchet(BASE_PARAMS);
    for (const iter of result.iterations) {
      expect(["KEEP", "DISCARD"]).toContain(iter.decision);
    }
  });

  it("cumulativeCostGBP never exceeds budgetCapGBP for any KEEP iteration", async () => {
    const result = await runAutoresearchRatchet(BASE_PARAMS);
    for (const iter of result.iterations) {
      if (iter.decision === "KEEP") {
        expect(iter.cumulativeCostGBP).toBeLessThanOrEqual(BASE_PARAMS.budgetCapGBP);
      }
    }
  });

  it("finalState.totalSpendGBP <= budgetCapGBP", async () => {
    const result = await runAutoresearchRatchet(BASE_PARAMS);
    expect(result.finalState.totalSpendGBP).toBeLessThanOrEqual(BASE_PARAMS.budgetCapGBP);
  });

  it("reasoner is deterministic-fallback when disableNetwork=true", async () => {
    const result = await runAutoresearchRatchet(BASE_PARAMS);
    expect(result.reasoner).toBe("deterministic-fallback");
  });

  it("finalState.hauntScore <= baseline.hauntScore OR finalState.epcScore >= baseline.epcScore", async () => {
    const result = await runAutoresearchRatchet(BASE_PARAMS);
    const improved =
      result.finalState.hauntScore <= result.baseline.hauntScore ||
      result.finalState.epcScore >= result.baseline.epcScore;
    expect(improved).toBe(true);
  });

  it("no KEEP iteration uses an id absent from RETROFIT_CATALOG", async () => {
    const result = await runAutoresearchRatchet(BASE_PARAMS);
    const catalogIds = new Set(RETROFIT_CATALOG.map((c) => c.id));
    for (const iter of result.iterations) {
      if (iter.decision === "KEEP" && iter.interventionId !== "none") {
        expect(catalogIds.has(iter.interventionId)).toBe(true);
      }
    }
  });

  it("each KEEP decision includes a reason string", async () => {
    const result = await runAutoresearchRatchet(BASE_PARAMS);
    for (const iter of result.iterations) {
      if (iter.decision === "KEEP") {
        expect(iter.reason.length).toBeGreaterThan(0);
      }
    }
  });

  it("baseline values are populated from assessVttRisk output", async () => {
    const result = await runAutoresearchRatchet(BASE_PARAMS);
    expect(result.baseline.hauntScore).toBeGreaterThanOrEqual(0);
    expect(result.baseline.hauntScore).toBeLessThanOrEqual(100);
    expect(result.baseline.vttIndex).toBeGreaterThanOrEqual(0);
    expect(result.baseline.vttIndex).toBeLessThanOrEqual(6);
    expect(result.baseline.wallUValue).toBeCloseTo(2.1, 5);
    expect(result.baseline.epcScore).toBe(42);
  });

  it("custom budget cap is respected — no KEEP iteration exceeds it", async () => {
    const tightBudget = { ...BASE_PARAMS, budgetCapGBP: 2000 };
    const result = await runAutoresearchRatchet(tightBudget);
    for (const iter of result.iterations) {
      if (iter.decision === "KEEP") {
        expect(iter.cumulativeCostGBP).toBeLessThanOrEqual(2000);
      }
    }
  });

  it("keptInterventions array matches KEEP iterations", async () => {
    const result = await runAutoresearchRatchet(BASE_PARAMS);
    const keepIds = result.iterations
      .filter((it) => it.decision === "KEEP")
      .map((it) => it.interventionId);
    const keptIds = result.keptInterventions.map((k) => k.id);
    expect(keptIds).toEqual(keepIds);
  });
});

describe("RETROFIT_CATALOG shape", () => {
  it("has 8 entries", () => {
    expect(RETROFIT_CATALOG).toHaveLength(8);
  });

  it("every entry has id, costGBP and deltaEpcScore", () => {
    for (const item of RETROFIT_CATALOG) {
      expect(typeof item.id).toBe("string");
      expect(item.costGBP).toBeGreaterThan(0);
      expect(typeof item.deltaEpcScore).toBe("number");
    }
  });

  it("catalog costs match spec values", () => {
    const byId = Object.fromEntries(RETROFIT_CATALOG.map((c) => [c.id, c]));
    expect(byId["cavity-wall-insulation"].costGBP).toBe(1400);
    expect(byId["internal-wall-insulation"].costGBP).toBe(6500);
    expect(byId["loft-insulation-270mm"].costGBP).toBe(900);
    expect(byId["piv-ventilation"].costGBP).toBe(1250);
    expect(byId["mvhr-ventilation"].costGBP).toBe(4800);
    expect(byId["double-glazing"].costGBP).toBe(5200);
    expect(byId["smart-trv-balancing"].costGBP).toBe(650);
    expect(byId["draught-proofing"].costGBP).toBe(450);
  });

  it("building-physics guards: solid brick NEVER gets cavity wall fill", async () => {
    const result = await runAutoresearchRatchet({
      ...BASE_PARAMS,
      wallDescription: "Solid brick, as built, no insulation (assumed)",
      roofDescription: "Pitched, 270 mm loft insulation",
      windowDescription: "Fully double glazed",
    });
    const proposedIds = result.iterations.map((it) => it.interventionId);
    expect(proposedIds).not.toContain("cavity-wall-insulation");
    expect(proposedIds).not.toContain("loft-insulation-270mm");
    expect(proposedIds).not.toContain("double-glazing");
    for (const it of result.iterations) {
      if (it.decision === "KEEP") {
        expect(it.deltaHaunt).toBeLessThanOrEqual(0);
      }
    }
  });

  it("building-physics guards: glazing NEVER degrades wall U-value and draught-proofing never falsely lowers RH", () => {
    const byId = Object.fromEntries(RETROFIT_CATALOG.map((c) => [c.id, c]));
    expect(byId["double-glazing"].newWallUValue).toBeUndefined();
    expect(byId["draught-proofing"].deltaRhPct).toBeGreaterThanOrEqual(0);
    expect(
      isInterventionEligible(byId["cavity-wall-insulation"], {
        wallDescription: "Cavity wall, as built, no insulation",
        currentWallUValue: 1.5,
      }).eligible,
    ).toBe(true);
    expect(
      isInterventionEligible(byId["loft-insulation-270mm"], {
        wallDescription: "Solid brick, no insulation",
        roofDescription: "(another dwelling above)",
        currentWallUValue: 2.1,
      }).eligible,
    ).toBe(false);
  });
});
