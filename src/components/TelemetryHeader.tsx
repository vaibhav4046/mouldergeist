"use client";

import { FormEvent, useState } from "react";
import { Radio, Search, ShieldAlert, UserCheck } from "lucide-react";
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
        second: "2-digit",
      })
    : "--:--:--";

  return (
    <header className="no-print z-20 border-b border-slate-400/15 bg-[#0F141D]/95 px-4 py-2.5 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Brand + Live Status */}
        <div className="flex items-center gap-3">
          <MascotAvatar state={mascotState} size="sm" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-base font-bold tracking-tight text-slate-50 sm:text-lg">
                MoulderGeist
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-cyan-300 uppercase">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400" />
                LIVE TELEMETRY
              </span>
              <span className="font-mono-num hidden text-[11px] text-slate-400 md:inline">
                {londonTime} Europe/London
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
              <span className="inline-flex items-center gap-1 rounded border border-slate-400/15 bg-[#080B10] px-1.5 py-0.5">
                <Radio className="h-2.5 w-2.5 text-purple-400" />
                {epcDataSource === "live-mhclg"
                  ? "Live MHCLG EPC"
                  : epcDataSource === "cached-snapshot"
                    ? "Cached EPC Snapshot"
                    : epcDataSource === "outside-ew-scope"
                      ? "Outside E&W Register"
                      : "EPC Idle"}
              </span>
              <span className="rounded border border-slate-400/15 bg-[#080B10] px-1.5 py-0.5">
                {weatherSource === "live-open-meteo" ? "Live Open-Meteo" : "Cached Weather"}
              </span>
            </div>
          </div>
        </div>

        {/* Postcode Search */}
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="UK Postcode (e.g. L15 3JA)"
              aria-label="UK postcode search"
              data-testid="postcode-input"
              className="font-mono-num w-48 rounded-lg border border-slate-400/20 bg-[#080B10] py-1.5 pr-3 pl-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 sm:w-56"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            data-testid="postcode-submit"
            className="rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-50"
          >
            {loading ? "Scanning..." : "Scan"}
          </button>
        </form>

        {/* Role Switcher */}
        <div
          role="group"
          aria-label="Persona role"
          className="flex items-center rounded-lg border border-slate-400/15 bg-[#080B10] p-0.5"
        >
          {(["tenant", "landlord", "council"] as PersonaRole[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onRoleChange(r)}
              data-testid={`role-${r}`}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium capitalize transition ${
                role === r
                  ? "bg-purple-500/25 text-purple-200 border border-purple-400/40"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {r === "council" ? (
                <ShieldAlert className="h-3 w-3" />
              ) : (
                <UserCheck className="h-3 w-3" />
              )}
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Hotspot Chips */}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-medium tracking-wider text-slate-500 uppercase">
          Hotspots:
        </span>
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
                  ? "border-cyan-400/50 bg-cyan-400/15 text-cyan-200"
                  : "border-slate-400/15 bg-[#080B10]/80 text-slate-300 hover:border-slate-400/40"
              }`}
            >
              {spot.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}
