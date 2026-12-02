"use client";

import { CloudRain, Droplets, Flame, Thermometer, Wind } from "lucide-react";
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
      aria-label="Live hygrothermal conditions and indoor assumptions"
      className="no-print z-10 w-full max-w-sm rounded-xl border border-slate-400/20 bg-[#0F141D]/92 p-3.5 shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold tracking-widest text-cyan-300 uppercase">
          Outdoor Hygrometer
        </span>
        <span className="font-mono-num text-[10px] text-slate-400">
          {weather.dataSource === "live-open-meteo" ? "Open-Meteo Live" : "Cached Telemetry"}
        </span>
      </div>

      <div className="mt-2 grid grid-cols-4 gap-2 text-center">
        <div className="rounded-lg border border-slate-400/10 bg-[#080B10]/80 p-1.5">
          <Thermometer className="mx-auto h-3.5 w-3.5 text-cyan-300" />
          <div className="font-mono-num mt-0.5 text-xs font-semibold text-slate-100">
            {weather.current.tempC.toFixed(1)}°C
          </div>
          <div className="text-[9px] text-slate-400">Outdoor</div>
        </div>
        <div className="rounded-lg border border-slate-400/10 bg-[#080B10]/80 p-1.5">
          <Droplets className="mx-auto h-3.5 w-3.5 text-amber-300" />
          <div className="font-mono-num mt-0.5 text-xs font-semibold text-slate-100">
            {Math.round(weather.current.rhPct)}%
          </div>
          <div className="text-[9px] text-slate-400">RH</div>
        </div>
        <div className="rounded-lg border border-slate-400/10 bg-[#080B10]/80 p-1.5">
          <CloudRain className="mx-auto h-3.5 w-3.5 text-purple-300" />
          <div className="font-mono-num mt-0.5 text-xs font-semibold text-slate-100">
            {weather.current.dewPointC.toFixed(1)}°C
          </div>
          <div className="text-[9px] text-slate-400">Dew Pt</div>
        </div>
        <div className="rounded-lg border border-slate-400/10 bg-[#080B10]/80 p-1.5">
          <Wind className="mx-auto h-3.5 w-3.5 text-slate-300" />
          <div className="font-mono-num mt-0.5 text-xs font-semibold text-slate-100">
            {Math.round(weather.current.windSpeedKmh)}
          </div>
          <div className="text-[9px] text-slate-400">km/h</div>
        </div>
      </div>

      {/* Fuel Poverty / Heating-Off Simulator */}
      <div className="mt-3 border-t border-slate-400/15 pt-2.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-amber-300 uppercase">
            <Flame className="h-3 w-3" />
            Heating &amp; Moisture Simulator
          </span>
          <span className="text-[10px] text-slate-400">&lt;5ms VTT recalculation</span>
        </div>

        <label className="mt-2 block">
          <div className="flex justify-between text-xs">
            <span className="text-slate-300">Indoor Temperature</span>
            <span className="font-mono-num font-semibold text-cyan-200">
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
            className="mt-1 w-full accent-cyan-400"
          />
        </label>

        <label className="mt-2 block">
          <div className="flex justify-between text-xs">
            <span className="text-slate-300">Indoor Relative Humidity</span>
            <span className="font-mono-num font-semibold text-amber-200">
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
            className="mt-1 w-full accent-amber-400"
          />
        </label>

        {assumptions.indoorTempC < 18 && (
          <p className="mt-2 rounded border border-amber-400/30 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-200">
            Below 18°C comfort level — cold indoor air often reflects heating affordability, never resident blame.
          </p>
        )}

        <p className="mt-2 text-[10px] text-slate-500">
          Weather data by{" "}
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noreferrer"
            className="underline hover:text-slate-300"
          >
            Open-Meteo.com
          </a>
        </p>
      </div>
    </section>
  );
}
