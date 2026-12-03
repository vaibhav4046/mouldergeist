"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Printer,
  Volume2,
  X,
  XCircle,
} from "lucide-react";
import { DropHalfBottom, HouseLine, ThermometerCold, Wind } from "@phosphor-icons/react";
import { ArchivistPortrait } from "@/components/ArchivistPortrait";
import { ExorcismWaveBanner, ThermalWallCrossSection } from "@/components/SpookyAssets";
import { computeAwaabDeadlines } from "@/lib/awaab-clock";
import { buildCouncilTriageCsv, rankCouncilTriage } from "@/lib/council-triage";
import {
  buildInspectionNoticeLetter,
  inferTenureFromEpc,
  LEGAL_MODEL_BANNER,
  type TenureType,
} from "@/lib/notice-letter";
import { assessUkGrants } from "@/lib/uk-grants";
import type { UkOpenContext } from "@/lib/uk-open-data";
import { motionTokens } from "@/lib/motion-tokens";
import {
  type SpeechController,
  registerSpeechStopper,
  speakWithLipSync,
  stopAllSpeech,
} from "@/lib/speech-sync";
import { assessVttRisk, classifyRiskBand } from "@/lib/vtt-engine";
import { assessMees2030 } from "@/lib/mees-2030";
import type {
  AutoresearchResult,
  HourlyWeatherPoint,
  IndoorAssumptions,
  PersonaRole,
  PostcodeInfo,
  RadarProperty,
  WeatherSnapshot,
} from "@/lib/types";

interface ExorcismDrawerProps {
  selected: RadarProperty | null;
  allProperties: RadarProperty[];
  postcode: PostcodeInfo;
  weather: WeatherSnapshot;
  ukContext: UkOpenContext | null;
  assumptions: IndoorAssumptions;
  role: PersonaRole;
  forcedTab?: DrawerTab;
  runPlanSignal?: number;
  onSelectProperty?: (certificateNumber: string) => void;
  onClose: () => void;
}

export type DrawerTab = "physics" | "autoresearch" | "legal" | "triage";

function plainVerdict(
  role: PersonaRole,
  hauntScore: number,
  surfaceTempC: number,
  indoorTempC: number,
  epcBand: string,
  walls: string,
): string {
  const wallShort = walls.toLowerCase().includes("solid brick")
    ? "uninsulated solid brick walls"
    : walls.toLowerCase().includes("cavity")
      ? "cavity walls"
      : "cold external walls";

  const isHigh = classifyRiskBand(hauntScore) === "high";
  if (role === "landlord") {
    return isHigh
      ? `Action needed: EPC Band ${epcBand} with ${wallShort} creates heavy condensation at ${surfaceTempC.toFixed(1)}°C corners. Prioritise fixes now to beat Category-1 fines and the 2030 EPC-C deadline.`
      : `Lower condensation watch on EPC Band ${epcBand}. See the Fix Plan tab for cost-capped improvements before October 2030.`;
  }
  if (role === "council") {
    return isHigh
      ? `High HHSRS screening alert: ${wallShort} drop indoor corners to ${surfaceTempC.toFixed(1)}°C at ${indoorTempC.toFixed(1)}°C heating. Prioritise physical inspection.`
      : `Moderate screening watch (${surfaceTempC.toFixed(1)}°C corner). Review EPC fabric assumptions below.`;
  }
  return isHigh
    ? `Cold ${wallShort} pull your room corners down to ${surfaceTempC.toFixed(1)}°C when heating is at ${indoorTempC.toFixed(1)}°C. That moisture risk comes from heat escaping, not lifestyle.`
    : `Corners stay warmer (${surfaceTempC.toFixed(1)}°C) at ${indoorTempC.toFixed(1)}°C heating. Use the Rights & Letter tab anytime you need a timestamped record.`;
}

function TrajectorySparkline({ points }: { points: RadarProperty["vtt"]["hourlyTrajectory"] }) {
  const slice = points.slice(0, 72);
  if (slice.length === 0) return null;
  const w = 340;
  const h = 88;
  const pad = 8;

  const toX = (i: number) =>
    pad + (i / Math.max(1, slice.length - 1)) * (w - pad * 2);
  const toY = (rh: number) =>
    h - pad - ((Math.min(100, Math.max(30, rh)) - 30) / 70) * (h - pad * 2);

  const path = slice
    .map((pt, i) => `${i === 0 ? "M" : "L"}${toX(i).toFixed(1)},${toY(pt.surfaceRhPct).toFixed(1)}`)
    .join(" ");
  const threshY = toY(80);

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label="72-hour modelled internal corner surface relative humidity against 80% threshold"
      className="h-24 w-full rounded-lg border border-[#F2E9D8]/18 bg-[#120D1A]/85"
    >
      <rect
        x={pad}
        y={pad}
        width={w - pad * 2}
        height={Math.max(0, threshY - pad)}
        fill="#E85D75"
        fillOpacity="0.1"
      />
      <line
        x1={pad}
        y1={threshY}
        x2={w - pad}
        y2={threshY}
        stroke="#E85D75"
        strokeDasharray="4 4"
        strokeWidth="1.2"
      />
      <text x={pad + 3} y={h - 6} fill="#F08CA2" fontSize="9">
        Dashed line: 80% damp-risk threshold
      </text>
      <path d={path} fill="none" stroke="#BFB0E8" strokeWidth="2" />
    </svg>
  );
}

export function ExorcismDrawer({
  selected,
  allProperties,
  postcode,
  weather,
  ukContext,
  assumptions,
  role,
  forcedTab,
  runPlanSignal = 0,
  onSelectProperty,
  onClose,
}: ExorcismDrawerProps) {
  const reduce = useReducedMotion();
  const [tab, setTab] = useState<DrawerTab>(role === "council" ? "triage" : "physics");
  const [triageFilter, setTriageFilter] = useState<"all" | "immediate" | "belowC" | "assumed">("all");
  const [budgetCapGBP, setBudgetCapGBP] = useState(10000);
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchResult, setResearchResult] = useState<AutoresearchResult | null>(null);
  const [researchError, setResearchError] = useState<string | null>(null);

  const [reportedDate, setReportedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [tenure, setTenure] = useState<TenureType>(() =>
    inferTenureFromEpc(selected?.property.tenure),
  );
  const [senderName, setSenderName] = useState("");
  const [includeAddressInLetter, setIncludeAddressInLetter] = useState(false);
  const [customLetterText, setCustomLetterText] = useState<string | null>(null);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioNote, setAudioNote] = useState<string | null>(null);
  const speechCtrlRef = useRef<SpeechController | null>(null);
  const prevRoleRef = useRef<PersonaRole>(role);

  useEffect(() => {
    if (forcedTab) setTab(forcedTab);
  }, [forcedTab]);

  useEffect(() => {
    if (prevRoleRef.current !== role) {
      prevRoleRef.current = role;
      if (role === "council" && allProperties.length > 0) {
        setTab("triage");
      } else if (tab === "triage") {
        setTab(selected ? "physics" : "legal");
      }
    }
  }, [role, tab, allProperties.length, selected]);

  // Update tenure default when switching homes; clear stale Fix-It results when home, sliders, budget, or walls change
  const activeCertNo = selected?.property.certificateNumber ?? null;
  const activeWalls = selected?.property.walls ?? "";
  useEffect(() => {
    setTenure(inferTenureFromEpc(selected?.property.tenure));
    setCustomLetterText(null);
  }, [activeCertNo, selected?.property.tenure]);

  useEffect(() => {
    setResearchResult(null);
    setResearchError(null);
  }, [activeCertNo, activeWalls, assumptions.indoorTempC, assumptions.indoorRhPct, budgetCapGBP]);

  // Stop drawer audio cleanly on unmount and support Escape to close on mobile overlay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && typeof window !== "undefined" && window.innerWidth < 1024) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      speechCtrlRef.current?.stop();
    };
  }, [onClose]);

  useEffect(() => {
    if (runPlanSignal > 0) {
      setTab("autoresearch");
      void runAutoresearch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runPlanSignal]);

  const isEngland = postcode.country.trim().toLowerCase() === "england";

  const awaab = useMemo(() => {
    return computeAwaabDeadlines(
      `${reportedDate}T09:00:00.000Z`,
      undefined,
      isEngland,
      postcode.country,
    );
  }, [reportedDate, isEngland, postcode.country]);

  const triageSummary = useMemo(() => {
    return rankCouncilTriage(allProperties, postcode);
  }, [allProperties, postcode]);

  const filteredTriageRows = useMemo(() => {
    return triageSummary.rows.filter((r) => {
      if (triageFilter === "immediate") return r.tier === "Immediate";
      if (triageFilter === "belowC") return !r.compliant2030;
      if (triageFilter === "assumed") return r.assumedFieldsCount > 0;
      return true;
    });
  }, [triageSummary.rows, triageFilter]);

  const ukGrants = useMemo(() => {
    return assessUkGrants({
      country: postcode.country,
      epcBand: selected?.property.currentBand ?? "D",
      imdDecile: postcode.imdDecile,
      role,
      cleanEnergyPct: ukContext?.grid.cleanEnergyPct ?? null,
    });
  }, [selected, postcode.country, postcode.imdDecile, role, ukContext?.grid.cleanEnergyPct]);

  // Nation Rights & Sandbox fallback archetype so Scotland & Northern Ireland users can inspect
  // their statutory rights, grants, cold-wall physics, and printable letter without fabricated EPCs.
  const isNationSandbox = !selected;
  const effectiveSelected: RadarProperty = useMemo(() => {
    if (selected) return selected;
    const sandboxWalls = "Solid stone / brick archetype (illustrative sandbox, no EPC record)";
    const sandboxVtt = assessVttRisk({
      wallDescription: sandboxWalls,
      indoor: assumptions,
      outdoorTempC: weather.current.tempC,
      outdoorRhPct: weather.current.rhPct,
      hourlyForecast: weather.hourly,
    });
    return {
      property: {
        certificateNumber: `sandbox-${postcode.normalized}`,
        uprn: "N/A",
        label: `${postcode.normalized} (${postcode.country} Sandbox)`,
        postcode: postcode.normalized,
        postTown: postcode.adminDistrict,
        council: postcode.adminDistrict,
        registrationDate: "",
        currentBand: "D",
        currentScore: 60,
        potentialBand: "C",
        potentialScore: 76,
        totalFloorAreaSqm: null,
        walls: sandboxWalls,
        roofs: "Illustrative archetype (check regional EPC register)",
        floors: "Illustrative archetype",
        windows: "Double glazed (illustrative)",
        heating: "Mains heating (illustrative)",
        enriched: false,
        audit: {
          assumedFields: ["Walls", "Roof", "Floor"],
          riskFlags: ["Illustrative non-E&W sandbox (zero EPCs fabricated)"],
          dataConfidence: "heavily-assumed",
        },
        dataSource: "cached-snapshot",
      },
      latitude: postcode.latitude,
      longitude: postcode.longitude,
      vtt: sandboxVtt,
      mees: assessMees2030(60, "D"),
    };
  }, [selected, postcode, weather, assumptions]);

  const { property, vtt, mees } = effectiveSelected;
  const hourlyForecast: HourlyWeatherPoint[] = weather.hourly;

  const generatedLetter = useMemo(
    () =>
      buildInspectionNoticeLetter({
        postcode,
        weather,
        assumptions,
        awaab,
        reportedDate,
        tenure,
        senderName,
        includePropertyLabel: includeAddressInLetter,
        selected,
        ukContext,
        researchResult,
      }),
    [
      postcode,
      weather,
      assumptions,
      awaab,
      reportedDate,
      tenure,
      senderName,
      includeAddressInLetter,
      selected,
      ukContext,
      researchResult,
    ],
  );
  const letterText = customLetterText ?? generatedLetter;

  async function runAutoresearch() {
    setResearchLoading(true);
    setResearchError(null);
    try {
      const res = await fetch("/api/autoresearch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallDescription: property.walls,
          roofDescription: property.roofs,
          windowDescription: property.windows,
          fabricNotes: [property.roofs, property.floors, property.windows]
            .filter(Boolean)
            .join(" | "),
          epcScore: property.currentScore,
          epcBand: property.currentBand,
          indoorTempC: assumptions.indoorTempC,
          indoorRhPct: assumptions.indoorRhPct,
          outdoorTempC: weather.current.tempC,
          outdoorRhPct: weather.current.rhPct,
          hourlyForecast,
          budgetCapGBP,
          outdoorAirQuality: ukContext?.airQuality.available
            ? {
                no2UgM3: ukContext.airQuality.no2UgM3,
                pm25UgM3: ukContext.airQuality.pm25UgM3,
                band: ukContext.airQuality.band,
              }
            : undefined,
        }),
      });
      if (!res.ok) {
        throw new Error(`Fix-It planner HTTP ${res.status}`);
      }
      const data = (await res.json()) as AutoresearchResult;
      setResearchResult(data);
    } catch (err) {
      setResearchError(err instanceof Error ? err.message : "Could not generate fix-it plan");
    } finally {
      setResearchLoading(false);
    }
  }

  async function playVoiceBrief() {
    if (audioPlaying) {
      speechCtrlRef.current?.stop();
      speechCtrlRef.current = null;
      stopAllSpeech();
      setAudioPlaying(false);
      setAudioNote("Audio stopped.");
      return;
    }

    stopAllSpeech();
    setAudioLoading(true);
    setAudioNote(null);
    try {
      const topIntervention = researchResult?.keptInterventions[0]?.name;
      const res = await fetch("/api/briefing/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          country: postcode.country,
          tenure,
          propertySummary: isNationSandbox
            ? `${postcode.normalized} in ${postcode.country}`
            : `${property.postcode}, EPC Band ${property.currentBand}`,
          hauntScore: vtt.hauntScore,
          vttIndex: vtt.vttIndex,
          awaabDeadlines: awaab.appliesInEngland
            ? {
                emergency24hIso: awaab.emergency24hIso,
                investigation10wdIso: awaab.investigation10wdIso,
              }
            : undefined,
          autoresearchPlan: topIntervention,
        }),
      });

      const contentType = res.headers.get("content-type") ?? "";
      if (contentType.includes("audio/mpeg")) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        let unregisterStopper: (() => void) | null = null;
        let stoppedOnce = false;
        const stopFn = () => {
          if (stoppedOnce) return;
          stoppedOnce = true;
          unregisterStopper?.();
          unregisterStopper = null;
          audio.pause();
          audio.onended = null;
          audio.src = "";
          URL.revokeObjectURL(url);
          setAudioPlaying(false);
        };
        unregisterStopper = registerSpeechStopper(stopFn);
        speechCtrlRef.current = { stop: stopFn };
        audio.onended = stopFn;
        await audio.play();
        setAudioPlaying(true);
        setAudioNote("Speaking plain-English field summary.");
      } else {
        const json = (await res.json()) as { script?: string };
        if (json.script) {
          speechCtrlRef.current = await speakWithLipSync(
            json.script,
            {
              onLevel: () => {},
              onStart: () => setAudioPlaying(true),
              onEnd: () => setAudioPlaying(false),
            },
            { role },
          );
          setAudioNote("Speaking via browser voice.");
        } else {
          setAudioNote("Voice summary ready.");
        }
      }
    } catch (err) {
      setAudioPlaying(false);
      setAudioNote(err instanceof Error ? err.message : "Voice summary unavailable.");
    } finally {
      setAudioLoading(false);
    }
  }

  function downloadCouncilCsv() {
    const csv = buildCouncilTriageCsv(triageSummary.rows, postcode, weather, ukContext);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const slug = postcode.normalized.replace(/\s+/g, "-").toLowerCase();
    a.download = `mouldergeist-council-triage-${slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadEvidencePack() {
    const statutoryLines =
      awaab.appliesInEngland && tenure === "social"
        ? [
            `## Awaab's Law Phase 2 Statutory Reference (England Social Housing, Reported ${reportedDate})`,
            `- Emergency (24h): ${awaab.emergency24hIso.slice(0, 16)}Z`,
            `- Significant Investigation (10 working days): ${awaab.investigation10wdIso.slice(0, 10)}`,
            `- Written Summary (+3 working days): ${awaab.writtenSummary3wdIso.slice(0, 10)}`,
            `- Safety Work (+5 working days): ${awaab.safetyWork5wdIso.slice(0, 10)}`,
            `- Preventative Backstop (12 weeks): ${awaab.preventativeBackstop12wIso.slice(0, 10)}`,
            `- ${awaab.statutoryStatusNote}`,
          ]
        : [
            `## Statutory Repairing Context (${postcode.country}, ${tenure})`,
            `- ${awaab.statutoryStatusNote}`,
          ];

    const fixPlanLines =
      researchResult && researchResult.keptInterventions.length > 0
        ? [
            ``,
            `## Indicative Fix-It Plan (Budget Cap £${researchResult.budgetCapGBP.toLocaleString("en-GB")})`,
            `- Modelled Damp Risk: ${researchResult.baseline.hauntScore}/100 -> ${researchResult.finalState.hauntScore}/100`,
            `- Modelled EPC Score: ${researchResult.baseline.epcScore} -> ${researchResult.finalState.epcScore}`,
            ...researchResult.keptInterventions.map(
              (k) => `- **${k.name}** (£${k.costGBP.toLocaleString("en-GB")}): ${k.summary}`,
            ),
          ]
        : [];

    const civicLines = [
      `## ONS Civic, Deprivation & Public Health Context`,
      `- **Local Authority:** ${postcode.adminDistrict}${postcode.adminDistrictCode ? ` (${postcode.adminDistrictCode})` : ""}`,
      ...(postcode.adminWard ? [`- **Ward:** ${postcode.adminWard}`] : []),
      ...(postcode.lsoa ? [`- **LSOA:** ${postcode.lsoa}${postcode.lsoaCode ? ` (${postcode.lsoaCode})` : ""}`] : []),
      ...(postcode.parliamentaryConstituency
        ? [`- **Parliamentary Constituency:** ${postcode.parliamentaryConstituency}`]
        : []),
      ...(postcode.imdDecile
        ? [
            `- **Deprivation Index (${postcode.imdScaleName ?? "IMD"}):** Decile ${postcode.imdDecile}/10 (Rank ${postcode.imdRank?.toLocaleString("en-GB")} / ${postcode.imdScaleTotal?.toLocaleString("en-GB")})`,
          ]
        : []),
      ...(postcode.nhsHealthBoard ? [`- **NHS Health Board / ICB:** ${postcode.nhsHealthBoard}`] : []),
      ...(ukContext?.airQuality.available
        ? [
            `- **Outdoor Air Quality (Open-Meteo):** ${ukContext.airQuality.band} (NO2 ${ukContext.airQuality.no2UgM3 ?? "n/a"} ug/m3, PM2.5 ${ukContext.airQuality.pm25UgM3 ?? "n/a"} ug/m3) - ${ukContext.airQuality.windowAdvice}`,
          ]
        : []),
    ];

    const grantLines =
      ukGrants.length > 0
        ? [
            ``,
            `## Indicative UK Government Retrofit Schemes (subject to official checks)`,
            ...ukGrants.map((g) => `- **${g.name}**: ${g.fundingSummary} (${g.officialUrl})`),
          ]
        : [];

    const md = [
      `# MoulderGeist Evidence Pack: ${includeAddressInLetter ? property.label : postcode.normalized} (${property.postcode || postcode.normalized})`,
      ``,
      `> **${LEGAL_MODEL_BANNER}**`,
      ``,
      `- **UPRN:** ${property.uprn}`,
      `- **Certificate:** ${property.certificateNumber} (registered ${property.registrationDate || "n/a"})`,
      `- **EPC:** Band ${property.currentBand} (score ${property.currentScore}) · Potential ${property.potentialBand} (${property.potentialScore})`,
      `- **Modelled Damp Risk:** ${vtt.hauntScore}/100 · **VTT Scale:** ${vtt.vttIndex.toFixed(2)}/6`,
      `- **Indoor Assumptions:** ${assumptions.indoorTempC.toFixed(1)}°C, ${Math.round(assumptions.indoorRhPct)}% RH`,
      `- **Outdoor Telemetry (Open-Meteo):** ${weather.current.tempC.toFixed(1)}°C, ${Math.round(weather.current.rhPct)}% RH`,
      `- **Corner Surface Temp (ISO 13788):** ${vtt.surfaceTempC.toFixed(1)}°C · Surface RH: ${vtt.surfaceRhPct.toFixed(0)}%`,
      `- **Assumed Fabric Fields:** ${property.audit.assumedFields.join(", ") || "None flagged"}`,
      ``,
      ...civicLines,
      ``,
      ...statutoryLines,
      ...fixPlanLines,
      ...(postcode.isEnglandOrWales && !isNationSandbox
        ? [
            ``,
            `## 2030 EPC-C PRS MEES Readiness`,
            `- 2030 EPC-C readiness (indicative single-metric check for England & Wales private rentals; the confirmed regime is dual-metric under the Home Energy Model): ${mees.compliant2030 ? "Yes" : "No (below C)"}`,
            `- Cap: £${mees.effectiveCapGBP.toLocaleString("en-GB")} (proposed DESNZ PRS MEES max penalty £30,000)`,
          ]
        : []),
      ...grantLines,
      ``,
      `## Inspection Request Letter`,
      ``,
      letterText,
      ``,
      `---`,
      `Weather data by Open-Meteo.com (https://open-meteo.com/). Contains public sector information licensed under the Open Government Licence v3.0.`,
    ].join("\n");

    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mouldergeist-evidence-${property.uprn}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const scoreTone =
    vtt.hauntScore >= 70
      ? "text-[#F08CA2]"
      : vtt.hauntScore >= 35
        ? "text-[#FFB37A]"
        : "text-[#94C79E]";

  const summarySentence = plainVerdict(
    role,
    vtt.hauntScore,
    vtt.surfaceTempC,
    assumptions.indoorTempC,
    property.currentBand,
    property.walls,
  );

  const availableTabs: DrawerTab[] =
    role === "council" && allProperties.length > 0
      ? ["triage", "physics", "autoresearch", "legal"]
      : ["physics", "autoresearch", "legal"];

  function handleTabKeyDown(e: React.KeyboardEvent, current: DrawerTab) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const idx = availableTabs.indexOf(current);
    const nextIdx =
      e.key === "ArrowRight"
        ? (idx + 1) % availableTabs.length
        : (idx - 1 + availableTabs.length) % availableTabs.length;
    setTab(availableTabs[nextIdx]);
  }

  return (
    <aside
      data-testid="exorcism-drawer"
      aria-label="Home inspection summary"
      className="kiro-glass print-panel z-30 flex h-full w-full flex-col overflow-hidden border-y-0 border-r-0 border-l border-[#F2E9D8]/24 shadow-2xl lg:w-[392px] 2xl:w-[440px]"
    >
      {/* Scrollable Inner Container so top + tabs + body never clip or trap on smaller screens */}
      <div className="flex flex-1 flex-col overflow-y-auto">
        {/* Bookplate Property Header + Engraved Archivist Portrait */}
        <div className="space-y-3 border-b border-[#F2E9D8]/18 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="font-display truncate text-base font-bold text-[#F2E9D8]">
                {property.label}
              </h2>
              <p className="font-mono-num text-[11px] text-[#C9BEA8]">
                {property.postcode} · EPC Band {property.currentBand}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="font-mono-num rounded border border-[#F2E9D8]/24 bg-[#120D1A]/85 px-2 py-0.5 text-[11px] font-bold text-[#F2E9D8]">
                  Energy Score {property.currentScore} (Target C: 69)
                </span>
                {property.audit.assumedFields.length > 0 && (
                  <span
                    data-testid="assumed-fabric-badge"
                    className="inline-flex items-center gap-1 rounded border border-[#D9641A]/55 bg-[#120D1A]/85 px-2 py-0.5 text-[11px] font-bold text-[#FFB37A]"
                  >
                    <AlertTriangle className="h-3 w-3" />
                    Assumed Fabric ({property.audit.assumedFields.length})
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Collapse inspection panel"
              className="no-print shrink-0 inline-flex items-center gap-1 rounded-lg border border-[#F2E9D8]/24 bg-[#120D1A]/80 px-2 py-1 text-xs text-[#C9BEA8] hover:border-[#E87A2E] hover:text-[#F2E9D8]"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">Hide</span>
            </button>
          </div>

          <div className="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-3 rounded-xl border border-[#F2E9D8]/18 bg-[#120D1A]/80 p-2.5">
            <ArchivistPortrait
              variant="creature"
              state={vtt.mascotState}
              hauntScore={vtt.hauntScore}
              speaking={audioPlaying}
              speechLevel={audioPlaying ? 0.65 : 0}
              compact
              className="h-[84px] w-[84px]"
            />
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="font-editorial text-[11px] font-bold tracking-[0.12em] text-[#E87A2E] uppercase">
                  Field Ledger
                </span>
                <span className="font-mono-num text-xs font-bold text-[#F2E9D8]">
                  Risk {vtt.hauntScore}/100
                </span>
              </div>
              <p className="font-book text-xs leading-relaxed text-[#E5DAC7]">
                At {assumptions.indoorTempC.toFixed(1)}°C indoor warmth, the coldest interior corner
                drops to{" "}
                <strong className="text-[#F2E9D8]">{vtt.surfaceTempC.toFixed(1)}°C</strong> (
                {Math.round(vtt.surfaceRhPct)}% surface humidity).
              </p>
              <p className="truncate text-[10px] text-[#C9BEA8]">{property.walls}</p>
              {property.audit.dataConfidence !== "measured" && (
                <p className="text-[10px] leading-snug text-[#FFB37A]">
                  Low confidence: {property.audit.assumedFields.length} fabric{" "}
                  {property.audit.assumedFields.length === 1 ? "field" : "fields"} assumed,
                  which widens the score range.
                </p>
              )}
            </div>
          </div>

          <div className="no-print flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={playVoiceBrief}
              disabled={audioLoading}
              data-testid="play-voice-brief"
              className="inline-flex items-center gap-2 rounded-lg border border-[#F2E9D8]/28 bg-[#120D1A]/85 px-3 py-1.5 text-xs font-bold text-[#F2E9D8] transition hover:border-[#E87A2E] disabled:opacity-50"
            >
              <Volume2 className="h-3.5 w-3.5 text-[#E87A2E]" />
              <span>
                {audioLoading
                  ? "Preparing audio..."
                  : audioPlaying
                    ? "Stop Audio"
                    : "Listen to Field Summary"}
              </span>
            </button>
            {audioNote && (
              <span role="status" aria-live="polite" className="truncate text-[11px] text-[#C9BEA8]">
                {audioNote}
              </span>
            )}
          </div>
        </div>

        {/* Plain-English Navigation Tabs (WAI-ARIA tablist with Left/Right arrow navigation) */}
        <div
          role="tablist"
          aria-label="Inspection ledger sections"
          className={`no-print sticky top-0 z-10 grid gap-1 border-b border-[#F2E9D8]/18 bg-[#140F1F]/95 p-1 text-[11px] backdrop-blur ${
            role === "council" && allProperties.length > 0 ? "grid-cols-4" : "grid-cols-3"
          }`}
        >
          {role === "council" && allProperties.length > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === "triage"}
              aria-controls="drawer-panel-triage"
              onClick={() => setTab("triage")}
              onKeyDown={(e) => handleTabKeyDown(e, "triage")}
              data-testid="tab-triage"
              className={`truncate rounded-md px-1 py-1.5 font-bold transition ${
                tab === "triage"
                  ? "border border-[#E87A2E]/70 bg-[#D9641A]/24 text-[#FFB37A]"
                  : "text-[#C9BEA8] hover:text-[#F2E9D8]"
              }`}
            >
              Triage ({triageSummary.totalHomes})
            </button>
          )}
          <button
            type="button"
            role="tab"
            aria-selected={tab === "physics"}
            aria-controls="drawer-panel-physics"
            onClick={() => setTab("physics")}
            onKeyDown={(e) => handleTabKeyDown(e, "physics")}
            data-testid="tab-physics"
            className={`truncate rounded-md px-1 py-1.5 font-bold transition ${
              tab === "physics"
                ? "border border-[#6D4EC2]/65 bg-[#6D4EC2]/25 text-[#F2E9D8]"
                : "text-[#C9BEA8] hover:text-[#F2E9D8]"
            }`}
          >
            {role === "council" ? "Physics" : "Why It Happens"}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "autoresearch"}
            aria-controls="drawer-panel-autoresearch"
            onClick={() => setTab("autoresearch")}
            onKeyDown={(e) => handleTabKeyDown(e, "autoresearch")}
            data-testid="tab-autoresearch"
            className={`truncate rounded-md px-1 py-1.5 font-bold transition ${
              tab === "autoresearch"
                ? "border border-[#D9641A]/65 bg-[#D9641A]/20 text-[#FFB37A]"
                : "text-[#C9BEA8] hover:text-[#F2E9D8]"
            }`}
          >
            Fix Plan
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "legal"}
            aria-controls="drawer-panel-legal"
            onClick={() => setTab("legal")}
            onKeyDown={(e) => handleTabKeyDown(e, "legal")}
            data-testid="tab-legal"
            className={`truncate rounded-md px-1 py-1.5 font-bold transition ${
              tab === "legal"
                ? "border border-[#4A7C59]/65 bg-[#4A7C59]/22 text-[#CBEBC0]"
                : "text-[#C9BEA8] hover:text-[#F2E9D8]"
            }`}
          >
            {role === "council" ? "Rights" : "Rights & Letter"}
          </button>
        </div>

        {/* Body */}
        <div className="p-4 pb-6 text-xs">
          <AnimatePresence mode="wait">
            {tab === "triage" && (
              <motion.div
                key="triage"
                id="drawer-panel-triage"
                role="tabpanel"
                data-testid="council-triage-panel"
                initial={reduce ? { opacity: 1 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 1 } : { opacity: 0, y: -4 }}
                transition={{ duration: motionTokens.duration.fast }}
                className="space-y-3"
              >
                <div className="rounded-xl border border-[#F2E9D8]/18 bg-[#120D1A]/85 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display text-xs font-bold text-[#FFB37A]">
                        Council &amp; MHCLG Street Priority Triage
                      </div>
                      <p className="font-mono-num mt-0.5 text-[10.5px] text-[#C9BEA8]">
                        {postcode.adminDistrict}
                        {postcode.adminDistrictCode ? ` (${postcode.adminDistrictCode})` : ""}
                        {postcode.adminWard ? ` · ${postcode.adminWard}` : ""}
                        {postcode.lsoaCode ? ` · ${postcode.lsoaCode}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={downloadCouncilCsv}
                      data-testid="export-council-csv"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#D9641A] px-2.5 py-1.5 text-[11px] font-bold text-[#120D1A] transition hover:bg-[#E87A2E]"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      Export CSV
                    </button>
                  </div>

                  <div className="mt-2.5 grid grid-cols-4 gap-1.5 text-center">
                    <div className="rounded-lg border border-[#B83B56]/45 bg-[#120D1A] p-1.5">
                      <div className="font-mono-num text-sm font-bold text-[#F08CA2]">
                        {triageSummary.immediateCount}
                      </div>
                      <div className="text-[9.5px] text-[#C9BEA8]">Immediate</div>
                    </div>
                    <div className="rounded-lg border border-[#D9641A]/45 bg-[#120D1A] p-1.5">
                      <div className="font-mono-num text-sm font-bold text-[#FFB37A]">
                        {triageSummary.priorityCount}
                      </div>
                      <div className="text-[9.5px] text-[#C9BEA8]">Priority</div>
                    </div>
                    <div className="rounded-lg border border-[#6D4EC2]/45 bg-[#120D1A] p-1.5">
                      <div className="font-mono-num text-sm font-bold text-[#BFB0E8]">
                        {triageSummary.below2030Count}
                      </div>
                      <div className="text-[9.5px] text-[#C9BEA8]">Below C</div>
                    </div>
                    <div className="rounded-lg border border-[#F2E9D8]/16 bg-[#120D1A] p-1.5">
                      <div className="font-mono-num text-sm font-bold text-[#F2E9D8]">
                        {triageSummary.assumedFabricCount}
                      </div>
                      <div className="text-[9.5px] text-[#C9BEA8]">Assumed</div>
                    </div>
                  </div>

                  <div className="mt-2.5 space-y-1 border-t border-[#F2E9D8]/12 pt-2 text-[10.5px] text-[#DDD3C0]">
                    {postcode.parliamentaryConstituency && (
                      <div className="flex justify-between gap-2">
                        <span className="text-[#C9BEA8]">Constituency</span>
                        <span className="font-semibold text-[#F2E9D8]">
                          {postcode.parliamentaryConstituency}
                        </span>
                      </div>
                    )}
                    {postcode.imdDecile && (
                      <div className="flex justify-between gap-2">
                        <span className="text-[#C9BEA8]">{postcode.imdScaleName ?? "IMD"}</span>
                        <span
                          className={`font-mono-num font-bold ${
                            postcode.imdDecile <= 2 ? "text-[#F08CA2]" : "text-[#BFB0E8]"
                          }`}
                        >
                          Decile {postcode.imdDecile}/10 (Rank{" "}
                          {postcode.imdRank?.toLocaleString("en-GB")})
                        </span>
                      </div>
                    )}
                    {postcode.nhsHealthBoard && (
                      <div className="flex justify-between gap-2">
                        <span className="text-[#C9BEA8]">NHS Board</span>
                        <span className="truncate text-right font-semibold text-[#94C79E]">
                          {postcode.nhsHealthBoard}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Filter Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["all", `All (${triageSummary.totalHomes})`],
                      ["immediate", `Immediate (${triageSummary.immediateCount})`],
                      ["belowC", `Below 2030 C (${triageSummary.below2030Count})`],
                      ["assumed", `Assumed (${triageSummary.assumedFabricCount})`],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={triageFilter === key}
                      onClick={() => setTriageFilter(key)}
                      className={`rounded-md border px-2 py-1 text-[10.5px] font-bold transition ${
                        triageFilter === key
                          ? "border-[#E87A2E]/75 bg-[#D9641A]/24 text-[#F2E9D8]"
                          : "border-[#F2E9D8]/18 bg-[#120D1A]/80 text-[#C9BEA8] hover:text-[#F2E9D8]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Ranked Clickable Homes List */}
                <div className="space-y-1.5">
                  {filteredTriageRows.map((row) => {
                    const isCurrent = row.certificateNumber === property.certificateNumber;
                    return (
                      <button
                        key={row.certificateNumber}
                        type="button"
                        data-testid="triage-row"
                        onClick={() => {
                          onSelectProperty?.(row.certificateNumber);
                        }}
                        className={`w-full rounded-xl border p-2.5 text-left transition ${
                          isCurrent
                            ? "border-[#E87A2E]/80 bg-[#D9641A]/16"
                            : "border-[#F2E9D8]/16 bg-[#120D1A]/80 hover:border-[#6D4EC2]/70"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-bold text-[#F2E9D8]">
                            #{row.rank} {row.label}
                          </span>
                          <span
                            className={`shrink-0 rounded border px-1.5 py-0.5 text-[9.5px] font-bold ${
                              row.tier === "Immediate"
                                ? "border-[#B83B56]/65 bg-[#B83B56]/20 text-[#F08CA2]"
                                : row.tier === "Priority"
                                  ? "border-[#D9641A]/65 bg-[#D9641A]/20 text-[#FFB37A]"
                                  : "border-[#4A7C59]/60 bg-[#4A7C59]/18 text-[#94C79E]"
                            }`}
                          >
                            {row.tier}
                          </span>
                        </div>
                        <div className="font-mono-num mt-1 flex flex-wrap items-center gap-2 text-[10px] text-[#C9BEA8]">
                          <span>Damp Risk {row.hauntScore}/100</span>
                          <span>Mould Scale {row.vttIndex.toFixed(2)}/6</span>
                          <span>EPC {row.epcBand} ({row.epcScore})</span>
                          <span>Corner {row.surfaceTempC}°C</span>
                        </div>
                        {row.reasons.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {row.reasons.map((reason) => (
                              <span
                                key={reason}
                                className="rounded bg-[#1B1328] px-1.5 py-0.5 text-[9.5px] text-[#DDD3C0]"
                              >
                                {reason}
                              </span>
                            ))}
                          </div>
                        )}
                      </button>
                    );
                  })}
                  {filteredTriageRows.length === 0 && (
                    <div className="rounded-xl border border-[#F2E9D8]/16 bg-[#120D1A]/80 p-3 text-center text-[11px] text-[#C9BEA8]">
                      No scanned homes match this filter.
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-[#F2E9D8]/16 bg-[#120D1A]/85 p-3 text-[11px] leading-relaxed text-[#C9BEA8]">
                  <strong className="text-[#F2E9D8]">This is a model, not an inspection.</strong>{" "}
                  MoulderGeist estimates mould risk from public weather and building data and the
                  assumptions shown. It cannot see inside a home. It is information, not legal or
                  professional advice. For help, contact Shelter, Citizens Advice or your council&apos;s
                  environmental health team.
                </div>
              </motion.div>
            )}

            {tab === "physics" && (
              <motion.div
                key="physics"
                id="drawer-panel-physics"
                role="tabpanel"
                initial={reduce ? { opacity: 1 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 1 } : { opacity: 0, y: -4 }}
                transition={{ duration: motionTokens.duration.fast }}
                className="space-y-4"
              >
                {/* Plain 3-Step Visual Chain */}
                <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#F2E9D8]/18 bg-[#120D1A]/85 p-2 text-center text-[10px]">
                  <div className="flex flex-col items-center gap-1">
                    <ThermometerCold size={16} weight="duotone" className="text-[#BFB0E8]" />
                    <span className="font-bold text-[#F2E9D8]">1. Cold Wall</span>
                    <span className="font-mono-num text-[#C9BEA8]">{vtt.surfaceTempC.toFixed(1)}°C inside</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <DropHalfBottom size={16} weight="duotone" className="text-[#E87A2E]" />
                    <span className="font-bold text-[#F2E9D8]">2. Warm Air</span>
                    <span className="font-mono-num text-[#C9BEA8]">{Math.round(assumptions.indoorRhPct)}% moisture</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <HouseLine size={16} weight="duotone" className="text-[#94C79E]" />
                    <span className="font-bold text-[#F2E9D8]">3. Wet Corner</span>
                    <span className="font-mono-num text-[#C9BEA8]">{Math.round(vtt.surfaceRhPct)}% on brick</span>
                  </div>
                </div>

                {/* Plain-English Role Verdict */}
                <div className="font-book rounded-xl border border-[#F2E9D8]/20 bg-[#6D4EC2]/14 p-3 text-xs leading-relaxed text-[#F2E9D8]">
                  {summarySentence}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-[#F2E9D8]/18 bg-[#120D1A]/80 p-3">
                    <div className="font-editorial text-[10px] font-bold tracking-[0.12em] text-[#BFB0E8] uppercase">
                      Condensation Risk
                    </div>
                    <div
                      data-testid="drawer-haunt-score"
                      className={`font-mono-num mt-1 text-2xl font-bold ${scoreTone}`}
                    >
                      {vtt.hauntScore}
                      <span className="text-xs font-normal text-[#C9BEA8]/75"> / 100</span>
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#F2E9D8]/18 bg-[#120D1A]/80 p-3">
                    <div className="font-editorial text-[10px] font-bold tracking-[0.12em] text-[#BFB0E8] uppercase">
                      Mould Growth Scale
                    </div>
                    <div
                      data-testid="drawer-vtt-index"
                      className="font-mono-num mt-1 text-2xl font-bold text-[#F2E9D8]"
                    >
                      {vtt.vttIndex.toFixed(2)}
                      <span className="text-xs font-normal text-[#C9BEA8]/75"> / 6.0</span>
                    </div>
                  </div>
                </div>

                <ThermalWallCrossSection
                  wallDescription={property.walls}
                  wallUValue={vtt.wallUValue}
                  indoorTempC={assumptions.indoorTempC}
                  outdoorTempC={weather.current.tempC}
                  surfaceTempC={vtt.surfaceTempC}
                  indoorDewPointC={vtt.indoorDewPointC}
                  surfaceRhPct={vtt.surfaceRhPct}
                />

                {/* Outdoor Air Quality & ONS Public-Health Context */}
                {ukContext?.airQuality.available && (
                  <div className="rounded-xl border border-[#F2E9D8]/16 bg-[#120D1A]/85 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#F2E9D8]">
                        <Wind size={14} weight="duotone" className="text-[#E87A2E]" />
                        Outdoor Air &amp; Window Check
                      </span>
                      <span className="font-mono-num text-[10.5px] font-bold text-[#FFB37A]">
                        {ukContext.airQuality.band} · NO2 {ukContext.airQuality.no2UgM3 ?? "n/a"} · PM2.5{" "}
                        {ukContext.airQuality.pm25UgM3 ?? "n/a"}
                      </span>
                    </div>
                    <p className="font-book mt-1.5 text-[11px] leading-relaxed text-[#DDD3C0]">
                      {ukContext.airQuality.windowAdvice}
                    </p>
                    {(postcode.imdDecile || postcode.nhsHealthBoard) && (
                      <p className="font-mono-num mt-1.5 border-t border-[#F2E9D8]/12 pt-1.5 text-[10px] text-[#C9BEA8]">
                        {postcode.adminWard ? `${postcode.adminWard} · ` : ""}
                        {postcode.imdDecile
                          ? `${postcode.imdScaleName ?? "IMD"} Decile ${postcode.imdDecile}/10`
                          : ""}
                        {postcode.nhsHealthBoard ? ` · ${postcode.nhsHealthBoard}` : ""}
                      </p>
                    )}
                  </div>
                )}

                {/* Technical details neatly collapsible so normal people stay uncluttered */}
                <details className="rounded-xl border border-[#F2E9D8]/18 bg-[#120D1A]/80 p-3">
                  <summary className="cursor-pointer font-bold text-[#BFB0E8] hover:text-[#F2E9D8]">
                    Technical Building Readings &amp; 72-Hour Forecast
                  </summary>
                  <div className="mt-3 space-y-3">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg border border-[#F2E9D8]/16 bg-[#120D1A] p-2">
                        <div className="text-[10px] text-[#C9BEA8]">Corner Temp</div>
                        <div className="font-mono-num font-bold text-[#94C79E]">
                          {vtt.surfaceTempC.toFixed(1)}°C
                        </div>
                      </div>
                      <div className="rounded-lg border border-[#F2E9D8]/16 bg-[#120D1A] p-2">
                        <div className="text-[10px] text-[#C9BEA8]">Dew Point</div>
                        <div className="font-mono-num font-bold text-[#F2E9D8]">
                          {vtt.indoorDewPointC.toFixed(1)}°C
                        </div>
                      </div>
                      <div className="rounded-lg border border-[#F2E9D8]/16 bg-[#120D1A] p-2">
                        <div className="text-[10px] text-[#C9BEA8]">Wall Humidity</div>
                        <div className="font-mono-num font-bold text-[#FFB37A]">
                          {Math.round(vtt.surfaceRhPct)}%
                        </div>
                      </div>
                    </div>

                    <TrajectorySparkline points={vtt.hourlyTrajectory} />

                    <div className="space-y-1.5">
                      {[
                        ["Walls", property.walls],
                        ["Roof", property.roofs],
                        ["Floor", property.floors],
                        ["Windows", property.windows],
                        ["Heating", property.heating],
                      ].map(([k, val]) => {
                        const isAssumed = property.audit.assumedFields.includes(k);
                        return (
                          <div
                            key={k}
                            className="flex items-start justify-between gap-2 rounded-lg border border-[#F2E9D8]/14 bg-[#120D1A] px-2.5 py-1.5"
                          >
                            <span className="shrink-0 font-bold text-[#C9BEA8]">{k}</span>
                            <div className="text-right text-[#F2E9D8]">
                              <span>{val}</span>
                              {isAssumed && (
                                <span className="ml-1.5 inline-block rounded border border-[#D9641A]/55 px-1 text-[9px] font-bold text-[#FFB37A]">
                                  ASSUMED
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </details>

                <div className="rounded-xl border border-[#F2E9D8]/16 bg-[#120D1A]/85 p-3 text-[11px] leading-relaxed text-[#C9BEA8]">
                  <strong className="text-[#F2E9D8]">This is a model, not an inspection.</strong>{" "}
                  MoulderGeist estimates mould risk from public weather and building data and the
                  assumptions shown. It cannot see inside a home. It is information, not legal or
                  professional advice. For help, contact Shelter, Citizens Advice or your council&apos;s
                  environmental health team.
                </div>
              </motion.div>
            )}

            {tab === "autoresearch" && (
              <motion.div
                key="autoresearch"
                id="drawer-panel-autoresearch"
                role="tabpanel"
                initial={reduce ? { opacity: 1 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 1 } : { opacity: 0, y: -4 }}
                transition={{ duration: motionTokens.duration.fast }}
                className="space-y-3"
              >
                <div className="rounded-xl border border-[#F2E9D8]/18 bg-[#120D1A]/85 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-bold text-[#F2E9D8]">
                      Cheapest Home Upgrade Planner
                    </span>
                    <span className="font-mono-num text-[10px] text-[#BFB0E8]">
                      2030 Cap Ready
                    </span>
                  </div>
                  <p className="font-book mt-1 text-[11px] leading-relaxed text-[#C9BEA8]">
                    AI tests 5 real building upgrades against condensation physics and keeps only the ones that lower damp risk within your budget.
                  </p>

                  <label className="mt-2.5 block">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#C9BEA8]">Max Repair Budget</span>
                      <span className="font-mono-num font-bold text-[#94C79E]">
                        £{budgetCapGBP.toLocaleString("en-GB")}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2000}
                      max={15000}
                      step={500}
                      value={budgetCapGBP}
                      onChange={(e) => setBudgetCapGBP(Number(e.target.value))}
                      aria-label="Maximum repair budget in GBP"
                      className="mt-1 w-full accent-[#6D4EC2]"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={runAutoresearch}
                    disabled={researchLoading}
                    data-testid="run-autoresearch-btn"
                    className="mt-3 w-full rounded-lg bg-[#D9641A] py-2 text-xs font-bold text-[#120D1A] transition hover:bg-[#E87A2E] disabled:opacity-50"
                  >
                    {researchLoading
                      ? "Testing 5 Real Upgrades..."
                      : "Build Cheapest Fix Plan"}
                  </button>
                </div>

                {researchError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-[#B83B56]/60 bg-[#120D1A]/85 p-2.5 text-[#F08CA2]"
                  >
                    {researchError}
                  </div>
                )}

                {researchResult && (
                  <div data-testid="autoresearch-ledger" aria-live="polite" className="space-y-2.5">
                    <ExorcismWaveBanner
                      baselineHaunt={researchResult.baseline.hauntScore}
                      finalHaunt={researchResult.finalState.hauntScore}
                      baselineEpc={researchResult.baseline.epcScore}
                      finalEpc={researchResult.finalState.epcScore}
                      compliant2030={researchResult.finalState.compliant2030}
                      totalSpendGBP={researchResult.finalState.totalSpendGBP}
                      keptCount={researchResult.keptInterventions.length}
                    />

                    {researchResult.iterations.map((it, idx) => (
                      <motion.div
                        key={it.iteration}
                        data-testid="autoresearch-iteration"
                        initial={reduce ? { opacity: 1 } : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: motionTokens.duration.fast,
                          delay: reduce ? 0 : idx * 0.05,
                        }}
                        className="rounded-xl border border-[#F2E9D8]/16 bg-[#120D1A]/80 p-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#F2E9D8]">
                            #{it.iteration} {it.interventionName}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                              it.decision === "KEEP"
                                ? "border-[#4A7C59]/65 bg-[#4A7C59]/18 text-[#94C79E]"
                                : "border-[#B83B56]/60 bg-[#B83B56]/16 text-[#F08CA2]"
                            }`}
                          >
                            {it.decision === "KEEP" ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : (
                              <XCircle className="h-3 w-3" />
                            )}
                            {it.decision}
                          </span>
                        </div>
                        <div className="font-mono-num mt-1 flex flex-wrap gap-2 text-[10px] text-[#BFB0E8]">
                          <span>
                            Risk {it.deltaHaunt > 0 ? `+${it.deltaHaunt}` : it.deltaHaunt} pts
                          </span>
                          <span>EPC +{it.deltaEpc}</span>
                          <span>£{it.costGBP.toLocaleString("en-GB")}</span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#F2E9D8]">{it.proposalRationale}</p>
                        <p className="mt-0.5 text-[10.5px] text-[#C9BEA8]">{it.reason}</p>
                      </motion.div>
                    ))}
                  </div>
                )}

                <div className="rounded-xl border border-[#F2E9D8]/16 bg-[#120D1A]/85 p-3 text-[11px] leading-relaxed text-[#C9BEA8]">
                  <strong className="text-[#F2E9D8]">This is a model, not an inspection.</strong>{" "}
                  MoulderGeist estimates mould risk from public weather and building data and the
                  assumptions shown. It cannot see inside a home. It is information, not legal or
                  professional advice. For help, contact Shelter, Citizens Advice or your council&apos;s
                  environmental health team.
                </div>
              </motion.div>
            )}

            {tab === "legal" && (
              <motion.div
                key="legal"
                id="drawer-panel-legal"
                role="tabpanel"
                initial={reduce ? { opacity: 1 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 1 } : { opacity: 0, y: -4 }}
                transition={{ duration: motionTokens.duration.fast }}
                className="space-y-3"
              >
                {/* Tenure Selector so England Private Renters are never shown Social-Only Awaab deadlines */}
                <div className="no-print rounded-xl border border-[#F2E9D8]/18 bg-[#120D1A]/85 p-3">
                  <div className="text-[11px] font-bold text-[#F2E9D8]">
                    Tenure / Housing Sector
                  </div>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ["social", "Social Housing"],
                        ["private", "Private Rented"],
                        ["owner", "Owner-Occupied"],
                      ] as const
                    ).map(([id, lbl]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={tenure === id}
                        data-testid={`tenure-${id}`}
                        onClick={() => {
                          setTenure(id);
                          setCustomLetterText(null);
                        }}
                        className={`rounded-md border px-2 py-1.5 text-[10.5px] font-bold transition ${
                          tenure === id
                            ? "border-[#E87A2E]/75 bg-[#D9641A]/24 text-[#F2E9D8]"
                            : "border-[#F2E9D8]/18 bg-[#120D1A] text-[#C9BEA8] hover:text-[#F2E9D8]"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  data-testid="statutory-rights-card"
                  className="rounded-xl border border-[#F2E9D8]/18 bg-[#120D1A]/85 p-3"
                >
                  {awaab.appliesInEngland && tenure === "social" ? (
                    <>
                      <div className="font-display text-xs font-bold text-[#FFB37A]">
                        Awaab&apos;s Law Phase 2 Deadlines (England Social Housing)
                      </div>
                      <label className="mt-2 block">
                        <span className="text-[11px] text-[#C9BEA8]">When was damp reported?</span>
                        <input
                          type="date"
                          value={reportedDate}
                          onChange={(e) => {
                            setReportedDate(e.target.value);
                            setCustomLetterText(null);
                          }}
                          className="font-mono-num mt-1 w-full rounded-lg border border-[#F2E9D8]/22 bg-[#120D1A] px-2.5 py-1.5 text-xs text-[#F2E9D8]"
                        />
                      </label>

                      <div className="mt-2.5 space-y-1.5 text-[11px]">
                        {[
                          ["Emergency check & make-safe (24h)", awaab.emergency24hIso.slice(0, 16) + "Z"],
                          ["Full hazard inspection (10 work days)", awaab.investigation10wdIso.slice(0, 10)],
                          ["Written summary sent (+3 work days)", awaab.writtenSummary3wdIso.slice(0, 10)],
                          ["Safety repairs done (+5 work days)", awaab.safetyWork5wdIso.slice(0, 10)],
                          ["Root fix started (max 12 weeks)", awaab.preventativeBackstop12wIso.slice(0, 10)],
                        ].map(([label, dt]) => (
                          <div
                            key={label}
                            className="flex items-center justify-between gap-2 rounded border border-[#F2E9D8]/14 bg-[#120D1A] px-2.5 py-1.5"
                          >
                            <span className="text-[#C9BEA8]">{label}</span>
                            <span className="font-mono-num shrink-0 font-bold text-[#FFB37A]">{dt}</span>
                          </div>
                        ))}
                      </div>
                      <p className="font-book mt-2 text-[11px] leading-relaxed text-[#DDD3C0]">
                        {awaab.statutoryStatusNote}
                      </p>
                    </>
                  ) : awaab.appliesInEngland && tenure === "private" ? (
                    <>
                      <div className="font-display text-xs font-bold text-[#FFB37A]">
                        England Private Rented Sector (PRS) Remedies
                      </div>
                      <p className="font-book mt-1.5 text-[11px] leading-relaxed text-[#E5DAC7]">
                        Awaab&apos;s Law Phase 2 social-housing timescales do not yet apply to private
                        tenancies (PRS consultation closes 18 December 2026). Private landlords must still
                        keep homes fit under the{" "}
                        <strong className="text-[#F2E9D8]">
                          Homes (Fitness for Human Habitation) Act 2018
                        </strong>{" "}
                        and free from Category 1 hazards under the{" "}
                        <strong className="text-[#F2E9D8]">Housing Act 2004 (HHSRS)</strong>, where
                        local councils can issue fines up to £7,000.
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="font-display text-xs font-bold text-[#BFB0E8]">
                        {postcode.country === "Wales"
                          ? "Renting Homes (Wales) Act 2016"
                          : postcode.country === "Scotland"
                            ? "Scottish Repairing Standard"
                            : postcode.country === "Northern Ireland"
                              ? "Private Tenancies Act (Northern Ireland) 2022"
                              : `Statutory Housing Context (${postcode.country})`}
                      </div>
                      <p className="font-book mt-1.5 text-[11px] leading-relaxed text-[#E5DAC7]">
                        {awaab.statutoryStatusNote}
                      </p>
                    </>
                  )}
                </div>

                {/* Editable Calm Inspection Request Letter (also rendered crisply on A4 Print) */}
                <div className="rounded-xl border border-[#F2E9D8]/18 bg-[#120D1A]/85 p-3">
                  <div className="no-print flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display text-xs font-bold text-[#F2E9D8]">
                      Editable Inspection Request Letter
                    </span>
                    {customLetterText !== null && (
                      <button
                        type="button"
                        onClick={() => setCustomLetterText(null)}
                        className="text-[10.5px] font-semibold text-[#BFB0E8] hover:text-[#F2E9D8]"
                      >
                        Reset draft
                      </button>
                    )}
                  </div>
                  <div className="no-print mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={senderName}
                      onChange={(e) => {
                        setSenderName(e.target.value);
                        setCustomLetterText(null);
                      }}
                      placeholder="Your name (optional)"
                      aria-label="Your name for the letter signature"
                      className="rounded-lg border border-[#F2E9D8]/22 bg-[#120D1A] px-2.5 py-1.5 text-[11px] text-[#F2E9D8] placeholder:text-[#C9BEA8]/75"
                    />
                    {!isNationSandbox && (
                      <label className="inline-flex items-center gap-1.5 text-[10.5px] text-[#DDD3C0]">
                        <input
                          type="checkbox"
                          checked={includeAddressInLetter}
                          onChange={(e) => {
                            setIncludeAddressInLetter(e.target.checked);
                            setCustomLetterText(null);
                          }}
                          className="accent-[#D9641A]"
                        />
                        Include EPC street label
                      </label>
                    )}
                  </div>
                  <textarea
                    value={letterText}
                    onChange={(e) => setCustomLetterText(e.target.value)}
                    rows={8}
                    aria-label="Editable inspection request letter"
                    data-testid="inspection-letter-editor"
                    className="no-print mt-2 w-full rounded-lg border border-[#F2E9D8]/20 bg-[#0D0914] p-2.5 font-book text-[11px] leading-relaxed text-[#E5DAC7]"
                  />
                  <div className="print-letter hidden">{letterText}</div>
                </div>

                {/* Indicative UK Government Retrofit Grant Matches */}
                {ukGrants.length > 0 && (
                  <div
                    data-testid="uk-grants-card"
                    className="rounded-xl border border-[#F2E9D8]/18 bg-[#120D1A]/85 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs font-bold text-[#94C79E]">
                        UK Public Grant Signposting (Indicative)
                      </span>
                      <span className="font-mono-num text-[10px] text-[#C9BEA8]">
                        {postcode.country}
                      </span>
                    </div>
                    <div className="mt-2 space-y-2">
                      {ukGrants.map((grant) => (
                        <div
                          key={grant.id}
                          className="rounded-lg border border-[#F2E9D8]/14 bg-[#120D1A] p-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-bold text-[#F2E9D8]">{grant.name}</span>
                            <span
                              className={`shrink-0 rounded border px-1.5 py-0.5 text-[9.5px] font-bold ${
                                grant.fitLevel === "strong"
                                  ? "border-[#4A7C59]/65 bg-[#4A7C59]/20 text-[#94C79E]"
                                  : "border-[#6D4EC2]/55 bg-[#6D4EC2]/18 text-[#BFB0E8]"
                              }`}
                            >
                              {grant.fitLevel === "strong" ? "Strong Match" : "Check Fit"}
                            </span>
                          </div>
                          <p className="font-mono-num mt-0.5 text-[10px] text-[#FFB37A]">
                            {grant.fundingSummary}
                          </p>
                          <p className="mt-0.5 text-[10.5px] text-[#C9BEA8]">{grant.whyRelevant}</p>
                          <a
                            href={grant.officialUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-[#BFB0E8] hover:text-[#F2E9D8]"
                          >
                            Official scheme guidance
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {postcode.isEnglandOrWales && !isNationSandbox && (
                  <div className="rounded-xl border border-[#F2E9D8]/18 bg-[#120D1A]/85 p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-xs font-bold text-[#94C79E]">
                        2030 EPC-C Readiness (indicative)
                      </span>
                      <span className="font-mono-num text-[11px] text-[#C9BEA8]">
                        1 Oct 2030
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#1B1328]">
                      <div
                        className={`h-full ${mees.compliant2030 ? "bg-[#4A7C59]" : "bg-[#D9641A]"}`}
                        style={{ width: `${Math.min(100, mees.currentScore)}%` }}
                      />
                    </div>
                    <p className="mt-2 text-[11px] text-[#E5DAC7]">{mees.exemptionNote}</p>
                  </div>
                )}

                <div className="no-print grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={downloadEvidencePack}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#6D4EC2] px-3 py-2 text-xs font-bold text-[#F2E9D8] transition hover:bg-[#7E5BEF]"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" />
                    <span>Download Pack (.md)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#F2E9D8]/24 bg-[#120D1A]/85 px-3 py-2 text-xs font-bold text-[#F2E9D8] transition hover:border-[#D9641A]"
                  >
                    <Printer className="h-3.5 w-3.5 shrink-0" />
                    <span>Print PDF Letter</span>
                  </button>
                </div>

                <div className="rounded-xl border border-[#F2E9D8]/16 bg-[#120D1A]/85 p-3 text-[11px] leading-relaxed text-[#C9BEA8]">
                  <strong className="text-[#F2E9D8]">This is a model, not an inspection.</strong>{" "}
                  MoulderGeist estimates mould risk from public weather and building data and the
                  assumptions shown. It cannot see inside a home. It is information, not legal or
                  professional advice. For help, contact Shelter, Citizens Advice or your council&apos;s
                  environmental health team.
                  <div className="mt-2 border-t border-[#F2E9D8]/12 pt-1.5 text-[10px] text-[#DDD3C0]">
                    <a
                      href="https://open-meteo.com/"
                      target="_blank"
                      rel="noreferrer"
                      className="underline hover:text-[#F2E9D8]"
                    >
                      Weather data by Open-Meteo.com
                    </a>{" "}
                    · Contains public sector information licensed under the Open Government Licence v3.0.
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </aside>
  );
}
