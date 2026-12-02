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
  bodyHighlight: string;
  bodyTop: string;
  bodyMid: string;
  bodyBottom: string;
  stroke: string;
  aura: string;
  sclera: string;
  pupil: string;
  slimeHi: string;
  slime: string;
  slimeShadow: string;
  rimGlow: string;
  cheek: string;
}

const BAND_PALETTES: Record<DeweyStageBand, BandPalette> = {
  Wisp: {
    band: "Wisp",
    title: "Wisp · Dry Corner",
    bodyHighlight: "#F5F0FF",
    bodyTop: "#DDD3FF",
    bodyMid: "#9B7DFF",
    bodyBottom: "#4D29BF",
    stroke: "#F4EFE6",
    aura: "#7B4DFF",
    sclera: "#F8F6FF",
    pupil: "#140D24",
    slimeHi: "#C7F29E",
    slime: "#7FA65A",
    slimeShadow: "#354F20",
    rimGlow: "#D9CCFF",
    cheek: "#A7F3D0",
  },
  Damp: {
    band: "Damp",
    title: "Damp · Mist Gathering",
    bodyHighlight: "#ECE3FF",
    bodyTop: "#C9B8FF",
    bodyMid: "#7B4DFF",
    bodyBottom: "#3D1CA6",
    stroke: "#EAE1FF",
    aura: "#946BFF",
    sclera: "#F8F6FF",
    pupil: "#160D29",
    slimeHi: "#D1F79E",
    slime: "#8EC357",
    slimeShadow: "#385620",
    rimGlow: "#B69DFF",
    cheek: "#7FA65A",
  },
  Bloom: {
    band: "Bloom",
    title: "Bloom · Spore Haze",
    bodyHighlight: "#F3EAFF",
    bodyTop: "#D2BFFF",
    bodyMid: "#8952FF",
    bodyBottom: "#421694",
    stroke: "#FFBA7A",
    aura: "#FF7A1A",
    sclera: "#FFF5EB",
    pupil: "#1B0B2B",
    slimeHi: "#DCF996",
    slime: "#9BE03B",
    slimeShadow: "#3F6214",
    rimGlow: "#FF9F5A",
    cheek: "#FF7A1A",
  },
  Haunt: {
    band: "Haunt",
    title: "Haunt · Cold Bridge",
    bodyHighlight: "#E7D6FF",
    bodyTop: "#B78CFF",
    bodyMid: "#6A26D4",
    bodyBottom: "#2F0E61",
    stroke: "#FF9F5A",
    aura: "#FF4D84",
    sclera: "#FFF0F4",
    pupil: "#1A051D",
    slimeHi: "#D9FA8C",
    slime: "#84CC16",
    slimeShadow: "#32520B",
    rimGlow: "#FF6B9E",
    cheek: "#FF4D84",
  },
  Infest: {
    band: "Infest",
    title: "Infest · Colony Alert",
    bodyHighlight: "#DFC8FF",
    bodyTop: "#AD7CFF",
    bodyMid: "#5B21B6",
    bodyBottom: "#1E0740",
    stroke: "#FF6B9E",
    aura: "#FF3B7F",
    sclera: "#FFE8F0",
    pupil: "#130317",
    slimeHi: "#E2FF9E",
    slime: "#A8EB42",
    slimeShadow: "#2E4F0D",
    rimGlow: "#FF4D84",
    cheek: "#FF3B7F",
  },
};

interface DeweyDoodleProps {
  state: MascotState;
  hauntScore?: number;
  surfaceRhPct?: number;
  compact?: boolean;
  moving?: boolean;
  headingDeg?: number;
  speaking?: boolean;
  speechLevel?: number;
  className?: string;
}

export function DeweyDoodle({
  state,
  hauntScore = state === "breach" ? 78 : state === "warn" ? 48 : 16,
  surfaceRhPct = state === "breach" ? 86 : state === "warn" ? 72 : 54,
  compact = false,
  moving = false,
  headingDeg = 0,
  speaking = false,
  speechLevel = 0,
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
    if (band === "Infest") return 4.4;
    if (band === "Haunt") return 4.2;
    if (band === "Bloom") return 4.9;
    return 5.4;
  }, [band]);

  const slimeDrips = useMemo(() => {
    if (band === "Wisp") return 1;
    if (band === "Damp") return 2;
    if (band === "Bloom") return 3;
    if (band === "Haunt") return 4;
    return 5;
  }, [band]);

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
        setGaze({ x: (dx / dist) * 4.5 * reach, y: (dy / dist) * 3.5 * reach });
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
  const rimGradId = `dewey-rim-${uid}`;
  const slimeGradId = `dewey-slime-${uid}`;
  const scleraGradId = `dewey-sclera-${uid}`;
  const shadowId = `dewey-shadow-${uid}`;
  const glowId = `dewey-glow-${uid}`;

  // Gentle Pixar flight lean when roaming horizontally
  const radHeading = (headingDeg * Math.PI) / 180;
  const leanDeg = moving && !reduce ? Math.round(Math.sin(radHeading) * 9) : 0;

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

  const showFloatingSpores =
    !compact && !reduce && (band === "Bloom" || band === "Haunt" || band === "Infest");

  return (
    <svg
      ref={rootRef}
      viewBox="0 0 200 200"
      role="img"
      aria-label={`Dewey the MoulderGeist Pixar-shaded 3D character in ${pal.title} state`}
      className={`select-none overflow-visible ${className}`}
    >
      <defs>
        {/* 3-point Pixar key-to-core subsurface radial gradient */}
        <radialGradient id={gradId} cx="34%" cy="28%" r="72%">
          <stop offset="0%" stopColor={pal.bodyHighlight} />
          <stop offset="22%" stopColor={pal.bodyTop} />
          <stop offset="64%" stopColor={pal.bodyMid} />
          <stop offset="100%" stopColor={pal.bodyBottom} />
        </radialGradient>

        {/* Fresnel rim bounce light */}
        <linearGradient id={rimGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.6" />
          <stop offset="45%" stopColor={pal.rimGlow} stopOpacity="0.1" />
          <stop offset="100%" stopColor={pal.rimGlow} stopOpacity="0.65" />
        </linearGradient>

        {/* Glossy 3D wet slime subsurface gradient */}
        <radialGradient id={slimeGradId} cx="35%" cy="25%" r="75%">
          <stop offset="0%" stopColor={pal.slimeHi} />
          <stop offset="50%" stopColor={pal.slime} />
          <stop offset="100%" stopColor={pal.slimeShadow} />
        </radialGradient>

        {/* Soft 3D spherical sclera shading */}
        <radialGradient id={scleraGradId} cx="38%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="72%" stopColor={pal.sclera} />
          <stop offset="100%" stopColor="#CFC6E8" />
        </radialGradient>

        <filter id={shadowId} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#06030D" floodOpacity="0.65" />
        </filter>

        <filter id={glowId} x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation={compact ? 2.5 : 5} result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Ambient Kiro-purple astral aura behind character */}
      <motion.circle
        cx="100"
        cy="102"
        r={compact ? 74 : 78}
        fill={pal.aura}
        opacity={compact ? 0.22 : 0.18}
        animate={
          reduce || compact
            ? undefined
            : { scale: [0.96, 1.06, 0.96], opacity: [0.14, 0.26, 0.14] }
        }
        transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformOrigin: "100px 102px" }}
      />

      {/* Slimy puddle + contact ground shadow beneath hem */}
      <motion.ellipse
        cx="100"
        cy="170"
        rx={band === "Infest" ? 56 : 44}
        ry={8.5}
        fill={`url(#${slimeGradId})`}
        opacity={surfaceRhPct >= 65 ? 0.62 : 0.3}
        animate={
          reduce || compact ? undefined : { rx: [42, 49, 42], opacity: [0.35, 0.62, 0.35] }
        }
        transition={{ duration: 3.1, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Main animated 3D ghost group with flight lean + subtle speech bounce */}
      <motion.g
        animate={
          reduce || compact
            ? undefined
            : moving
              ? { y: [0, -7, 0], rotate: leanDeg }
              : speaking
                ? { y: [0, -(2 + Math.min(1, speechLevel) * 4), 0] }
                : band === "Infest" || band === "Haunt"
                  ? { y: [0, -4.5, 0, -2, 0], x: [-0.8, 0.8, -0.5, 0.5, 0] }
                  : { y: [0, -5, 0] }
        }
        transition={{
          duration: speaking ? 0.35 : moving ? 0.9 : band === "Infest" ? 1.8 : 3.2,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        style={{ transformOrigin: "100px 100px" }}
      >
        {/* Left & right stub arms with 3D spherical gradient */}
        <motion.path
          d="M 54 102 Q 30 92 27 110 Q 32 122 52 117"
          fill={`url(#${gradId})`}
          stroke={pal.stroke}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter={`url(#${shadowId})`}
          animate={reduce || compact ? undefined : { rotate: [-5, 7, -5] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "54px 106px" }}
        />
        <motion.path
          d="M 146 102 Q 170 92 173 110 Q 168 122 148 117"
          fill={`url(#${gradId})`}
          stroke={pal.stroke}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter={`url(#${shadowId})`}
          animate={reduce || compact ? undefined : { rotate: [5, -7, 5] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "146px 106px" }}
        />

        {/* Volumetric ghost torso */}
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
          stroke={`url(#${rimGradId})`}
          strokeWidth={compact ? 3.5 : 3.2}
          strokeLinejoin="round"
          filter={`url(#${glowId})`}
        />

        {/* Soft specular crown highlight crescent (Pixar studio rim look) */}
        <path
          d="M 62 76 Q 74 52 103 48"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="4.2"
          strokeLinecap="round"
          opacity="0.32"
        />

        {/* Deep Ambient Occlusion shadow lip underneath slime cap */}
        <path
          d="M 67 64 Q 100 78 135 64"
          fill="none"
          stroke="#0D061C"
          strokeWidth="5"
          strokeLinecap="round"
          opacity="0.32"
        />

        {/* Glossy 3D slime cap drips along crown */}
        <path
          d="M 67 59
             Q 82 50 100 54
             Q 120 49 135 61
             Q 133 73 127 72
             Q 122 65 117 77
             Q 112 83 108 72
             Q 101 64 95 79
             Q 89 86 85 71
             Q 77 65 73 74
             Q 66 74 67 59 Z"
          fill={`url(#${slimeGradId})`}
          opacity={band === "Wisp" ? 0.58 : 0.95}
        />

        {/* Glossy wet highlight bubbles on slime cap */}
        {!compact && (
          <g fill="#FFFFFF" opacity="0.48">
            <ellipse cx="83" cy="59" rx="5.5" ry="2.1" transform="rotate(-14 83 59)" />
            <ellipse cx="114" cy="58" rx="4.2" ry="1.8" transform="rotate(12 114 58)" />
          </g>
        )}

        {/* Dangling 3D slime beads scaled by severity band */}
        {Array.from({ length: slimeDrips }).map((_, idx) => {
          const positions = [66, 84, 102, 120, 134];
          const x = positions[idx % positions.length];
          const len = 12 + (idx % 3) * 7;
          return (
            <motion.path
              key={idx}
              d={`M ${x} 151 Q ${x + 3.2} ${151 + len * 0.6} ${x} ${151 + len} Q ${x - 3.2} ${151 + len * 0.6} ${x} 151 Z`}
              fill={`url(#${slimeGradId})`}
              opacity={0.9}
              animate={reduce || compact ? undefined : { scaleY: [0.85, 1.22, 0.85] }}
              transition={{
                duration: 2 + idx * 0.3,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              style={{ transformOrigin: `${x}px 151px` }}
            />
          );
        })}

        {/* Warm subsurface cheek scattering */}
        {!compact && (
          <g opacity={0.42}>
            <ellipse cx="65" cy="107" rx="7.5" ry="4.2" fill={pal.cheek} />
            <ellipse cx="135" cy="107" rx="7.5" ry="4.2" fill={pal.cheek} />
          </g>
        )}

        {/* 3D Layered Eyes with curved sclera + cornea highlight + live pointer-tracking pupils */}
        {[
          { cx: 80, cy: 92, tilt: browTilt },
          { cx: 120, cy: 92, tilt: -browTilt },
        ].map((eye, idx) => (
          <g key={idx}>
            <ellipse
              cx={eye.cx}
              cy={eye.cy}
              rx={15}
              ry={blinking ? 1.8 : 16.5}
              fill={`url(#${scleraGradId})`}
              stroke="#140D24"
              strokeWidth="2.4"
            />
            {!blinking && (
              <>
                <circle
                  cx={eye.cx + gaze.x}
                  cy={eye.cy + gaze.y}
                  r={pupilRadius + 2.4}
                  fill={pal.aura}
                  opacity={0.78}
                />
                <circle
                  cx={eye.cx + gaze.x}
                  cy={eye.cy + gaze.y}
                  r={pupilRadius}
                  fill={pal.pupil}
                />
                <circle
                  cx={eye.cx + gaze.x - 2.4}
                  cy={eye.cy + gaze.y - 2.8}
                  r={2.4}
                  fill="#FFFFFF"
                />
                <circle
                  cx={eye.cx + gaze.x + 2.2}
                  cy={eye.cy + gaze.y + 2.0}
                  r={1.1}
                  fill={pal.rimGlow}
                />
              </>
            )}
            {!compact && (
              <path
                d={`M ${eye.cx - 12} ${eye.cy - 20} Q ${eye.cx} ${eye.cy - 23 + eye.tilt} ${eye.cx + 12} ${eye.cy - 20}`}
                fill="none"
                stroke={pal.stroke}
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            )}
          </g>
        ))}

        {/* Mouth — audio-reactive lip-sync cavity when speaking, expressive curve otherwise */}
        {speaking || speechLevel > 0.04 ? (
          <g>
            <ellipse
              cx="100"
              cy="120"
              rx={Math.max(8, 13 - Math.min(1, speechLevel) * 2.5)}
              ry={Math.max(2.5, Math.min(14, 3 + speechLevel * 12))}
              fill="#19092C"
              stroke={pal.stroke}
              strokeWidth={compact ? 3 : 2.6}
            />
            {speechLevel > 0.16 && (
              <ellipse
                cx="100"
                cy={120 + Math.min(5, speechLevel * 4)}
                rx="6.2"
                ry={Math.min(4.2, speechLevel * 4.5)}
                fill="#FF8CB4"
                opacity="0.9"
              />
            )}
          </g>
        ) : (
          <path
            d={mouthPath}
            fill="none"
            stroke={pal.stroke}
            strokeWidth={compact ? 3.4 : 2.9}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Luminous speech pulse halo when speaking */}
        {(speaking || speechLevel > 0.04) && !reduce && (
          <circle
            cx="100"
            cy="100"
            r={76 + Math.min(1, speechLevel) * 10}
            fill="none"
            stroke="#C9B8FF"
            strokeWidth="1.8"
            strokeOpacity={0.28 + Math.min(1, speechLevel) * 0.4}
          />
        )}

        {/* Condensation chin bead when surface RH >= 72% */}
        {!compact && surfaceRhPct >= 72 && (
          <motion.path
            d="M 118 124 Q 123 132 118 136 Q 113 132 118 124 Z"
            fill={`url(#${slimeGradId})`}
            animate={reduce ? undefined : { y: [0, 8, 0], opacity: [0.95, 0.25, 0.95] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeIn" }}
          />
        )}
      </motion.g>

      {/* Orbiting 3D spores */}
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
              fill={i % 2 === 0 ? pal.rimGlow : pal.slimeHi}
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
