"use client";

import type { RadarResponse } from "@/lib/types";

interface KpiStripProps {
  kpis: RadarResponse["kpis"];
}

export function KpiStrip({ kpis }: KpiStripProps) {
  return (
    <footer
      data-testid="kpi-strip"
      className="no-print z-20 grid grid-cols-2 gap-2 border-t border-slate-400/15 bg-[#0F141D]/95 px-4 py-2 text-xs backdrop-blur-md sm:grid-cols-5"
    >
      <div className="rounded-lg border border-slate-400/10 bg-[#080B10]/80 px-3 py-1.5">
        <div className="text-[10px] tracking-wider text-slate-400 uppercase">UPRNs Scanned</div>
        <div data-testid="kpi-scanned" className="font-mono-num text-sm font-bold text-slate-100">
          {kpis.scannedCount}
        </div>
      </div>

      <div className="rounded-lg border border-slate-400/10 bg-[#080B10]/80 px-3 py-1.5">
        <div className="text-[10px] tracking-wider text-slate-400 uppercase">Avg EPC Band</div>
        <div className="font-mono-num text-sm font-bold text-cyan-300">
          {kpis.avgEpcBand}
          {kpis.avgEpcScore !== null ? ` (${kpis.avgEpcScore})` : ""}
        </div>
      </div>

      <div className="rounded-lg border border-slate-400/10 bg-[#080B10]/80 px-3 py-1.5">
        <div className="text-[10px] tracking-wider text-slate-400 uppercase">Below 2030 EPC-C</div>
        <div className="font-mono-num text-sm font-bold text-amber-300">
          {kpis.belowCPercent}%
        </div>
      </div>

      <div className="rounded-lg border border-slate-400/10 bg-[#080B10]/80 px-3 py-1.5">
        <div className="text-[10px] tracking-wider text-slate-400 uppercase">Critical Risk</div>
        <div className="font-mono-num text-sm font-bold text-rose-400">
          {kpis.criticalMouldCount}
        </div>
      </div>

      <div className="col-span-2 rounded-lg border border-slate-400/10 bg-[#080B10]/80 px-3 py-1.5 sm:col-span-1">
        <div className="text-[10px] tracking-wider text-slate-400 uppercase">Assumed Fabric</div>
        <div className="font-mono-num text-sm font-bold text-purple-300">
          {kpis.assumedFabricRatePct}%
        </div>
      </div>
    </footer>
  );
}
