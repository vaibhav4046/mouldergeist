"use client";

import type { RadarResponse } from "@/lib/types";

interface KpiStripProps {
  kpis: RadarResponse["kpis"];
  // While the first radar response is still loading, show dashes and a
  // "Loading…" label instead of zeros: zeros would falsely claim
  // "0 homes scanned".
  loading?: boolean;
}

export function KpiStrip({ kpis, loading = false }: KpiStripProps) {
  if (loading) {
    return (
      <footer
        data-testid="kpi-strip"
        className="kiro-glass no-print z-20 flex flex-wrap items-center justify-between gap-3 border-x-0 border-b-0 border-t border-[#F2E9D8]/20 px-4 py-2 text-xs"
      >
        <span className="font-display text-sm font-bold text-[#F2E9D8]">
          Loading live radar data…
        </span>
        <span className="font-mono-num text-[11px] text-[#DDD3C0]">
          Avg EPC N/A · Below 2030 C N/A · Assumed fabric N/A
        </span>
      </footer>
    );
  }
  return (
    <footer
      data-testid="kpi-strip"
      className="kiro-glass no-print z-20 flex flex-wrap items-center justify-between gap-3 border-x-0 border-b-0 border-t border-[#F2E9D8]/20 px-4 py-2 text-xs"
    >
      {/* Primary narrative anchor */}
      <div className="flex items-center gap-3">
        <span className="font-display text-sm font-bold text-[#F2E9D8]">
          <span data-testid="kpi-scanned" className="font-mono-num text-[#BFB0E8]">
            {kpis.scannedCount}
          </span>{" "}
          homes scanned
        </span>
        <span aria-hidden="true" className="text-[#F2E9D8]/25">
          |
        </span>
        <span className="font-mono-num font-bold text-[#F08CA2]">
          {kpis.criticalMouldCount} high mould risk
        </span>
      </div>

      {/* Inline secondary metrics */}
      <div className="font-mono-num flex flex-wrap items-center gap-4 text-[11px] text-[#DDD3C0]">
        <span>
          Avg EPC{" "}
          <strong className="text-[#FFFFFF]">
            {kpis.avgEpcBand}
            {kpis.avgEpcScore !== null ? ` (${kpis.avgEpcScore})` : ""}
          </strong>
        </span>
        <span>
          Below 2030 C <strong className="text-[#FFB37A]">{kpis.belowCPercent}%</strong>
        </span>
        <span>
          Assumed fabric <strong className="text-[#FFFFFF]">{kpis.assumedFabricRatePct}%</strong>
        </span>
        <span>
          <a
            href="https://github.com/vaibhav4046/mouldergeist/blob/main/docs/validation.md"
            target="_blank"
            rel="noreferrer"
            className="text-[#DDD3C0] underline decoration-[#DDD3C0]/40 underline-offset-2 hover:text-[#FFFFFF]"
            title="Physics checked against an independent ISO 13788 closed-form derivation: 176 cases, max deviation 0.00"
          >
            Physics check <strong className="text-[#FFFFFF]">ISO 13788 · 176 cases · 0.00</strong>
          </a>
        </span>
      </div>
    </footer>
  );
}
