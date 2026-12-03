// src/lib/council-triage.ts
// Deterministic street-level HHSRS / Awaab's Law priority ranking and RFC-4180
// formula-injection-safe CSV export for UK local authorities, housing associations, and MHCLG.

import type { PostcodeInfo, RadarProperty, WeatherSnapshot } from "@/lib/types";
import type { UkOpenContext } from "@/lib/uk-open-data";
import { classifyRiskBand } from "@/lib/vtt-engine";

export type TriagePriorityTier = "Immediate" | "Priority" | "Monitor";

export interface CouncilTriageRow {
  rank: number;
  tier: TriagePriorityTier;
  certificateNumber: string;
  uprn: string;
  label: string;
  postcode: string;
  epcBand: string;
  epcScore: number;
  walls: string;
  enriched: boolean;
  assumedFieldsCount: number;
  hauntScore: number;
  vttIndex: number;
  surfaceTempC: number;
  surfaceRhPct: number;
  compliant2030: boolean;
  reasons: string[];
}

export interface CouncilTriageSummary {
  totalHomes: number;
  immediateCount: number;
  priorityCount: number;
  monitorCount: number;
  below2030Count: number;
  assumedFabricCount: number;
  rows: CouncilTriageRow[];
}

const TIER_WEIGHT: Record<TriagePriorityTier, number> = {
  Immediate: 0,
  Priority: 1,
  Monitor: 2,
};

export function rankCouncilTriage(
  properties: RadarProperty[],
  postcode: PostcodeInfo,
): CouncilTriageSummary {
  const mapped: Omit<CouncilTriageRow, "rank">[] = properties.map((item) => {
    const { property, vtt, mees } = item;
    const riskBand = classifyRiskBand(vtt.hauntScore);
    const reasons: string[] = [];
    if (riskBand === "high") {
      reasons.push("High condensation risk");
    }
    if (!mees.compliant2030) {
      reasons.push("Below 2030 EPC C");
    }
    if (!property.enriched) {
      reasons.push("Summary EPC (click to enrich)");
    } else if (property.audit.assumedFields.length > 0) {
      reasons.push(`Assumed fabric (${property.audit.assumedFields.length})`);
    }
    if (typeof postcode.imdDecile === "number" && postcode.imdDecile <= 2) {
      reasons.push(`IMD Decile ${postcode.imdDecile}`);
    }

    const tier: TriagePriorityTier =
      riskBand === "high"
        ? "Immediate"
        : riskBand === "watch" || !mees.compliant2030
          ? "Priority"
          : "Monitor";

    return {
      tier,
      certificateNumber: property.certificateNumber,
      uprn: property.uprn,
      label: property.label,
      postcode: property.postcode || postcode.normalized,
      epcBand: property.currentBand,
      epcScore: property.currentScore,
      walls: property.walls,
      enriched: property.enriched,
      assumedFieldsCount: property.audit.assumedFields.length,
      hauntScore: vtt.hauntScore,
      vttIndex: Number(vtt.vttIndex.toFixed(2)),
      surfaceTempC: Number(vtt.surfaceTempC.toFixed(1)),
      surfaceRhPct: Math.round(vtt.surfaceRhPct),
      compliant2030: mees.compliant2030,
      reasons,
    };
  });

  mapped.sort((a, b) => {
    if (TIER_WEIGHT[a.tier] !== TIER_WEIGHT[b.tier]) {
      return TIER_WEIGHT[a.tier] - TIER_WEIGHT[b.tier];
    }
    if (b.hauntScore !== a.hauntScore) return b.hauntScore - a.hauntScore;
    if (a.epcScore !== b.epcScore) return a.epcScore - b.epcScore;
    return a.uprn.localeCompare(b.uprn);
  });

  const rows: CouncilTriageRow[] = mapped.map((row, i) => ({
    ...row,
    rank: i + 1,
  }));

  return {
    totalHomes: rows.length,
    immediateCount: rows.filter((r) => r.tier === "Immediate").length,
    priorityCount: rows.filter((r) => r.tier === "Priority").length,
    monitorCount: rows.filter((r) => r.tier === "Monitor").length,
    below2030Count: rows.filter((r) => !r.compliant2030).length,
    assumedFabricCount: rows.filter((r) => r.assumedFieldsCount > 0).length,
    rows,
  };
}

/**
 * Escapes a single CSV cell per RFC-4180 and neutralizes spreadsheet formula injection
 * (including leading-whitespace triggers like " =HYPERLINK(...)") while preserving
 * valid negative numeric measurements such as winter outdoor temperatures (-2.5).
 */
export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const isPureNumber = /^-?\d+(\.\d+)?$/.test(raw.trim());
  const isFormulaRisk =
    !isPureNumber && (/^[\s\r\n]*[=+\-@]/.test(raw) || /^[\t\r\n]/.test(raw));
  const safe = isFormulaRisk ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCouncilTriageCsv(
  rows: CouncilTriageRow[],
  postcode: PostcodeInfo,
  weather: WeatherSnapshot,
  ukContext: UkOpenContext | null,
): string {
  const headers = [
    "Priority Rank",
    "Triage Tier",
    "UPRN",
    "EPC Certificate",
    "Property Label",
    "Postcode",
    "Civic Context Scope",
    "Local Authority",
    "Local Authority GSS",
    "Ward",
    "LSOA",
    "LSOA Code",
    "Parliamentary Constituency",
    "NHS Health Board",
    "IMD Scale",
    "IMD Rank",
    "IMD Decile",
    "EPC Band",
    "EPC Score",
    "EPC Enriched",
    "2030 EPC-C Ready",
    "Wall Fabric",
    "Assumed Fabric Fields",
    "Modelled Damp Risk (0-100)",
    "VTT Index (0-6)",
    "Corner Surface Temp (C)",
    "Corner Surface RH (%)",
    "Outdoor Temp (C)",
    "Outdoor RH (%)",
    "Outdoor PM2.5 (ug/m3)",
    "Outdoor NO2 (ug/m3)",
    "Flood Context",
    "Triage Reasons",
    "Model Caveat",
  ];

  const floodLabel = ukContext
    ? !ukContext.floods.availableInRegion
      ? ukContext.floods.severityLabel
      : ukContext.floods.liveReachable
        ? `${ukContext.floods.activeCount ?? 0} EA Alerts`
        : "EA Feed Unavailable"
    : "Unavailable";

  const caveat = "Model screening estimate only; physical inspection required (not legal advice).";
  const anchorNorm = postcode.normalized.replace(/\s+/g, "").toUpperCase();

  const lines: string[] = [headers.map(escapeCsvCell).join(",")];
  for (const r of rows) {
    const rowNorm = r.postcode.replace(/\s+/g, "").toUpperCase();
    const isDirectPostcode = !rowNorm || rowNorm === anchorNorm;
    const contextScope = isDirectPostcode
      ? "Direct Postcode"
      : `Searched Postcode Anchor (${postcode.normalized})`;

    const line = [
      r.rank,
      r.tier,
      r.uprn,
      r.certificateNumber,
      r.label,
      r.postcode,
      contextScope,
      postcode.adminDistrict,
      postcode.adminDistrictCode ?? "",
      isDirectPostcode ? (postcode.adminWard ?? "") : "",
      isDirectPostcode ? (postcode.lsoa ?? "") : "",
      isDirectPostcode ? (postcode.lsoaCode ?? "") : "",
      isDirectPostcode ? (postcode.parliamentaryConstituency ?? "") : "",
      postcode.nhsHealthBoard ?? "",
      isDirectPostcode ? (postcode.imdScaleName ?? "") : "",
      isDirectPostcode ? (postcode.imdRank ?? "") : "",
      isDirectPostcode ? (postcode.imdDecile ?? "") : "",
      r.epcBand,
      r.epcScore,
      r.enriched ? "Yes" : "No (summary)",
      r.compliant2030 ? "Yes" : "No",
      r.walls,
      r.assumedFieldsCount,
      r.hauntScore,
      r.vttIndex,
      r.surfaceTempC,
      r.surfaceRhPct,
      weather.current.tempC.toFixed(1),
      Math.round(weather.current.rhPct),
      ukContext?.airQuality.pm25UgM3 ?? "",
      ukContext?.airQuality.no2UgM3 ?? "",
      floodLabel,
      r.reasons.join("; "),
      caveat,
    ];
    lines.push(line.map(escapeCsvCell).join(","));
  }

  return lines.join("\r\n");
}
