"use client";

import { useState } from "react";
import type { MascotState } from "@/lib/types";

interface MascotAvatarProps {
  state: MascotState;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const STATE_META: Record<
  MascotState,
  {
    src: string;
    label: string;
    alt: string;
    ringClass: string;
    glowColor: string;
    spiritColor: string;
  }
> = {
  calm: {
    src: "/assets/mascot/calm.png",
    label: "Calm · Low Risk",
    alt: "Dewey the MoulderGeist in a calm cyan lantern — low estimated mould risk",
    ringClass: "border-cyan-400/50 shadow-[0_0_24px_rgba(34,211,238,0.28)]",
    glowColor: "#22D3EE",
    spiritColor: "#67E8F9",
  },
  warn: {
    src: "/assets/mascot/warn.png",
    label: "Condensation Watch",
    alt: "Dewey the MoulderGeist in a misty amber lantern — moderate condensation risk",
    ringClass: "border-amber-400/60 shadow-[0_0_24px_rgba(245,158,11,0.32)]",
    glowColor: "#F59E0B",
    spiritColor: "#FCD34D",
  },
  breach: {
    src: "/assets/mascot/breach.png",
    label: "Critical Spore Risk",
    alt: "Dewey the MoulderGeist in an alarmed crimson-violet lantern — high mould risk",
    ringClass: "border-rose-500/70 shadow-[0_0_28px_rgba(244,63,94,0.4)]",
    glowColor: "#F43F5E",
    spiritColor: "#C084FC",
  },
};

const SIZE_CLASSES: Record<NonNullable<MascotAvatarProps["size"]>, string> = {
  sm: "h-9 w-9",
  md: "h-16 w-16",
  lg: "h-24 w-24",
};

export function MascotAvatar({ state, size = "md", className = "" }: MascotAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const meta = STATE_META[state];

  return (
    <div
      data-testid="mascot-avatar"
      data-mascot-state={state}
      className={`relative shrink-0 overflow-hidden rounded-xl border bg-[#080B10] ${meta.ringClass} ${SIZE_CLASSES[size]} ${className}`}
      title={meta.label}
    >
      {!imgFailed ? (
        <img
          src={meta.src}
          alt={meta.alt}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <svg
          viewBox="0 0 64 64"
          role="img"
          aria-label={meta.alt}
          className="h-full w-full p-1.5"
        >
          <rect x="18" y="10" width="28" height="44" rx="8" fill="#0F141D" stroke={meta.glowColor} strokeWidth="2" />
          <path
            d="M32 20c-6 0-10 5-10 11 0 5 3 8 2 13 3-2 5-1 8-1s5-1 8 1c-1-5 2-8 2-13 0-6-4-11-10-11z"
            fill={meta.spiritColor}
            opacity="0.9"
          />
          <circle cx="28.5" cy="30" r="2" fill="#080B10" />
          <circle cx="35.5" cy="30" r="2" fill="#080B10" />
        </svg>
      )}
    </div>
  );
}
