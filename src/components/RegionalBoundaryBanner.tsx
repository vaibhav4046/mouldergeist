"use client";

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
      className="kiro-glass z-20 mx-auto max-w-xl rounded-2xl border border-[#FF7A1A]/65 p-5 shadow-[0_0_32px_rgba(123,77,255,0.28)]"
    >
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[#F4EFE6]">
            Regional Boundary Honesty Notice — {postcode.normalized} ({postcode.country})
          </h2>
          <span className="rounded border border-[#FF7A1A]/60 bg-[#0D0A14]/80 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#FFB273] uppercase">
            Zero Fabricated EPCs
          </span>
        </div>
        <p className="text-xs leading-relaxed text-[#C9B8FF]">
          The MHCLG Open Data EPC register integrated here covers{" "}
          <strong className="text-[#F4EFE6]">England and Wales only</strong>. Because{" "}
          <span className="font-mono-num text-[#FFB273]">{postcode.normalized}</span> resolves to{" "}
          <strong className="text-[#F4EFE6]">{postcode.country}</strong> ({postcode.adminDistrict}),
          MoulderGeist displays zero domestic EPC records rather than substituting synthetic data.
          {postcode.country === "Scotland"
            ? " Scottish properties are published separately by the Scottish EPC Register (scottishepcregister.org.uk) with local river levels via SEPA (sepa.org.uk)."
            : ""}
        </p>
        <div className="rounded-lg border border-[#7B4DFF]/35 bg-[#0D0A14]/75 px-3 py-2 text-xs text-[#C9B8FF]">
          Live Open-Meteo outdoor telemetry at {postcode.normalized}:{" "}
          <strong className="font-mono-num text-[#A3E635]">
            {weather.current.tempC.toFixed(1)}°C
          </strong>{" "}
          · RH{" "}
          <strong className="font-mono-num text-[#FF7A1A]">
            {Math.round(weather.current.rhPct)}%
          </strong>{" "}
          · Dew Point{" "}
          <strong className="font-mono-num text-[#F4EFE6]">
            {weather.current.dewPointC.toFixed(1)}°C
          </strong>
        </div>
      </div>
    </div>
  );
}
