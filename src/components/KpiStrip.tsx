"use client";

import type { RadarResponse } from "@/lib/types";

interface KpiStripProps {
  kpis: RadarResponse["kpis"];
}

export function KpiStrip({ kpis }: KpiStripProps) {
  return (
    <footer
      data-testid="kpi-strip"
      className="kiro-glass no-print z-20 flex flex-wrap items-center justify-between gap-3 border-x-0 border-b-0 border-t border-[#7B4DFF]/35 px-4 py-2 text-xs"
    >
      {/* Primary narrative anchor */}
      <div className="flex items-center gap-3">
        <span className="font-display text-sm font-bold text-[#F4EFE6]">
          <span data-testid="kpi-scanned" className="font-mono-num text-[#C9B8FF]">
            {kpis.scannedCount}
          </span>{" "}
          homes scanned
        </span>
        <span aria-hidden="true" className="text-[#7B4DFF]/45">
          |
        </span>
        <span className="font-mono-num font-bold text-[#FF8CB4]">
          {kpis.criticalMouldCount} high mould risk
        </span>
      </div>

      {/* Inline secondary metrics */}
      <div className="font-mono-num flex flex-wrap items-center gap-4 text-[11px] text-[#C9B8FF]">
        <span>
          Avg EPC{" "}
          <strong className="text-[#F4EFE6]">
            {kpis.avgEpcBand}
            {kpis.avgEpcScore !== null ? ` (${kpis.avgEpcScore})` : ""}
          </strong>
        </span>
        <span>
          Below 2030 C <strong className="text-[#FF7A1A]">{kpis.belowCPercent}%</strong>
        </span>
        <span>
          Assumed fabric <strong className="text-[#F4EFE6]">{kpis.assumedFabricRatePct}%</strong>
        </span>
      </div>
    </footer>
  );
}
