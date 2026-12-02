"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  FlaskConical,
  Printer,
  Scale,
  Sparkles,
  Volume2,
  X,
  XCircle,
} from "lucide-react";
import { MascotAvatar } from "@/components/MascotAvatar";
import { computeAwaabDeadlines } from "@/lib/awaab-clock";
import type {
  AutoresearchResult,
  HourlyWeatherPoint,
  IndoorAssumptions,
  PersonaRole,
  RadarProperty,
  WeatherSnapshot,
} from "@/lib/types";

interface ExorcismDrawerProps {
  selected: RadarProperty | null;
  weather: WeatherSnapshot;
  assumptions: IndoorAssumptions;
  role: PersonaRole;
  onClose: () => void;
}

type DrawerTab = "physics" | "autoresearch" | "legal";

function TrajectorySparkline({ points }: { points: RadarProperty["vtt"]["hourlyTrajectory"] }) {
  const slice = points.slice(0, 72);
  if (slice.length === 0) return null;
  const w = 340;
  const h = 84;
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
      className="h-24 w-full rounded-lg border border-slate-400/15 bg-[#080B10]"
    >
      <line
        x1={pad}
        y1={threshY}
        x2={w - pad}
        y2={threshY}
        stroke="#F43F5E"
        strokeDasharray="4 4"
        strokeWidth="1"
      />
      <text x={pad + 2} y={h - 6} fill="#FDA4AF" fontSize="9">
        Dashed line: 80% VTT risk threshold
      </text>
      <path d={path} fill="none" stroke="#22D3EE" strokeWidth="2" />
    </svg>
  );
}

export function ExorcismDrawer({
  selected,
  weather,
  assumptions,
  role,
  onClose,
}: ExorcismDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>("physics");
  const [budgetCapGBP, setBudgetCapGBP] = useState(10000);
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchResult, setResearchResult] = useState<AutoresearchResult | null>(null);
  const [researchError, setResearchError] = useState<string | null>(null);

  const [reportedDate, setReportedDate] = useState("2026-12-01");
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioNote, setAudioNote] = useState<string | null>(null);

  const awaab = useMemo(() => {
    return computeAwaabDeadlines(`${reportedDate}T09:00:00.000Z`);
  }, [reportedDate]);

  if (!selected) return null;

  const { property, vtt, mees } = selected;
  const hourlyForecast: HourlyWeatherPoint[] = weather.hourly;

  async function runAutoresearch() {
    setResearchLoading(true);
    setResearchError(null);
    try {
      const res = await fetch("/api/autoresearch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallDescription: property.walls,
          epcScore: property.currentScore,
          epcBand: property.currentBand,
          indoorTempC: assumptions.indoorTempC,
          indoorRhPct: assumptions.indoorRhPct,
          outdoorTempC: weather.current.tempC,
          outdoorRhPct: weather.current.rhPct,
          hourlyForecast,
          budgetCapGBP,
        }),
      });
      if (!res.ok) {
        throw new Error(`Autoresearch HTTP ${res.status}`);
      }
      const data = (await res.json()) as AutoresearchResult;
      setResearchResult(data);
    } catch (err) {
      setResearchError(err instanceof Error ? err.message : "Autoresearch failed");
    } finally {
      setResearchLoading(false);
    }
  }

  async function playVoiceBrief() {
    setAudioLoading(true);
    setAudioNote(null);
    try {
      const topIntervention = researchResult?.keptInterventions[0]?.name;
      const res = await fetch("/api/briefing/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          propertySummary: `${property.label} (${property.postcode}), EPC Band ${property.currentBand}`,
          hauntScore: vtt.hauntScore,
          vttIndex: vtt.vttIndex,
          awaabDeadlines: {
            emergency24hIso: awaab.emergency24hIso,
            investigation10wdIso: awaab.investigation10wdIso,
          },
          autoresearchPlan: topIntervention,
        }),
      });

      const contentType = res.headers.get("content-type") ?? "";
      if (contentType.includes("audio/mpeg")) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.onended = () => URL.revokeObjectURL(url);
        await audio.play();
        setAudioNote("Playing ElevenLabs British voice brief.");
      } else {
        const json = (await res.json()) as { script?: string; reason?: string };
        if (json.script && typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(new SpeechSynthesisUtterance(json.script));
          setAudioNote(`Web Speech fallback: ${json.reason ?? "ready"}`);
        } else {
          setAudioNote(json.script ?? "Voice briefing ready.");
        }
      }
    } catch (err) {
      setAudioNote(err instanceof Error ? err.message : "Voice briefing unavailable.");
    } finally {
      setAudioLoading(false);
    }
  }

  function downloadEvidencePack() {
    const md = [
      `# MoulderGeist Evidence Pack — ${property.label} (${property.postcode})`,
      ``,
      `> **This is a model, not an inspection.** Mouldergeist estimates mould risk from public weather and building data and the assumptions shown. It cannot see inside a home. It is information, not legal or professional advice. For help, contact Shelter, Citizens Advice or your council's environmental health team.`,
      ``,
      `- **UPRN:** ${property.uprn}`,
      `- **Certificate:** ${property.certificateNumber} (registered ${property.registrationDate || "n/a"})`,
      `- **EPC:** Band ${property.currentBand} (score ${property.currentScore}) · Potential ${property.potentialBand} (${property.potentialScore})`,
      `- **Modelled Haunt Score:** ${vtt.hauntScore}/100 · **VTT Index:** ${vtt.vttIndex.toFixed(2)}/6`,
      `- **Indoor Assumptions:** ${assumptions.indoorTempC.toFixed(1)}°C, ${Math.round(assumptions.indoorRhPct)}% RH`,
      `- **Outdoor Telemetry (Open-Meteo):** ${weather.current.tempC.toFixed(1)}°C, ${Math.round(weather.current.rhPct)}% RH`,
      `- **Corner Surface Temp (ISO 13788):** ${vtt.surfaceTempC.toFixed(1)}°C · Surface RH: ${vtt.surfaceRhPct.toFixed(0)}%`,
      `- **Assumed Fabric Fields:** ${property.audit.assumedFields.join(", ") || "None flagged"}`,
      ``,
      `## Awaab's Law Phase 2 Statutory Reference (Reported ${reportedDate})`,
      `- Emergency (24h): ${awaab.emergency24hIso.slice(0, 16)}Z`,
      `- Significant Investigation (10 working days): ${awaab.investigation10wdIso.slice(0, 10)}`,
      `- Written Summary (+3 working days): ${awaab.writtenSummary3wdIso.slice(0, 10)}`,
      `- Safety Work (+5 working days): ${awaab.safetyWork5wdIso.slice(0, 10)}`,
      `- Preventative Backstop (12 weeks): ${awaab.preventativeBackstop12wIso.slice(0, 10)}`,
      ``,
      `## 2030 EPC-C MEES Readiness`,
      `- Compliant by 1 Oct 2030: ${mees.compliant2030 ? "Yes" : "No (below C)"}`,
      `- Cap: £${mees.effectiveCapGBP.toLocaleString("en-GB")} (proposed Energy Independence Bill max penalty £30,000)`,
    ].join("\n");

    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mouldergeist-evidence-${property.uprn}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <aside
      data-testid="exorcism-drawer"
      aria-label="Property exorcism and compliance inspector"
      className="print-panel z-30 flex h-full w-full flex-col border-l border-slate-400/20 bg-[#0F141D]/96 shadow-2xl backdrop-blur-xl lg:w-[440px]"
    >
      {/* Drawer Header */}
      <div className="border-b border-slate-400/15 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <MascotAvatar state={vtt.mascotState} size="md" />
            <div>
              <h2 className="font-display text-sm font-bold text-slate-50">
                {property.label}
              </h2>
              <p className="font-mono-num text-[11px] text-slate-400">
                {property.postcode} · UPRN {property.uprn}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="font-mono-num rounded border border-cyan-400/40 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200">
                  EPC {property.currentBand} ({property.currentScore})
                </span>
                {property.audit.assumedFields.length > 0 && (
                  <span
                    data-testid="assumed-fabric-badge"
                    className="inline-flex items-center gap-1 rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200"
                  >
                    <AlertTriangle className="h-2.5 w-2.5" />
                    Assumed Fabric ({property.audit.assumedFields.length})
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close property inspector"
            className="no-print rounded-lg border border-slate-400/20 p-1 text-slate-400 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="no-print mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={playVoiceBrief}
            disabled={audioLoading}
            data-testid="play-voice-brief"
            className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/40 bg-purple-500/15 px-3 py-1.5 text-xs font-semibold text-purple-200 transition hover:bg-purple-500/25 disabled:opacity-50"
          >
            <Volume2 className="h-3.5 w-3.5" />
            {audioLoading ? "Synthesising..." : `Play ${role} Voice Brief`}
          </button>
          {audioNote && (
            <span className="truncate text-[10px] text-slate-400">{audioNote}</span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="no-print grid grid-cols-3 border-b border-slate-400/15 bg-[#080B10]/60 p-1 text-xs">
        <button
          type="button"
          onClick={() => setTab("physics")}
          data-testid="tab-physics"
          className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 font-medium ${
            tab === "physics" ? "bg-[#0F141D] text-cyan-200 border border-cyan-400/30" : "text-slate-400"
          }`}
        >
          <FlaskConical className="h-3.5 w-3.5" />
          Physics &amp; 72h
        </button>
        <button
          type="button"
          onClick={() => setTab("autoresearch")}
          data-testid="tab-autoresearch"
          className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 font-medium ${
            tab === "autoresearch" ? "bg-[#0F141D] text-purple-200 border border-purple-400/30" : "text-slate-400"
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Autoresearch
        </button>
        <button
          type="button"
          onClick={() => setTab("legal")}
          data-testid="tab-legal"
          className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 font-medium ${
            tab === "legal" ? "bg-[#0F141D] text-amber-200 border border-amber-400/30" : "text-slate-400"
          }`}
        >
          <Scale className="h-3.5 w-3.5" />
          Legal &amp; Export
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
        {tab === "physics" && (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-slate-400/15 bg-[#080B10]/80 p-3">
                <div className="text-[10px] tracking-wider text-slate-400 uppercase">Haunt Score</div>
                <div
                  data-testid="drawer-haunt-score"
                  className={`font-mono-num mt-1 text-2xl font-bold ${
                    vtt.hauntScore >= 70
                      ? "text-rose-400"
                      : vtt.hauntScore >= 35
                        ? "text-amber-300"
                        : "text-cyan-300"
                  }`}
                >
                  {vtt.hauntScore}
                  <span className="text-xs font-normal text-slate-500"> / 100</span>
                </div>
              </div>
              <div className="rounded-xl border border-slate-400/15 bg-[#080B10]/80 p-3">
                <div className="text-[10px] tracking-wider text-slate-400 uppercase">VTT Index</div>
                <div
                  data-testid="drawer-vtt-index"
                  className="font-mono-num mt-1 text-2xl font-bold text-slate-100"
                >
                  {vtt.vttIndex.toFixed(2)}
                  <span className="text-xs font-normal text-slate-500"> / 6.0</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg border border-slate-400/10 bg-[#080B10]/80 p-2">
                <div className="text-[10px] text-slate-400">Corner Tsi</div>
                <div className="font-mono-num font-bold text-cyan-200">
                  {vtt.surfaceTempC.toFixed(1)}°C
                </div>
              </div>
              <div className="rounded-lg border border-slate-400/10 bg-[#080B10]/80 p-2">
                <div className="text-[10px] text-slate-400">Indoor Dew Pt</div>
                <div className="font-mono-num font-bold text-purple-200">
                  {vtt.indoorDewPointC.toFixed(1)}°C
                </div>
              </div>
              <div className="rounded-lg border border-slate-400/10 bg-[#080B10]/80 p-2">
                <div className="text-[10px] text-slate-400">Surface RH</div>
                <div className="font-mono-num font-bold text-amber-200">
                  {Math.round(vtt.surfaceRhPct)}%
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[10px] tracking-wider text-slate-400 uppercase">
                <span>72h Corner Surface RH Forecast</span>
                <span className="font-mono-num">U ≈ {vtt.wallUValue.toFixed(2)} W/m²K</span>
              </div>
              <TrajectorySparkline points={vtt.hourlyTrajectory} />
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Modelled Physical Drivers
              </div>
              {vtt.physicalDrivers.map((driver, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-400/10 bg-[#080B10]/70 px-2.5 py-1.5 text-slate-200"
                >
                  {driver}
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                <span>EPC Fabric Audit</span>
                <span>Confidence: {property.audit.dataConfidence}</span>
              </div>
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
                    className="flex items-start justify-between gap-2 rounded-lg border border-slate-400/10 bg-[#080B10]/70 px-2.5 py-1.5"
                  >
                    <span className="shrink-0 font-medium text-slate-400">{k}</span>
                    <div className="text-right text-slate-200">
                      <span>{val}</span>
                      {isAssumed && (
                        <span className="ml-1.5 inline-block rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-bold text-amber-300">
                          ASSUMED
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
              <p className="text-[10px] text-slate-500">
                Pins reflect postcode-centroid dispersion by UPRN. Certificate: {property.certificateNumber}.
              </p>
            </div>

            <div className="rounded-xl border border-slate-400/20 bg-[#080B10] p-3 text-[11px] leading-relaxed text-slate-300">
              <strong className="text-slate-100">This is a model, not an inspection.</strong>{" "}
              Mouldergeist estimates mould risk from public weather and building data and the
              assumptions shown. It cannot see inside a home. It is information, not legal or
              professional advice. For help, contact Shelter, Citizens Advice or your council&apos;s
              environmental health team.
            </div>
          </>
        )}

        {tab === "autoresearch" && (
          <div className="space-y-3">
            <div className="rounded-xl border border-purple-400/25 bg-[#080B10]/85 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold tracking-wider text-purple-300 uppercase">
                  Karpathy Autoresearch Ratchet
                </span>
                <span className="font-mono-num text-[10px] text-slate-400">
                  Groq qwen/qwen3.8-27b
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-300">
                Runs 5 rapid propose → deterministic VTT evaluate → KEEP/DISCARD iterations within
                your 2030 MEES budget cap.
              </p>

              <label className="mt-2.5 block">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300">MEES Budget Cap</span>
                  <span className="font-mono-num font-bold text-cyan-200">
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
                  aria-label="MEES budget cap in GBP"
                  className="mt-1 w-full accent-purple-400"
                />
              </label>

              <button
                type="button"
                onClick={runAutoresearch}
                disabled={researchLoading}
                data-testid="run-autoresearch-btn"
                className="mt-3 w-full rounded-lg border border-purple-400/50 bg-purple-500/20 py-2 text-xs font-semibold text-purple-100 transition hover:bg-purple-500/30 disabled:opacity-50"
              >
                {researchLoading ? "Running 5 Autoresearch Iterations..." : "Run Karpathy Autoresearch"}
              </button>
            </div>

            {researchError && (
              <div className="rounded-lg border border-rose-400/40 bg-rose-500/10 p-2.5 text-rose-200">
                {researchError}
              </div>
            )}

            {researchResult && (
              <div data-testid="autoresearch-ledger" className="space-y-2.5">
                <div className="flex items-center justify-between rounded-lg border border-slate-400/15 bg-[#080B10] px-3 py-2">
                  <div>
                    <div className="text-[10px] text-slate-400">Reasoner</div>
                    <div className="font-mono-num font-semibold text-purple-200">
                      {researchResult.reasoner}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-400">Haunt → Final</div>
                    <div className="font-mono-num font-bold text-cyan-200">
                      {researchResult.baseline.hauntScore} → {researchResult.finalState.hauntScore} · £
                      {researchResult.finalState.totalSpendGBP.toLocaleString("en-GB")}
                    </div>
                  </div>
                </div>

                {researchResult.iterations.map((it) => (
                  <div
                    key={it.iteration}
                    data-testid="autoresearch-iteration"
                    className="rounded-xl border border-slate-400/15 bg-[#080B10]/85 p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-100">
                        #{it.iteration} {it.interventionName}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          it.decision === "KEEP"
                            ? "border border-cyan-400/40 bg-cyan-500/15 text-cyan-200"
                            : "border border-rose-400/40 bg-rose-500/15 text-rose-200"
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
                    <div className="font-mono-num mt-1 flex flex-wrap gap-2 text-[10px] text-slate-400">
                      <span>ΔHaunt {it.deltaHaunt}</span>
                      <span>ΔVTT {it.deltaVtt.toFixed(2)}</span>
                      <span>ΔEPC +{it.deltaEpc}</span>
                      <span>£{it.costGBP.toLocaleString("en-GB")}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-300">{it.proposalRationale}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">{it.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "legal" && (
          <div className="space-y-3">
            <div className="rounded-xl border border-amber-400/30 bg-[#080B10]/85 p-3">
              <div className="text-[10px] font-semibold tracking-wider text-amber-300 uppercase">
                Awaab&apos;s Law Phase 2 Statutory Clock
              </div>
              <label className="mt-2 block">
                <span className="text-[11px] text-slate-300">Hazard Reported Date</span>
                <input
                  type="date"
                  value={reportedDate}
                  onChange={(e) => setReportedDate(e.target.value)}
                  className="font-mono-num mt-1 w-full rounded-lg border border-slate-400/20 bg-[#0F141D] px-2.5 py-1.5 text-xs text-slate-100"
                />
              </label>

              <div className="mt-2.5 space-y-1.5 text-[11px]">
                {[
                  ["Emergency investigation & safety (24h)", awaab.emergency24hIso.slice(0, 16) + "Z"],
                  ["Significant hazard investigation (10 wd)", awaab.investigation10wdIso.slice(0, 10)],
                  ["Written summary to tenant (+3 wd)", awaab.writtenSummary3wdIso.slice(0, 10)],
                  ["Safety work completion (+5 wd)", awaab.safetyWork5wdIso.slice(0, 10)],
                  ["Preventative backstop (12 weeks)", awaab.preventativeBackstop12wIso.slice(0, 10)],
                ].map(([label, dt]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between rounded border border-slate-400/10 bg-[#0F141D]/70 px-2.5 py-1.5"
                  >
                    <span className="text-slate-300">{label}</span>
                    <span className="font-mono-num font-semibold text-amber-200">{dt}</span>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
                {awaab.statutoryStatusNote}
              </p>
            </div>

            <div className="rounded-xl border border-cyan-400/25 bg-[#080B10]/85 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold tracking-wider text-cyan-300 uppercase">
                  2030 EPC-C MEES Readiness
                </span>
                <span className="font-mono-num text-[10px] text-slate-400">
                  Deadline {mees.deadlineDate}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full ${mees.compliant2030 ? "bg-cyan-400" : "bg-amber-400"}`}
                  style={{ width: `${Math.min(100, mees.currentScore)}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-slate-300">{mees.exemptionNote}</p>
              <p className="mt-1 text-[10px] text-slate-400">
                Energy Independence Bill (Nov 2026 factsheet) proposes up to £
                {mees.maxProposedPenaltyGBP.toLocaleString("en-GB")} maximum penalty.
              </p>
            </div>

            <div className="no-print grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={downloadEvidencePack}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
              >
                <Download className="h-3.5 w-3.5" />
                Evidence Pack (.md)
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-400/25 bg-[#080B10] py-2 text-xs font-semibold text-slate-200 hover:border-slate-400/50"
              >
                <Printer className="h-3.5 w-3.5" />
                Print PDF
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
              <FileText className="h-3 w-3" />
              <span>Model output only — verify on-site before formal enforcement.</span>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
