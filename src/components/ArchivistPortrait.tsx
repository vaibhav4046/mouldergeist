"use client";

import type { MascotState } from "@/lib/types";

interface ArchivistPortraitProps {
  variant?: "creature" | "scholar";
  state?: MascotState;
  hauntScore?: number;
  speaking?: boolean;
  speechLevel?: number;
  compact?: boolean;
  className?: string;
  // True only for the above-the-fold hero portrait: its image may be
  // fetch-prioritised. Every other plate on the page lazy-loads instead,
  // so the browser does not preload ~3 MB of hero art up front.
  priority?: boolean;
}

function resolveRiskTone(hauntScore: number, state: MascotState) {
  if (hauntScore >= 70 || state === "breach") {
    return {
      label: "High Damp Risk",
      ring: "#E05275",
      badgeText: "#FFD5DF",
      badgeBg: "rgba(184, 59, 86, 0.24)",
    };
  }
  if (hauntScore >= 35 || state === "warn") {
    return {
      label: "Condensation Watch",
      ring: "#E06D1F",
      badgeText: "#FFD8B0",
      badgeBg: "rgba(217, 100, 26, 0.24)",
    };
  }
  return {
    label: "Warm & Dry",
    ring: "#7EB66A",
    badgeText: "#CBEBC0",
    badgeBg: "rgba(74, 124, 89, 0.25)",
  };
}

/**
 * Museum-grade engraved Frankenstein Archivist / Scholar portrait with
 * subtle candlelight speaking pulse - zero cartoon mascot slop.
 */
export function ArchivistPortrait({
  variant = "creature",
  state = "calm",
  hauntScore = 24,
  speaking = false,
  speechLevel = 0,
  compact = false,
  className = "",
  priority = false,
}: ArchivistPortraitProps) {
  const tone = resolveRiskTone(hauntScore, state);
  const src =
    variant === "scholar"
      ? "/art/bride-scholar.jpg"
      : "/art/creature-archivist.jpg";
  const alt =
    variant === "scholar"
      ? "Engraved portrait of the Gothic Weather Scholar"
      : "Engraved portrait of the Archivist";

  const clampedLevel = Math.max(0, Math.min(1, speechLevel));
  const glowSpread = speaking ? Math.round(8 + clampedLevel * 18) : 0;

  if (compact) {
    return (
      <div
        data-testid="mascot-avatar"
        className={`relative overflow-hidden rounded-lg border border-[#F2E9D8]/35 bg-[#120D1A] ${className}`}
        style={{
          boxShadow: speaking
            ? `0 0 ${glowSpread}px rgba(224, 109, 31, 0.65)`
            : "none",
        }}
      >
        <img
          src={src}
          alt={alt}
          fetchPriority={priority ? "high" : "auto"}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className="h-full w-full object-cover object-top"
        />
        {speaking && (
          <div className="absolute inset-x-1 bottom-1 flex items-end justify-center gap-0.5 rounded bg-[#120D1A]/80 px-1 py-0.5">
            {[0.45, 0.9, 1, 0.7, 0.5].map((m, i) => (
              <span
                key={i}
                className="w-0.5 rounded-full bg-[#E87A2E] transition-all duration-75"
                style={{
                  height: `${Math.max(3, Math.round(3 + clampedLevel * 9 * m))}px`,
                }}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid="mascot-avatar"
      className={`relative overflow-hidden rounded-xl border border-[#F2E9D8]/28 bg-[#120D1A] p-1.5 ${className}`}
      style={{
        boxShadow: speaking
          ? `0 0 ${Math.max(12, glowSpread)}px rgba(224, 109, 31, 0.45)`
          : "inset 0 0 0 1px rgba(109, 78, 194, 0.2)",
      }}
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-lg border border-[#F2E9D8]/18">
        <img
          src={src}
          alt={alt}
          fetchPriority={priority ? "high" : "auto"}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className="h-full w-full object-cover object-top transition-transform duration-500"
          style={{
            transform: speaking
              ? `scale(${1 + clampedLevel * 0.03})`
              : "scale(1)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(18,13,26,0.04) 55%, rgba(18,13,26,0.82) 100%)",
          }}
        />

        {/* Subtle Engraved Status Footer */}
        <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-2">
          <span
            className="rounded border px-2 py-0.5 text-[10px] font-semibold tracking-wide"
            style={{
              borderColor: `${tone.ring}88`,
              backgroundColor: tone.badgeBg,
              color: tone.badgeText,
            }}
          >
            {tone.label}
          </span>
          {speaking && (
            <div className="flex items-end gap-0.5 rounded bg-[#120D1A]/85 px-1.5 py-1">
              {[0.4, 0.85, 1, 0.75, 0.45].map((m, i) => (
                <span
                  key={i}
                  className="w-1 rounded-full bg-[#E87A2E] transition-all duration-75"
                  style={{
                    height: `${Math.max(4, Math.round(4 + clampedLevel * 12 * m))}px`,
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
