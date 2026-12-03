import { describe, expect, it } from "vitest";
import {
  runAutoresearchRatchet,
  RETROFIT_CATALOG,
  isInterventionEligible,
  detectAlreadyPresentMeasures,
  RESIDUAL_HAUNT_FLOOR,
} from "@/lib/autoresearch";
import type { AutoresearchResult } from "@/lib/types";

// Shared fixture - solid-brick worst-case scenario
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

  it("custom budget cap is respected - no KEEP iteration exceeds it", async () => {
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
  it("has 9 entries including humidistat extractor fans", () => {
    expect(RETROFIT_CATALOG).toHaveLength(9);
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

describe("fabric awareness (regression: 331 Smithdown Road review)", () => {
  // EPC 73/C, solid brick uninsulated, 270 mm loft insulation already present.
  const SMITHDOWN_PARAMS = {
    wallDescription: "Solid brick, no insulation. Loft insulation 270mm.",
    currentWallUValue: 2.1,
    epcScore: 73,
    epcBand: "C",
    indoor: { indoorTempC: 19, indoorRhPct: 62 },
    outdoorTempC: 7.5,
    outdoorRhPct: 82,
    hourlyForecast: [],
    budgetCapGBP: 10000,
    maxIterations: 5,
    disableNetwork: true,
    fabricNotes: "Pitched, 270 mm loft insulation | Suspended, no insulation (assumed) | Fully double glazed",
  } as const;

  it("never recommends loft insulation the EPC already lists as present", async () => {
    const result = await runAutoresearchRatchet(SMITHDOWN_PARAMS);
    const keptIds = result.keptInterventions.map((k) => k.id);
    expect(keptIds).not.toContain("loft-insulation-270mm");
    expect(keptIds).not.toContain("double-glazing");
  });

  it("never recommends cavity fill for a solid-brick wall (no cavity to fill)", async () => {
    const result = await runAutoresearchRatchet(SMITHDOWN_PARAMS);
    const keptIds = result.keptInterventions.map((k) => k.id);
    expect(keptIds).not.toContain("cavity-wall-insulation");
  });

  it("never keeps both PIV and MVHR ventilation systems", async () => {
    const result = await runAutoresearchRatchet(BASE_PARAMS);
    const keptIds = result.keptInterventions.map((k) => k.id);
    expect(keptIds.includes("piv-ventilation") && keptIds.includes("mvhr-ventilation")).toBe(false);
    const smithdown = await runAutoresearchRatchet(SMITHDOWN_PARAMS);
    const kept2 = smithdown.keptInterventions.map((k) => k.id);
    expect(kept2.includes("piv-ventilation") && kept2.includes("mvhr-ventilation")).toBe(false);
  });

  it("never reports absolute-zero mould risk after an intervention", async () => {
    const result = await runAutoresearchRatchet(SMITHDOWN_PARAMS);
    expect(result.finalState.hauntScore).toBeGreaterThan(0);
    expect(result.finalState.hauntScore).toBeGreaterThanOrEqual(RESIDUAL_HAUNT_FLOOR);
    expect(result.finalState.vttIndex).toBeGreaterThan(0);
    for (const iter of result.iterations) {
      if (iter.decision === "KEEP") {
        expect(iter.afterHaunt).toBeGreaterThan(0);
        expect(iter.afterVtt).toBeGreaterThan(0);
      }
    }
  });

  it("EPC cannot climb steeply from non-fabric measures alone", async () => {
    const result = await runAutoresearchRatchet(SMITHDOWN_PARAMS);
    // 73 + 14 (internal wall insulation) + up to 4 (NON_FABRIC_EPC_CAP:
    // PIV +1, draught-proofing +1, smart TRV +2) = 91 max on the live Groq
    // path (89 on offline deterministic path); the old planner hit 96 with
    // zero wall U-value improvement.
    expect(result.finalState.epcScore).toBeLessThanOrEqual(91);
    expect(result.finalState.epcScore).toBeGreaterThanOrEqual(result.baseline.epcScore);
  });
});

describe("detectAlreadyPresentMeasures", () => {
  it("detects 270 mm loft insulation from the roofs string", () => {
    const present = detectAlreadyPresentMeasures(
      "Solid brick, no insulation",
      "Pitched, 270 mm loft insulation",
    );
    expect(present.has("loft-insulation-270mm")).toBe(true);
  });

  it("does not treat 'no insulation' on the walls as negating loft insulation", () => {
    const present = detectAlreadyPresentMeasures(
      "Solid brick, no insulation",
      "Pitched, 270 mm loft insulation",
    );
    expect(present.has("loft-insulation-270mm")).toBe(true);
    expect(present.has("cavity-wall-insulation")).toBe(true);
  });

  it("does not detect loft insulation when the roof has none", () => {
    const present = detectAlreadyPresentMeasures(
      "Solid brick, no insulation",
      "Pitched, no insulation (assumed)",
    );
    expect(present.has("loft-insulation-270mm")).toBe(false);
  });

  it("treats solid brick as having no cavity to fill", () => {
    const present = detectAlreadyPresentMeasures("Solid brick, no insulation", "");
    expect(present.has("cavity-wall-insulation")).toBe(true);
  });
});
