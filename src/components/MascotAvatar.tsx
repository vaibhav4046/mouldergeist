"use client";

import type { MascotState } from "@/lib/types";
import { DeweyDoodle } from "@/components/DeweyDoodle";

interface MascotAvatarProps {
  state: MascotState;
  hauntScore?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const STATE_META: Record<
  MascotState,
  {
    label: string;
    ringClass: string;
  }
> = {
  calm: {
    label: "Calm · Low Risk",
    ringClass: "border-[#7B4DFF]/60 shadow-[0_0_16px_rgba(123,77,255,0.28)]",
  },
  warn: {
    label: "Condensation Watch",
    ringClass: "border-[#FF7A1A]/65 shadow-[0_0_16px_rgba(255,122,26,0.28)]",
  },
  breach: {
    label: "High Condensation Risk",
    ringClass: "border-[#FF4D84]/70 shadow-[0_0_18px_rgba(255,77,132,0.34)]",
  },
};

const SIZE_CLASSES: Record<NonNullable<MascotAvatarProps["size"]>, string> = {
  sm: "h-10 w-10",
  md: "h-16 w-16",
  lg: "h-24 w-24",
};

export function MascotAvatar({
  state,
  hauntScore,
  size = "md",
  className = "",
}: MascotAvatarProps) {
  const meta = STATE_META[state];

  return (
    <div
      data-mascot-state={state}
      className={`kiro-glass relative shrink-0 overflow-hidden rounded-xl border p-0.5 ${meta.ringClass} ${SIZE_CLASSES[size]} ${className}`}
      title={meta.label}
    >
      <DeweyDoodle state={state} hauntScore={hauntScore} compact className="h-full w-full" />
    </div>
  );
}
