// src/lib/notice-letter.ts
// Calm, non-blaming, UK nation-aware and tenure-aware inspection request letter
// and printable evidence summary generator. Information only, not legal advice.

import type {
  AwaabDeadlines,
  AutoresearchResult,
  IndoorAssumptions,
  PostcodeInfo,
  RadarProperty,
  WeatherSnapshot,
} from "@/lib/types";
import type { UkOpenContext } from "@/lib/uk-open-data";
import { riskBandLabel } from "@/lib/vtt-engine";

export type TenureType = "social" | "private" | "owner";

export const LEGAL_MODEL_BANNER =
  "This is a model, not an inspection. MoulderGeist estimates mould risk from public weather and building data and the assumptions shown. It cannot see inside a home. It is information, not legal or professional advice. For help, contact Shelter, Citizens Advice or your council's environmental health team.";

export function inferTenureFromEpc(epcTenure?: string): TenureType {
  const lower = (epcTenure ?? "").toLowerCase();
  if (lower.includes("social")) return "social";
  if (lower.includes("owner")) return "owner";
  return "private";
}

export function buildInspectionNoticeLetter(params: {
  postcode: PostcodeInfo;
  weather: WeatherSnapshot;
  assumptions: IndoorAssumptions;
  awaab: AwaabDeadlines;
  reportedDate: string;
  tenure: TenureType;
  senderName?: string;
  includePropertyLabel?: boolean;
  selected?: RadarProperty | null;
  ukContext?: UkOpenContext | null;
  researchResult?: AutoresearchResult | null;
}): string {
  const {
    postcode,
    weather,
    assumptions,
    awaab,
    reportedDate,
    tenure,
    senderName,
    includePropertyLabel = false,
    selected,
    ukContext,
    researchResult,
  } = params;

  const country = postcode.country.trim();
  const isEngland = country.toLowerCase() === "england";
  const isWales = country.toLowerCase() === "wales";
  const isScotland = country.toLowerCase() === "scotland";
  const isNi = country.toLowerCase() === "northern ireland";

  const recipient =
    tenure === "owner"
      ? "Surveyor / Retrofit Assessor"
      : tenure === "social"
        ? "Repairs & Damp Team (Social Landlord)"
        : "Landlord / Letting Agent";

  const propertyLine =
    includePropertyLabel && selected
      ? `${selected.property.label}, ${selected.property.postcode || postcode.normalized}`
      : `${postcode.normalized} (${postcode.adminDistrict})`;

  const statutoryParagraph = isEngland
    ? tenure === "social"
      ? `Under Awaab's Law Phase 2 (in force for England social housing from 30 November 2026), reported damp and mould hazards carry statutory timescales from ${reportedDate}: emergency safety response within 24 hours (${awaab.emergency24hIso.slice(0, 10)}), significant investigation within 10 working days (${awaab.investigation10wdIso.slice(0, 10)}), written summary within 3 working days of investigation (${awaab.writtenSummary3wdIso.slice(0, 10)}), safety work within 5 working days (${awaab.safetyWork5wdIso.slice(0, 10)}), and preventative work backstop within 12 weeks (${awaab.preventativeBackstop12wIso.slice(0, 10)}).`
      : tenure === "private"
        ? `For private rented homes in England, Awaab's Law Phase 2 social-housing timescales do not apply yet (the private rented sector consultation closes 18 December 2026). Landlords remain responsible for keeping homes fit for human habitation under the Homes (Fitness for Human Habitation) Act 2018 and free from Category 1 damp and mould hazards under the Housing Act 2004 (HHSRS), where local councils may issue penalties up to £7,000.`
        : `This note summarises modelled building-fabric condensation risk to support an independent damp or retrofit survey in ${postcode.adminDistrict}.`
    : isWales
      ? `In Wales, Awaab's Law does not apply. Landlord repairing and fitness duties sit under the Renting Homes (Wales) Act 2016 (fitness for human habitation).`
      : isScotland
        ? `In Scotland, Awaab's Law does not apply. Homes are covered by the Scottish Repairing Standard and local council Environmental Health teams.`
        : isNi
          ? `In Northern Ireland, Awaab's Law does not apply. Tenancies are covered by the Private Tenancies Act (Northern Ireland) 2022 and local council Environmental Health teams.`
          : `Statutory repairing standards vary by UK nation; please check local council Environmental Health guidance.`;

  const physicsSummary = selected
    ? `Public EPC data lists EPC Band ${selected.property.currentBand} (score ${selected.property.currentScore}) with walls described as "${selected.property.walls}". Against current outdoor weather (${weather.current.tempC.toFixed(1)}°C, ${Math.round(weather.current.rhPct)}% RH) and modelled indoor conditions (${assumptions.indoorTempC.toFixed(1)}°C, ${Math.round(assumptions.indoorRhPct)}% RH), the ISO 13788 corner surface temperature is estimated at ${selected.vtt.surfaceTempC.toFixed(1)}°C with ${Math.round(selected.vtt.surfaceRhPct)}% surface RH (${riskBandLabel(selected.vtt.hauntScore)}, ${selected.vtt.hauntScore}/100).`
    : `Against current outdoor weather (${weather.current.tempC.toFixed(1)}°C, ${Math.round(weather.current.rhPct)}% RH) and modelled indoor conditions (${assumptions.indoorTempC.toFixed(1)}°C, ${Math.round(assumptions.indoorRhPct)}% RH), cold uninsulated external corners can pull indoor moisture close to dew point.`;

  const envCaveats: string[] = [];
  if (ukContext?.airQuality.available && (ukContext.airQuality.band === "Poor" || ukContext.airQuality.band === "Very Poor" || (ukContext.airQuality.no2UgM3 ?? 0) > 25 || (ukContext.airQuality.pm25UgM3 ?? 0) > 15)) {
    envCaveats.push(
      `Outdoor air quality is elevated (${ukContext.airQuality.band}: NO2 ${ukContext.airQuality.no2UgM3 ?? "n/a"} ug/m3, PM2.5 ${ukContext.airQuality.pm25UgM3 ?? "n/a"} ug/m3), so mechanical extraction or filtered ventilation should be considered alongside window opening.`,
    );
  }
  if (ukContext?.ground.wetnessLabel === "Waterlogged" || (ukContext?.floods.activeCount ?? 0) > 0) {
    envCaveats.push(
      `Local ground conditions (${ukContext?.ground.wetnessLabel ?? "moist"}${ukContext?.floods.activeCount ? `, ${ukContext.floods.activeCount} active EA flood alert(s)` : ""}) also warrant checking gutters, pointing, and damp-proof courses for penetrating or rising damp.`,
    );
  }

  const fixItLine =
    researchResult && researchResult.keptInterventions.length > 0
      ? `Indicative Fix-It Plan (under £${researchResult.budgetCapGBP.toLocaleString("en-GB")} cap): ${researchResult.keptInterventions.map((x) => `${x.name} (£${x.costGBP.toLocaleString("en-GB")})`).join(" + ")}, modelling damp risk from ${researchResult.baseline.hauntScore}/100 down to ${researchResult.finalState.hauntScore}/100 and EPC from ${researchResult.baseline.epcScore} to ${researchResult.finalState.epcScore}.`
      : "";

  const lines = [
    `Date: ${reportedDate}`,
    `To: ${recipient}`,
    `Subject: Request for Damp, Condensation & Fabric Inspection (${propertyLine})`,
    ``,
    `Dear ${recipient},`,
    ``,
    `I am writing to request a physical inspection for condensation, cold external wall surfaces, and potential damp or mould risk at ${propertyLine}.`,
    ``,
    physicsSummary,
    ...(envCaveats.length > 0 ? [``, envCaveats.join(" ")] : []),
    ...(fixItLine ? [``, fixItLine] : []),
    ``,
    statutoryParagraph,
    ``,
    `Please confirm in writing when an inspection can take place and what practical steps are planned to check ventilation, thermal bridging, and fabric heat loss. I am happy to provide reasonable access at an agreed time.`,
    ``,
    `Kind regards,`,
    senderName?.trim() ? senderName.trim() : "[Your Name]",
    ``,
    `---`,
    `Note: ${LEGAL_MODEL_BANNER}`,
  ];

  return lines.join("\n");
}
