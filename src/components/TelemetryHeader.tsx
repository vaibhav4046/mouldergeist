"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { BookOpen, Home } from "lucide-react";
import { MascotAvatar } from "@/components/MascotAvatar";
import type { MascotState, PersonaRole } from "@/lib/types";

export const HOTSPOTS = [
  { label: "Liverpool L15 3JA", postcode: "L15 3JA" },
  { label: "Liverpool L7 4JW", postcode: "L7 4JW" },
  { label: "Leeds LS6 1AB", postcode: "LS6 1AB" },
  { label: "Manchester M14 6PR", postcode: "M14 6PR" },
  { label: "London E1 4AA", postcode: "E1 4AA" },
  { label: "Bristol BS2 8XJ", postcode: "BS2 8XJ" },
  { label: "Cardiff CF24 4AJ", postcode: "CF24 4AJ" },
  { label: "Edinburgh EH1 1YZ (Boundary Test)", postcode: "EH1 1YZ" },
];

const ROLE_LABELS: Record<PersonaRole, string> = {
  tenant: "Renter",
  landlord: "Landlord",
  council: "Council",
};

interface TelemetryHeaderProps {
  currentPostcode: string;
  adminDistrict: string;
  fetchedAt: string;
  epcDataSource: string;
  weatherSource: string;
  role: PersonaRole;
  mascotState: MascotState;
  hauntScore?: number;
  loading: boolean;
  onSearch: (postcode: string) => void;
  onRoleChange: (role: PersonaRole) => void;
  onOpenTour: () => void;
}

export function TelemetryHeader({
  currentPostcode,
  adminDistrict,
  fetchedAt,
  epcDataSource,
  weatherSource,
  role,
  mascotState,
  hauntScore,
  loading,
  onSearch,
  onRoleChange,
  onOpenTour,
}: TelemetryHeaderProps) {
  const [query, setQuery] = useState(currentPostcode);

  useEffect(() => {
    setQuery(currentPostcode);
  }, [currentPostcode]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (query.trim()) {
      onSearch(query.trim());
    }
  }

  const londonTime = fetchedAt
    ? new Date(fetchedAt).toLocaleTimeString("en-GB", {
        timeZone: "Europe/London",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "--:--";

  const epcLabel =
    epcDataSource === "live-mhclg"
      ? "Live GOV.UK EPC"
      : epcDataSource === "cached-snapshot"
        ? "EPC Snapshot"
        : epcDataSource === "outside-ew-scope"
          ? "Outside E&W Register"
          : "EPC Idle";

  const weatherLabel =
    weatherSource === "live-open-meteo" ? "Live Weather" : "Weather Cached";

  return (
    <header className="kiro-glass no-print z-20 border-x-0 border-t-0 border-b border-[#7B4DFF]/35 px-4 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Brand + Home link + Provenance */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            aria-label="Back to MoulderGeist home page"
            className="inline-flex items-center gap-2 rounded-xl transition hover:opacity-90"
          >
            <MascotAvatar state={mascotState} hauntScore={hauntScore} size="sm" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <Link href="/" className="font-display text-lg font-bold tracking-tight text-[#F4EFE6] hover:text-[#C9B8FF]">
                MoulderGeist
              </Link>
              <span className="rounded border border-[#7B4DFF]/45 bg-[#7B4DFF]/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#C9B8FF] uppercase">
                3D Street
              </span>
            </div>
            <p className="font-mono-num text-[11px] text-[#C9B8FF]">
              {adminDistrict} · {londonTime} UK · {epcLabel} · {weatherLabel}
            </p>
          </div>
        </div>

        {/* Postcode Search */}
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter UK Postcode (e.g. L15 3JA)"
            aria-label="UK postcode search"
            data-testid="postcode-input"
            className="font-mono-num w-44 rounded-lg border border-[#7B4DFF]/40 bg-[#0D0A14]/80 px-3 py-1.5 text-xs text-[#F4EFE6] placeholder:text-[#C9B8FF]/50 focus:border-[#7B4DFF] sm:w-56"
          />
          <button
            type="submit"
            disabled={loading}
            data-testid="postcode-submit"
            className="rounded-lg bg-[#7B4DFF] px-3.5 py-1.5 text-xs font-bold text-[#F4EFE6] shadow-[0_0_14px_rgba(123,77,255,0.45)] transition hover:bg-[#8E66FF] disabled:opacity-50"
          >
            {loading ? "Loading..." : "Explore"}
          </button>
        </form>

        {/* Role Switcher + Guide + Home */}
        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Choose your perspective"
            className="flex items-center rounded-lg border border-[#7B4DFF]/35 bg-[#0D0A14]/75 p-0.5"
          >
            {(["tenant", "landlord", "council"] as PersonaRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onRoleChange(r)}
                data-testid={`role-${r}`}
                className={`rounded-md px-2.5 py-1 text-xs font-bold transition ${
                  role === r
                    ? "bg-[#7B4DFF] text-[#F4EFE6]"
                    : "text-[#C9B8FF] hover:text-[#F4EFE6]"
                }`}
              >
                {ROLE_LABELS[r]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenTour}
            className="hidden items-center gap-1 rounded-lg border border-[#7B4DFF]/35 bg-[#0D0A14]/75 px-2.5 py-1 text-xs font-semibold text-[#C9B8FF] hover:border-[#7B4DFF] hover:text-[#F4EFE6] sm:inline-flex"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Guide
          </button>

          <Link
            href="/"
            aria-label="Landing page"
            className="hidden rounded-lg border border-[#7B4DFF]/35 bg-[#0D0A14]/75 p-1.5 text-[#C9B8FF] hover:border-[#7B4DFF] hover:text-[#F4EFE6] sm:inline-flex"
          >
            <Home className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Fast-Travel City Chips */}
      <nav aria-label="UK postcode examples" className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-bold text-[#C9B8FF]/80">Jump to:</span>
        {HOTSPOTS.map((spot) => {
          const active =
            currentPostcode.replace(/\s+/g, "").toUpperCase() ===
            spot.postcode.replace(/\s+/g, "").toUpperCase();
          return (
            <button
              key={spot.postcode}
              type="button"
              data-testid={`hotspot-chip-${spot.postcode.replace(/\s+/g, "")}`}
              onClick={() => {
                setQuery(spot.postcode);
                onSearch(spot.postcode);
              }}
              className={`font-mono-num rounded-md border px-2 py-0.5 text-[11px] transition ${
                active
                  ? "border-[#FF7A1A] bg-[#FF7A1A]/18 text-[#F4EFE6]"
                  : "border-[#7B4DFF]/30 bg-[#0D0A14]/65 text-[#C9B8FF] hover:border-[#7B4DFF] hover:text-[#F4EFE6]"
              }`}
            >
              {spot.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
