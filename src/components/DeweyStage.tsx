"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { motionTokens } from "@/lib/motion-tokens";
import type { MascotState } from "@/lib/types";
import { DeweyDoodle, resolveDeweyBand, type DeweyStageBand } from "@/components/DeweyDoodle";

interface DeweyStageProps {
  state: MascotState;
  hauntScore: number;
  surfaceTempC: number;
  surfaceRhPct: number;
  indoorTempC: number;
  wallDescription: string;
}

const BAND_UI: Record<
  DeweyStageBand,
  {
    label: string;
    accentHex: string;
    badgeBg: string;
  }
> = {
  Wisp: {
    label: "Wisp · Low Mould Risk",
    accentHex: "#7FA65A",
    badgeBg: "border-[#7FA65A]/50 bg-[#7FA65A]/14 text-[#B7E38C]",
  },
  Damp: {
    label: "Damp · Mist Gathering",
    accentHex: "#7B4DFF",
    badgeBg: "border-[#7B4DFF]/55 bg-[#7B4DFF]/16 text-[#C9B8FF]",
  },
  Bloom: {
    label: "Bloom · Condensation Watch",
    accentHex: "#FF7A1A",
    badgeBg: "border-[#FF7A1A]/55 bg-[#FF7A1A]/16 text-[#FFB273]",
  },
  Haunt: {
    label: "Haunt · High Condensation Risk",
    accentHex: "#FF4D84",
    badgeBg: "border-[#FF4D84]/55 bg-[#FF4D84]/16 text-[#FF94B5]",
  },
  Infest: {
    label: "Infest · Colony Alert",
    accentHex: "#FF3B7F",
    badgeBg: "border-[#FF3B7F]/65 bg-[#FF3B7F]/20 text-[#FF8CB4]",
  },
};

function shortenWall(desc: string): string {
  const lower = desc.toLowerCase();
  if (lower.includes("solid brick")) return "solid brick";
  if (lower.includes("system built")) return "system-built wall";
  if (lower.includes("cavity")) return "cavity wall";
  return "cold external wall";
}

function deweyQuote(
  state: MascotState,
  surfaceTempC: number,
  surfaceRhPct: number,
  indoorTempC: number,
  wallDescription: string,
): string {
  if (state === "calm") {
    return "Warm corners and dry air. I'm shrinking into a harmless violet wisp.";
  }
  if (state === "warn") {
    return `That corner is misty at ${surfaceTempC.toFixed(1)}°C. Warm it a notch and my slime fades.`;
  }
  return `${indoorTempC.toFixed(1)}°C on ${shortenWall(wallDescription)} — condensation pools at ${Math.round(surfaceRhPct)}% RH. Help exorcise this cold bridge.`;
}

export function DeweyStage({
  state,
  hauntScore,
  surfaceTempC,
  surfaceRhPct,
  indoorTempC,
  wallDescription,
}: DeweyStageProps) {
  const reduce = useReducedMotion();
  const band = resolveDeweyBand(hauntScore, state);
  const cfg = BAND_UI[band];

  // Needle sweeps -70deg (0) to +70deg (100)
  const clampedScore = Math.min(100, Math.max(0, hauntScore));
  const needleAngle = -70 + (clampedScore / 100) * 140;
  const showDroplets = !reduce && surfaceRhPct >= 75;
  const shivering = !reduce && state === "breach" && indoorTempC < 16;

  const quote = deweyQuote(state, surfaceTempC, surfaceRhPct, indoorTempC, wallDescription);

  return (
    <div
      data-testid="mascot-avatar"
      data-mascot-state={state}
      className="kiro-glass relative overflow-hidden rounded-xl border border-[#7B4DFF]/35 p-3 shadow-[0_0_28px_rgba(123,77,255,0.14)]"
    >
      {/* Top status strip inside Spectral Hygrometer Chamber */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${cfg.badgeBg}`}
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: cfg.accentHex }}
          />
          {cfg.label}
        </span>
        <span className="font-mono-num text-[11px] text-[#C9B8FF]">
          Hygrometer {clampedScore}/100
        </span>
      </div>

      {/* Kiro-Purple Spectral Hygrometer Chamber */}
      <div className="relative mx-auto mt-1 flex h-44 w-full items-center justify-center">
        {/* Engraved Spectral Dial Arc + Spring Needle */}
        <svg
          viewBox="0 0 260 155"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <path
            d="M 42 126 A 92 92 0 1 1 218 126"
            fill="none"
            stroke="#5936A8"
            strokeOpacity="0.65"
            strokeWidth="2"
            strokeDasharray="2 5"
          />
          <path
            d="M 52 122 A 82 82 0 1 1 208 122"
            fill="none"
            stroke={cfg.accentHex}
            strokeOpacity="0.55"
            strokeWidth="2.5"
          />

          {/* Scale ticks */}
          {Array.from({ length: 11 }).map((_, idx) => {
            const deg = -70 + idx * 14 - 90;
            const rad = (deg * Math.PI) / 180;
            const r1 = 83;
            const r2 = idx % 5 === 0 ? 94 : 89;
            const x1 = 130 + r1 * Math.cos(rad);
            const y1 = 104 + r1 * Math.sin(rad);
            const x2 = 130 + r2 * Math.cos(rad);
            const y2 = 104 + r2 * Math.sin(rad);
            return (
              <line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={idx >= 7 ? "#FF4D84" : idx >= 4 ? "#FF7A1A" : "#C9B8FF"}
                strokeWidth={idx % 5 === 0 ? "1.8" : "1"}
                strokeOpacity="0.82"
              />
            );
          })}

          {/* Rotating spring needle */}
          <motion.g
            animate={{ rotate: needleAngle }}
            transition={
              reduce
                ? { duration: 0.01 }
                : { type: "spring", stiffness: 140, damping: 18 }
            }
            style={{ originX: "130px", originY: "104px" }}
          >
            <line
              x1="130"
              y1="104"
              x2="130"
              y2="20"
              stroke="#FF7A1A"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle cx="130" cy="104" r="4.5" fill="#C9B8FF" stroke="#0D0A14" strokeWidth="1.5" />
          </motion.g>
        </svg>

        {/* Procedural Eye-Tracking Slimy Dewey Doodle */}
        <AnimatePresence mode="wait">
          <motion.div
            key={band}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scaleY: 0.84, scaleX: 1.12, y: 6 }}
            animate={
              reduce
                ? { opacity: 1 }
                : shivering
                  ? {
                      opacity: 1,
                      scaleY: 1,
                      scaleX: 1,
                      x: [0, -1.5, 1.5, -1, 0],
                    }
                  : { opacity: 1, scaleY: 1, scaleX: 1, y: 0 }
            }
            exit={reduce ? { opacity: 0 } : { opacity: 0, scaleY: 0.9, scaleX: 1.06 }}
            transition={
              shivering
                ? { duration: 0.45, repeat: Infinity, repeatDelay: 2.2 }
                : motionTokens.easing.spring
            }
            className="relative z-10 h-36 w-36"
          >
            <DeweyDoodle
              state={state}
              hauntScore={hauntScore}
              surfaceRhPct={surfaceRhPct}
              className="h-full w-full"
            />
          </motion.div>
        </AnimatePresence>

        {/* Falling condensation droplets inside glass when surface RH >= 75% */}
        {showDroplets && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {[
              { left: "36%", delay: "0s" },
              { left: "60%", delay: "0.9s" },
              { left: "49%", delay: "1.7s" },
            ].map((drop, i) => (
              <span
                key={i}
                style={{ left: drop.left, top: "22%", animationDelay: drop.delay }}
                className="animate-droplet absolute h-2 w-1 rounded-full bg-[#C9B8FF]/65"
              />
            ))}
          </div>
        )}
      </div>

      {/* Dewey First-Person Voice */}
      <p className="relative z-10 mt-1 rounded-lg border border-[#7B4DFF]/30 bg-[#0D0A14]/75 px-3 py-2 text-xs leading-relaxed text-[#F4EFE6]">
        <span className="font-semibold" style={{ color: cfg.accentHex }}>
          Dewey ({band}):
        </span>{" "}
        &ldquo;{quote}&rdquo;
      </p>
    </div>
  );
}
