"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { motionTokens } from "@/lib/motion-tokens";
import type { MascotState } from "@/lib/types";

interface DeweyStageProps {
  state: MascotState;
  hauntScore: number;
  surfaceTempC: number;
  surfaceRhPct: number;
  indoorTempC: number;
  wallDescription: string;
}

const STATE_CONFIG: Record<
  MascotState,
  {
    src: string;
    label: string;
    accentHex: string;
    badgeBg: string;
    alt: string;
  }
> = {
  calm: {
    src: "/assets/mascot/calm.png",
    label: "Calm · Low Mould Risk",
    accentHex: "#5FD1C4",
    badgeBg: "border-[#5FD1C4]/45 bg-[#5FD1C4]/10 text-[#5FD1C4]",
    alt: "Dewey the MoulderGeist resting in a calm sea-glass lantern — low estimated mould risk",
  },
  warn: {
    src: "/assets/mascot/warn.png",
    label: "Condensation Watch",
    accentHex: "#F5B651",
    badgeBg: "border-[#F5B651]/45 bg-[#F5B651]/10 text-[#F5B651]",
    alt: "Dewey the MoulderGeist in a misty amber lantern — moderate condensation risk",
  },
  breach: {
    src: "/assets/mascot/breach.png",
    label: "High Condensation Risk",
    accentHex: "#F27887",
    badgeBg: "border-[#F27887]/50 bg-[#F27887]/12 text-[#F27887]",
    alt: "Dewey the MoulderGeist in a damp-rose lantern — high condensation and mould risk",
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
    return "Warm corners and dry air. I'm shrinking away.";
  }
  if (state === "warn") {
    return `That corner is getting misty at ${surfaceTempC.toFixed(1)}°C. Warm it a notch and I'll pack up.`;
  }
  return `${indoorTempC.toFixed(1)}°C on ${shortenWall(wallDescription)} — condensation is pooling at ${Math.round(surfaceRhPct)}% RH. Help me leave.`;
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
  const [imgFailed, setImgFailed] = useState(false);
  const cfg = STATE_CONFIG[state];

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
      className="relative overflow-hidden rounded-xl border border-[#2F263B] bg-[#110D16] p-3"
    >
      {/* Top status strip inside chamber */}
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
        <span className="font-mono-num text-[11px] text-[#C8BFD6]">
          Hygrometer {clampedScore}/100
        </span>
      </div>

      {/* Victorian Brass Hygrometer Chamber */}
      <div className="relative mx-auto mt-1 flex h-44 w-full items-center justify-center">
        {/* Engraved Brass Dial Arc + Spring Needle */}
        <svg
          viewBox="0 0 260 155"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {/* Outer brass dial arc */}
          <path
            d="M 42 126 A 92 92 0 1 1 218 126"
            fill="none"
            stroke="#5C492C"
            strokeWidth="2"
            strokeDasharray="2 5"
          />
          <path
            d="M 52 122 A 82 82 0 1 1 208 122"
            fill="none"
            stroke={cfg.accentHex}
            strokeOpacity="0.45"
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
                stroke={idx >= 7 ? "#F27887" : "#C89B54"}
                strokeWidth={idx % 5 === 0 ? "1.8" : "1"}
                strokeOpacity="0.8"
              />
            );
          })}

          {/* Rotating brass needle */}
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
              stroke="#EE7B24"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="130" cy="104" r="4.5" fill="#C89B54" stroke="#110D16" strokeWidth="1.5" />
          </motion.g>
        </svg>

        {/* Dewey Lantern Character (blended into chamber via radial mask) */}
        <AnimatePresence mode="wait">
          <motion.div
            key={state}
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
            className={`relative z-10 h-36 w-36 ${!reduce && !shivering ? "animate-dewey-mist" : ""}`}
          >
            {!imgFailed ? (
              <img
                src={cfg.src}
                alt={cfg.alt}
                onError={() => setImgFailed(true)}
                style={{
                  maskImage: "radial-gradient(circle at center, black 46%, transparent 74%)",
                  WebkitMaskImage: "radial-gradient(circle at center, black 46%, transparent 74%)",
                }}
                className="h-full w-full object-contain select-none"
              />
            ) : (
              <svg viewBox="0 0 64 64" role="img" aria-label={cfg.alt} className="h-full w-full p-3">
                <rect
                  x="18"
                  y="10"
                  width="28"
                  height="44"
                  rx="8"
                  fill="#191422"
                  stroke={cfg.accentHex}
                  strokeWidth="2"
                />
                <path
                  d="M32 20c-6 0-10 5-10 11 0 5 3 8 2 13 3-2 5-1 8-1s5-1 8 1c-1-5 2-8 2-13 0-6-4-11-10-11z"
                  fill={cfg.accentHex}
                  opacity="0.9"
                />
              </svg>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Falling condensation droplets inside glass when surface RH >= 75% */}
        {showDroplets && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {[
              { left: "38%", delay: "0s" },
              { left: "58%", delay: "0.9s" },
              { left: "48%", delay: "1.7s" },
            ].map((drop, i) => (
              <span
                key={i}
                style={{ left: drop.left, top: "24%", animationDelay: drop.delay }}
                className="animate-droplet absolute h-2 w-1 rounded-full bg-[#F4EFE6]/55"
              />
            ))}
          </div>
        )}
      </div>

      {/* Dewey First-Person Voice */}
      <p className="relative z-10 mt-1 rounded-lg border border-[#2F263B] bg-[#14101C] px-3 py-2 text-xs leading-relaxed text-[#F4EFE6]">
        <span className="font-semibold" style={{ color: cfg.accentHex }}>
          Dewey:
        </span>{" "}
        &ldquo;{quote}&rdquo;
      </p>
    </div>
  );
}
