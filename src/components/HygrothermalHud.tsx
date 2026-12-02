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
      aria-label="Outdoor hygrometer and indoor conditions"
      className="kiro-glass no-print z-10 w-full max-w-sm rounded-2xl p-3.5 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#7B4DFF]/25 pb-2">
        <div className="flex items-center gap-2">
          {/* Spectral Kiro-purple hygrometer glyph */}
          <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="10" cy="10" r="8" fill="#0D0A14" stroke="#7B4DFF" strokeWidth="1.6" />
            <line x1="10" y1="10" x2="14" y2="6" stroke="#FF7A1A" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="10" cy="10" r="1.6" fill="#C9B8FF" />
          </svg>
          <span className="font-display text-xs font-bold text-[#F4EFE6]">
            Outdoor Hygrometer
          </span>
        </div>
        <span className="font-mono-num text-[11px] text-[#C9B8FF]">
          {weather.dataSource === "live-open-meteo" ? "Open-Meteo" : "Cached"}
        </span>
      </div>

      <div className="mt-2.5 grid grid-cols-4 gap-2 text-center">
        <div className="rounded-lg border border-[#7B4DFF]/30 bg-[#0D0A14]/70 p-1.5">
          <div className="font-mono-num text-xs font-bold text-[#B7E38C]">
            {weather.current.tempC.toFixed(1)}°C
          </div>
          <div className="text-[10px] text-[#C9B8FF]">Temp</div>
        </div>
        <div className="rounded-lg border border-[#7B4DFF]/30 bg-[#0D0A14]/70 p-1.5">
          <div className="font-mono-num text-xs font-bold text-[#FF7A1A]">
            {Math.round(weather.current.rhPct)}%
          </div>
          <div className="text-[10px] text-[#C9B8FF]">RH</div>
        </div>
        <div className="rounded-lg border border-[#7B4DFF]/30 bg-[#0D0A14]/70 p-1.5">
          <div className="font-mono-num text-xs font-bold text-[#F4EFE6]">
            {weather.current.dewPointC.toFixed(1)}°C
          </div>
          <div className="text-[10px] text-[#C9B8FF]">Dew Pt</div>
        </div>
        <div className="rounded-lg border border-[#7B4DFF]/30 bg-[#0D0A14]/70 p-1.5">
          <div className="font-mono-num text-xs font-bold text-[#C9B8FF]">
            {Math.round(weather.current.windSpeedKmh)}
          </div>
          <div className="text-[10px] text-[#C9B8FF]">km/h</div>
        </div>
      </div>

      {/* Fuel Poverty / Heating-Off Simulator */}
      <div className="mt-3 border-t border-[#7B4DFF]/25 pt-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-xs font-bold text-[#F4EFE6]">
            Heating &amp; Moisture
          </span>
          <span className="font-mono-num text-[10px] text-[#C9B8FF]">
            &lt;5 ms client VTT
          </span>
        </div>

        <label className="mt-2 block">
          <div className="flex justify-between text-xs">
            <span className="text-[#C9B8FF]">Indoor Temperature</span>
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
            aria-label="Indoor temperature in degrees Celsius"
            data-testid="indoor-temp-slider"
            className="mt-1 w-full accent-[#7B4DFF]"
          />
        </label>

        <label className="mt-2 block">
          <div className="flex justify-between text-xs">
            <span className="text-[#C9B8FF]">Indoor Relative Humidity</span>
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
            aria-label="Indoor relative humidity percentage"
            data-testid="indoor-rh-slider"
            className="mt-1 w-full accent-[#FF7A1A]"
          />
        </label>

        {assumptions.indoorTempC < 18 && (
          <p className="mt-2 rounded-lg border border-[#FF7A1A]/50 bg-[#0D0A14]/75 px-2.5 py-1.5 text-[11px] leading-snug text-[#FFB273]">
            Below 18°C comfort level — cold indoor air often reflects heating affordability, never resident blame.
          </p>
        )}

        <p className="mt-2 text-[11px] text-[#C9B8FF]/75">
          Weather data by{" "}
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noreferrer"
            className="underline hover:text-[#F4EFE6]"
          >
            Open-Meteo.com
          </a>
        </p>
      </div>
    </section>
  );
}
