"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { MascotState } from "@/lib/types";

export type DeweyStageBand = "Wisp" | "Damp" | "Bloom" | "Haunt" | "Infest";

export function resolveDeweyBand(hauntScore: number, state: MascotState): DeweyStageBand {
  if (hauntScore >= 80) return "Infest";
  if (hauntScore >= 60 || state === "breach") return "Haunt";
  if (hauntScore >= 40 || state === "warn") return "Bloom";
  if (hauntScore >= 20) return "Damp";
  return "Wisp";
}

interface BandPalette {
  band: DeweyStageBand;
  title: string;
  bodyTop: string;
  bodyMid: string;
  bodyBottom: string;
  stroke: string;
  aura: string;
  sclera: string;
  pupil: string;
  slime: string;
  rimGlow: string;
  cheek: string;
}

const BAND_PALETTES: Record<DeweyStageBand, BandPalette> = {
  Wisp: {
    band: "Wisp",
    title: "Wisp · Dry Corner",
    bodyTop: "#DDD3FF",
    bodyMid: "#9B7DFF",
    bodyBottom: "#5E3AD6",
    stroke: "#F4EFE6",
    aura: "#7B4DFF",
    sclera: "#F8F6FF",
    pupil: "#140D24",
    slime: "#7FA65A",
    rimGlow: "#C9B8FF",
    cheek: "#A7F3D0",
  },
  Damp: {
    band: "Damp",
    title: "Damp · Mist Gathering",
    bodyTop: "#C9B8FF",
    bodyMid: "#7B4DFF",
    bodyBottom: "#4A27B8",
    stroke: "#EAE1FF",
    aura: "#946BFF",
    sclera: "#F8F6FF",
    pupil: "#160D29",
    slime: "#9CCC65",
    rimGlow: "#7B4DFF",
    cheek: "#7FA65A",
  },
  Bloom: {
    band: "Bloom",
    title: "Bloom · Spore Haze",
    bodyTop: "#D2BFFF",
    bodyMid: "#8952FF",
    bodyBottom: "#4D209E",
    stroke: "#FFBA7A",
    aura: "#FF7A1A",
    sclera: "#FFF5EB",
    pupil: "#1B0B2B",
    slime: "#A3E635",
    rimGlow: "#FF7A1A",
    cheek: "#FF7A1A",
  },
  Haunt: {
    band: "Haunt",
    title: "Haunt · Cold Bridge",
    bodyTop: "#C09CFF",
    bodyMid: "#6D28D9",
    bodyBottom: "#38146E",
    stroke: "#FF9F5A",
    aura: "#FF4D84",
    sclera: "#FFF0F4",
    pupil: "#1A051D",
    slime: "#84CC16",
    rimGlow: "#FF4D84",
    cheek: "#FF4D84",
  },
  Infest: {
    band: "Infest",
    title: "Infest · Colony Alert",
    bodyTop: "#B388FF",
    bodyMid: "#5B21B6",
    bodyBottom: "#250C4A",
    stroke: "#FF6B9E",
    aura: "#FF3B7F",
    sclera: "#FFE8F0",
    pupil: "#130317",
    slime: "#B8F25A",
    rimGlow: "#FF3B7F",
    cheek: "#FF3B7F",
  },
};

interface DeweyDoodleProps {
  state: MascotState;
  hauntScore?: number;
  surfaceRhPct?: number;
  compact?: boolean;
  className?: string;
}

export function DeweyDoodle({
  state,
  hauntScore = state === "breach" ? 78 : state === "warn" ? 48 : 16,
  surfaceRhPct = state === "breach" ? 86 : state === "warn" ? 72 : 54,
  compact = false,
  className = "",
}: DeweyDoodleProps) {
  const uid = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const rootRef = useRef<SVGSVGElement | null>(null);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const [blinking, setBlinking] = useState(false);

  const band = resolveDeweyBand(hauntScore, state);
  const pal = BAND_PALETTES[band];

  const pupilRadius = useMemo(() => {
    if (band === "Infest") return 4.3;
    if (band === "Haunt") return 4.1;
    if (band === "Bloom") return 4.8;
    return 5.4;
  }, [band]);

  const slimeDrips = useMemo(() => {
    if (band === "Wisp") return 1;
    if (band === "Damp") return 2;
    if (band === "Bloom") return 3;
    if (band === "Haunt") return 4;
    return 5;
  }, [band]);

  // Global pointer tracking for Grokbot/Openbot/Dots live pupil motion
  useEffect(() => {
    if (reduce) return;
    let frame = 0;

    const handleMove = (e: PointerEvent) => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const svg = rootRef.current;
        if (!svg) return;
        const rect = svg.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.44;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy) || 1;
        const reach = Math.min(1, dist / 260);
        const nx = (dx / dist) * 4.5 * reach;
        const ny = (dy / dist) * 3.5 * reach;
        setGaze({ x: nx, y: ny });
      });
    };

    const handleLeave = () => setGaze({ x: 0, y: 0 });

    window.addEventListener("pointermove", handleMove, { passive: true });
    window.addEventListener("pointerleave", handleLeave);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerleave", handleLeave);
    };
  }, [reduce]);

  // Autonomous natural blink cadence
  useEffect(() => {
    if (reduce || compact) return;
    let timer: number | undefined;
    let reopenTimer: number | undefined;

    const scheduleBlink = () => {
      const interval = band === "Infest" ? 2100 : 3400;
      timer = window.setTimeout(() => {
        setBlinking(true);
        reopenTimer = window.setTimeout(() => {
          setBlinking(false);
          scheduleBlink();
        }, 140);
      }, interval);
    };

    scheduleBlink();
    return () => {
      if (timer) window.clearTimeout(timer);
      if (reopenTimer) window.clearTimeout(reopenTimer);
    };
  }, [reduce, compact, band]);

  const gradId = `dewey-body-${uid}`;
  const slimeGradId = `dewey-slime-${uid}`;
  const wobbleId = `dewey-wobble-${uid}`;
  const glowId = `dewey-glow-${uid}`;

  // Brow angle tilts from friendly (Wisp) to narrowed/spooky (Haunt/Infest)
  const browTilt = band === "Infest" ? 9 : band === "Haunt" ? 7 : band === "Bloom" ? 3 : -2;
  const mouthPath =
    band === "Infest"
      ? "M 82 121 Q 90 112 100 120 Q 110 112 118 121"
      : band === "Haunt"
        ? "M 84 121 Q 92 114 100 119 Q 108 114 116 121"
        : band === "Bloom"
          ? "M 86 118 Q 100 114 114 118"
          : band === "Damp"
            ? "M 88 116 Q 100 124 112 116"
            : "M 86 114 Q 100 128 114 114";

  const showFloatingSpores = !compact && !reduce && (band === "Bloom" || band === "Haunt" || band === "Infest");

  return (
    <svg
      ref={rootRef}
      viewBox="0 0 200 200"
      role="img"
      aria-label={`Dewey the MoulderGeist procedural doodle in ${pal.title} state`}
      className={`select-none overflow-visible ${className}`}
    >
      <defs>
        <radialGradient id={gradId} cx="42%" cy="32%" r="68%">
          <stop offset="0%" stopColor={pal.bodyTop} />
          <stop offset="56%" stopColor={pal.bodyMid} />
          <stop offset="100%" stopColor={pal.bodyBottom} />
        </radialGradient>

        <linearGradient id={slimeGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={pal.slime} stopOpacity="0.95" />
          <stop offset="100%" stopColor="#3E5C25" stopOpacity="0.88" />
        </linearGradient>

        <filter id={glowId} x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation={compact ? 2.5 : 5} result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        {!compact && !reduce && (
          <filter id={wobbleId} x="-15%" y="-15%" width="130%" height="130%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.025 0.035"
              numOctaves="2"
              seed="7"
              result="noise"
            />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.6" />
          </filter>
        )}
      </defs>

      {/* Ambient Kiro-purple astral aura behind character */}
      <motion.circle
        cx="100"
        cy="102"
        r={compact ? 74 : 78}
        fill={pal.aura}
        opacity={compact ? 0.2 : 0.16}
        animate={
          reduce || compact
            ? undefined
            : { scale: [0.96, 1.05, 0.96], opacity: [0.14, 0.24, 0.14] }
        }
        transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformOrigin: "100px 102px" }}
      />

      {/* Doodle halftone / sketch rings */}
      {!compact && (
        <g opacity={0.42} stroke={pal.rimGlow} strokeWidth="1.2" fill="none">
          <circle cx="100" cy="100" r="84" strokeDasharray="3 7" />
          <path d="M 24 62 Q 18 48 30 40" strokeLinecap="round" />
          <path d="M 176 58 Q 182 44 170 36" strokeLinecap="round" />
        </g>
      )}

      {/* Slimy puddle / drip halo beneath hem */}
      <motion.ellipse
        cx="100"
        cy="168"
        rx={band === "Infest" ? 56 : 44}
        ry={8}
        fill={`url(#${slimeGradId})`}
        opacity={surfaceRhPct >= 65 ? 0.55 : 0.25}
        animate={
          reduce || compact ? undefined : { rx: [42, 48, 42], opacity: [0.35, 0.58, 0.35] }
        }
        transition={{ duration: 3.1, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Main animated floating ghost-doodle group */}
      <motion.g
        animate={
          reduce || compact
            ? undefined
            : band === "Infest" || band === "Haunt"
              ? { y: [0, -4, 0, -2, 0], x: [-0.8, 0.8, -0.6, 0.6, 0] }
              : { y: [0, -5, 0] }
        }
        transition={{
          duration: band === "Infest" ? 1.8 : 3.4,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      >
        {/* Left & right expressive doodle stub arms */}
        <motion.path
          d="M 54 102 Q 30 92 27 110 Q 32 122 52 117"
          fill={`url(#${gradId})`}
          stroke={pal.stroke}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          animate={reduce || compact ? undefined : { rotate: [-4, 6, -4] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "54px 106px" }}
        />
        <motion.path
          d="M 146 102 Q 170 92 173 110 Q 168 122 148 117"
          fill={`url(#${gradId})`}
          stroke={pal.stroke}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          animate={reduce || compact ? undefined : { rotate: [4, -7, 4] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "146px 106px" }}
        />

        {/* Spooky ghost-slime silhouette with hand-inked outline & curved top swirl */}
        <g filter={!compact && !reduce ? `url(#${wobbleId})` : undefined}>
          <path
            d="M 100 22
               C 109 28 111 36 107 41
               C 134 45 152 67 152 98
               C 152 122 149 144 152 156
               Q 142 167 132 156
               Q 120 144 111 159
               Q 100 171 89 159
               Q 79 144 68 156
               Q 57 167 48 156
               C 51 144 48 122 48 98
               C 48 67 66 45 92 41
               C 88 33 93 25 100 22 Z"
            fill={`url(#${gradId})`}
            stroke={pal.stroke}
            strokeWidth={compact ? 4 : 3.6}
            strokeLinejoin="round"
            filter={`url(#${glowId})`}
          />

          {/* Slime cap drips along crown & cheeks (inspired by Openbot/Dots organic drips) */}
          <path
            d="M 67 59
               Q 82 51 100 54
               Q 120 50 135 61
               Q 133 73 127 72
               Q 122 65 117 77
               Q 112 83 108 72
               Q 101 64 95 79
               Q 89 86 85 71
               Q 77 65 73 74
               Q 66 74 67 59 Z"
            fill={`url(#${slimeGradId})`}
            opacity={band === "Wisp" ? 0.55 : 0.92}
          />
        </g>

        {/* Individual dangling slime beads scaled by severity band */}
        {Array.from({ length: slimeDrips }).map((_, idx) => {
          const positions = [66, 84, 102, 120, 134];
          const x = positions[idx % positions.length];
          const len = 12 + (idx % 3) * 7;
          return (
            <motion.path
              key={idx}
              d={`M ${x} 151 Q ${x + 3} ${151 + len * 0.6} ${x} ${151 + len} Q ${x - 3} ${151 + len * 0.6} ${x} 151 Z`}
              fill={pal.slime}
              opacity={0.85}
              animate={reduce || compact ? undefined : { scaleY: [0.85, 1.2, 0.85] }}
              transition={{
                duration: 2 + idx * 0.3,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              style={{ transformOrigin: `${x}px 151px` }}
            />
          );
        })}

        {/* Rosy / bioluminescent cheek doodles */}
        {!compact && (
          <g opacity={0.45}>
            <ellipse cx="66" cy="107" rx="7" ry="4" fill={pal.cheek} />
            <ellipse cx="134" cy="107" rx="7" ry="4" fill={pal.cheek} />
          </g>
        )}

        {/* Grokbot/Openbot-style oversized expressive eyes with live pointer-tracking pupils */}
        {[
          { cx: 80, cy: 92, tilt: browTilt },
          { cx: 120, cy: 92, tilt: -browTilt },
        ].map((eye, idx) => (
          <g key={idx}>
            {/* Sclera socket */}
            <ellipse
              cx={eye.cx}
              cy={eye.cy}
              rx={14.5}
              ry={blinking ? 1.8 : 16}
              fill={pal.sclera}
              stroke="#140D24"
              strokeWidth="2.8"
            />
            {!blinking && (
              <>
                {/* Tracking iris + dark pupil */}
                <circle
                  cx={eye.cx + gaze.x}
                  cy={eye.cy + gaze.y}
                  r={pupilRadius + 2.2}
                  fill={pal.aura}
                  opacity={0.7}
                />
                <circle
                  cx={eye.cx + gaze.x}
                  cy={eye.cy + gaze.y}
                  r={pupilRadius}
                  fill={pal.pupil}
                />
                {/* Crisp anime/doodle catchlights */}
                <circle
                  cx={eye.cx + gaze.x - 2.3}
                  cy={eye.cy + gaze.y - 2.6}
                  r={2.1}
                  fill="#FFFFFF"
                />
                <circle
                  cx={eye.cx + gaze.x + 2.1}
                  cy={eye.cy + gaze.y + 1.8}
                  r={1.0}
                  fill={pal.rimGlow}
                />
              </>
            )}
            {/* Spooky doodle brow */}
            {!compact && (
              <path
                d={`M ${eye.cx - 12} ${eye.cy - 19} Q ${eye.cx} ${eye.cy - 22 + eye.tilt} ${eye.cx + 12} ${eye.cy - 19}`}
                fill="none"
                stroke={pal.stroke}
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            )}
          </g>
        ))}

        {/* Expressive doodle mouth */}
        <path
          d={mouthPath}
          fill="none"
          stroke={pal.stroke}
          strokeWidth={compact ? 3.4 : 2.9}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Dew condensation chin drop when surface RH >= 72% */}
        {!compact && surfaceRhPct >= 72 && (
          <motion.path
            d="M 118 124 Q 123 132 118 136 Q 113 132 118 124 Z"
            fill={pal.slime}
            animate={reduce ? undefined : { y: [0, 8, 0], opacity: [0.95, 0.25, 0.95] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeIn" }}
          />
        )}
      </motion.g>

      {/* Orbiting spore motes for Bloom / Haunt / Infest */}
      {showFloatingSpores && (
        <g>
          {[
            { cx: 34, cy: 54, r: 3.1, dur: 2.9 },
            { cx: 164, cy: 48, r: 3.6, dur: 3.4 },
            { cx: 168, cy: 132, r: 2.7, dur: 2.4 },
            { cx: 30, cy: 138, r: 2.5, dur: 3.1 },
          ].map((mote, i) => (
            <motion.circle
              key={i}
              cx={mote.cx}
              cy={mote.cy}
              r={mote.r}
              fill={i % 2 === 0 ? pal.rimGlow : pal.slime}
              animate={{ y: [0, -10, 0], opacity: [0.35, 0.95, 0.35] }}
              transition={{
                duration: mote.dur,
                repeat: Infinity,
                delay: i * 0.4,
                ease: "easeInOut",
              }}
            />
          ))}
        </g>
      )}
    </svg>
  );
}
