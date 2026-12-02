"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Printer,
  Volume2,
  X,
  XCircle,
} from "lucide-react";
import { DeweyStage } from "@/components/DeweyStage";
import { ExorcismWaveBanner, ThermalWallCrossSection } from "@/components/SpookyAssets";
import { computeAwaabDeadlines } from "@/lib/awaab-clock";
import { motionTokens } from "@/lib/motion-tokens";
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
      className="h-24 w-full rounded-lg border border-[#7B4DFF]/30 bg-[#0D0A14]/80"
    >
      <rect
        x={pad}
        y={pad}
        width={w - pad * 2}
        height={Math.max(0, threshY - pad)}
        fill="#FF4D84"
        fillOpacity="0.1"
      />
      <line
        x1={pad}
        y1={threshY}
        x2={w - pad}
        y2={threshY}
        stroke="#FF4D84"
        strokeDasharray="4 4"
        strokeWidth="1.2"
      />
      <text x={pad + 3} y={h - 6} fill="#FF8CB4" fontSize="9">
        Dashed line: 80% VTT risk threshold
      </text>
      <path d={path} fill="none" stroke="#C9B8FF" strokeWidth="2" />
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
  const reduce = useReducedMotion();
  const [tab, setTab] = useState<DrawerTab>("physics");
  const [budgetCapGBP, setBudgetCapGBP] = useState(10000);
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchResult, setResearchResult] = useState<AutoresearchResult | null>(null);
  const [researchError, setResearchError] = useState<string | null>(null);

  const [reportedDate, setReportedDate] = useState("2026-12-01");
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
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
        setAudioPlaying(true);
        audio.onended = () => {
          setAudioPlaying(false);
          URL.revokeObjectURL(url);
        };
        await audio.play();
        setAudioNote("ElevenLabs British brief playing.");
      } else {
        const json = (await res.json()) as { script?: string; reason?: string };
        if (json.script && typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(json.script);
          setAudioPlaying(true);
          utter.onend = () => setAudioPlaying(false);
          window.speechSynthesis.speak(utter);
          setAudioNote(`Web Speech fallback: ${json.reason ?? "ready"}`);
        } else {
          setAudioNote(json.script ?? "Voice briefing ready.");
        }
      }
    } catch (err) {
      setAudioPlaying(false);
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

  const scoreTone =
    vtt.hauntScore >= 70
      ? "text-[#FF8CB4]"
      : vtt.hauntScore >= 35
        ? "text-[#FFB273]"
        : "text-[#B7E38C]";

  return (
    <aside
      data-testid="exorcism-drawer"
      aria-label="Property field dossier"
      className="kiro-glass print-panel z-30 flex h-full w-full flex-col border-y-0 border-r-0 border-l border-[#7B4DFF]/40 shadow-2xl lg:w-[450px]"
    >
      {/* Dossier Header + Living Dewey Chamber */}
      <div className="space-y-3 border-b border-[#7B4DFF]/25 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#F4EFE6]">
              {property.label}
            </h2>
            <p className="font-mono-num text-[11px] text-[#C9B8FF]">
              {property.postcode} · UPRN {property.uprn}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="font-mono-num rounded border border-[#7B4DFF]/55 bg-[#0D0A14]/75 px-2 py-0.5 text-[11px] font-bold text-[#C9B8FF]">
                EPC {property.currentBand} ({property.currentScore})
              </span>
              {property.audit.assumedFields.length > 0 && (
                <span
                  data-testid="assumed-fabric-badge"
                  className="inline-flex items-center gap-1 rounded border border-[#FF7A1A]/55 bg-[#0D0A14]/75 px-2 py-0.5 text-[11px] font-bold text-[#FFB273]"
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
            aria-label="Close property dossier"
            className="no-print rounded-lg border border-[#7B4DFF]/35 bg-[#0D0A14]/75 p-1.5 text-[#C9B8FF] hover:border-[#7B4DFF] hover:text-[#F4EFE6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <DeweyStage
          state={vtt.mascotState}
          hauntScore={vtt.hauntScore}
          surfaceTempC={vtt.surfaceTempC}
          surfaceRhPct={vtt.surfaceRhPct}
          indoorTempC={assumptions.indoorTempC}
          wallDescription={property.walls}
        />

        <div className="no-print flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={playVoiceBrief}
            disabled={audioLoading}
            data-testid="play-voice-brief"
            className="inline-flex items-center gap-2 rounded-lg border border-[#7B4DFF]/45 bg-[#0D0A14]/75 px-3 py-1.5 text-xs font-bold text-[#F4EFE6] transition hover:border-[#7B4DFF] disabled:opacity-50"
          >
            <Volume2 className="h-3.5 w-3.5 text-[#FF7A1A]" />
            <span>
              {audioLoading
                ? "Synthesising..."
                : audioPlaying
                  ? "Speaking brief..."
                  : `Play ${role} Voice Brief`}
            </span>
            {(audioLoading || audioPlaying) && (
              <span aria-hidden="true" className="inline-flex h-3 items-end gap-0.5">
                {[0, 0.15, 0.3, 0.45].map((delay, i) => (
                  <span
                    key={i}
                    style={{ animationDelay: `${delay}s` }}
                    className="animate-wave-bar h-3 w-0.5 origin-bottom bg-[#7B4DFF]"
                  />
                ))}
              </span>
            )}
          </button>
          {audioNote && (
            <span className="truncate text-[11px] text-[#C9B8FF]">{audioNote}</span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="no-print grid grid-cols-3 border-b border-[#7B4DFF]/25 bg-[#0D0A14]/60 p-1 text-xs">
        <button
          type="button"
          onClick={() => setTab("physics")}
          data-testid="tab-physics"
          className={`rounded-md py-1.5 font-bold transition ${
            tab === "physics"
              ? "border border-[#7B4DFF]/55 bg-[#7B4DFF]/20 text-[#F4EFE6]"
              : "text-[#C9B8FF] hover:text-[#F4EFE6]"
          }`}
        >
          Physics &amp; 72h
        </button>
        <button
          type="button"
          onClick={() => setTab("autoresearch")}
          data-testid="tab-autoresearch"
          className={`rounded-md py-1.5 font-bold transition ${
            tab === "autoresearch"
              ? "border border-[#FF7A1A]/55 bg-[#FF7A1A]/15 text-[#FFB273]"
              : "text-[#C9B8FF] hover:text-[#F4EFE6]"
          }`}
        >
          Autoresearch
        </button>
        <button
          type="button"
          onClick={() => setTab("legal")}
          data-testid="tab-legal"
          className={`rounded-md py-1.5 font-bold transition ${
            tab === "legal"
              ? "border border-[#7FA65A]/55 bg-[#7FA65A]/15 text-[#B7E38C]"
              : "text-[#C9B8FF] hover:text-[#F4EFE6]"
          }`}
        >
          Legal &amp; Export
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 text-xs">
        <AnimatePresence mode="wait">
          {tab === "physics" && (
            <motion.div
              key="physics"
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 1 } : { opacity: 0, y: -4 }}
              transition={{ duration: motionTokens.duration.fast }}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-[#7B4DFF]/30 bg-[#0D0A14]/70 p-3">
                  <div className="text-[10px] font-bold tracking-wider text-[#C9B8FF] uppercase">
                    Haunt Score
                  </div>
                  <div
                    data-testid="drawer-haunt-score"
                    className={`font-mono-num mt-1 text-2xl font-bold ${scoreTone}`}
                  >
                    {vtt.hauntScore}
                    <span className="text-xs font-normal text-[#C9B8FF]/70"> / 100</span>
                  </div>
                </div>
                <div className="rounded-xl border border-[#7B4DFF]/30 bg-[#0D0A14]/70 p-3">
                  <div className="text-[10px] font-bold tracking-wider text-[#C9B8FF] uppercase">
                    VTT Index
                  </div>
                  <div
                    data-testid="drawer-vtt-index"
                    className="font-mono-num mt-1 text-2xl font-bold text-[#F4EFE6]"
                  >
                    {vtt.vttIndex.toFixed(2)}
                    <span className="text-xs font-normal text-[#C9B8FF]/70"> / 6.0</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-[#7B4DFF]/25 bg-[#0D0A14]/65 p-2">
                  <div className="text-[10px] text-[#C9B8FF]">Corner Tsi</div>
                  <div className="font-mono-num font-bold text-[#B7E38C]">
                    {vtt.surfaceTempC.toFixed(1)}°C
                  </div>
                </div>
                <div className="rounded-lg border border-[#7B4DFF]/25 bg-[#0D0A14]/65 p-2">
                  <div className="text-[10px] text-[#C9B8FF]">Indoor Dew Pt</div>
                  <div className="font-mono-num font-bold text-[#F4EFE6]">
                    {vtt.indoorDewPointC.toFixed(1)}°C
                  </div>
                </div>
                <div className="rounded-lg border border-[#7B4DFF]/25 bg-[#0D0A14]/65 p-2">
                  <div className="text-[10px] text-[#C9B8FF]">Surface RH</div>
                  <div className="font-mono-num font-bold text-[#FFB273]">
                    {Math.round(vtt.surfaceRhPct)}%
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-[11px] font-bold text-[#C9B8FF]">
                  <span>72h Corner Surface RH Forecast</span>
                  <span className="font-mono-num">U ≈ {vtt.wallUValue.toFixed(2)} W/m²K</span>
                </div>
                <TrajectorySparkline points={vtt.hourlyTrajectory} />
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

              <div className="space-y-1.5">
                <div className="text-[10px] font-bold tracking-wider text-[#C9B8FF] uppercase">
                  Modelled Physical Drivers
                </div>
                {vtt.physicalDrivers.map((driver, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[#7B4DFF]/25 bg-[#0D0A14]/65 px-3 py-2 text-[#F4EFE6]"
                  >
                    {driver}
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-[#C9B8FF] uppercase">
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
                      className="flex items-start justify-between gap-2 rounded-lg border border-[#7B4DFF]/25 bg-[#0D0A14]/65 px-2.5 py-1.5"
                    >
                      <span className="shrink-0 font-bold text-[#C9B8FF]">{k}</span>
                      <div className="text-right text-[#F4EFE6]">
                        <span>{val}</span>
                        {isAssumed && (
                          <span className="ml-1.5 inline-block rounded border border-[#FF7A1A]/50 bg-[#0D0A14] px-1.5 py-0.5 text-[9px] font-bold text-[#FFB273]">
                            ASSUMED
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
                <p className="text-[11px] text-[#C9B8FF]/75">
                  Pins reflect postcode-centroid dispersion by UPRN. Certificate: {property.certificateNumber}.
                </p>
              </div>

              <div className="rounded-xl border border-[#7B4DFF]/30 bg-[#0D0A14]/80 p-3 text-[11px] leading-relaxed text-[#C9B8FF]">
                <strong className="text-[#F4EFE6]">This is a model, not an inspection.</strong>{" "}
                Mouldergeist estimates mould risk from public weather and building data and the
                assumptions shown. It cannot see inside a home. It is information, not legal or
                professional advice. For help, contact Shelter, Citizens Advice or your council&apos;s
                environmental health team.
              </div>
            </motion.div>
          )}

          {tab === "autoresearch" && (
            <motion.div
              key="autoresearch"
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 1 } : { opacity: 0, y: -4 }}
              transition={{ duration: motionTokens.duration.fast }}
              className="space-y-3"
            >
              <div className="rounded-xl border border-[#7B4DFF]/35 bg-[#0D0A14]/75 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-bold text-[#F4EFE6]">
                    Karpathy Autoresearch Ratchet
                  </span>
                  <span className="font-mono-num text-[11px] text-[#C9B8FF]">
                    Groq qwen/qwen3.8-27b
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#C9B8FF]">
                  Runs 5 propose → deterministic VTT evaluate → KEEP/DISCARD iterations within
                  your 2030 MEES budget cap.
                </p>

                <label className="mt-2.5 block">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#C9B8FF]">MEES Budget Cap</span>
                    <span className="font-mono-num font-bold text-[#B7E38C]">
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
                    className="mt-1 w-full accent-[#7B4DFF]"
                  />
                </label>

                <button
                  type="button"
                  onClick={runAutoresearch}
                  disabled={researchLoading}
                  data-testid="run-autoresearch-btn"
                  className="mt-3 w-full rounded-lg bg-[#7B4DFF] py-2 text-xs font-bold text-[#F4EFE6] shadow-[0_0_16px_rgba(123,77,255,0.45)] transition hover:bg-[#8E66FF] disabled:opacity-50"
                >
                  {researchLoading
                    ? "Running 5 Autoresearch Iterations..."
                    : "Run Karpathy Autoresearch"}
                </button>
              </div>

              {researchError && (
                <div className="rounded-lg border border-[#FF4D84]/55 bg-[#0D0A14]/80 p-2.5 text-[#FF8CB4]">
                  {researchError}
                </div>
              )}

              {researchResult && (
                <div data-testid="autoresearch-ledger" className="space-y-2.5">
                  <ExorcismWaveBanner
                    baselineHaunt={researchResult.baseline.hauntScore}
                    finalHaunt={researchResult.finalState.hauntScore}
                    totalSpendGBP={researchResult.finalState.totalSpendGBP}
                    keptCount={researchResult.keptInterventions.length}
                  />

                  <div className="flex items-center justify-between rounded-lg border border-[#7B4DFF]/35 bg-[#0D0A14]/80 px-3 py-2">
                    <div>
                      <div className="text-[10px] text-[#C9B8FF]">Reasoner</div>
                      <div className="font-mono-num font-bold text-[#F4EFE6]">
                        {researchResult.reasoner}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-[#C9B8FF]">Haunt → Final</div>
                      <div className="font-mono-num font-bold text-[#B7E38C]">
                        {researchResult.baseline.hauntScore} → {researchResult.finalState.hauntScore} · £
                        {researchResult.finalState.totalSpendGBP.toLocaleString("en-GB")}
                      </div>
                    </div>
                  </div>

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
                      className="rounded-xl border border-[#7B4DFF]/30 bg-[#0D0A14]/70 p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#F4EFE6]">
                          #{it.iteration} {it.interventionName}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                            it.decision === "KEEP"
                              ? "border-[#7FA65A]/60 bg-[#0D0A14] text-[#B7E38C]"
                              : "border-[#FF4D84]/55 bg-[#0D0A14] text-[#FF8CB4]"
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
                      <div className="font-mono-num mt-1 flex flex-wrap gap-2 text-[10px] text-[#C9B8FF]">
                        <span>ΔHaunt {it.deltaHaunt}</span>
                        <span>ΔVTT {it.deltaVtt.toFixed(2)}</span>
                        <span>ΔEPC +{it.deltaEpc}</span>
                        <span>£{it.costGBP.toLocaleString("en-GB")}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#F4EFE6]">{it.proposalRationale}</p>
                      <p className="mt-0.5 text-[10px] text-[#C9B8FF]">{it.reason}</p>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {tab === "legal" && (
            <motion.div
              key="legal"
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 1 } : { opacity: 0, y: -4 }}
              transition={{ duration: motionTokens.duration.fast }}
              className="space-y-3"
            >
              <div className="rounded-xl border border-[#7B4DFF]/30 bg-[#0D0A14]/70 p-3">
                <div className="font-display text-xs font-bold text-[#FFB273]">
                  Awaab&apos;s Law Phase 2 Statutory Clock
                </div>
                <label className="mt-2 block">
                  <span className="text-[11px] text-[#C9B8FF]">Hazard Reported Date</span>
                  <input
                    type="date"
                    value={reportedDate}
                    onChange={(e) => setReportedDate(e.target.value)}
                    className="font-mono-num mt-1 w-full rounded-lg border border-[#7B4DFF]/35 bg-[#0D0A14] px-2.5 py-1.5 text-xs text-[#F4EFE6]"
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
                      className="flex items-center justify-between rounded border border-[#7B4DFF]/25 bg-[#0D0A14] px-2.5 py-1.5"
                    >
                      <span className="text-[#C9B8FF]">{label}</span>
                      <span className="font-mono-num font-bold text-[#FFB273]">{dt}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-[#C9B8FF]">
                  {awaab.statutoryStatusNote}
                </p>
              </div>

              <div className="rounded-xl border border-[#7B4DFF]/30 bg-[#0D0A14]/70 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-bold text-[#B7E38C]">
                    2030 EPC-C MEES Readiness
                  </span>
                  <span className="font-mono-num text-[11px] text-[#C9B8FF]">
                    {mees.deadlineDate}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#0D0A14]">
                  <div
                    className={`h-full ${mees.compliant2030 ? "bg-[#7FA65A]" : "bg-[#FF7A1A]"}`}
                    style={{ width: `${Math.min(100, mees.currentScore)}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-[#F4EFE6]">{mees.exemptionNote}</p>
                <p className="mt-1 text-[11px] text-[#C9B8FF]">
                  Energy Independence Bill (Nov 2026 factsheet) proposes up to £
                  {mees.maxProposedPenaltyGBP.toLocaleString("en-GB")} maximum penalty.
                </p>
              </div>

              <div className="no-print grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={downloadEvidencePack}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#7B4DFF] py-2 text-xs font-bold text-[#F4EFE6] hover:bg-[#8E66FF]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Evidence Pack (.md)
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#7B4DFF]/35 bg-[#0D0A14]/75 py-2 text-xs font-bold text-[#F4EFE6] hover:border-[#7B4DFF]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print PDF
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </aside>
  );
}
