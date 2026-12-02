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
    deltaEpcScore: 2,
    summary: "Loft-mounted PIV unit circulates filtered air, reducing indoor relative humidity by approximately 11 percentage points.",
  },
  {
    id: "mvhr-ventilation",
    name: "Mechanical ventilation with heat recovery (MVHR)",
    costGBP: 4800,
    deltaRhPct: -15,
    deltaEpcScore: 4,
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
    deltaEpcScore: 3,
    summary: "Thermostatic radiator valves with smart controls and room-by-room balancing, estimated to raise average indoor temperature by 1.1 °C.",
  },
  {
    id: "draught-proofing",
    name: "Draught proofing",
    costGBP: 450,
    deltaIndoorTempC: 0.4,
    deltaRhPct: -4,
    deltaEpcScore: 2,
    summary: "Sealing gaps around windows, doors and floorboards reduces cold-air infiltration and lowers indoor humidity slightly.",
  },
];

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
): string {
  const candidateList = catalog.map((c) => `- id: "${c.id}", name: "${c.name}", cost: £${c.costGBP}, summary: ${c.summary}`).join("\n");
  const keptIds = kept.map((k) => k.interventionId).join(", ") || "none";
  const discardedIds = discarded.map((d) => `${d.interventionId} (${d.reason})`).join(", ") || "none";

  return [
    "You are a UK building retrofit adviser evaluating which intervention to propose next.",
    "Rules: respond ONLY with a valid JSON object { \"interventionId\": \"<id>\", \"rationale\": \"<one sentence>\" }.",
    "Pick one intervention from the remaining candidates that is most likely to reduce mould risk.",
    "Never use forbidden words: proves, detects, diagnoses, guaranteed.",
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
): Promise<GroqProposal | null> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;

  const remaining = catalog.filter((c) => candidateIds.includes(c.id));
  if (remaining.length === 0) return null;

  const systemPrompt = buildSystemPrompt(remaining, kept, discarded, remainingBudgetGBP, currentHaunt, currentEpc);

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
  } = params;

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

  const iterations: AutoresearchIteration[] = [];
  const keptInterventions: AutoresearchIntervention[] = [];
  const usedIds = new Set<string>();

  let groqSucceeded = false;

  for (let i = 1; i <= maxIterations; i++) {
    const remainingCandidates = RETROFIT_CATALOG.filter(
      (c) => !usedIds.has(c.id) && cumulativeCost + c.costGBP <= budgetCapGBP,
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

    const afterHaunt = afterVttAssessment.hauntScore;
    const afterVtt = afterVttAssessment.vttIndex;
    const afterEpc = currentEpc + intervention.deltaEpcScore;
    const deltaHaunt = afterHaunt - currentHaunt;
    const deltaVtt = afterVtt - currentVtt;
    const deltaEpc = intervention.deltaEpcScore;
    const newCumulative = cumulativeCost + intervention.costGBP;

    // Ratchet rule: KEEP only if improvement AND within budget AND not duplicate
    const improvesRisk = deltaHaunt < 0 || deltaEpc > 0;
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
      reason = `No improvement: deltaHaunt=${deltaHaunt.toFixed(1)}, deltaEpc=${deltaEpc}. Ratchet requires deltaHaunt < 0 or deltaEpc > 0.`;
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
      keptInterventions.push(intervention);
    }
  }

  const meesResult = assessMees2030(currentEpc, params.epcBand);

  return {
    reasoner: groqSucceeded ? "groq/qwen3.8-27b" : "deterministic-fallback",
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

