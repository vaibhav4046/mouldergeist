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
    <header className="kiro-glass no-print z-20 border-x-0 border-t-0 border-b border-[#D8C8B0]/25 px-4 py-2.5">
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
              className="font-display text-lg font-bold tracking-tight text-[#F4EBDC] hover:text-[#FFB35C]"
            >
              MoulderGeist
            </Link>
            <p className="font-mono-num text-[11px] text-[#C9BEA8]">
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
            className="font-mono-num w-44 rounded-lg border border-[#D8C8B0]/28 bg-[#0F0B16]/85 px-3 py-1.5 text-xs text-[#F4EBDC] placeholder:text-[#C9BEA8]/50 focus:border-[#E86F1F] sm:w-56"
          />
          <button
            type="submit"
            disabled={loading}
            data-testid="postcode-submit"
            className="rounded-lg bg-[#E86F1F] px-3.5 py-1.5 text-xs font-bold text-[#0F0B16] transition hover:brightness-110 disabled:opacity-50"
          >
            {loading ? "Loading..." : "Explore"}
          </button>
        </form>

        {/* Role Switcher + Guide + Home */}
        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Choose your perspective"
            className="flex items-center rounded-lg border border-[#D8C8B0]/25 bg-[#0F0B16]/80 p-0.5"
          >
            {(["tenant", "landlord", "council"] as PersonaRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onRoleChange(r)}
                data-testid={`role-${r}`}
                className={`rounded-md px-2.5 py-1 text-xs font-bold transition ${
                  role === r
                    ? "bg-[#7E5BEF] text-[#F4EBDC]"
                    : "text-[#C9BEA8] hover:text-[#F4EBDC]"
                }`}
              >
                {ROLE_LABELS[r]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenTour}
            className="hidden items-center gap-1 rounded-lg border border-[#D8C8B0]/25 bg-[#0F0B16]/80 px-2.5 py-1 text-xs font-semibold text-[#C9BEA8] hover:border-[#E86F1F] hover:text-[#F4EBDC] sm:inline-flex"
          >
            <BookOpenText size={14} weight="duotone" />
            Guide
          </button>

          <Link
            href="/"
            aria-label="Story home page"
            className="hidden rounded-lg border border-[#D8C8B0]/25 bg-[#0F0B16]/80 p-1.5 text-[#C9BEA8] hover:border-[#E86F1F] hover:text-[#F4EBDC] sm:inline-flex"
          >
            <HouseLine size={15} weight="duotone" />
          </Link>
        </div>
      </div>

      {/* Fast-Travel City Links */}
      <nav aria-label="UK postcode examples" className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-bold text-[#C9BEA8]/85">Jump to:</span>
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
                  ? "border-[#E86F1F] bg-[#E86F1F]/18 text-[#F4EBDC]"
                  : "border-[#D8C8B0]/20 bg-[#0F0B16]/65 text-[#C9BEA8] hover:border-[#7E5BEF] hover:text-[#F4EBDC]"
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
