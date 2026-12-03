"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { BookOpenText, HouseLine } from "@phosphor-icons/react";
import { MoulderGeistLogo } from "@/components/MoulderGeistLogo";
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
  tenant: "Household",
  landlord: "Owner",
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
    <header className="kiro-glass no-print z-20 border-x-0 border-t-0 border-b border-[#F2E9D8]/20 px-4 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Bespoke Brand Bookplate + Clean Provenance Line */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            aria-label="Back to MoulderGeist story page"
            className="inline-flex items-center transition hover:opacity-90"
          >
            <MoulderGeistLogo size={34} />
          </Link>
          <div>
            <Link
              href="/"
              className="font-display text-lg font-bold tracking-tight text-[#F2E9D8] hover:text-[#FFB37A]"
            >
              MoulderGeist
            </Link>
            <p className="font-mono-num text-[11px] text-[#DDD3C0]">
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
            className="font-mono-num w-44 rounded-lg border border-[#F2E9D8]/24 bg-[#120D1A]/90 px-3 py-1.5 text-xs text-[#F2E9D8] placeholder:text-[#C9BEA8]/75 focus:border-[#D9641A] sm:w-56"
          />
          <button
            type="submit"
            disabled={loading}
            data-testid="postcode-submit"
            className="rounded-lg bg-[#D9641A] px-3.5 py-1.5 text-xs font-bold text-[#120D1A] transition hover:bg-[#E87A2E] disabled:opacity-50"
          >
            {loading ? "Loading..." : "Explore"}
          </button>
        </form>

        {/* Role Switcher + Guide + Home */}
        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Choose your perspective"
            className="flex items-center rounded-lg border border-[#F2E9D8]/22 bg-[#120D1A]/85 p-0.5"
          >
            {(["tenant", "landlord", "council"] as PersonaRole[]).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={role === r}
                onClick={() => onRoleChange(r)}
                data-testid={`role-${r}`}
                className={`rounded-md px-2.5 py-1 text-xs font-bold transition ${
                  role === r
                    ? "bg-[#6D4EC2] text-[#F2E9D8]"
                    : "text-[#C9BEA8] hover:text-[#F2E9D8]"
                }`}
              >
                {ROLE_LABELS[r]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenTour}
            aria-label="Open orientation guide"
            className="inline-flex items-center gap-1 rounded-lg border border-[#F2E9D8]/22 bg-[#120D1A]/85 px-2.5 py-1.5 text-xs font-semibold text-[#C9BEA8] hover:border-[#D9641A] hover:text-[#F2E9D8]"
          >
            <BookOpenText size={14} weight="duotone" />
            <span className="hidden sm:inline">Guide</span>
          </button>

          <Link
            href="/"
            aria-label="Story home page"
            className="hidden rounded-lg border border-[#F2E9D8]/22 bg-[#120D1A]/85 p-1.5 text-[#C9BEA8] hover:border-[#D9641A] hover:text-[#F2E9D8] sm:inline-flex"
          >
            <HouseLine size={15} weight="duotone" />
          </Link>
        </div>
      </div>

      {/* Sleek Book-Index Fast-Travel Row (single-line horizontal scroll on mobile to save viewport) */}
      <nav
        aria-label="UK postcode examples"
        className="mt-2 flex items-center gap-x-3 gap-y-1 overflow-x-auto whitespace-nowrap pb-0.5 sm:flex-wrap sm:overflow-visible"
      >
        <span className="font-book shrink-0 text-[11px] italic text-[#C9BEA8]">Atlas index:</span>
        {HOTSPOTS.map((spot) => {
          const active =
            currentPostcode.replace(/\s+/g, "").toUpperCase() ===
            spot.postcode.replace(/\s+/g, "").toUpperCase();
          return (
            <button
              key={spot.postcode}
              type="button"
              aria-current={active ? "location" : undefined}
              data-testid={`hotspot-chip-${spot.postcode.replace(/\s+/g, "")}`}
              onClick={() => {
                setQuery(spot.postcode);
                onSearch(spot.postcode);
              }}
              className={`font-mono-num shrink-0 border-b py-1 text-[11px] transition sm:py-0.5 ${
                active
                  ? "border-[#E87A2E] font-bold text-[#F2E9D8]"
                  : "border-transparent text-[#C9BEA8] hover:border-[#F2E9D8]/45 hover:text-[#F2E9D8]"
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
