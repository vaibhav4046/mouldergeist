"use client";

import { useState } from "react";
import { Building2, Flame, ShieldAlert, Sparkles, Volume2, X } from "lucide-react";
import type { PersonaRole } from "@/lib/types";

interface GuidedTourProps {
  open: boolean;
  role: PersonaRole;
  onRoleSelect: (role: PersonaRole) => void;
  onDropTempDemo: () => void;
  onClose: () => void;
}

const TOUR_STEPS = [
  {
    title: "1. Choose Who You Are",
    body: "MoulderGeist tailors every screen to plain English — whether you rent a cold home, manage a rental portfolio, or inspect streets for a local council.",
    icon: Building2,
  },
  {
    title: "2. Explore Your Real Street in 3D",
    body: "Every glowing Victorian house is pulled live from GOV.UK energy certificates and real-time outdoor weather. Click any home or press 'Explore Next Street' to walk further.",
    icon: Sparkles,
  },
  {
    title: "3. See Why Cold Walls Trap Damp",
    body: "Warm air holds more moisture than cold walls. Drag 'Home Warmth' down to 14°C to see condensation spike — evidence that cold surfaces cause damp, never resident blame.",
    icon: Flame,
  },
  {
    title: "4. Get Fix Plans, Letters & Voice Help",
    body: "Generate the cheapest upgrade plan under your £10,000 budget, export a statutory deadline letter, or tap 'Ask Dewey' to talk hands-free.",
    icon: Volume2,
  },
];

export function GuidedTour({
  open,
  role,
  onRoleSelect,
  onDropTempDemo,
  onClose,
}: GuidedTourProps) {
  const [stepIndex, setStepIndex] = useState(0);

  if (!open) return null;

  const step = TOUR_STEPS[stepIndex];
  const Icon = step.icon;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="MoulderGeist quick guided tour"
      data-testid="guided-tour-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06040C]/75 p-4 backdrop-blur-sm"
    >
      <div className="kiro-glass w-full max-w-md rounded-2xl border-[#7B4DFF]/65 p-5 shadow-[0_24px_60px_rgba(10,5,24,0.9)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#7B4DFF]/55 bg-[#7B4DFF]/20 text-[#C9B8FF]">
              <Icon className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="font-mono-num text-[10px] font-bold tracking-wider text-[#FF7A1A] uppercase">
                Quick Guide · Step {stepIndex + 1} of {TOUR_STEPS.length}
              </p>
              <h2 className="font-display text-base font-bold text-[#F4EFE6]">{step.title}</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="skip-tour-btn"
            aria-label="Skip guided tour"
            className="rounded-lg border border-[#7B4DFF]/30 bg-[#0D0A14]/70 p-1.5 text-[#C9B8FF] hover:border-[#7B4DFF] hover:text-[#F4EFE6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#C9B8FF]">{step.body}</p>

        {stepIndex === 0 && (
          <div className="mt-4 grid grid-cols-3 gap-2">
            {(
              [
                { id: "tenant", label: "Renter", sub: "Protect home & rights" },
                { id: "landlord", label: "Landlord", sub: "2030 EPC-C plan" },
                { id: "council", label: "Council", sub: "Triage damp streets" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onRoleSelect(opt.id)}
                className={`rounded-xl border p-2.5 text-left transition ${
                  role === opt.id
                    ? "border-[#FF7A1A] bg-[#7B4DFF]/25 text-[#F4EFE6]"
                    : "border-[#7B4DFF]/30 bg-[#0D0A14]/70 text-[#C9B8FF] hover:border-[#7B4DFF]"
                }`}
              >
                <div className="text-xs font-bold">{opt.label}</div>
                <div className="mt-0.5 text-[10px] opacity-80">{opt.sub}</div>
              </button>
            ))}
          </div>
        )}

        {stepIndex === 2 && (
          <button
            type="button"
            onClick={onDropTempDemo}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#FF7A1A]/60 bg-[#FF7A1A]/15 px-3 py-1.5 text-xs font-bold text-[#FFB273] hover:bg-[#FF7A1A]/25"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Try 14°C Cold-Snap Simulation Now
          </button>
        )}

        <div className="mt-5 flex items-center justify-between border-t border-[#7B4DFF]/25 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-[#C9B8FF] hover:text-[#F4EFE6]"
          >
            Skip Tour
          </button>

          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="rounded-lg border border-[#7B4DFF]/35 bg-[#0D0A14]/75 px-3 py-1.5 text-xs font-semibold text-[#C9B8FF]"
              >
                Back
              </button>
            )}
            {stepIndex < TOUR_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStepIndex((i) => i + 1)}
                className="rounded-lg bg-[#7B4DFF] px-4 py-1.5 text-xs font-bold text-[#F4EFE6] hover:bg-[#8E66FF]"
              >
                Next →
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-[#FF7A1A] px-4 py-1.5 text-xs font-bold text-[#0D0A14] hover:bg-[#FF9444]"
              >
                Start Exploring
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
