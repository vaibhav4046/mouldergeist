"use client";

import { Compass, Info } from "lucide-react";
import type { PostcodeInfo, WeatherSnapshot } from "@/lib/types";

interface RegionalBoundaryBannerProps {
  postcode: PostcodeInfo;
  weather: WeatherSnapshot;
}

export function RegionalBoundaryBanner({ postcode, weather }: RegionalBoundaryBannerProps) {
  return (
    <div
      role="status"
      data-testid="regional-boundary-banner"
      className="z-20 mx-auto max-w-xl rounded-2xl border border-amber-400/40 bg-[#0F141D]/95 p-5 shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-start gap-3">
        <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 p-2 text-amber-300">
          <Compass className="h-5 w-5" />
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base font-bold text-slate-50">
              Regional Boundary Honesty Notice — {postcode.normalized} ({postcode.country})
            </h2>
            <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200 uppercase">
              Zero Fabricated EPCs
            </span>
          </div>
          <p className="text-xs leading-relaxed text-slate-300">
            The MHCLG Open Data EPC register integrated here covers{" "}
            <strong className="text-slate-100">England and Wales only</strong>. Because{" "}
            <span className="font-mono-num text-amber-200">{postcode.normalized}</span> resolves to{" "}
            <strong className="text-slate-100">{postcode.country}</strong> ({postcode.adminDistrict}),
            MoulderGeist displays zero domestic EPC records rather than substituting synthetic data.
            {postcode.country === "Scotland"
              ? " Scottish properties are published separately by the Scottish EPC Register."
              : ""}
          </p>
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-400/15 bg-[#080B10]/80 px-3 py-2 text-xs">
            <Info className="h-4 w-4 shrink-0 text-cyan-300" />
            <span className="text-slate-300">
              Live Open-Meteo outdoor telemetry at {postcode.normalized}:{" "}
              <strong className="font-mono-num text-cyan-200">
                {weather.current.tempC.toFixed(1)}°C
              </strong>{" "}
              · RH{" "}
              <strong className="font-mono-num text-amber-200">
                {Math.round(weather.current.rhPct)}%
              </strong>{" "}
              · Dew Point{" "}
              <strong className="font-mono-num text-purple-200">
                {weather.current.dewPointC.toFixed(1)}°C
              </strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
