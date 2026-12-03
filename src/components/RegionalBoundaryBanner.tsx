"use client";

import type { PostcodeInfo, WeatherSnapshot } from "@/lib/types";

interface RegionalBoundaryBannerProps {
  postcode: PostcodeInfo;
  weather: WeatherSnapshot;
  onOpenNationRights?: () => void;
}

export function RegionalBoundaryBanner({
  postcode,
  weather,
  onOpenNationRights,
}: RegionalBoundaryBannerProps) {
  const isScotland = postcode.country.toLowerCase() === "scotland";
  const isNi = postcode.country.toLowerCase() === "northern ireland";
  return (
    <div
      role="status"
      data-testid="regional-boundary-banner"
      className="folio-card z-20 mx-auto max-w-xl rounded-xl border border-[#D9641A]/60 p-4 sm:p-5"
    >
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[#F2E9D8]">
            Regional Boundary Honesty Notice: {postcode.normalized} ({postcode.country})
          </h2>
          <span className="rounded border border-[#D9641A]/60 bg-[#120D1A]/85 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#FFB37A] uppercase">
            Zero Fabricated EPCs
          </span>
        </div>
        <p className="font-book text-xs leading-relaxed text-[#DDD2BF]">
          The MHCLG Open Data EPC register integrated here covers{" "}
          <strong className="text-[#F2E9D8]">England and Wales only</strong>. Because{" "}
          <span className="font-mono-num text-[#FFB37A]">{postcode.normalized}</span> resolves to{" "}
          <strong className="text-[#F2E9D8]">{postcode.country}</strong> ({postcode.adminDistrict}),
          MoulderGeist displays zero domestic EPC records rather than substituting synthetic data.
          {isScotland
            ? " Scottish properties are published separately by the Scottish EPC Register (scottishepcregister.org.uk) with local river levels via SEPA (floodline.sepa.org.uk)."
            : isNi
              ? " Northern Ireland EPCs are published separately by the NI EPC Register (epb.dfpni.gov.uk) with housing and flooding guidance via NI Direct (nidirect.gov.uk)."
              : ""}
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F2E9D8]/16 bg-[#120D1A]/80 px-3 py-2 text-xs text-[#C9BEA8]">
          <div>
            Live Open-Meteo outdoor telemetry at {postcode.normalized}:{" "}
            <strong className="font-mono-num text-[#94C79E]">
              {weather.current.tempC.toFixed(1)}°C
            </strong>{" "}
            · RH{" "}
            <strong className="font-mono-num text-[#E87A2E]">
              {Math.round(weather.current.rhPct)}%
            </strong>{" "}
            · Dew Point{" "}
            <strong className="font-mono-num text-[#F2E9D8]">
              {weather.current.dewPointC.toFixed(1)}°C
            </strong>
          </div>
          {onOpenNationRights && (
            <button
              type="button"
              onClick={onOpenNationRights}
              data-testid="open-nation-rights-btn"
              className="shrink-0 rounded-md bg-[#6D4EC2] px-2.5 py-1 text-[11px] font-bold text-[#F2E9D8] transition hover:bg-[#7E5BEF]"
            >
              Open {postcode.country} Rights &amp; Grants
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
