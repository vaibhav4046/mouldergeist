"use client";

import type { RadarResponse } from "@/lib/types";

interface KpiStripProps {
  kpis: RadarResponse["kpis"];
}

export function KpiStrip({ kpis }: KpiStripProps) {
  return (
    <footer
      data-testid="kpi-strip"
      className="no-print z-20 flex flex-wrap items-center justify-between gap-3 border-t border-[#2F263B] bg-[#191422] px-4 py-2 text-xs"
    >
      {/* Primary narrative anchor */}
      <div className="flex items-center gap-3">
        <span className="font-display text-sm font-bold text-[#F4EFE6]">
          <span data-testid="kpi-scanned" className="font-mono-num text-[#5FD1C4]">
            {kpis.scannedCount}
          </span>{" "}
          homes scanned
        </span>
        <span aria-hidden="true" className="text-[#2F263B]">
          |
        </span>
        <span className="font-mono-num font-bold text-[#F27887]">
          {kpis.criticalMouldCount} high mould risk
        </span>
      </div>

      {/* Inline secondary metrics (asymmetrical editorial rhythm) */}
      <div className="font-mono-num flex flex-wrap items-center gap-4 text-[11px] text-[#C8BFD6]">
        <span>
          Avg EPC{" "}
          <strong className="text-[#F4EFE6]">
            {kpis.avgEpcBand}
            {kpis.avgEpcScore !== null ? ` (${kpis.avgEpcScore})` : ""}
          </strong>
        </span>
        <span>
          Below 2030 C <strong className="text-[#F5B651]">{kpis.belowCPercent}%</strong>
        </span>
        <span>
          Assumed fabric <strong className="text-[#F4EFE6]">{kpis.assumedFabricRatePct}%</strong>
        </span>
      </div>
    </footer>
  );
}
