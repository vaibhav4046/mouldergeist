"use client";

import { useId } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { RadarProperty } from "@/lib/types";

interface ThermalWallCrossSectionProps {
  wallDescription: string;
  wallUValue: number;
  indoorTempC: number;
  outdoorTempC: number;
  surfaceTempC: number;
  indoorDewPointC: number;
  surfaceRhPct: number;
}

function classifyWallConstruction(wallDescription: string): {
  kind: string;
  insulated: boolean;
  cavity: boolean;
} {
  const lower = wallDescription.toLowerCase();
  if (lower.includes("insulated") && !lower.includes("no insulation")) {
    return { kind: "Insulated External Wall", insulated: true, cavity: lower.includes("cavity") };
  }
  if (lower.includes("cavity")) {
    return { kind: "Uninsulated Cavity Brick", insulated: false, cavity: true };
  }
  if (lower.includes("system built")) {
    return { kind: "System-Built Panel", insulated: false, cavity: false };
  }
  return { kind: "Solid Masonry Brick", insulated: false, cavity: false };
}

export function ThermalWallCrossSection({
  wallDescription,
  wallUValue,
  indoorTempC,
  outdoorTempC,
  surfaceTempC,
  indoorDewPointC,
  surfaceRhPct,
}: ThermalWallCrossSectionProps) {
  const uid = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const wallMeta = classifyWallConstruction(wallDescription);
  const condensing = surfaceRhPct >= 80 || surfaceTempC <= indoorDewPointC + 1.5;

  return (
    <div
      data-testid="thermal-wall-cross-section"
      className="rounded-xl border border-[#7B4DFF]/35 bg-[#0D0A14]/75 p-3"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold tracking-wider text-[#C9B8FF] uppercase">
          3D Corner Thermal Bridge Model
        </span>
        <span className="font-mono-num text-[10px] text-[#FFB273]">
          {wallMeta.kind} · U {wallUValue.toFixed(2)}
        </span>
      </div>

      <svg
        viewBox="0 0 340 124"
        role="img"
        aria-label={`3D cutaway of ${wallMeta.kind} showing indoor temperature ${indoorTempC.toFixed(1)}°C, corner temperature ${surfaceTempC.toFixed(1)}°C, and outdoor ${outdoorTempC.toFixed(1)}°C`}
        className="w-full rounded-lg border border-[#7B4DFF]/25 bg-[#08060E]"
      >
        <defs>
          <linearGradient id={`warm-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FF7A1A" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#7B4DFF" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id={`cold-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#1D1336" stopOpacity="0.88" />
          </linearGradient>
          <linearGradient id={`wall-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={condensing ? "#4C1D95" : "#3B2473"} />
            <stop offset="50%" stopColor="#26174A" />
            <stop offset="100%" stopColor="#17102E" />
          </linearGradient>
        </defs>

        {/* Warm indoor air volume */}
        <rect x="0" y="0" width="126" height="124" fill={`url(#warm-${uid})`} />

        {/* Cold outdoor air volume */}
        <rect x="218" y="0" width="122" height="124" fill={`url(#cold-${uid})`} />

        {/* Isometric floor & skirting slab */}
        <polygon points="0,104 128,104 146,116 0,116" fill="#1C1433" stroke="#5936A8" strokeWidth="1" />

        {/* Extruded 3D Brick / Cavity Masonry Wall Cutaway */}
        <polygon
          points="126,18 214,18 228,30 140,30"
          fill="#5B38AE"
          stroke="#C9B8FF"
          strokeOpacity="0.55"
          strokeWidth="1"
        />
        <polygon
          points="214,18 228,30 228,112 214,104"
          fill="#1B1230"
          stroke="#5936A8"
          strokeWidth="1"
        />
        <rect
          x="126"
          y="30"
          width="88"
          height="74"
          fill={`url(#wall-${uid})`}
          stroke="#7B4DFF"
          strokeWidth="1.2"
        />

        {/* Cavity or Insulation core stripe inside 3D cutaway */}
        {wallMeta.cavity && (
          <rect
            x="160"
            y="31"
            width="20"
            height="72"
            fill={wallMeta.insulated ? "#7FA65A" : "#0D0A14"}
            fillOpacity={wallMeta.insulated ? 0.55 : 0.72}
            stroke={wallMeta.insulated ? "#B7E38C" : "#7B4DFF"}
            strokeDasharray={wallMeta.insulated ? undefined : "3 3"}
            strokeWidth="1"
          />
        )}
        {!wallMeta.cavity && wallMeta.insulated && (
          <rect
            x="127"
            y="31"
            width="14"
            height="72"
            fill="#7FA65A"
            fillOpacity="0.6"
            stroke="#B7E38C"
            strokeWidth="1"
          />
        )}

        {/* Cold-corner radiant halo where internal wall meets ceiling/floor corner */}
        <circle
          cx="126"
          cy="72"
          r="24"
          fill={condensing ? "#FF4D84" : "#7B4DFF"}
          opacity={condensing ? 0.28 : 0.16}
        />

        {/* Animated heat-loss flux arrows crossing the wall */}
        {[46, 68, 90].map((y, idx) => (
          <motion.path
            key={y}
            d={`M 116 ${y} L 234 ${y}`}
            fill="none"
            stroke={wallUValue > 1.4 ? "#FF7A1A" : "#B7E38C"}
            strokeWidth="1.6"
            strokeDasharray="6 6"
            animate={reduce ? undefined : { strokeDashoffset: [0, -24] }}
            transition={{
              duration: wallUValue > 1.4 ? 1.1 : 2.3,
              repeat: Infinity,
              ease: "linear",
              delay: idx * 0.2,
            }}
          />
        ))}

        {/* Surface condensation droplets on internal wall corner */}
        {condensing && !reduce && (
          <g fill="#A8EB42">
            {[48, 66, 84].map((cy, idx) => (
              <motion.circle
                key={cy}
                cx={124}
                cy={cy}
                r="2.4"
                animate={{ y: [0, 10, 0], opacity: [0.95, 0.25, 0.95] }}
                transition={{ duration: 1.8, repeat: Infinity, delay: idx * 0.45 }}
              />
            ))}
          </g>
        )}

        {/* Telemetry Readout Labels */}
        <text x="10" y="22" fill="#FFB273" fontSize="10" fontWeight="700">
          INDOOR {indoorTempC.toFixed(1)}°C
        </text>
        <text x="10" y="36" fill="#C9B8FF" fontSize="9">
          Dew Pt {indoorDewPointC.toFixed(1)}°C
        </text>
        <text x="10" y="76" fill={condensing ? "#FF8CB4" : "#B7E38C"} fontSize="10" fontWeight="700">
          Corner {surfaceTempC.toFixed(1)}°C
        </text>
        <text x="10" y="90" fill="#C9B8FF" fontSize="9">
          Surface {Math.round(surfaceRhPct)}% RH
        </text>

        <text x="242" y="22" fill="#93C5FD" fontSize="10" fontWeight="700">
          OUTDOOR {outdoorTempC.toFixed(1)}°C
        </text>
        <text x="242" y="36" fill="#C9B8FF" fontSize="9">
          Heat Flux →
        </text>
      </svg>
    </div>
  );
}

interface ExorcismWaveBannerProps {
  baselineHaunt: number;
  finalHaunt: number;
  totalSpendGBP: number;
  keptCount: number;
}

export function ExorcismWaveBanner({
  baselineHaunt,
  finalHaunt,
  totalSpendGBP,
  keptCount,
}: ExorcismWaveBannerProps) {
  const reduce = useReducedMotion();
  const reductionPct =
    baselineHaunt > 0 ? Math.max(0, Math.round(((baselineHaunt - finalHaunt) / baselineHaunt) * 100)) : 0;

  return (
    <div className="relative overflow-hidden rounded-xl border border-[#7B4DFF]/45 bg-[#0D0A14]/85 p-3">
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div>
          <div className="text-[10px] font-bold tracking-wider text-[#C9B8FF] uppercase">
            3D Exorcism Purification Field
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-bold text-[#F4EFE6]">
            Haunt {baselineHaunt} → <span className="text-[#B7E38C]">{finalHaunt}</span>{" "}
            <span className="text-xs text-[#C9B8FF]">(-{reductionPct}%)</span>
          </div>
        </div>
        <div className="text-right font-mono-num text-[11px]">
          <div className="font-bold text-[#B7E38C]">{keptCount} KEEP</div>
          <div className="text-[#C9B8FF]">£{totalSpendGBP.toLocaleString("en-GB")}</div>
        </div>
      </div>

      {/* Volumetric purification progress wave */}
      <div className="relative mt-2.5 h-3 w-full overflow-hidden rounded-full border border-[#7B4DFF]/35 bg-[#160F29]">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-[#7B4DFF] via-[#C9B8FF] to-[#7FA65A]"
          initial={reduce ? { width: `${reductionPct}%` } : { width: "0%" }}
          animate={{ width: `${Math.max(8, reductionPct)}%` }}
          transition={{ duration: reduce ? 0.01 : 0.7, ease: "easeOut" }}
        />
      </div>
    </div>
  );
}

export interface DistrictToastPayload {
  id: number;
  postcode: string;
  ward: string;
  district: string;
  addedHomes: number;
}

export function SpookyDistrictToast({ toast }: { toast: DistrictToastPayload | null }) {
  const reduce = useReducedMotion();

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id}
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: -14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10 }}
          transition={{ duration: 0.25 }}
          role="status"
          data-testid="spooky-district-toast"
          className="kiro-glass pointer-events-none absolute top-14 left-1/2 z-30 -translate-x-1/2 rounded-full border border-[#7B4DFF]/70 px-4 py-1.5 shadow-[0_0_24px_rgba(123,77,255,0.45)]"
        >
          <div className="flex items-center gap-2.5 text-xs">
            <span className="h-2 w-2 rounded-full bg-[#FF7A1A] shadow-[0_0_8px_#FF7A1A]" />
            <span className="font-mono-num font-bold tracking-wide text-[#F4EFE6]">
              ENTERING {toast.postcode}
            </span>
            <span className="text-[#C9B8FF]">
              {toast.ward || toast.district}
            </span>
            {toast.addedHomes > 0 && (
              <span className="font-mono-num rounded-full border border-[#7FA65A]/55 bg-[#7FA65A]/20 px-2 py-0.5 text-[10px] font-bold text-[#B7E38C]">
                +{toast.addedHomes} homes
              </span>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface GtaMinimapProps {
  centerLat: number;
  centerLng: number;
  headingDeg: number;
  bearingDeg: number;
  properties: RadarProperty[];
  selectedCert: string | null;
  discoveredPostcodesCount: number;
  streaming: boolean;
}

export function GtaMinimap({
  centerLat,
  centerLng,
  headingDeg,
  bearingDeg,
  properties,
  selectedCert,
  discoveredPostcodesCount,
  streaming,
}: GtaMinimapProps) {
  const radiusM = 480;
  const latMeters = 111320;
  const lngMeters = 111320 * Math.cos((centerLat * Math.PI) / 180);

  return (
    <div
      data-testid="gta-minimap"
      aria-label="3D Roam Minimap Radar"
      className="kiro-glass no-print pointer-events-none absolute right-3 bottom-9 z-10 hidden w-40 flex-col items-center rounded-2xl p-2.5 sm:flex"
    >
      <div className="relative h-28 w-28 overflow-hidden rounded-full border border-[#7B4DFF]/65 bg-[#090612]/90 shadow-[inset_0_0_18px_rgba(123,77,255,0.38)]">
        {/* Rotating compass ring */}
        <div
          style={{ transform: `rotate(${-bearingDeg}deg)` }}
          className="absolute inset-0 transition-transform duration-150"
        >
          <span className="font-mono-num absolute top-1 left-1/2 -translate-x-1/2 text-[8px] font-bold text-[#FF7A1A]">
            N
          </span>
        </div>

        {/* Radar range rings & crosshair */}
        <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full">
          <circle cx="60" cy="60" r="24" fill="none" stroke="#7B4DFF" strokeOpacity="0.28" strokeWidth="1" />
          <circle cx="60" cy="60" r="46" fill="none" stroke="#7B4DFF" strokeOpacity="0.24" strokeWidth="1" />
          <line x1="60" y1="4" x2="60" y2="116" stroke="#7B4DFF" strokeOpacity="0.2" strokeWidth="1" />
          <line x1="4" y1="60" x2="116" y2="60" stroke="#7B4DFF" strokeOpacity="0.2" strokeWidth="1" />

          {/* Sweeping spectral sonar wedge */}
          <g style={{ transformOrigin: "60px 60px" }} className="animate-spin [animation-duration:6s]">
            <path d="M 60 60 L 60 8 A 52 52 0 0 1 102 32 Z" fill="#7B4DFF" fillOpacity="0.16" />
          </g>

          {/* Relative blips for streamed 3D spires */}
          {properties.map((item) => {
            const dxM = (item.longitude - centerLng) * lngMeters;
            const dyM = (item.latitude - centerLat) * latMeters;
            const px = 60 + Math.max(-50, Math.min(50, (dxM / radiusM) * 50));
            const py = 60 - Math.max(-50, Math.min(50, (dyM / radiusM) * 50));
            const active = selectedCert === item.property.certificateNumber;
            const fill =
              item.vtt.hauntScore >= 70
                ? "#FF3B7F"
                : item.vtt.hauntScore >= 35
                  ? "#FF7A1A"
                  : "#C9B8FF";
            return (
              <g key={item.property.certificateNumber}>
                {active && (
                  <circle cx={px} cy={py} r="5.5" fill="none" stroke="#FF7A1A" strokeWidth="1.2" />
                )}
                <circle cx={px} cy={py} r={active ? 3.2 : 2.3} fill={fill} />
              </g>
            );
          })}

          {/* Centered directional Dewey player chevron */}
          <g transform={`translate(60 60) rotate(${headingDeg})`}>
            <polygon
              points="0,-7 5,5 0,2 -5,5"
              fill="#A8EB42"
              stroke="#0D0A14"
              strokeWidth="1.2"
            />
          </g>
        </svg>
      </div>

      <div className="mt-1.5 w-full text-center font-mono-num text-[9px] text-[#C9B8FF]">
        <div className="font-bold text-[#F4EFE6]">
          {streaming ? "STREAMING BLOCK..." : `${properties.length} homes · ${discoveredPostcodesCount} pc`}
        </div>
        <div className="text-[#C9B8FF]/75">
          {centerLat.toFixed(4)}, {centerLng.toFixed(4)}
        </div>
      </div>
    </div>
  );
}
