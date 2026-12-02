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
      className="no-print z-10 w-full max-w-sm rounded-xl border border-[#2F263B] bg-[#191422]/94 p-3.5 shadow-2xl backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#2F263B] pb-2">
        <div className="flex items-center gap-2">
          {/* Custom inline Victorian brass hygrometer glyph */}
          <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="10" cy="10" r="8" fill="#110D16" stroke="#C89B54" strokeWidth="1.6" />
            <line x1="10" y1="10" x2="14" y2="6" stroke="#EE7B24" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="10" cy="10" r="1.6" fill="#C89B54" />
          </svg>
          <span className="font-display text-xs font-bold text-[#F4EFE6]">
            Outdoor Hygrometer
          </span>
        </div>
        <span className="font-mono-num text-[11px] text-[#C8BFD6]">
          {weather.dataSource === "live-open-meteo" ? "Open-Meteo" : "Cached"}
        </span>
      </div>

      <div className="mt-2.5 grid grid-cols-4 gap-2 text-center">
        <div className="rounded-lg border border-[#2F263B] bg-[#14101C] p-1.5">
          <div className="font-mono-num text-xs font-bold text-[#5FD1C4]">
            {weather.current.tempC.toFixed(1)}°C
          </div>
          <div className="text-[10px] text-[#C8BFD6]">Temp</div>
        </div>
        <div className="rounded-lg border border-[#2F263B] bg-[#14101C] p-1.5">
          <div className="font-mono-num text-xs font-bold text-[#F5B651]">
            {Math.round(weather.current.rhPct)}%
          </div>
          <div className="text-[10px] text-[#C8BFD6]">RH</div>
        </div>
        <div className="rounded-lg border border-[#2F263B] bg-[#14101C] p-1.5">
          <div className="font-mono-num text-xs font-bold text-[#F4EFE6]">
            {weather.current.dewPointC.toFixed(1)}°C
          </div>
          <div className="text-[10px] text-[#C8BFD6]">Dew Pt</div>
        </div>
        <div className="rounded-lg border border-[#2F263B] bg-[#14101C] p-1.5">
          <div className="font-mono-num text-xs font-bold text-[#C8BFD6]">
            {Math.round(weather.current.windSpeedKmh)}
          </div>
          <div className="text-[10px] text-[#C8BFD6]">km/h</div>
        </div>
      </div>

      {/* Fuel Poverty / Heating-Off Simulator */}
      <div className="mt-3 border-t border-[#2F263B] pt-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-xs font-bold text-[#F4EFE6]">
            Heating &amp; Moisture
          </span>
          <span className="font-mono-num text-[10px] text-[#C8BFD6]">
            &lt;5 ms client VTT
          </span>
        </div>

        <label className="mt-2 block">
          <div className="flex justify-between text-xs">
            <span className="text-[#C8BFD6]">Indoor Temperature</span>
            <span className="font-mono-num font-bold text-[#5FD1C4]">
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
            className="mt-1 w-full accent-[#5FD1C4]"
          />
        </label>

        <label className="mt-2 block">
          <div className="flex justify-between text-xs">
            <span className="text-[#C8BFD6]">Indoor Relative Humidity</span>
            <span className="font-mono-num font-bold text-[#F5B651]">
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
            className="mt-1 w-full accent-[#EE7B24]"
          />
        </label>

        {assumptions.indoorTempC < 18 && (
          <p className="mt-2 rounded-lg border border-[#F5B651]/40 bg-[#14101C] px-2.5 py-1.5 text-[11px] leading-snug text-[#F5B651]">
            Below 18°C comfort level — cold indoor air often reflects heating affordability, never resident blame.
          </p>
        )}

        <p className="mt-2 text-[11px] text-[#C8BFD6]/75">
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
