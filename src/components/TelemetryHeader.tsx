"use client";

import { FormEvent, useState } from "react";
import { MascotAvatar } from "@/components/MascotAvatar";
import type { MascotState, PersonaRole } from "@/lib/types";

export const HOTSPOTS = [
  { label: "Liverpool L15 3JA", postcode: "L15 3JA" },
  { label: "Liverpool L7 4JW", postcode: "L7 4JW" },
  { label: "Leeds LS6 1AB", postcode: "LS6 1AB" },
  { label: "Manchester M14 6PR", postcode: "M14 6PR" },
  { label: "London E1 4AA", postcode: "E1 4AA" },
  { label: "Edinburgh EH1 1YZ (Boundary Test)", postcode: "EH1 1YZ" },
];

interface TelemetryHeaderProps {
  currentPostcode: string;
  adminDistrict: string;
  fetchedAt: string;
  epcDataSource: string;
  weatherSource: string;
  role: PersonaRole;
  mascotState: MascotState;
  loading: boolean;
  onSearch: (postcode: string) => void;
  onRoleChange: (role: PersonaRole) => void;
}

export function TelemetryHeader({
  currentPostcode,
  adminDistrict,
  fetchedAt,
  epcDataSource,
  weatherSource,
  role,
  mascotState,
  loading,
  onSearch,
  onRoleChange,
}: TelemetryHeaderProps) {
  const [query, setQuery] = useState(currentPostcode);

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
      ? "MHCLG EPC live"
      : epcDataSource === "cached-snapshot"
        ? "EPC snapshot"
        : epcDataSource === "outside-ew-scope"
          ? "Outside E&W register"
          : "EPC idle";

  const weatherLabel =
    weatherSource === "live-open-meteo" ? "Open-Meteo live" : "Weather cached";

  return (
    <header className="no-print z-20 border-b border-[#2F263B] bg-[#191422] px-4 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Brand + Provenance */}
        <div className="flex items-center gap-3">
          <MascotAvatar state={mascotState} size="sm" />
          <div>
            <h1 className="font-display text-lg font-bold tracking-tight text-[#F4EFE6]">
              MoulderGeist
            </h1>
            <p className="font-mono-num text-[11px] text-[#C8BFD6]">
              {adminDistrict} · {londonTime} UK · {epcLabel} · {weatherLabel}
            </p>
          </div>
        </div>

        {/* Postcode Search (single Pumpkin Brass CTA) */}
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="UK Postcode (e.g. L15 3JA)"
            aria-label="UK postcode search"
            data-testid="postcode-input"
            className="font-mono-num w-44 rounded-lg border border-[#2F263B] bg-[#110D16] px-3 py-1.5 text-xs text-[#F4EFE6] placeholder:text-[#C8BFD6]/50 focus:border-[#EE7B24] sm:w-56"
          />
          <button
            type="submit"
            disabled={loading}
            data-testid="postcode-submit"
            className="rounded-lg bg-[#EE7B24] px-3.5 py-1.5 text-xs font-bold text-[#110D16] transition hover:bg-[#f58c3c] disabled:opacity-50"
          >
            {loading ? "Scanning..." : "Scan"}
          </button>
        </form>

        {/* Role Switcher */}
        <div
          role="group"
          aria-label="Persona role"
          className="flex items-center rounded-lg border border-[#2F263B] bg-[#110D16] p-0.5"
        >
          {(["tenant", "landlord", "council"] as PersonaRole[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onRoleChange(r)}
              data-testid={`role-${r}`}
              className={`rounded-md px-2.5 py-1 text-xs font-bold capitalize transition ${
                role === r
                  ? "bg-[#2F263B] text-[#F4EFE6]"
                  : "text-[#C8BFD6] hover:text-[#F4EFE6]"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Hotspot Chips */}
      <nav aria-label="UK postcode hotspots" className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-bold text-[#C8BFD6]/80">Hotspots:</span>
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
                  ? "border-[#EE7B24] bg-[#EE7B24]/15 text-[#F4EFE6]"
                  : "border-[#2F263B] bg-[#110D16] text-[#C8BFD6] hover:border-[#EE7B24]/50 hover:text-[#F4EFE6]"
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
