"use client";

import { useState } from "react";
import {
  CaretDown,
  CaretUp,
  DropHalfBottom,
  Lightning,
  MapPinArea,
  Plant,
  ThermometerCold,
  Waves,
  Wind,
} from "@phosphor-icons/react";
import type { IndoorAssumptions, PostcodeInfo, WeatherSnapshot } from "@/lib/types";
import type { UkOpenContext } from "@/lib/uk-open-data";

interface HygrothermalHudProps {
  weather: WeatherSnapshot;
  assumptions: IndoorAssumptions;
  postcode?: PostcodeInfo;
  ukContext?: UkOpenContext | null;
  onIndoorTempChange: (tempC: number) => void;
  onIndoorRhChange: (rhPct: number) => void;
}

export function HygrothermalHud({
  weather,
  assumptions,
  postcode,
  ukContext,
  onIndoorTempChange,
  onIndoorRhChange,
}: HygrothermalHudProps) {
  const [showTelemetry, setShowTelemetry] = useState(true);
  const aq = ukContext?.airQuality;
  const elevatedAir =
    aq?.available &&
    ((aq.no2UgM3 !== null && aq.no2UgM3 > 25) || (aq.pm25UgM3 !== null && aq.pm25UgM3 > 15));
  const imdPriority = typeof postcode?.imdDecile === "number" && postcode.imdDecile <= 2;
  return (
    <section
      aria-label="Outside weather, UK open context, and home warmth simulator"
      className="kiro-glass no-print z-10 w-full rounded-xl p-2.5 shadow-2xl sm:w-[258px] 2xl:w-[288px] 2xl:p-3"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#F2E9D8]/16 pb-1.5">
        <button
          type="button"
          onClick={() => setShowTelemetry((v) => !v)}
          aria-expanded={showTelemetry}
          className="font-display inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-bold text-[#F2E9D8] hover:text-[#FFB37A]"
        >
          <ThermometerCold size={14} weight="duotone" className="shrink-0 text-[#E87A2E]" />
          Outside Air
          {showTelemetry ? (
            <CaretDown size={12} weight="bold" className="text-[#C9BEA8]" />
          ) : (
            <CaretUp size={12} weight="bold" className="text-[#C9BEA8]" />
          )}
        </button>
        <span className="font-mono-num whitespace-nowrap text-[10.5px] text-[#DDD3C0]">
          {weather.dataSource === "live-open-meteo" ? "Open-Meteo Live" : "Cached"}
        </span>
      </div>

      {showTelemetry && (
        <>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded-lg border border-[#F2E9D8]/16 bg-[#120D1A]/85 p-1.5">
              <div className="font-mono-num text-xs font-bold text-[#94C79E]">
                {weather.current.tempC.toFixed(1)}°C
              </div>
              <div className="text-[10.5px] text-[#DDD3C0]">Outside</div>
            </div>
            <div className="rounded-lg border border-[#F2E9D8]/16 bg-[#120D1A]/85 p-1.5">
              <div className="font-mono-num text-xs font-bold text-[#E87A2E]">
                {Math.round(weather.current.rhPct)}%
              </div>
              <div className="text-[10.5px] text-[#DDD3C0]">Air Damp</div>
            </div>
            <div className="rounded-lg border border-[#F2E9D8]/16 bg-[#120D1A]/85 p-1.5">
              <div className="font-mono-num text-xs font-bold text-[#FFFFFF]">
                {weather.current.dewPointC.toFixed(1)}°C
              </div>
              <div className="text-[10.5px] text-[#DDD3C0]">Dew Point</div>
            </div>
          </div>

          {/* Live England & Wales Environment Agency + Soil + National Grid Strip */}
          <div
            data-testid="uk-context-strip"
            className="mt-1.5 grid grid-cols-3 gap-1.5 text-center"
          >
            <div className="min-w-0 rounded-lg border border-[#F2E9D8]/14 bg-[#120D1A]/85 p-1.5">
              <div className="flex items-center justify-center gap-1 truncate text-[10.5px] font-bold text-[#FFFFFF]">
                <Waves size={12} weight="duotone" className="shrink-0 text-[#BFB0E8]" />
                <span className="truncate">
                  {ukContext
                    ? !ukContext.floods.availableInRegion
                      ? ukContext.floods.severityLabel
                      : ukContext.floods.liveReachable && ukContext.floods.activeCount !== null
                        ? `${ukContext.floods.activeCount} Alerts`
                        : "EA Offline"
                    : "..."}
                </span>
              </div>
              <div className="truncate text-[10px] text-[#DDD3C0]">
                {ukContext
                  ? !ukContext.floods.availableInRegion
                    ? "Regional"
                    : ukContext.floods.rivers[0] ?? "EA Rivers"
                  : "Floods"}
              </div>
            </div>

            <div className="min-w-0 rounded-lg border border-[#F2E9D8]/14 bg-[#120D1A]/85 p-1.5">
              <div className="flex items-center justify-center gap-1 truncate text-[10.5px] font-bold text-[#94C79E]">
                <Plant size={12} weight="duotone" className="shrink-0" />
                <span className="truncate">
                  {ukContext
                    ? ukContext.ground.wetnessLabel.replace(" soil", "")
                    : "..."}
                </span>
              </div>
              <div className="truncate text-[10px] text-[#DDD3C0]">
                {ukContext
                  ? ukContext.ground.soilMoistureM3 !== null
                    ? `${ukContext.ground.soilMoistureM3.toFixed(2)} m³/m³`
                    : "Offline"
                  : "Topsoil"}
              </div>
            </div>

            <div className="min-w-0 rounded-lg border border-[#F2E9D8]/14 bg-[#120D1A]/85 p-1.5">
              <div className="flex items-center justify-center gap-1 truncate text-[10.5px] font-bold text-[#FFB37A]">
                <Lightning size={12} weight="duotone" className="shrink-0" />
                <span className="truncate">
                  {ukContext && ukContext.grid.cleanEnergyPct !== null
                    ? `${Math.min(100, Math.round(ukContext.grid.cleanEnergyPct))}%`
                    : ukContext?.grid.index || "..."}
                </span>
              </div>
              <div className="truncate text-[10px] text-[#DDD3C0]">
                {ukContext?.grid.cleanEnergyPct !== null && ukContext ? "GB Clean" : "UK Grid"}
              </div>
            </div>
          </div>

          {/* Live Outdoor Air Quality (NO2 / PM2.5) + ONS IMD Deprivation Strip */}
          <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-center">
            <div
              data-testid="hud-air-quality"
              title={aq?.windowAdvice ?? "Live Open-Meteo outdoor air quality"}
              className={`min-w-0 rounded-lg border bg-[#120D1A]/85 p-1.5 ${
                elevatedAir ? "border-[#D9641A]/55" : "border-[#F2E9D8]/14"
              }`}
            >
              <div
                className={`flex items-center justify-center gap-1 truncate text-[10.5px] font-bold ${
                  elevatedAir ? "text-[#FFB37A]" : "text-[#94C79E]"
                }`}
              >
                <Wind size={12} weight="duotone" className="shrink-0" />
                <span className="truncate">
                  {aq?.available
                    ? aq.no2UgM3 !== null
                      ? `NO2 ${Math.round(aq.no2UgM3)} · ${aq.band === "Moderate" ? "Mod" : aq.band === "Very Poor" ? "V.Poor" : aq.band}`
                      : aq.band
                    : "..."}
                </span>
              </div>
              <div className="truncate text-[10px] text-[#DDD3C0]">
                {aq?.available && aq.pm25UgM3 !== null
                  ? `PM2.5 ${aq.pm25UgM3.toFixed(1)} ug/m3`
                  : "Outdoor Air"}
              </div>
            </div>

            <div
              data-testid="hud-imd-badge"
              title={
                postcode?.imdRank
                  ? `${postcode.imdScaleName}: Rank ${postcode.imdRank.toLocaleString("en-GB")} / ${postcode.imdScaleTotal?.toLocaleString("en-GB")}${postcode.nhsHealthBoard ? ` | ${postcode.nhsHealthBoard}` : ""}`
                  : "ONS Index of Multiple Deprivation"
              }
              className={`min-w-0 rounded-lg border bg-[#120D1A]/85 p-1.5 ${
                imdPriority ? "border-[#B83B56]/60" : "border-[#F2E9D8]/14"
              }`}
            >
              <div
                className={`flex items-center justify-center gap-1 truncate text-[10.5px] font-bold ${
                  imdPriority ? "text-[#F08CA2]" : "text-[#BFB0E8]"
                }`}
              >
                <MapPinArea size={12} weight="duotone" className="shrink-0" />
                <span className="truncate">
                  {postcode?.imdDecile
                    ? `Decile ${postcode.imdDecile}/10`
                    : postcode?.adminWard ?? postcode?.adminDistrict ?? "..."}
                </span>
              </div>
              <div className="truncate text-[10px] text-[#DDD3C0]">
                {postcode?.imdScaleName ?? "ONS Ward"}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Plain-English Home Warmth Simulator */}
      <div className="mt-2.5 border-t border-[#F2E9D8]/16 pt-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display inline-flex items-center gap-1 text-xs font-bold text-[#F2E9D8]">
            <DropHalfBottom size={14} weight="duotone" className="text-[#E87A2E]" />
            Home Heating Dial
          </span>
          <span className="font-mono-num text-[10px] text-[#94C79E]">
            Live Map Update
          </span>
        </div>

        <label className="mt-1.5 block">
          <div className="flex justify-between text-xs">
            <span className="text-[#C9BEA8]">Home Warmth</span>
            <span className="font-mono-num font-bold text-[#F2E9D8]">
              {assumptions.indoorTempC.toFixed(1)}°C
            </span>
          </div>
          <input
            type="range"
            min={12}
            max={22}
            step={0.5}
            value={assumptions.indoorTempC}
            onChange={(e) => onIndoorTempChange(Number(e.target.value))}
            aria-label="Home warmth temperature in degrees Celsius"
            data-testid="indoor-temp-slider"
            className="mt-1 w-full accent-[#6D4EC2]"
          />
        </label>

        <label className="mt-1.5 block">
          <div className="flex justify-between text-xs">
            <span className="text-[#C9BEA8]">Indoor Moisture</span>
            <span className="font-mono-num font-bold text-[#E87A2E]">
              {Math.round(assumptions.indoorRhPct)}%
            </span>
          </div>
          <input
            type="range"
            min={40}
            max={85}
            step={1}
            value={assumptions.indoorRhPct}
            onChange={(e) => onIndoorRhChange(Number(e.target.value))}
            aria-label="Indoor moisture percentage"
            data-testid="indoor-rh-slider"
            className="mt-1 w-full accent-[#D9641A]"
          />
        </label>

        {assumptions.indoorTempC < 18 && (
          <p className="mt-2 rounded-lg border border-[#D9641A]/50 bg-[#120D1A]/85 px-2.5 py-1.5 text-[11px] leading-snug text-[#FFB37A]">
            Below 18°C: cold rooms chill old brick walls and reflect heating cost, never blame.
          </p>
        )}
      </div>
    </section>
  );
}
