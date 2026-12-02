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
      className="kiro-glass no-print z-10 w-full max-w-xs rounded-2xl p-3.5 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#D8C8B0]/20 pb-2">
        <span className="font-display inline-flex items-center gap-1.5 text-xs font-bold text-[#F4EBDC]">
          <ThermometerCold size={14} weight="duotone" className="text-[#E86F1F]" />
          Outside Air &amp; Surroundings
        </span>
        <span className="font-mono-num text-[10px] text-[#C9BEA8]">
          {weather.dataSource === "live-open-meteo" ? "Open-Meteo Live" : "Cached"}
        </span>
      </div>

      <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
        <div className="rounded-lg border border-[#D8C8B0]/20 bg-[#0F0B16]/75 p-1.5">
          <div className="font-mono-num text-xs font-bold text-[#7EB66A]">
            {weather.current.tempC.toFixed(1)}°C
          </div>
          <div className="text-[10px] text-[#C9BEA8]">Outside</div>
        </div>
        <div className="rounded-lg border border-[#D8C8B0]/20 bg-[#0F0B16]/75 p-1.5">
          <div className="font-mono-num text-xs font-bold text-[#E86F1F]">
            {Math.round(weather.current.rhPct)}%
          </div>
          <div className="text-[10px] text-[#C9BEA8]">Air Damp</div>
        </div>
        <div className="rounded-lg border border-[#D8C8B0]/20 bg-[#0F0B16]/75 p-1.5">
          <div className="font-mono-num text-xs font-bold text-[#F4EBDC]">
            {weather.current.dewPointC.toFixed(1)}°C
          </div>
          <div className="text-[10px] text-[#C9BEA8]">Mist Temp</div>
        </div>
      </div>

      {/* Live England & Wales Environment Agency + Soil + National Grid Strip */}
      <div
        data-testid="uk-context-strip"
        className="mt-2 grid grid-cols-3 gap-1.5 text-center"
      >
        <div className="rounded-lg border border-[#D8C8B0]/18 bg-[#0F0B16]/75 p-1.5">
          <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-[#F4EBDC]">
            <Waves size={12} weight="duotone" className="text-[#9E7BFF]" />
            {ukContext
              ? ukContext.floods.availableInRegion
                ? `${ukContext.floods.activeCount} Alerts`
                : "Regional"
              : "..."}
          </div>
          <div className="truncate text-[9px] text-[#C9BEA8]">
            {ukContext
              ? ukContext.floods.rivers[0] ?? "EA Rivers"
              : "Floods"}
          </div>
        </div>

        <div className="rounded-lg border border-[#D8C8B0]/18 bg-[#0F0B16]/75 p-1.5">
          <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-[#7EB66A]">
            <Plant size={12} weight="duotone" />
            {ukContext ? ukContext.ground.wetnessLabel.replace(" ground", "").replace(" soil", "") : "..."}
          </div>
          <div className="text-[9px] text-[#C9BEA8]">
            {ukContext ? `Soil ${ukContext.ground.soilMoisturePct}%` : "Ground"}
          </div>
        </div>

        <div className="rounded-lg border border-[#D8C8B0]/18 bg-[#0F0B16]/75 p-1.5">
          <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-[#FFB35C]">
            <Lightning size={12} weight="duotone" />
            {ukContext && ukContext.grid.cleanEnergyPct !== null
              ? `${Math.min(100, Math.round(ukContext.grid.cleanEnergyPct))}% Clean`
              : ukContext?.grid.index ?? "..."}
          </div>
          <div className="text-[9px] text-[#C9BEA8]">UK Grid</div>
        </div>
      </div>

      {/* Plain-English Home Warmth Simulator */}
      <div className="mt-3 border-t border-[#D8C8B0]/20 pt-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display inline-flex items-center gap-1 text-xs font-bold text-[#F4EBDC]">
            <DropHalfBottom size={14} weight="duotone" className="text-[#E86F1F]" />
            Home Heating Dial
          </span>
          <span className="font-mono-num text-[10px] text-[#7EB66A]">
            Instant 3D Update
          </span>
        </div>

        <label className="mt-2 block">
          <div className="flex justify-between text-xs">
            <span className="text-[#C9BEA8]">Home Warmth</span>
            <span className="font-mono-num font-bold text-[#F4EBDC]">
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
            className="mt-1 w-full accent-[#7E5BEF]"
          />
        </label>

        <label className="mt-2 block">
          <div className="flex justify-between text-xs">
            <span className="text-[#C9BEA8]">Indoor Moisture</span>
            <span className="font-mono-num font-bold text-[#E86F1F]">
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
            className="mt-1 w-full accent-[#E86F1F]"
          />
        </label>

        {assumptions.indoorTempC < 18 && (
          <p className="mt-2 rounded-lg border border-[#E86F1F]/50 bg-[#0F0B16]/80 px-2.5 py-1.5 text-[11px] leading-snug text-[#FFB35C]">
            Below 18°C — cold rooms chill old brick walls and reflect heating cost, never blame.
          </p>
        )}
      </div>
    </section>
  );
}
