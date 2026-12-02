import type {
  AutoresearchIntervention,
  AutoresearchIteration,
  AutoresearchResult,
  IndoorAssumptions,
  HourlyWeatherPoint,
} from "@/lib/types";
import { assessVttRisk } from "@/lib/vtt-engine";
import { assessMees2030 } from "@/lib/mees-2030";

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export const RETROFIT_CATALOG: AutoresearchIntervention[] = [
  {
    id: "cavity-wall-insulation",
    name: "Cavity wall insulation",
    costGBP: 1400,
    newWallUValue: 0.45,
    deltaEpcScore: 10,
    summary: "Pumped mineral-fibre fill into existing cavity, reducing wall U-value to 0.45 W/m²K.",
  },
  {
    id: "internal-wall-insulation",
    name: "Internal wall insulation",
    costGBP: 6500,
    newWallUValue: 0.35,
    deltaEpcScore: 14,
    summary: "Rigid insulation board fixed to inner face of external walls, reducing wall U-value to 0.35 W/m²K.",
  },
  {
    id: "loft-insulation-270mm",
    name: "Loft insulation 270 mm",
    costGBP: 900,
    deltaIndoorTempC: 0.6,
    deltaEpcScore: 5,
    summary: "270 mm mineral wool quilt laid between and over joists in a cold loft.",
  },
  {
    id: "piv-ventilation",
    name: "Positive input ventilation (PIV)",
    costGBP: 1250,
    deltaRhPct: -11,
    // Ventilation alone does not change the SAP fabric score much: EPC gain
    // is small. Do not let non-fabric measures drive a large EPC climb.
    deltaEpcScore: 1,
    summary: "Loft-mounted PIV unit circulates filtered air, reducing indoor relative humidity by approximately 11 percentage points.",
  },
  {
    id: "mvhr-ventilation",
    name: "Mechanical ventilation with heat recovery (MVHR)",
    costGBP: 4800,
    deltaRhPct: -15,
    // As above: a ventilation unit is not a fabric upgrade; keep its EPC
    // contribution small so the EPC total stays tied to real fabric work.
    deltaEpcScore: 2,
    summary: "Whole-house MVHR system recovers heat from exhaust air and reduces indoor humidity by approximately 15 percentage points.",
  },
  {
    id: "double-glazing",
    name: "Double glazing (full replacement)",
    costGBP: 5200,
    newWallUValue: 0.85,
    deltaIndoorTempC: 0.5,
    deltaEpcScore: 6,
    summary: "Full double-glazing replacement improves effective fabric U-value and raises indoor temperature estimate by 0.5 °C.",
  },
  {
    id: "smart-trv-balancing",
    name: "Smart TRV balancing",
    costGBP: 650,
    deltaIndoorTempC: 1.1,
    // Controls-only measure: small EPC contribution, not a fabric upgrade.
    deltaEpcScore: 2,
    summary: "Thermostatic radiator valves with smart controls and room-by-room balancing, estimated to raise average indoor temperature by 1.1 °C.",
  },
  {
    id: "draught-proofing",
    name: "Draught proofing",
    costGBP: 450,
    deltaIndoorTempC: 0.4,
    deltaRhPct: -4,
    // Sealing gaps helps comfort but is not a fabric upgrade; small EPC gain.
    deltaEpcScore: 1,
    summary: "Sealing gaps around windows, doors and floorboards reduces cold-air infiltration and lowers indoor humidity slightly.",
  },
];

// ---------------------------------------------------------------------------
// Fabric awareness
// ---------------------------------------------------------------------------
//
// The EPC already records some measures as present (e.g. "Pitched, 270 mm
// loft insulation"). Recommending those again is physically wrong, so the
// ratchet excludes any catalogue measure the supplied fabric text already
// evidences. Detection is deliberately conservative: a measure is treated
// as present only on a positive match with no loft/wall-specific negation
// ("no loft insulation", "loft insulation: none") nearby. "No insulation"
// on the walls must NOT cancel a loft-insulation match, so negations are
// checked per element, not on the whole string.

// A home can only sensibly have ONE whole-house ventilation system. Keeping
// both PIV and MVHR wastes budget and double-counts the same humidity drop.
function ventilationSibling(id: string): string | null {
  if (id === "piv-ventilation") return "mvhr-ventilation";
  if (id === "mvhr-ventilation") return "piv-ventilation";
  return null;
}

// Residual risk is never zero: one intervention cannot remove every mould
// driver (cold bridges, occupancy moisture, weather) in a real home. The
// planner therefore floors the reported post-intervention risk instead of
// ever claiming absolute-zero mould risk.
export const RESIDUAL_HAUNT_FLOOR = 8;
export const RESIDUAL_VTT_FLOOR = 0.4;

// EPC gains are tied to fabric work. Non-fabric measures (ventilation,
// draught proofing, controls) may each add a little, but their combined
// EPC gain is capped so the score cannot climb steeply while the wall
// U-value stays unchanged.
const NON_FABRIC_IDS = new Set([
  "piv-ventilation",
  "mvhr-ventilation",
  "smart-trv-balancing",
  "draught-proofing",
]);
export const NON_FABRIC_EPC_CAP = 4;

export function detectAlreadyPresentMeasures(
  wallDescription: string,
  fabricNotes = "",
): Set<string> {
  const walls = wallDescription.toLowerCase();
  const fabric = fabricNotes.toLowerCase();
  // Joined with " | " so per-element checks (below) see the walls and the
  // roofs/floors/windows as separate elements.
  const all = [walls, fabric].filter(Boolean).join(" | ");
  const present = new Set<string>();

  // Loft: check each element separately (split on | ; and sentence ends).
  // A "no insulation" recorded for one element (e.g. the suspended floor)
  // must NOT cancel loft insulation recorded for the roof — the previous
  // whole-string negation did exactly that for
  // "loft insulation | suspended, no insulation".
  const loftSegments = all.split(/[|;.]/);
  const loftPresent = loftSegments.some((seg) => {
    const s = seg.toLowerCase();
    const mentionsLoft = s.includes("loft") || /270\s*mm|300\s*mm/.test(s);
    if (!mentionsLoft) return false;
    if (/no insulation|uninsulated|\bnone\b|missing|not present/.test(s)) return false;
    return /insulat|270\s*mm|300\s*mm/.test(s);
  });
  if (loftPresent) {
    present.add("loft-insulation-270mm");
  }

  // Cavity fill needs a cavity. Solid brick / solid stone / system-built
  // walls have none to fill, and an already-filled cavity needs no refill.
  if (
    /solid brick|solid wall|solid stone|stone wall|system built|no cavity/.test(walls) ||
    /filled cavity|cavity.{0,20}insulat|insulated cavity/.test(all)
  ) {
    present.add("cavity-wall-insulation");
  }

  // Internal wall insulation already fitted.
  if (/internal wall insulation|internal.{0,20}insulat/.test(all)) {
    present.add("internal-wall-insulation");
  }

  // Glazing already double/triple glazed (and not single glazed).
  if (
    (/double glaz|triple glaz/.test(all)) &&
    !/single glaz/.test(all)
  ) {
    present.add("double-glazing");
  }

  // Ventilation already present.
  if (/positive input ventilation|\bpiv\b|mechanical ventilation|mvhr/.test(all)) {
    present.add("piv-ventilation");
    present.add("mvhr-ventilation");
  }

  // Controls / draught proofing already present.
  if (/thermostatic radiator|\btrv\b/.test(all)) present.add("smart-trv-balancing");
  if (/draught[- ]proof/.test(all)) present.add("draught-proofing");

  return present;
}

// ---------------------------------------------------------------------------
// Ratchet params
// ---------------------------------------------------------------------------

interface RatchetParams {
  wallDescription: string;
  currentWallUValue?: number;
  epcScore: number;
  epcBand: string;
  indoor: IndoorAssumptions;
  outdoorTempC: number;
  outdoorRhPct: number;
  hourlyForecast: readonly HourlyWeatherPoint[];
  budgetCapGBP?: number;
  maxIterations?: number;
  disableNetwork?: boolean;
  // Free-text EPC fabric evidence beyond the walls string (roofs, floors,
  // windows), e.g. "Pitched, 270 mm loft insulation | Suspended, no
  // insulation (assumed) | Fully double glazed". Used only to skip measures
  // the EPC already lists as present.
  fabricNotes?: string;
  // Explicit catalogue ids already installed, when the caller knows them.
  existingMeasureIds?: string[];
}

// ---------------------------------------------------------------------------
// Groq proposal type
// ---------------------------------------------------------------------------

interface GroqProposal {
  interventionId: string;
  rationale: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildSystemPrompt(
  catalog: AutoresearchIntervention[],
  kept: AutoresearchIteration[],
  discarded: AutoresearchIteration[],
  remainingBudgetGBP: number,
  currentHaunt: number,
  currentEpc: number,
  excludedIds: string[] = [],
  fabricEvidence = "",
): string {
  const candidateList = catalog.map((c) => `- id: "${c.id}", name: "${c.name}", cost: £${c.costGBP}, summary: ${c.summary}`).join("\n");
  const keptIds = kept.map((k) => k.interventionId).join(", ") || "none";
  const discardedIds = discarded.map((d) => `${d.interventionId} (${d.reason})`).join(", ") || "none";
  const excludedLine =
    excludedIds.length > 0
      ? `Already installed or not applicable to this home (NEVER propose these): ${excludedIds.join(", ")}.`
      : "No measures are excluded for this home.";
  const fabricLine = fabricEvidence
    ? `EPC fabric evidence for this home: ${fabricEvidence}`
    : "No EPC fabric evidence supplied beyond the wall description.";

  return [
    "You are a UK building retrofit adviser evaluating which intervention to propose next.",
    "Rules: respond ONLY with a valid JSON object { \"interventionId\": \"<id>\", \"rationale\": \"<one sentence>\" }.",
    "Pick one intervention from the remaining candidates that is most likely to reduce mould risk.",
    "Never use forbidden words: proves, detects, diagnoses, guaranteed.",
    "Never recommend a measure the EPC already lists as installed, and never recommend both PIV and MVHR ventilation systems for the same home — one whole-house ventilation system only.",
    "",
    fabricLine,
    excludedLine,
    "",
    `Current haunt score (0-100, lower is better): ${currentHaunt}`,
    `Current EPC score (higher is better): ${currentEpc}`,
    `Remaining budget: £${Math.round(remainingBudgetGBP)}`,
    "",
    "Remaining candidate interventions:",
    candidateList,
    "",
    `Already kept: ${keptIds}`,
    `Already discarded: ${discardedIds}`,
  ].join("\n");
}

async function groqPropose(
  candidateIds: string[],
  catalog: AutoresearchIntervention[],
  kept: AutoresearchIteration[],
  discarded: AutoresearchIteration[],
  remainingBudgetGBP: number,
  currentHaunt: number,
  currentEpc: number,
  excludedIds: string[] = [],
  fabricEvidence = "",
): Promise<GroqProposal | null> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;

  const remaining = catalog.filter((c) => candidateIds.includes(c.id));
  if (remaining.length === 0) return null;

  const systemPrompt = buildSystemPrompt(remaining, kept, discarded, remainingBudgetGBP, currentHaunt, currentEpc, excludedIds, fabricEvidence);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const model = process.env.GROQ_MODEL ?? "qwen/qwen3.8-27b";
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: "Propose the single best intervention from the remaining candidates." },
        ],
        response_format: { type: "json_object" },
        temperature: 0.3,
        max_tokens: 256,
      }),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!res.ok) return null;

    const json = await res.json() as { choices?: Array<{ message?: { content?: string } }> };
    const content = json?.choices?.[0]?.message?.content;
    if (!content) return null;

    const parsed: unknown = JSON.parse(content);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      typeof (parsed as Record<string, unknown>).interventionId !== "string" ||
      typeof (parsed as Record<string, unknown>).rationale !== "string"
    ) {
      return null;
    }

    const proposal = parsed as GroqProposal;
    if (!candidateIds.includes(proposal.interventionId)) return null;
    return proposal;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

function deterministicPick(
  candidateIds: string[],
  catalog: AutoresearchIntervention[],
): GroqProposal {
  // Pick the cheapest remaining candidate (maximises reach within budget)
  const candidates = catalog.filter((c) => candidateIds.includes(c.id));
  candidates.sort((a, b) => a.costGBP - b.costGBP);
  const pick = candidates[0];
  return {
    interventionId: pick.id,
    rationale: `Deterministic fallback: selected "${pick.name}" as the lowest-cost remaining intervention to reduce mould risk.`,
  };
}

// ---------------------------------------------------------------------------
// Main ratchet
// ---------------------------------------------------------------------------

export async function runAutoresearchRatchet(params: RatchetParams): Promise<AutoresearchResult> {
  const {
    wallDescription,
    currentWallUValue,
    epcScore,
    indoor,
    outdoorTempC,
    outdoorRhPct,
    hourlyForecast,
    budgetCapGBP = 10000,
    maxIterations = 5,
    disableNetwork = false,
    fabricNotes = "",
    existingMeasureIds = [],
  } = params;

  // Fabric-aware exclusions: never propose a measure the EPC already lists
  // as present, or one that cannot apply to this wall type (e.g. cavity
  // fill on solid brick). These stay excluded for the whole run and are
  // also passed to the LLM prompt so it cannot re-propose them.
  const excludedIds = new Set<string>([
    ...detectAlreadyPresentMeasures(wallDescription, fabricNotes),
    ...existingMeasureIds,
  ]);
  const fabricEvidence = [wallDescription, fabricNotes].filter(Boolean).join(" | ");
  // The ventilation sibling of a kept system is excluded once chosen.
  const blockedVentilation = new Set<string>();

  // Baseline evaluation
  const baselineVtt = assessVttRisk({
    wallDescription,
    indoor,
    outdoorTempC,
    outdoorRhPct,
    hourlyForecast: [...hourlyForecast],
    overrideWallUValue: currentWallUValue,
  });

  const baseline = {
    hauntScore: baselineVtt.hauntScore,
    vttIndex: baselineVtt.vttIndex,
    epcScore,
    wallUValue: baselineVtt.wallUValue,
  };

  // Running state
  let currentHaunt = baseline.hauntScore;
  let currentVtt = baseline.vttIndex;
  let currentEpc = epcScore;
  let currentUValue = baseline.wallUValue;
  let currentIndoor = { ...indoor };
  let cumulativeCost = 0;
  // EPC points earned so far from non-fabric measures (capped: see
  // NON_FABRIC_EPC_CAP). Fabric measures are uncapped — they change the
  // U-value the EPC score is actually tied to.
  let nonFabricEpcGain = 0;

  const iterations: AutoresearchIteration[] = [];
  const keptInterventions: AutoresearchIntervention[] = [];
  const usedIds = new Set<string>();

  let groqSucceeded = false;

  for (let i = 1; i <= maxIterations; i++) {
    const remainingCandidates = RETROFIT_CATALOG.filter(
      (c) =>
        !usedIds.has(c.id) &&
        !excludedIds.has(c.id) &&
        !blockedVentilation.has(c.id) &&
        cumulativeCost + c.costGBP <= budgetCapGBP,
    ).map((c) => c.id);

    if (remainingCandidates.length === 0) {
      // No candidates left within budget — pad remaining iterations as DISCARD
      for (let j = i; j <= maxIterations; j++) {
        iterations.push({
          iteration: j,
          interventionId: "none",
          interventionName: "No candidate",
          proposalRationale: "No remaining interventions within budget.",
          costGBP: 0,
          cumulativeCostGBP: cumulativeCost,
          beforeHaunt: currentHaunt,
          afterHaunt: currentHaunt,
          deltaHaunt: 0,
          beforeVtt: currentVtt,
          afterVtt: currentVtt,
          deltaVtt: 0,
          beforeEpc: currentEpc,
          afterEpc: currentEpc,
          deltaEpc: 0,
          decision: "DISCARD",
          reason: "Budget exhausted or no remaining candidates.",
        });
      }
      break;
    }

    // Propose
    let proposal: GroqProposal;
    if (!disableNetwork && !!(process.env.GROQ_API_KEY)) {
      const groqResult = await groqPropose(
        remainingCandidates,
        RETROFIT_CATALOG,
        iterations.filter((it) => it.decision === "KEEP"),
        iterations.filter((it) => it.decision === "DISCARD"),
        budgetCapGBP - cumulativeCost,
        currentHaunt,
        currentEpc,
        [...excludedIds, ...blockedVentilation],
        fabricEvidence,
      );
      if (groqResult) {
        groqSucceeded = true;
        proposal = groqResult;
      } else {
        proposal = deterministicPick(remainingCandidates, RETROFIT_CATALOG);
      }
    } else {
      proposal = deterministicPick(remainingCandidates, RETROFIT_CATALOG);
    }

    // Guard: proposed id must still be in candidates (Groq could hallucinate)
    if (!remainingCandidates.includes(proposal.interventionId)) {
      proposal = deterministicPick(remainingCandidates, RETROFIT_CATALOG);
    }

    const intervention = RETROFIT_CATALOG.find((c) => c.id === proposal.interventionId)!;

    // Build hypothetical post-intervention state
    const newUValue = intervention.newWallUValue ?? currentUValue;
    const newIndoor: IndoorAssumptions = {
      indoorTempC: currentIndoor.indoorTempC + (intervention.deltaIndoorTempC ?? 0),
      indoorRhPct: currentIndoor.indoorRhPct + (intervention.deltaRhPct ?? 0),
    };

    // Evaluate deterministically — LLM never invents physics numbers
    const afterVttAssessment = assessVttRisk({
      wallDescription,
      indoor: newIndoor,
      outdoorTempC,
      outdoorRhPct,
      hourlyForecast: [...hourlyForecast],
    overrideWallUValue: newUValue,
    });

    const afterHauntRaw = afterVttAssessment.hauntScore;
    const afterVttRaw = afterVttAssessment.vttIndex;
    // Residual-risk floor: no single intervention takes a real home to
    // absolute-zero mould risk. Report the floored values so the plan can
    // never claim haunt 0 / VTT 0.
    const afterHaunt = Math.max(RESIDUAL_HAUNT_FLOOR, afterHauntRaw);
    const afterVtt = Math.max(RESIDUAL_VTT_FLOOR, afterVttRaw);
    // Tie EPC deltas to real savings: cap the EPC gain a non-fabric
    // measure can still add once the non-fabric cap is reached, so the
    // score cannot climb steeply while the wall U-value is unchanged.
    // EPC scores are also hard-capped at 100.
    let effectiveDeltaEpc = intervention.deltaEpcScore;
    if (NON_FABRIC_IDS.has(intervention.id)) {
      effectiveDeltaEpc = Math.max(
        0,
        Math.min(effectiveDeltaEpc, NON_FABRIC_EPC_CAP - nonFabricEpcGain),
      );
    }
    const afterEpc = Math.min(100, currentEpc + effectiveDeltaEpc);
    const deltaHaunt = afterHaunt - currentHaunt;
    const deltaVtt = afterVtt - currentVtt;
    const deltaEpc = afterEpc - currentEpc;
    const newCumulative = cumulativeCost + intervention.costGBP;

    // Ratchet rule: KEEP only if the home is not made worse. A measure is
    // kept when it reduces mould risk, or when it leaves risk unchanged
    // and improves the EPC. A measure that INCREASES the haunt score is
    // never kept, even if it adds EPC points — this planner's job is mould
    // risk first. (The old rule `deltaHaunt < 0 || deltaEpc > 0` kept
    // measures such as smart TRVs that raised modelled risk while adding
    // EPC points, because warming a room at fixed RH raises surface RH
    // in this model.)
    const improvesRisk =
      deltaHaunt <= 0 && (deltaHaunt < 0 || deltaEpc > 0);
    const withinBudget = newCumulative <= budgetCapGBP;
    const notUsed = !usedIds.has(intervention.id);

    let decision: "KEEP" | "DISCARD";
    let reason: string;

    if (!notUsed) {
      decision = "DISCARD";
      reason = "Intervention already applied.";
    } else if (!withinBudget) {
      decision = "DISCARD";
      reason = `Cumulative cost £${newCumulative.toLocaleString("en-GB")} would exceed budget cap £${budgetCapGBP.toLocaleString("en-GB")}.`;
    } else if (!improvesRisk) {
      decision = "DISCARD";
      reason = `No improvement: deltaHaunt=${deltaHaunt.toFixed(1)}, deltaEpc=${deltaEpc}. Ratchet requires deltaHaunt < 0, or deltaHaunt = 0 with deltaEpc > 0; a measure that raises the haunt score is never kept.`;
    } else {
      decision = "KEEP";
      reason = `Improvement accepted: deltaHaunt=${deltaHaunt.toFixed(1)}, deltaEpc=+${deltaEpc}, cost £${intervention.costGBP.toLocaleString("en-GB")}.`;
    }

    iterations.push({
      iteration: i,
      interventionId: intervention.id,
      interventionName: intervention.name,
      proposalRationale: proposal.rationale,
      costGBP: intervention.costGBP,
      cumulativeCostGBP: decision === "KEEP" ? newCumulative : cumulativeCost,
      beforeHaunt: currentHaunt,
      afterHaunt,
      deltaHaunt,
      beforeVtt: currentVtt,
      afterVtt,
      deltaVtt,
      beforeEpc: currentEpc,
      afterEpc,
      deltaEpc,
      decision,
      reason,
    });

    // Apply ratchet
    usedIds.add(intervention.id);
    if (decision === "KEEP") {
      currentHaunt = afterHaunt;
      currentVtt = afterVtt;
      currentEpc = afterEpc;
      currentUValue = newUValue;
      currentIndoor = newIndoor;
      cumulativeCost = newCumulative;
      if (NON_FABRIC_IDS.has(intervention.id)) nonFabricEpcGain += deltaEpc;
      // One whole-house ventilation system only: block its sibling.
      const sibling = ventilationSibling(intervention.id);
      if (sibling) blockedVentilation.add(sibling);
      keptInterventions.push(intervention);
    }
  }

  const meesResult = assessMees2030(currentEpc, params.epcBand);

  return {
    reasoner: groqSucceeded ? "qwen/qwen3.8-27b" : "deterministic-fallback",
    budgetCapGBP,
    baseline,
    finalState: {
      hauntScore: currentHaunt,
      vttIndex: currentVtt,
      epcScore: currentEpc,
      wallUValue: currentUValue,
      totalSpendGBP: cumulativeCost,
      compliant2030: meesResult.compliant2030,
    },
    iterations,
    keptInterventions,
  };
}

