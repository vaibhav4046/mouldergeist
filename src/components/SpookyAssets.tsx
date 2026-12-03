"use client";

import { useId } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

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
      className="rounded-xl border border-[#F2E9D8]/18 bg-[#120D1A]/85 p-3"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="font-editorial text-[10px] font-bold tracking-[0.12em] text-[#BFB0E8] uppercase">
          Corner Thermal Bridge Cutaway
        </span>
        <span className="font-mono-num text-[10px] text-[#FFB37A]">
          {wallMeta.kind} · U {wallUValue.toFixed(2)}
        </span>
      </div>

      <svg
        viewBox="0 0 340 124"
        role="img"
        aria-label={`Cutaway of ${wallMeta.kind} showing indoor temperature ${indoorTempC.toFixed(1)}°C, corner temperature ${surfaceTempC.toFixed(1)}°C, and outdoor ${outdoorTempC.toFixed(1)}°C`}
        className="w-full rounded-lg border border-[#F2E9D8]/14 bg-[#0D0914]"
      >
        <defs>
          <linearGradient id={`warm-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#D9641A" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#6D4EC2" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id={`cold-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#5D84B5" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#1A1326" stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id={`wall-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={condensing ? "#492952" : "#35264A"} />
            <stop offset="50%" stopColor="#261B36" />
            <stop offset="100%" stopColor="#1A1228" />
          </linearGradient>
        </defs>

        {/* Warm indoor air volume */}
        <rect x="0" y="0" width="126" height="124" fill={`url(#warm-${uid})`} />

        {/* Cold outdoor air volume */}
        <rect x="218" y="0" width="122" height="124" fill={`url(#cold-${uid})`} />

        {/* Floor & skirting slab */}
        <polygon points="0,104 128,104 146,116 0,116" fill="#1E162C" stroke="#574375" strokeWidth="1" />

        {/* Masonry Wall Cutaway */}
        <polygon
          points="126,18 214,18 228,30 140,30"
          fill="#4A366E"
          stroke="#C9BEA8"
          strokeOpacity="0.45"
          strokeWidth="1"
        />
        <polygon
          points="214,18 228,30 228,112 214,104"
          fill="#1B1328"
          stroke="#574375"
          strokeWidth="1"
        />
        <rect
          x="126"
          y="30"
          width="88"
          height="74"
          fill={`url(#wall-${uid})`}
          stroke="#6D4EC2"
          strokeWidth="1.2"
        />

        {/* Cavity or Insulation core stripe */}
        {wallMeta.cavity && (
          <rect
            x="160"
            y="31"
            width="20"
            height="72"
            fill={wallMeta.insulated ? "#4A7C59" : "#120D1A"}
            fillOpacity={wallMeta.insulated ? 0.55 : 0.72}
            stroke={wallMeta.insulated ? "#94C79E" : "#6D4EC2"}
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
            fill="#4A7C59"
            fillOpacity="0.6"
            stroke="#94C79E"
            strokeWidth="1"
          />
        )}

        {/* Cold-corner thermal halo */}
        <circle
          cx="126"
          cy="72"
          r="24"
          fill={condensing ? "#E85D75" : "#6D4EC2"}
          opacity={condensing ? 0.28 : 0.16}
        />

        {/* Animated heat-loss flux arrows */}
        {[46, 68, 90].map((y, idx) => (
          <motion.path
            key={y}
            d={`M 116 ${y} L 234 ${y}`}
            fill="none"
            stroke={wallUValue > 1.4 ? "#E87A2E" : "#94C79E"}
            strokeWidth="1.6"
            strokeDasharray="6 6"
            animate={reduce ? undefined : { strokeDashoffset: [0, -24] }}
            transition={{
              duration: wallUValue > 1.4 ? 1.15 : 2.3,
              repeat: Infinity,
              ease: "linear",
              delay: idx * 0.2,
            }}
          />
        ))}

        {/* Surface condensation droplets on cold corner (static when prefers-reduced-motion is active) */}
        {condensing && (
          <g fill="#94C79E">
            {[48, 66, 84].map((cy, idx) =>
              reduce ? (
                <circle key={cy} cx={124} cy={cy} r="2.2" opacity={0.8} />
              ) : (
                <motion.circle
                  key={cy}
                  cx={124}
                  cy={cy}
                  r="2.2"
                  animate={{ y: [0, 10, 0], opacity: [0.9, 0.25, 0.9] }}
                  transition={{ duration: 1.8, repeat: Infinity, delay: idx * 0.45 }}
                />
              ),
            )}
          </g>
        )}

        {/* Telemetry Readout Labels */}
        <text x="10" y="22" fill="#FFB37A" fontSize="10" fontWeight="700">
          INDOOR {indoorTempC.toFixed(1)}°C
        </text>
        <text x="10" y="36" fill="#C9BEA8" fontSize="9">
          Dew Pt {indoorDewPointC.toFixed(1)}°C
        </text>
        <text x="10" y="76" fill={condensing ? "#F08CA2" : "#94C79E"} fontSize="10" fontWeight="700">
          Corner {surfaceTempC.toFixed(1)}°C
        </text>
        <text x="10" y="90" fill="#C9BEA8" fontSize="9">
          Surface {Math.round(surfaceRhPct)}% RH
        </text>

        <text x="240" y="22" fill="#A9C8EC" fontSize="10" fontWeight="700">
          OUTDOOR {outdoorTempC.toFixed(1)}°C
        </text>
        <text x="240" y="36" fill="#C9BEA8" fontSize="9">
          Heat Flux →
        </text>
      </svg>
    </div>
  );
}

interface ExorcismWaveBannerProps {
  baselineHaunt: number;
  finalHaunt: number;
  baselineEpc?: number;
  finalEpc?: number;
  compliant2030?: boolean;
  totalSpendGBP: number;
  keptCount: number;
}

export function ExorcismWaveBanner({
  baselineHaunt,
  finalHaunt,
  baselineEpc,
  finalEpc,
  compliant2030,
  totalSpendGBP,
  keptCount,
}: ExorcismWaveBannerProps) {
  const reduce = useReducedMotion();
  const reductionPct =
    baselineHaunt > 0 ? Math.max(0, Math.round(((baselineHaunt - finalHaunt) / baselineHaunt) * 100)) : 0;

  return (
    <div className="relative overflow-hidden rounded-xl border border-[#F2E9D8]/22 bg-[#120D1A]/90 p-3">
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div>
          <div className="font-editorial text-[10px] font-bold tracking-[0.14em] text-[#E87A2E] uppercase">
            Modelled Damp Risk Drop
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-bold text-[#F2E9D8]">
            Damp Risk {baselineHaunt} → <span className="text-[#94C79E]">{finalHaunt}</span>{" "}
            <span className="text-xs text-[#C9BEA8]">(-{reductionPct}%)</span>
          </div>
          {typeof baselineEpc === "number" && typeof finalEpc === "number" && (
            <div className="font-mono-num mt-0.5 text-[11px] text-[#BFB0E8]">
              EPC {baselineEpc} → <strong className="text-[#F2E9D8]">{finalEpc}</strong>
              {compliant2030 ? " · 2030 Band C Ready" : ""}
            </div>
          )}
        </div>
        <div className="text-right font-mono-num text-[11px]">
          <div className="font-bold text-[#94C79E]">{keptCount} Upgrades</div>
          <div className="text-[#C9BEA8]">£{totalSpendGBP.toLocaleString("en-GB")}</div>
        </div>
      </div>

      {/* Progress meter */}
      <div className="relative mt-2.5 h-2.5 w-full overflow-hidden rounded-full border border-[#F2E9D8]/18 bg-[#1B1328]">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-[#D9641A] via-[#6D4EC2] to-[#4A7C59]"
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
          className="kiro-glass pointer-events-none absolute top-14 left-1/2 z-30 -translate-x-1/2 rounded-full border border-[#D9641A]/55 px-4 py-1.5 shadow-2xl"
        >
          <div className="flex items-center gap-2.5 text-xs">
            <span className="h-2 w-2 rounded-full bg-[#E87A2E]" />
            <span className="font-mono-num font-bold tracking-wide text-[#F2E9D8]">
              ENTERING {toast.postcode}
            </span>
            <span className="text-[#C9BEA8]">{toast.ward || toast.district}</span>
            {toast.addedHomes > 0 && (
              <span className="font-mono-num rounded-full border border-[#4A7C59]/60 bg-[#4A7C59]/22 px-2 py-0.5 text-[10px] font-bold text-[#94C79E]">
                +{toast.addedHomes} homes
              </span>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
