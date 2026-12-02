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
    accentColor: string;
  }
> = {
  calm: {
    src: "/assets/mascot/calm.png",
    label: "Calm · Low Risk",
    alt: "Dewey the MoulderGeist in a calm sea-glass lantern — low estimated mould risk",
    ringClass: "border-[#5FD1C4]/50",
    accentColor: "#5FD1C4",
  },
  warn: {
    src: "/assets/mascot/warn.png",
    label: "Condensation Watch",
    alt: "Dewey the MoulderGeist in a misty amber lantern — moderate condensation risk",
    ringClass: "border-[#F5B651]/55",
    accentColor: "#F5B651",
  },
  breach: {
    src: "/assets/mascot/breach.png",
    label: "High Condensation Risk",
    alt: "Dewey the MoulderGeist in a damp-rose lantern — high condensation and mould risk",
    ringClass: "border-[#F27887]/60",
    accentColor: "#F27887",
  },
};

const SIZE_CLASSES: Record<NonNullable<MascotAvatarProps["size"]>, string> = {
  sm: "h-10 w-10",
  md: "h-16 w-16",
  lg: "h-24 w-24",
};

export function MascotAvatar({ state, size = "md", className = "" }: MascotAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const meta = STATE_META[state];

  return (
    <div
      data-mascot-state={state}
      className={`relative shrink-0 overflow-hidden rounded-xl border bg-[#110D16] ${meta.ringClass} ${SIZE_CLASSES[size]} ${className}`}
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
        <svg viewBox="0 0 64 64" role="img" aria-label={meta.alt} className="h-full w-full p-1.5">
          <rect
            x="18"
            y="10"
            width="28"
            height="44"
            rx="8"
            fill="#191422"
            stroke={meta.accentColor}
            strokeWidth="2"
          />
          <path
            d="M32 20c-6 0-10 5-10 11 0 5 3 8 2 13 3-2 5-1 8-1s5-1 8 1c-1-5 2-8 2-13 0-6-4-11-10-11z"
            fill={meta.accentColor}
            opacity="0.9"
          />
        </svg>
      )}
    </div>
  );
}
