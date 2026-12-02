"use client";

import type { IndoorAssumptions, WeatherSnapshot } from "@/lib/types";

interface HygrothermalHudProps {
  weather: WeatherSnapshot;
  assumptions: IndoorAssumptions;
  onIndoorTempChange: (tempC: number) => void;
  onIndoorRhChange: (rhPct: number) => void;
}

export function HygrothermalHud({
  weather,
  assumptions,
  onIndoorTempChange,
  onIndoorRhChange,
}: HygrothermalHudProps) {
  return (
    <section
      aria-label="Outside weather and home warmth simulator"
      className="kiro-glass no-print z-10 w-full max-w-xs rounded-2xl p-3.5 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#7B4DFF]/25 pb-2">
        <span className="font-display text-xs font-bold text-[#F4EFE6]">
          Live Outdoor Air
        </span>
        <span className="font-mono-num text-[10px] text-[#C9B8FF]">
          {weather.dataSource === "live-open-meteo" ? "Open-Meteo Live" : "Cached"}
        </span>
      </div>

      <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
        <div className="rounded-lg border border-[#7B4DFF]/30 bg-[#0D0A14]/70 p-1.5">
          <div className="font-mono-num text-xs font-bold text-[#B7E38C]">
            {weather.current.tempC.toFixed(1)}°C
          </div>
          <div className="text-[10px] text-[#C9B8FF]">Outside</div>
        </div>
        <div className="rounded-lg border border-[#7B4DFF]/30 bg-[#0D0A14]/70 p-1.5">
          <div className="font-mono-num text-xs font-bold text-[#FF7A1A]">
            {Math.round(weather.current.rhPct)}%
          </div>
          <div className="text-[10px] text-[#C9B8FF]">Humidity</div>
        </div>
        <div className="rounded-lg border border-[#7B4DFF]/30 bg-[#0D0A14]/70 p-1.5">
          <div className="font-mono-num text-xs font-bold text-[#F4EFE6]">
            {weather.current.dewPointC.toFixed(1)}°C
          </div>
          <div className="text-[10px] text-[#C9B8FF]">Dew Point</div>
        </div>
      </div>

      {/* Plain-English Fuel Poverty / Heating Simulator */}
      <div className="mt-3 border-t border-[#7B4DFF]/25 pt-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-xs font-bold text-[#F4EFE6]">
            Home Heating Simulator
          </span>
          <span className="font-mono-num text-[10px] text-[#B7E38C]">
            Instant 3D Update
          </span>
        </div>

        <label className="mt-2 block">
          <div className="flex justify-between text-xs">
            <span className="text-[#C9B8FF]">Home Warmth</span>
            <span className="font-mono-num font-bold text-[#C9B8FF]">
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
            className="mt-1 w-full accent-[#7B4DFF]"
          />
        </label>

        <label className="mt-2 block">
          <div className="flex justify-between text-xs">
            <span className="text-[#C9B8FF]">Indoor Moisture</span>
            <span className="font-mono-num font-bold text-[#FF7A1A]">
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
            className="mt-1 w-full accent-[#FF7A1A]"
          />
        </label>

        {assumptions.indoorTempC < 18 && (
          <p className="mt-2 rounded-lg border border-[#FF7A1A]/50 bg-[#0D0A14]/75 px-2.5 py-1.5 text-[11px] leading-snug text-[#FFB273]">
            Below 18°C — cold rooms hit uninsulated brick hard and reflect fuel cost, never resident blame.
          </p>
        )}
      </div>
    </section>
  );
}
