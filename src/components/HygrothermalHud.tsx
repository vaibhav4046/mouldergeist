"use client";

import { DropHalfBottom, Lightning, Plant, ThermometerCold, Waves } from "@phosphor-icons/react";
import type { IndoorAssumptions, WeatherSnapshot } from "@/lib/types";
import type { UkOpenContext } from "@/lib/uk-open-data";

interface HygrothermalHudProps {
  weather: WeatherSnapshot;
  assumptions: IndoorAssumptions;
  ukContext?: UkOpenContext | null;
  onIndoorTempChange: (tempC: number) => void;
  onIndoorRhChange: (rhPct: number) => void;
}

export function HygrothermalHud({
  weather,
  assumptions,
  ukContext,
  onIndoorTempChange,
  onIndoorRhChange,
}: HygrothermalHudProps) {
  return (
    <section
      aria-label="Outside weather, UK open context, and home warmth simulator"
      className="kiro-glass no-print z-10 w-full rounded-xl p-2.5 shadow-2xl sm:w-[264px] 2xl:w-[292px] 2xl:p-3.5"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#F2E9D8]/16 pb-1.5">
        <span className="font-display inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-bold text-[#F2E9D8]">
          <ThermometerCold size={14} weight="duotone" className="shrink-0 text-[#E87A2E]" />
          Outside Air
        </span>
          <span className="font-mono-num whitespace-nowrap text-[10.5px] text-[#DDD3C0]">
            {weather.dataSource === "live-open-meteo" ? "Open-Meteo Live" : "Cached"}
          </span>
        </div>

        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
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
            <div className="text-[10.5px] text-[#DDD3C0]">Mist Temp</div>
          </div>
        </div>

        {/* Live England & Wales Environment Agency + Soil + National Grid Strip */}
        <div
          data-testid="uk-context-strip"
          className="mt-1.5 grid grid-cols-3 gap-1.5 text-center"
        >
          <div className="rounded-lg border border-[#F2E9D8]/14 bg-[#120D1A]/85 p-1.5">
            <div className="flex items-center justify-center gap-1 text-[10.5px] font-bold text-[#FFFFFF]">
              <Waves size={12} weight="duotone" className="text-[#BFB0E8]" />
              {ukContext
                ? !ukContext.floods.availableInRegion
                  ? ukContext.floods.severityLabel
                  : ukContext.floods.liveReachable && ukContext.floods.activeCount !== null
                    ? `${ukContext.floods.activeCount} Alerts`
                    : "EA Offline"
                : "..."}
            </div>
            <div className="truncate text-[10px] text-[#DDD3C0]">
              {ukContext
                ? !ukContext.floods.availableInRegion
                  ? "Regional"
                  : ukContext.floods.rivers[0] ?? "EA Rivers"
                : "Floods"}
            </div>
          </div>

          <div className="rounded-lg border border-[#F2E9D8]/14 bg-[#120D1A]/85 p-1.5">
            <div className="flex items-center justify-center gap-1 text-[10.5px] font-bold text-[#94C79E]">
              <Plant size={12} weight="duotone" />
              {ukContext
                ? ukContext.ground.wetnessLabel.replace(" soil", "")
                : "..."}
            </div>
            <div className="text-[10px] text-[#DDD3C0]">
              {ukContext
                ? ukContext.ground.soilMoistureM3 !== null
                  ? `${ukContext.ground.soilMoistureM3.toFixed(2)} m³/m³`
                  : "Offline"
                : "Topsoil"}
            </div>
          </div>

          <div className="rounded-lg border border-[#F2E9D8]/14 bg-[#120D1A]/85 p-1.5">
            <div className="flex items-center justify-center gap-1 text-[10.5px] font-bold text-[#FFB37A]">
              <Lightning size={12} weight="duotone" />
              {ukContext && ukContext.grid.cleanEnergyPct !== null
                ? `${Math.min(100, Math.round(ukContext.grid.cleanEnergyPct))}% Clean`
                : ukContext?.grid.index ?? "..."}
            </div>
            <div className="text-[10px] text-[#DDD3C0]">UK Grid</div>
          </div>
        </div>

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
            Below 18°C — cold rooms chill old brick walls and reflect heating cost, never blame.
          </p>
        )}
      </div>
    </section>
  );
}
