import type { IndoorAssumptions, HourlyWeatherPoint, HourlySurfacePoint, VttAssessment, MascotState } from "@/lib/types";

// Honesty note: this is an ISO 13788 surface-condensation model with a
// VTT-STYLE 0–6 risk index — a custom excess-RH heuristic calibrated to
// the shape of the VTT mould model (Hukka & Viitanen 1999). It is NOT the
// VTT model itself and must not be called "Pure Finnish VTT" anywhere in
// copy. No benchmark exists for client recalculation speed, so no timing
// claim is made here either.

export function saturationVapourPressurePa(tempC: number): number {
  return 610.94 * Math.exp((17.625 * tempC) / (tempC + 243.04));
}

export function dewPointC(tempC: number, rhPct: number): number {
  // Inverse Magnus-Tetens
  const rh = Math.max(0.01, Math.min(100, rhPct));
  const lnRh = Math.log(rh / 100);
  const A = 17.625;
  const B = 243.04;
  return (B * (lnRh + (A * tempC) / (B + tempC))) / (A - lnRh - (A * tempC) / (B + tempC));
}

export function estimateWallUValue(wallDescription: string, overrideU?: number): number {
  if (overrideU !== undefined) return overrideU;
  const d = wallDescription.toLowerCase();
  if ((d.includes("solid brick") || d.includes("system built")) && d.includes("no insulation")) return 2.1;
  if (d.includes("system built")) return 1.8;
  if (d.includes("cavity") && d.includes("no insulation")) return 1.5;
  if (d.includes("filled cavity") || d.includes("insulated")) return 0.45;
  if (d.includes("timber frame") || d.includes("modern")) return 0.28;
  return 1.4;
}

export function rhCritCurvePct(surfaceTempC: number): number {
  if (surfaceTempC >= 20) return 80;
  // Linear rise from 80 at 20°C to 100 at 0°C (clamped)
  const val = 80 + (20 - surfaceTempC) * 1.0;
  return Math.min(100, Math.max(80, val));
}

export function assessVttRisk(params: {
  wallDescription: string;
  indoor: IndoorAssumptions;
  outdoorTempC: number;
  outdoorRhPct: number;
  hourlyForecast: HourlyWeatherPoint[];
  overrideWallUValue?: number;
}): VttAssessment {
  const { wallDescription, indoor, outdoorTempC, outdoorRhPct, hourlyForecast, overrideWallUValue } = params;
  const U = estimateWallUValue(wallDescription, overrideWallUValue);
  const Tin = indoor.indoorTempC;
  const Tout = outdoorTempC;
  const RHin = indoor.indoorRhPct;

  // ISO 13788: Tsi = Tin - Rsi * U * (Tin - Tout), Rsi = 0.25 m2K/W
  // When Tout < Tin, higher U => lower Tsi (more heat loss => colder surface)
  const Tsi = Tin - 0.25 * U * (Tin - Tout);

  const e_in = (RHin / 100) * saturationVapourPressurePa(Tin);
  const eSat_si = saturationVapourPressurePa(Tsi);
  const rawSurfaceRhPct = (100 * e_in) / eSat_si;
  const surfaceRhPct = Math.min(100, Math.max(0, rawSurfaceRhPct));
  const rhCritPct = rhCritCurvePct(Tsi);
  const indoorDewPointC = dewPointC(Tin, RHin);

  // Build hourly trajectory
  const pointsToProcess = hourlyForecast.length > 0
    ? hourlyForecast
    : [{ time: "1970-01-01T00:00:00.000Z", tempC: Tout, rhPct: outdoorRhPct, dewPointC: dewPointC(Tout, outdoorRhPct), precipitationMm: 0 }];

  const hourlyTrajectory: (HourlySurfacePoint & { rawSurfaceRhPct: number })[] = pointsToProcess.map((pt) => {
    const tsi_pt = Tin - 0.25 * U * (Tin - pt.tempC);
    const e_in_pt = (RHin / 100) * saturationVapourPressurePa(Tin);
    const rawSrh = (100 * e_in_pt) / saturationVapourPressurePa(tsi_pt);
    const srh = Math.min(100, Math.max(0, rawSrh));
    const rh_crit = rhCritCurvePct(tsi_pt);
    return { time: pt.time, outdoorTempC: pt.tempC, surfaceTempC: tsi_pt, surfaceRhPct: srh, rhCritPct: rh_crit, rawSurfaceRhPct: rawSrh };
  });

  // vttIndex: 0-6 based on excess (rawSurfaceRhPct - rhCrit) for current + 72h
  const excessList = hourlyTrajectory.map(pt => Math.max(0, pt.rawSurfaceRhPct - pt.rhCritPct));
  const currentExcess = Math.max(0, rawSurfaceRhPct - rhCritPct);
  // Count hours in excess (persistence)
  const hoursInExcess = excessList.filter(e => e > 0).length;
  const maxExcess = Math.max(currentExcess, ...excessList);
  // Scale: 0 excess + 0 persistence = 0; max excess ~20 + ~72h = 6
  const rawIndex = (maxExcess / 20) * 4 + (hoursInExcess / Math.max(1, hourlyTrajectory.length)) * 2;
  const vttIndex = Math.min(6, Math.max(0, rawIndex));

  const cleanTrajectory: HourlySurfacePoint[] = hourlyTrajectory.map(({ rawSurfaceRhPct: _raw, ...rest }) => rest);

  // hauntScore: 0-100 integer
  const hauntScore = Math.min(100, Math.max(0, Math.round((vttIndex / 6) * 100)));

  // mascotState
  const mascotState: MascotState = hauntScore <= 34 ? "calm" : hauntScore <= 69 ? "warn" : "breach";

  // Physical drivers - plain UK English, no forbidden words
  const physicalDrivers: string[] = [];
  if (U >= 1.5) physicalDrivers.push("High wall U-value indicates poor thermal insulation.");
  if (Tin < 18) physicalDrivers.push(`Indoor temperature of ${Tin.toFixed(1)}°C is below the 18°C comfort threshold -- this may indicate fuel poverty.`);
  if (RHin > 70) physicalDrivers.push(`Indoor relative humidity of ${RHin.toFixed(0)}% is elevated.`);
  if (Tsi < 10) physicalDrivers.push(`Corner surface temperature estimated at ${Tsi.toFixed(1)}°C -- surfaces this cold are associated with condensation risk.`);
  if (surfaceRhPct > rhCritPct) physicalDrivers.push("Surface relative humidity exceeds the critical threshold for mould growth risk.");
  if (physicalDrivers.length === 0) physicalDrivers.push("No significant mould risk factors identified under current conditions.");

  return { wallUValue: U, surfaceTempC: Tsi, indoorDewPointC, surfaceRhPct, rhCritPct, vttIndex, hauntScore, mascotState, physicalDrivers, hourlyTrajectory: cleanTrajectory };
}
