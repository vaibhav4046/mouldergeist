"use client";

import { useEffect, useRef, useState } from "react";
import {
  Compass,
  SpeakerHigh,
  ThermometerCold,
  UsersThree,
  X,
} from "@phosphor-icons/react";
import { ArchivistPortrait } from "@/components/ArchivistPortrait";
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
    title: "Choose Your Perspective",
    body: "MoulderGeist adapts every ledger note into calm, plain English, whether you live in the home, own or manage it, or review streets for a council.",
    icon: UsersThree,
  },
  {
    title: "Explore Real UK Satellite Streets",
    body: "Every street pin is pulled live from public GOV.UK energy certificates, weather, river alerts, and grid telemetry over real aerial imagery. Pan across roads or tap 'Next Street' to stream neighbouring homes.",
    icon: Compass,
  },
  {
    title: "Test How Cold Walls Trigger Condensation",
    body: "Drag 'Home Warmth' down to 14°C to see uninsulated masonry cool below dew point: evidence that cold surfaces cause damp, never resident blame.",
    icon: ThermometerCold,
  },
  {
    title: "Compare Fixes & Talk Hands-Free",
    body: "Open 'Fix Plan' to rank real upgrades inside a £10,000 cap, print a calm inspection letter, or tap 'Live Call' to speak naturally in any language with the Archivist.",
    icon: SpeakerHigh,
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
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  const step = TOUR_STEPS[stepIndex];
  const Icon = step.icon;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="MoulderGeist field guide orientation"
      data-testid="guided-tour-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#09060E]/80 p-4 backdrop-blur-sm"
    >
      <div ref={dialogRef} className="folio-card w-full max-w-md rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <ArchivistPortrait variant="scholar" compact className="h-12 w-12 shrink-0" />
            <div>
              <p className="font-editorial text-[11px] font-bold tracking-[0.16em] text-[#E87A2E] uppercase">
                Orientation · {stepIndex + 1} of {TOUR_STEPS.length}
              </p>
              <h2 className="font-display flex items-center gap-1.5 text-base font-bold text-[#F2E9D8]">
                <Icon size={16} weight="duotone" className="text-[#BFB0E8]" />
                {step.title}
              </h2>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            data-testid="skip-tour-btn"
            aria-label="Close orientation"
            className="rounded-lg border border-[#F2E9D8]/22 bg-[#120D1A]/80 p-1.5 text-[#C9BEA8] hover:border-[#E87A2E] hover:text-[#F2E9D8]"
          >
            <X size={15} weight="bold" />
          </button>
        </div>

        <p className="font-book mt-3 text-sm leading-relaxed text-[#DDD2BF]">{step.body}</p>

        {stepIndex === 0 && (
          <div className="mt-4 grid grid-cols-3 gap-2">
            {(
              [
                { id: "tenant", label: "Household", sub: "Home & rights" },
                { id: "landlord", label: "Owner", sub: "£10k fix plan" },
                { id: "council", label: "Council", sub: "Street screening" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onRoleSelect(opt.id)}
                className={`rounded-xl border p-2.5 text-left transition ${
                  role === opt.id
                    ? "border-[#E87A2E] bg-[#D9641A]/20 text-[#F2E9D8]"
                    : "border-[#F2E9D8]/20 bg-[#120D1A]/80 text-[#C9BEA8] hover:border-[#6D4EC2]"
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
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#D9641A]/60 bg-[#D9641A]/18 px-3 py-1.5 text-xs font-bold text-[#FFB37A] hover:bg-[#D9641A]/30"
          >
            <ThermometerCold size={15} weight="duotone" />
            Test 14°C Cold Wall Right Now
          </button>
        )}

        <div className="mt-5 flex items-center justify-between border-t border-[#F2E9D8]/16 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-[#C9BEA8] hover:text-[#F2E9D8]"
          >
            Skip
          </button>

          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="rounded-lg border border-[#F2E9D8]/24 bg-[#120D1A]/80 px-3 py-1.5 text-xs font-semibold text-[#C9BEA8]"
              >
                Back
              </button>
            )}
            {stepIndex < TOUR_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStepIndex((i) => i + 1)}
                className="rounded-lg bg-[#6D4EC2] px-4 py-1.5 text-xs font-bold text-[#F2E9D8] hover:bg-[#7E5BEF]"
              >
                Next →
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-[#D9641A] px-4 py-1.5 text-xs font-bold text-[#120D1A] hover:bg-[#E87A2E]"
              >
                Open Street Atlas
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
