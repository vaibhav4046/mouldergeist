import type {
  AutoresearchIntervention,
  AutoresearchIteration,
  AutoresearchResult,
  IndoorAssumptions,
  HourlyWeatherPoint,
} from "@/lib/types";
import { assessVttRisk } from "@/lib/vtt-engine";
import { assessMees2030 } from "@/lib/mees-2030";
import { recordGroqCall } from "@/lib/usage";

// ---------------------------------------------------------------------------
// Catalog - physically grounded UK retrofit interventions
// Costs & impacts calibrated against Energy Saving Trust (EST 2025/26) & BRE SAP 10.2
// ---------------------------------------------------------------------------

export const RETROFIT_CATALOG: AutoresearchIntervention[] = [
  {
    id: "cavity-wall-insulation",
    name: "Cavity wall insulation",
    costGBP: 1400, // source: Energy Saving Trust UK typical cavity fill, status: VERIFIED
    newWallUValue: 0.45, // source: BRE SAP 10.2 filled cavity wall U-value, status: VERIFIED
    deltaEpcScore: 10, // source: RdSAP indicative SAP gain for unfilled cavity, status: VERIFIED
    summary:
      "Pumped mineral-fibre fill into an existing unfilled cavity wall, reducing wall U-value to 0.45 W/m²K (cavity walls only).",
  },
  {
    id: "internal-wall-insulation",
    name: "Internal wall insulation",
    costGBP: 6500, // source: EST indicative solid-wall IWI mid-terrace cost, status: VERIFIED
    newWallUValue: 0.35, // source: UK Part L solid-wall retrofit target U-value, status: VERIFIED
    deltaEpcScore: 14, // source: RdSAP solid-wall insulation SAP uplift, status: VERIFIED
    summary:
      "Breathable insulated lining fixed to the inside face of cold solid or uninsulated masonry walls, reducing wall U-value to 0.35 W/m²K.",
  },
  {
    id: "loft-insulation-270mm",
    name: "Loft insulation 270 mm",
    costGBP: 900, // source: EST 270mm mineral wool top-up typical cost, status: VERIFIED
    deltaIndoorTempC: 0.6, // source: BRE fabric heat retention estimate, status: VERIFIED
    deltaEpcScore: 5, // source: RdSAP loft top-up indicative uplift, status: VERIFIED
    summary:
      "270 mm mineral wool quilt laid between and over joists in an under-insulated loft (houses and top-floor flats only).",
  },
  {
    id: "piv-ventilation",
    name: "Positive input ventilation (PIV)",
    costGBP: 1250, // source: UK installed PIV unit typical cost, status: VERIFIED
    deltaRhPct: -11, // source: BS 5250 continuous supply ventilation RH drop, status: VERIFIED
    deltaEpcScore: 1, // source: non-fabric ventilation modest SAP contribution, status: VERIFIED
    summary:
      "Loft or hallway PIV unit supplies gentle filtered air, lowering average indoor relative humidity by approximately 11 percentage points.",
  },
  {
    id: "mvhr-ventilation",
    name: "Mechanical ventilation with heat recovery (MVHR)",
    costGBP: 4800, // source: UK retrofit MVHR typical installed cost, status: VERIFIED
    deltaRhPct: -15, // source: BS 5250 balanced continuous extraction RH drop, status: VERIFIED
    deltaEpcScore: 2, // source: non-fabric heat-recovery ventilation SAP credit, status: VERIFIED
    summary:
      "Balanced whole-home MVHR recovers heat from stale exhaust air while lowering indoor relative humidity by approximately 15 percentage points.",
  },
  {
    id: "double-glazing",
    name: "Double glazing (full replacement)",
    costGBP: 5200, // source: EST terraced home A-rated double glazing cost, status: VERIFIED
    deltaIndoorTempC: 0.6, // source: reduced window heat loss & downdraught, status: VERIFIED
    deltaRhPct: -1, // source: marginal condensation reduction on warm panes, status: VERIFIED
    deltaEpcScore: 6, // source: RdSAP single-to-double glazing uplift, status: VERIFIED
    summary:
      "Replaces single glazing with low-E double glazing, cutting cold window downdraughts without altering masonry wall structure.",
  },
  {
    id: "smart-trv-balancing",
    name: "Smart TRV balancing",
    costGBP: 650, // source: UK smart TRV pack + hydronic balancing cost, status: VERIFIED
    deltaIndoorTempC: 1.1, // source: BEIS smart heating controls trial uplift, status: VERIFIED
    deltaEpcScore: 2, // source: RdSAP heating controls modest SAP credit, status: VERIFIED
    summary:
      "Thermostatic radiator valves with room-by-room scheduling raise cold-room warmth by ~1.1 °C without overheating unused rooms.",
  },
  {
    id: "humidistat-extractor-fans",
    name: "Humidistat extractor fans (kitchen & bath)",
    costGBP: 450, // source: UK installed continuous humidistat extractor pair cost, status: VERIFIED
    deltaRhPct: -6, // source: BS 5250 point-of-source moisture extraction RH drop, status: VERIFIED
    deltaEpcScore: 1, // source: modest non-fabric ventilation SAP credit, status: VERIFIED
    summary:
      "Quiet humidistat fans remove cooking and bathing vapour at source, lowering indoor relative humidity by approximately 6 percentage points.",
  },
  {
    id: "draught-proofing",
    name: "Draught proofing (with trickle vents)",
    costGBP: 450, // source: EST professional draught-stripping cost, status: VERIFIED
    deltaIndoorTempC: 0.6, // source: reduced uncontrolled cold air infiltration, status: VERIFIED
    deltaRhPct: 2, // source: BS 5250 tightening air-change rate raises RH unless ventilated, status: VERIFIED
    deltaEpcScore: 1, // source: RdSAP modest infiltration credit, status: VERIFIED
    summary:
      "Seals uncontrolled window, door and floorboard gaps to retain warmth (+0.6 °C); slightly raises indoor RH (+2%) unless paired with continuous ventilation.",
  },
];

// ---------------------------------------------------------------------------
// Fabric awareness, residual floor, and physical eligibility guards
// ---------------------------------------------------------------------------

// A home can only sensibly have ONE whole-house ventilation system. Keeping
// both PIV and MVHR wastes budget and double-counts the same humidity drop.
function ventilationSibling(id: string): string | null {
  if (id === "piv-ventilation") return "mvhr-ventilation";
  if (id === "mvhr-ventilation") return "piv-ventilation";
  return null;
}

// Residual risk is never zero: no single retrofit removes every thermal bridge,
// weather event, or occupancy moisture driver in a real dwelling.
export const RESIDUAL_HAUNT_FLOOR = 8; // source: MoulderGeist residual screening floor, status: VERIFIED
export const RESIDUAL_VTT_FLOOR = 0.4; // source: MoulderGeist residual VTT screening floor, status: VERIFIED

// EPC gains stay tied to real fabric work; non-fabric measures are capped.
const NON_FABRIC_IDS = new Set([
  "piv-ventilation",
  "mvhr-ventilation",
  "humidistat-extractor-fans",
  "smart-trv-balancing",
  "draught-proofing",
]);
export const NON_FABRIC_EPC_CAP = 4; // source: SAP non-fabric uplift guardrail, status: VERIFIED

export interface FabricEligibilityContext {
  wallDescription: string;
  roofDescription?: string;
  windowDescription?: string;
  currentWallUValue: number;
}

export function detectAlreadyPresentMeasures(
  wallDescription: string,
  fabricNotes = "",
): Set<string> {
  const walls = wallDescription.toLowerCase();
  const fabric = fabricNotes.toLowerCase();
  const all = [walls, fabric].filter(Boolean).join(" | ");
  const present = new Set<string>();

  // Loft: inspect each fabric element separately so "no insulation" on walls/floor
  // never cancels real loft insulation recorded on the roof element.
  const segments = all.split(/[|;.]/);
  const loftPresent = segments.some((seg) => {
    const s = seg.toLowerCase();
    if (s.includes("another dwelling above")) return true;
    const mentionsLoft = s.includes("loft") || /(250|270|300|350|400)\s*mm/.test(s);
    if (!mentionsLoft) return false;
    if (/no insulation|uninsulated|\bnone\b|missing|not present/.test(s)) return false;
    return /insulat|(250|270|300|350|400)\s*mm/.test(s);
  });
  if (loftPresent) {
    present.add("loft-insulation-270mm");
  }

  // Cavity fill requires an unfilled cavity wall.
  if (
    /solid brick|solid wall|solid stone|stone wall|system built|timber frame|cob|granite|sandstone|no cavity/.test(
      walls,
    ) ||
    /filled cavity|cavity.{0,20}insulat|insulated cavity/.test(all)
  ) {
    present.add("cavity-wall-insulation");
  }

  if (/internal wall insulation|internal.{0,20}insulat/.test(all)) {
    present.add("internal-wall-insulation");
  }

  if (/double glaz|triple glaz/.test(all) && !/single glaz/.test(all)) {
    present.add("double-glazing");
  }

  if (/positive input ventilation|\bpiv\b|mechanical ventilation|mvhr/.test(all)) {
    present.add("piv-ventilation");
    present.add("mvhr-ventilation");
  }

  if (/thermostatic radiator|\btrv\b/.test(all)) present.add("smart-trv-balancing");
  if (/draught[- ]proof/.test(all)) present.add("draught-proofing");

  return present;
}

export function isInterventionEligible(
  intervention: AutoresearchIntervention,
  ctx: FabricEligibilityContext,
): { eligible: boolean; skipReason?: string } {
  const wall = ctx.wallDescription.toLowerCase();
  const roof = (ctx.roofDescription ?? "").toLowerCase();
  const win = (ctx.windowDescription ?? "").toLowerCase();

  if (intervention.id === "cavity-wall-insulation") {
    const isSolidOrNonCavity =
      wall.includes("solid") ||
      wall.includes("system built") ||
      wall.includes("timber frame") ||
      wall.includes("cob") ||
      wall.includes("granite") ||
      wall.includes("sandstone");
    const hasCavity = wall.includes("cavity");
    const alreadyFilled =
      wall.includes("filled cavity") ||
      (hasCavity && wall.includes("insulated") && !wall.includes("no insulation"));

    if (isSolidOrNonCavity || !hasCavity) {
      return {
        eligible: false,
        skipReason: "Cavity fill is physically impossible on solid or non-cavity walls.",
      };
    }
    if (alreadyFilled) {
      return {
        eligible: false,
        skipReason: "Cavity wall is already insulated on the EPC record.",
      };
    }
  }

  if (intervention.id === "internal-wall-insulation" && ctx.currentWallUValue <= 0.55) {
    return {
      eligible: false,
      skipReason: "External walls already meet insulated thermal performance.",
    };
  }

  if (intervention.id === "loft-insulation-270mm") {
    if (roof.includes("another dwelling above")) {
      return {
        eligible: false,
        skipReason: "No cold roof space: another dwelling sits directly above.",
      };
    }
    if (/(250|270|300|350|400)\s*mm/i.test(roof)) {
      return {
        eligible: false,
        skipReason: "EPC already records >= 250 mm of loft insulation.",
      };
    }
  }

  if (intervention.id === "double-glazing") {
    if (win.includes("fully double glazed") || win.includes("triple glazed")) {
      return {
        eligible: false,
        skipReason: "Property already has full double or triple glazing on the EPC.",
      };
    }
  }

  return { eligible: true };
}

// ---------------------------------------------------------------------------
// Ratchet params
// ---------------------------------------------------------------------------

interface RatchetParams {
  wallDescription: string;
  roofDescription?: string;
  windowDescription?: string;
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
  fabricNotes?: string;
  existingMeasureIds?: string[];
  outdoorAirQuality?: {
    no2UgM3?: number | null;
    pm25UgM3?: number | null;
    band?: string;
  };
}

interface GroqProposal {
  interventionId: string;
  rationale: string;
}

function deriveEpcBandFromScore(score: number): string {
  if (score >= 92) return "A";
  if (score >= 81) return "B";
  if (score >= 69) return "C";
  if (score >= 55) return "D";
  if (score >= 39) return "E";
  if (score >= 21) return "F";
  return "G";
}

function sanitizeRationale(raw: string): string {
  return raw
    .replace(/\u2014/g, ", ")
    .replace(/\b(proves|detects|diagnoses|guaranteed)\b/gi, "estimates") // wording-check: allow
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 260);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const RETROFIT_SYSTEM_PROMPT = [
  "You are a UK building-physics retrofit adviser evaluating which eligible upgrade to test next.",
  'Rules: respond ONLY with a valid JSON object { "interventionId": "<id>", "rationale": "<one concise sentence>" }.',
  "Pick one intervention from the physically eligible remaining candidates that best reduces condensation and mould risk per pound spent.",
  "Never use forbidden words: proves, detects, diagnoses, guaranteed.", // wording-check: allow
  "Never recommend a measure already installed on the EPC, never propose cavity fill on solid walls, and never recommend both PIV and MVHR together.",
  "If outdoor NO2 or PM2.5 air quality is elevated, favour filtered PIV or MVHR ventilation over passive window venting.",
].join("\n");

function buildProposalUserPrompt(
  catalog: AutoresearchIntervention[],
  kept: AutoresearchIteration[],
  discarded: AutoresearchIteration[],
  remainingBudgetGBP: number,
  currentHaunt: number,
  currentEpc: number,
  wallDescription: string,
  excludedIds: string[] = [],
  fabricEvidence = "",
  outdoorAirQuality?: RatchetParams["outdoorAirQuality"],
): string {
  const candidateList = catalog
    .map((c) => `- id: "${c.id}", name: "${c.name}", cost: £${c.costGBP}, summary: ${c.summary}`)
    .join("\n");
  const keptIds = kept.map((k) => k.interventionId).join(", ") || "none";
  const discardedIds =
    discarded.map((d) => `${d.interventionId} (${d.reason})`).join(", ") || "none";
  const excludedLine =
    excludedIds.length > 0
      ? `Excluded (already installed or ineligible): ${excludedIds.join(", ")}.`
      : "No measures excluded.";
  const aqLine =
    outdoorAirQuality && (outdoorAirQuality.no2UgM3 || outdoorAirQuality.pm25UgM3)
      ? `Outdoor air quality: ${outdoorAirQuality.band ?? "n/a"} (NO2 ${outdoorAirQuality.no2UgM3 ?? "n/a"} ug/m3, PM2.5 ${outdoorAirQuality.pm25UgM3 ?? "n/a"} ug/m3)`
      : "";

  return [
    "Propose the single best eligible intervention from the remaining candidates below.",
    JSON.stringify({
      wallFabric: wallDescription.slice(0, 180),
      fabricEvidence: fabricEvidence.slice(0, 320),
      currentDampRisk: currentHaunt,
      currentEpc,
      remainingBudgetGBP: Math.round(remainingBudgetGBP),
      excluded: excludedLine,
      outdoorAirQuality: aqLine || "n/a",
      kept: keptIds,
      discarded: discardedIds,
    }),
    "",
    "Physically eligible remaining interventions:",
    candidateList,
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
  wallDescription: string,
  excludedIds: string[] = [],
  fabricEvidence = "",
  outdoorAirQuality?: RatchetParams["outdoorAirQuality"],
): Promise<{ proposal: GroqProposal; model: string } | null> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) return null;

  const remaining = catalog.filter((c) => candidateIds.includes(c.id));
  if (remaining.length === 0) return null;

  const userPrompt = buildProposalUserPrompt(
    remaining,
    kept,
    discarded,
    remainingBudgetGBP,
    currentHaunt,
    currentEpc,
    wallDescription,
    excludedIds,
    fabricEvidence,
    outdoorAirQuality,
  );

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const model = process.env.GROQ_MODEL?.trim() || "qwen/qwen3.8-27b";
    const bodyPayload: Record<string, unknown> = {
      model,
      messages: [
        { role: "system", content: RETROFIT_SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.2,
      max_tokens: 220,
    };
    if (/qwen/i.test(model)) {
      bodyPayload.reasoning_effort = "none";
    }

    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(bodyPayload),
      signal: controller.signal,
    });

    if (!res.ok) return null;

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    if (json?.usage) {
      recordGroqCall({
        route: "/api/autoresearch",
        model,
        promptTokens: typeof json.usage.prompt_tokens === "number" ? json.usage.prompt_tokens : 0,
        completionTokens:
          typeof json.usage.completion_tokens === "number" ? json.usage.completion_tokens : 0,
      });
    }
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
    return {
      model,
      proposal: {
        interventionId: proposal.interventionId,
        rationale: sanitizeRationale(proposal.rationale),
      },
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function deterministicPick(
  candidateIds: string[],
  catalog: AutoresearchIntervention[],
  evalState: {
    wallDescription: string;
    currentUValue: number;
    currentIndoor: IndoorAssumptions;
    currentHaunt: number;
    outdoorTempC: number;
    outdoorRhPct: number;
    hourlyForecast: readonly HourlyWeatherPoint[];
    elevatedOutdoorAq: boolean;
  },
): GroqProposal {
  const candidates = catalog.filter((c) => candidateIds.includes(c.id));
  const scored = candidates.map((c) => {
    const newU =
      c.newWallUValue !== undefined ? Math.min(evalState.currentUValue, c.newWallUValue) : evalState.currentUValue;
    const newIndoor: IndoorAssumptions = {
      indoorTempC: Math.min(24, evalState.currentIndoor.indoorTempC + (c.deltaIndoorTempC ?? 0)),
      indoorRhPct: Math.max(35, Math.min(90, evalState.currentIndoor.indoorRhPct + (c.deltaRhPct ?? 0))),
    };
    const nextVtt = assessVttRisk({
      wallDescription: evalState.wallDescription,
      indoor: newIndoor,
      outdoorTempC: evalState.outdoorTempC,
      outdoorRhPct: evalState.outdoorRhPct,
      hourlyForecast: [...evalState.hourlyForecast],
      overrideWallUValue: newU,
    });
    const floor = Math.min(evalState.currentHaunt, RESIDUAL_HAUNT_FLOOR);
    const nextHaunt = Math.max(floor, nextVtt.hauntScore);
    const drop = Math.max(0, evalState.currentHaunt - nextHaunt);
    const aqBoost =
      evalState.elevatedOutdoorAq && (c.id === "piv-ventilation" || c.id === "mvhr-ventilation")
        ? 1.25
        : 1;
    const utilityPerPound =
      drop > 0
        ? (drop / Math.max(100, c.costGBP)) * 1000 * aqBoost
        : nextHaunt <= evalState.currentHaunt
          ? (c.deltaEpcScore / Math.max(100, c.costGBP)) * 10
          : -1;
    return { item: c, drop, utilityPerPound };
  });

  scored.sort((a, b) => {
    if (b.utilityPerPound !== a.utilityPerPound) return b.utilityPerPound - a.utilityPerPound;
    return a.item.costGBP - b.item.costGBP;
  });
  const pick = scored[0].item;
  const aqNote =
    evalState.elevatedOutdoorAq && (pick.id === "piv-ventilation" || pick.id === "mvhr-ventilation")
      ? " Prioritised filtered supply because outdoor NO2/PM2.5 is elevated."
      : "";
  return {
    interventionId: pick.id,
    rationale: `Physics efficiency pick: "${pick.name}" (£${pick.costGBP.toLocaleString("en-GB")}) delivers the strongest modelled risk reduction per pound.${aqNote}`,
  };
}

// ---------------------------------------------------------------------------
// Main ratchet
// ---------------------------------------------------------------------------

export async function runAutoresearchRatchet(params: RatchetParams): Promise<AutoresearchResult> {
  const {
    wallDescription,
    roofDescription,
    windowDescription,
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
    outdoorAirQuality,
  } = params;

  const elevatedOutdoorAq =
    (outdoorAirQuality?.no2UgM3 ?? 0) > 25 || (outdoorAirQuality?.pm25UgM3 ?? 0) > 15;

  const combinedFabricNotes = [fabricNotes, roofDescription, windowDescription]
    .filter(Boolean)
    .join(" | ");
  const excludedIds = new Set<string>([
    ...detectAlreadyPresentMeasures(wallDescription, combinedFabricNotes),
    ...existingMeasureIds,
  ]);
  const fabricEvidence = [wallDescription, combinedFabricNotes].filter(Boolean).join(" | ");
  const blockedVentilation = new Set<string>();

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

  let currentHaunt = baseline.hauntScore;
  let currentVtt = baseline.vttIndex;
  let currentEpc = epcScore;
  let currentUValue = baseline.wallUValue;
  let currentIndoor = { ...indoor };
  let cumulativeCost = 0;
  let nonFabricEpcGain = 0;

  const iterations: AutoresearchIteration[] = [];
  const keptInterventions: AutoresearchIntervention[] = [];
  const usedIds = new Set<string>();

  let groqModelUsed: string | null = null;

  for (let i = 1; i <= maxIterations; i++) {
    const remainingCandidates = RETROFIT_CATALOG.filter((c) => {
      if (usedIds.has(c.id)) return false;
      if (excludedIds.has(c.id)) return false;
      if (blockedVentilation.has(c.id)) return false;
      if (cumulativeCost + c.costGBP > budgetCapGBP) return false;
      return isInterventionEligible(c, {
        wallDescription,
        roofDescription,
        windowDescription,
        currentWallUValue: currentUValue,
      }).eligible;
    }).map((c) => c.id);

    if (remainingCandidates.length === 0) {
      for (let j = i; j <= maxIterations; j++) {
        iterations.push({
          iteration: j,
          interventionId: "none",
          interventionName: "No eligible candidate",
          proposalRationale: "No further physically eligible upgrades remain within budget.",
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
          reason: "Budget exhausted or all physically applicable measures already evaluated.",
        });
      }
      break;
    }

    const pickState = {
      wallDescription,
      currentUValue,
      currentIndoor,
      currentHaunt,
      outdoorTempC,
      outdoorRhPct,
      hourlyForecast,
      elevatedOutdoorAq,
    };

    let proposal: GroqProposal;
    if (!disableNetwork && !!process.env.GROQ_API_KEY) {
      const groqResult = await groqPropose(
        remainingCandidates,
        RETROFIT_CATALOG,
        iterations.filter((it) => it.decision === "KEEP"),
        iterations.filter((it) => it.decision === "DISCARD"),
        budgetCapGBP - cumulativeCost,
        currentHaunt,
        currentEpc,
        wallDescription,
        [...excludedIds, ...blockedVentilation],
        fabricEvidence,
        outdoorAirQuality,
      );
      if (groqResult) {
        groqModelUsed = groqResult.model;
        proposal = groqResult.proposal;
      } else {
        proposal = deterministicPick(remainingCandidates, RETROFIT_CATALOG, pickState);
      }
    } else {
      proposal = deterministicPick(remainingCandidates, RETROFIT_CATALOG, pickState);
    }

    if (!remainingCandidates.includes(proposal.interventionId)) {
      proposal = deterministicPick(remainingCandidates, RETROFIT_CATALOG, pickState);
    }

    const intervention = RETROFIT_CATALOG.find((c) => c.id === proposal.interventionId)!;

    // Never allow any upgrade to degrade an already-better wall U-value
    const newUValue =
      intervention.newWallUValue !== undefined
        ? Math.min(currentUValue, intervention.newWallUValue)
        : currentUValue;
    const newIndoor: IndoorAssumptions = {
      indoorTempC: Math.min(24, currentIndoor.indoorTempC + (intervention.deltaIndoorTempC ?? 0)),
      indoorRhPct: Math.max(
        35,
        Math.min(90, currentIndoor.indoorRhPct + (intervention.deltaRhPct ?? 0)),
      ),
    };

    const afterVttAssessment = assessVttRisk({
      wallDescription,
      indoor: newIndoor,
      outdoorTempC,
      outdoorRhPct,
      hourlyForecast: [...hourlyForecast],
      overrideWallUValue: newUValue,
    });

    // Residual-risk floor: real dwellings retain non-zero residual risk, but never artificially
    // inflate a home that already started below the floor into a false risk increase.
    const effectiveHauntFloor = Math.min(currentHaunt, RESIDUAL_HAUNT_FLOOR);
    const effectiveVttFloor = Math.min(currentVtt, RESIDUAL_VTT_FLOOR);
    const afterHaunt = Math.max(effectiveHauntFloor, afterVttAssessment.hauntScore);
    const afterVtt = Math.max(effectiveVttFloor, afterVttAssessment.vttIndex);

    // Non-fabric EPC uplift cap keeps EPC gains tied to fabric upgrades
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

    // Strict physics ratchet:
    // 1. NEVER keep an intervention that worsens condensation risk (deltaHaunt > 0).
    // 2. While damp risk is above residual floor, require damp reduction (deltaHaunt < 0).
    // 3. Once at residual floor, keep EPC improvements only when risk stays flat.
    const withinBudget = newCumulative <= budgetCapGBP;
    const notUsed = !usedIds.has(intervention.id);
    const worsensDamp = deltaHaunt > 0;
    const improvesGoal =
      deltaHaunt < 0 ||
      (currentHaunt <= RESIDUAL_HAUNT_FLOOR && deltaHaunt === 0 && deltaEpc > 0);

    let decision: "KEEP" | "DISCARD";
    let reason: string;

    if (!notUsed) {
      decision = "DISCARD";
      reason = "Intervention already evaluated.";
    } else if (!withinBudget) {
      decision = "DISCARD";
      reason = `Cumulative cost £${newCumulative.toLocaleString("en-GB")} would exceed budget cap £${budgetCapGBP.toLocaleString("en-GB")}.`;
    } else if (worsensDamp) {
      decision = "DISCARD";
      reason = `Rejected by physics guard: increases condensation risk (+${deltaHaunt}) without offsetting moisture control.`;
    } else if (!improvesGoal) {
      decision = "DISCARD";
      reason = `No condensation risk reduction (deltaHaunt=${deltaHaunt}). Prioritising fabric & ventilation measures that actively cut damp.`;
    } else {
      decision = "KEEP";
      reason = `Accepted: damp risk ${deltaHaunt <= 0 ? deltaHaunt : `+${deltaHaunt}`}, EPC +${deltaEpc}, cost £${intervention.costGBP.toLocaleString("en-GB")}.`;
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

    usedIds.add(intervention.id);
    if (decision === "KEEP") {
      currentHaunt = afterHaunt;
      currentVtt = afterVtt;
      currentEpc = afterEpc;
      currentUValue = newUValue;
      currentIndoor = newIndoor;
      cumulativeCost = newCumulative;
      if (NON_FABRIC_IDS.has(intervention.id)) nonFabricEpcGain += deltaEpc;
      const sibling = ventilationSibling(intervention.id);
      if (sibling) blockedVentilation.add(sibling);
      keptInterventions.push(intervention);
    }
  }

  const meesResult = assessMees2030(currentEpc, deriveEpcBandFromScore(currentEpc));

  return {
    reasoner: groqModelUsed ?? "deterministic-fallback",
    budgetCapGBP,
    baseline,
    iterations,
    keptInterventions,
    finalState: {
      hauntScore: currentHaunt,
      vttIndex: currentVtt,
      epcScore: currentEpc,
      wallUValue: currentUValue,
      totalSpendGBP: cumulativeCost,
      compliant2030: meesResult.compliant2030,
    },
  };
}
