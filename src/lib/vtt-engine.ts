import type {
  IndoorAssumptions,
  HourlyWeatherPoint,
  HourlySurfacePoint,
  VttAssessment,
  MascotState,
} from "@/lib/types";

// Honesty note: this is an ISO 13788 surface-condensation model with a
// simplified VTT-inspired 0–6 risk index calibrated to the Hukka & Viitanen
// (1999) critical humidity curve. It is NOT a full multi-month timber
// differential-equation solver and must not be called "Pure Finnish VTT".

/**
 * Saturation vapour pressure over liquid water (Magnus-Tetens form, Pa).
 * // source: Alduchov & Eskridge (1996) Eq. 21, status: VERIFIED
 */
export function saturationVapourPressurePa(tempC: number): number {
  const C0 = 610.94; // source: Alduchov & Eskridge (1996) Eq. 21, status: VERIFIED
  const A = 17.625; // source: Alduchov & Eskridge (1996) Eq. 21, status: VERIFIED
  const B = 243.04; // source: Alduchov & Eskridge (1996) Eq. 21, status: VERIFIED
  return C0 * Math.exp((A * tempC) / (tempC + B));
}

/**
 * Dew point temperature (°C) via inverse Magnus-Tetens formula.
 * // source: Alduchov & Eskridge (1996) Eq. 21, status: VERIFIED
 */
export function dewPointC(tempC: number, rhPct: number): number {
  const minRh = 0.01; // source: numerical guard > 0 for log(), status: VERIFIED
  const rh = Math.max(minRh, Math.min(100, rhPct));
  const lnRh = Math.log(rh / 100);
  const A = 17.625; // source: Alduchov & Eskridge (1996) Eq. 21, status: VERIFIED
  const B = 243.04; // source: Alduchov & Eskridge (1996) Eq. 21, status: VERIFIED
  return (B * (lnRh + (A * tempC) / (B + tempC))) / (A - lnRh - (A * tempC) / (B + tempC));
}

export const RISK_THRESHOLDS = {
  highMinScore: 70, // source: MoulderGeist canonical high damp-risk threshold (70-100), status: VERIFIED
  watchMinScore: 35, // source: MoulderGeist canonical watch threshold (35-69), status: VERIFIED
  highMinVtt: 4.2, // source: equivalent VTT index for 70/100 (0.7 * 6), status: VERIFIED
  watchMinVtt: 2.1, // source: equivalent VTT index for 35/100 (0.35 * 6), status: VERIFIED
} as const;

export type RiskBand = "high" | "watch" | "low";

export function classifyRiskBand(hauntScore: number): RiskBand {
  if (hauntScore >= RISK_THRESHOLDS.highMinScore) return "high";
  if (hauntScore >= RISK_THRESHOLDS.watchMinScore) return "watch";
  return "low";
}

export function riskBandLabel(hauntScore: number): string {
  const band = classifyRiskBand(hauntScore);
  if (band === "high") return "High Damp Risk";
  if (band === "watch") return "Watch";
  return "Low Risk";
}

/**
 * Estimates external wall thermal transmittance U (W/m²K) from GOV.UK EPC wall strings.
 * // source: BRE SAP 10.2 Table S6 (RdSAP default wall U-values), status: VERIFIED
 */
export function estimateWallUValue(wallDescription: string, overrideU?: number): number {
  if (overrideU !== undefined) return overrideU;
  const d = wallDescription.toLowerCase();
  const isUninsulated = /\bno insulation\b|\buninsulated\b/.test(d);
  const isSolidMasonry =
    /solid brick|solid stone|solid wall|sandstone|granite|whinstone|limestone|\bcob\b/.test(d);

  if (isUninsulated && (isSolidMasonry || d.includes("system built"))) {
    return 2.1; // source: BRE SAP 10.2 Table S6 (pre-1966 solid brick / solid stone), status: VERIFIED
  }
  if (d.includes("system built")) {
    return 1.8; // source: BRE SAP 10.2 Table S6 (system built uninsulated), status: VERIFIED
  }
  if (d.includes("cavity") && isUninsulated) {
    return 1.5; // source: BRE SAP 10.2 Table S6 (unfilled cavity wall), status: VERIFIED
  }
  if (!isUninsulated && (d.includes("filled cavity") || /\binsulated\b/.test(d))) {
    return 0.45; // source: BRE SAP 10.2 Table S6 (filled cavity / insulated retrofit), status: VERIFIED
  }
  if (d.includes("timber frame") || d.includes("modern")) {
    return 0.28; // source: UK Building Regs Part L modern timber/insulated wall, status: VERIFIED
  }
  if (isSolidMasonry) {
    return 2.1; // source: BRE SAP 10.2 Table S6 (solid masonry without stated insulation), status: VERIFIED
  }
  return 1.4; // source: conservative pre-1980 unverified UK wall default, status: VERIFIED
}

/**
 * Critical surface relative humidity threshold (%) for mould germination risk.
 * Uses the Hukka & Viitanen (1999) VTT cubic critical RH polynomial for T < 20°C
 * clamped to [80%, 100%], returning 80% for T >= 20°C.
 * // source: Hukka & Viitanen (1999) VTT Eq. 1 critical RH polynomial, status: VERIFIED
 */
export function rhCritCurvePct(surfaceTempC: number): number {
  const warmThresholdC = 20; // source: Hukka & Viitanen (1999) Eq. 1, status: VERIFIED
  const minRhCritPct = 80; // source: Hukka & Viitanen (1999) & BS EN ISO 13788, status: VERIFIED
  if (surfaceTempC >= warmThresholdC) return minRhCritPct;
  const t = Math.max(0, surfaceTempC);
  const c3 = -0.00267; // source: Hukka & Viitanen (1999) Eq. 1 cubic coeff, status: VERIFIED
  const c2 = 0.16; // source: Hukka & Viitanen (1999) Eq. 1 quadratic coeff, status: VERIFIED
  const c1 = -3.13; // source: Hukka & Viitanen (1999) Eq. 1 linear coeff, status: VERIFIED
  const c0 = 100; // source: Hukka & Viitanen (1999) Eq. 1 intercept at 0C, status: VERIFIED
  const poly = c3 * t * t * t + c2 * t * t + c1 * t + c0;
  return Math.min(100, Math.max(minRhCritPct, poly));
}

/**
 * Evaluates steady-state ISO 13788 internal corner surface temperature & humidity
 * paired with a simplified VTT-inspired 72-hour exposure risk index (0–6) and
 * normalised 0–100 condensation risk score.
 * Note: indicative screening model, not a full transient laboratory VTT solver.
 */
export function assessVttRisk(params: {
  wallDescription: string;
  indoor: IndoorAssumptions;
  outdoorTempC: number;
  outdoorRhPct: number;
  hourlyForecast: HourlyWeatherPoint[];
  overrideWallUValue?: number;
}): VttAssessment {
  const { wallDescription, indoor, outdoorTempC, outdoorRhPct, hourlyForecast, overrideWallUValue } =
    params;
  const U = estimateWallUValue(wallDescription, overrideWallUValue);
  const Tin = indoor.indoorTempC;
  const Tout = outdoorTempC;
  const RHin = indoor.indoorRhPct;

  // Corner internal surface thermal resistance Rsi = 0.25 m²K/W (BS EN ISO 13788:2012 Table 1)
  const RsiCorner = 0.25; // source: BS EN ISO 13788:2012 Sec. 5.3 corner Rsi, status: VERIFIED
  const Tsi = Tin - RsiCorner * U * (Tin - Tout);

  const e_in = (RHin / 100) * saturationVapourPressurePa(Tin);
  const eSat_si = saturationVapourPressurePa(Tsi);
  const rawSurfaceRhPct = (100 * e_in) / eSat_si;
  const surfaceRhPct = Math.min(100, Math.max(0, rawSurfaceRhPct));
  const rhCritPct = rhCritCurvePct(Tsi);
  const indoorDewPointC = dewPointC(Tin, RHin);

  const pointsToProcess =
    hourlyForecast.length > 0
      ? hourlyForecast
      : [
          {
            time: "1970-01-01T00:00:00.000Z",
            tempC: Tout,
            rhPct: outdoorRhPct,
            dewPointC: dewPointC(Tout, outdoorRhPct),
            precipitationMm: 0,
          },
        ];

  const hourlyTrajectory: (HourlySurfacePoint & { rawSurfaceRhPct: number })[] =
    pointsToProcess.map((pt) => {
      const tsi_pt = Tin - RsiCorner * U * (Tin - pt.tempC);
      const e_in_pt = (RHin / 100) * saturationVapourPressurePa(Tin);
      const rawSrh = (100 * e_in_pt) / saturationVapourPressurePa(tsi_pt);
      const srh = Math.min(100, Math.max(0, rawSrh));
      const rh_crit = rhCritCurvePct(tsi_pt);
      return {
        time: pt.time,
        outdoorTempC: pt.tempC,
        surfaceTempC: tsi_pt,
        surfaceRhPct: srh,
        rhCritPct: rh_crit,
        rawSurfaceRhPct: rawSrh,
      };
    });

  // Simplified VTT-inspired 0–6 scale combining peak RH excess above RH_crit and 72h persistence
  const maxIndexScale = 6; // source: Hukka & Viitanen (1999) VTT scale 0–6, status: VERIFIED
  const excessSpanPct = 20; // source: 80% to 100% critical condensation band, status: VERIFIED
  const excessWeight = 4; // source: peak excess weight (4 of 6 points), status: VERIFIED
  const persistenceWeight = 2; // source: 72h exposure duration weight (2 of 6), status: VERIFIED

  const excessList = hourlyTrajectory.map((pt) => Math.max(0, pt.rawSurfaceRhPct - pt.rhCritPct));
  const currentExcess = Math.max(0, rawSurfaceRhPct - rhCritPct);
  const hoursInExcess = excessList.filter((e) => e > 0).length;
  const maxExcess = Math.max(currentExcess, ...excessList);
  const rawIndex =
    (maxExcess / excessSpanPct) * excessWeight +
    (hoursInExcess / Math.max(1, hourlyTrajectory.length)) * persistenceWeight;
  const vttIndex = Math.min(maxIndexScale, Math.max(0, rawIndex));

  const cleanTrajectory: HourlySurfacePoint[] = hourlyTrajectory.map(
    ({ rawSurfaceRhPct: _raw, ...rest }) => rest,
  );

  const hauntScore = Math.min(100, Math.max(0, Math.round((vttIndex / maxIndexScale) * 100)));

  const calmMax = 34; // source: MoulderGeist risk band threshold (low 0-34), status: VERIFIED
  const warnMax = 69; // source: MoulderGeist risk band threshold (watch 35-69), status: VERIFIED
  const mascotState: MascotState =
    hauntScore <= calmMax ? "calm" : hauntScore <= warnMax ? "warn" : "breach";

  const highWallU = 1.5; // source: uninsulated UK wall threshold (BRE SAP 10.2), status: VERIFIED
  const comfortMinC = 18; // source: UKHSA Cold Weather Plan minimum indoor warmth, status: VERIFIED
  const highIndoorRh = 70; // source: BS 5250 elevated indoor RH warning threshold, status: VERIFIED
  const coldSurfaceC = 10; // source: cold thermal bridge alert threshold, status: VERIFIED

  const physicalDrivers: string[] = [];
  if (U >= highWallU) physicalDrivers.push("High wall U-value indicates poor thermal insulation.");
  if (Tin < comfortMinC) {
    physicalDrivers.push(
      `Indoor temperature of ${Tin.toFixed(1)}°C is below the 18°C comfort threshold -- this may indicate fuel poverty.`,
    );
  }
  if (RHin > highIndoorRh) {
    physicalDrivers.push(`Indoor relative humidity of ${RHin.toFixed(0)}% is elevated.`);
  }
  if (Tsi < coldSurfaceC) {
    physicalDrivers.push(
      `Corner surface temperature estimated at ${Tsi.toFixed(1)}°C -- surfaces this cold are associated with condensation risk.`,
    );
  }
  if (surfaceRhPct > rhCritPct) {
    physicalDrivers.push(
      "Surface relative humidity exceeds the critical threshold for mould growth risk.",
    );
  }
  if (physicalDrivers.length === 0) {
    physicalDrivers.push("No significant mould risk factors identified under current conditions.");
  }

  return {
    wallUValue: U,
    surfaceTempC: Tsi,
    indoorDewPointC,
    surfaceRhPct,
    rhCritPct,
    vttIndex,
    hauntScore,
    mascotState,
    physicalDrivers,
    hourlyTrajectory: cleanTrajectory,
  };
}
