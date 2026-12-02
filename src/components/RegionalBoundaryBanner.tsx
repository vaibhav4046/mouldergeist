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
      className="z-20 mx-auto max-w-xl rounded-2xl border border-[#EE7B24]/60 bg-[#191422] p-5 shadow-2xl"
    >
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[#F4EFE6]">
            Regional Boundary Honesty Notice — {postcode.normalized} ({postcode.country})
          </h2>
          <span className="rounded border border-[#F5B651]/50 bg-[#110D16] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#F5B651] uppercase">
            Zero Fabricated EPCs
          </span>
        </div>
        <p className="text-xs leading-relaxed text-[#C8BFD6]">
          The MHCLG Open Data EPC register integrated here covers{" "}
          <strong className="text-[#F4EFE6]">England and Wales only</strong>. Because{" "}
          <span className="font-mono-num text-[#F5B651]">{postcode.normalized}</span> resolves to{" "}
          <strong className="text-[#F4EFE6]">{postcode.country}</strong> ({postcode.adminDistrict}),
          MoulderGeist displays zero domestic EPC records rather than substituting synthetic data.
          {postcode.country === "Scotland"
            ? " Scottish properties are published separately by the Scottish EPC Register."
            : ""}
        </p>
        <div className="rounded-lg border border-[#2F263B] bg-[#14101C] px-3 py-2 text-xs text-[#C8BFD6]">
          Live Open-Meteo outdoor telemetry at {postcode.normalized}:{" "}
          <strong className="font-mono-num text-[#5FD1C4]">
            {weather.current.tempC.toFixed(1)}°C
          </strong>{" "}
          · RH{" "}
          <strong className="font-mono-num text-[#F5B651]">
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
