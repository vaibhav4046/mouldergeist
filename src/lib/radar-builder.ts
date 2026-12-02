import { assessVttRisk } from "@/lib/vtt-engine";
import { assessMees2030 } from "@/lib/mees-2030";
import type { EpcProperty, IndoorAssumptions, RadarProperty, WeatherSnapshot } from "@/lib/types";

export function deterministicJitter(
  seedStr: string,
  index: number,
): { dLat: number; dLng: number } {
  let hash = 2166136261 ^ index;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const angle = ((hash >>> 0) % 360) * (Math.PI / 180);
  const radius = 0.00035 + (((hash >>> 8) % 100) / 100) * 0.0014;
  return {
    dLat: Math.sin(angle) * radius,
    dLng: Math.cos(angle) * radius * 1.45,
  };
}

export function buildRadarProperty(
  prop: EpcProperty,
  baseLat: number,
  baseLon: number,
  idx: number,
  assumptions: IndoorAssumptions,
  weather: WeatherSnapshot,
): RadarProperty {
  const { dLat, dLng } = deterministicJitter(prop.uprn || prop.certificateNumber, idx);
  const vtt = assessVttRisk({
    wallDescription: prop.walls,
    indoor: assumptions,
    outdoorTempC: weather.current.tempC,
    outdoorRhPct: weather.current.rhPct,
    hourlyForecast: weather.hourly,
  });
  const mees = assessMees2030(prop.currentScore, prop.currentBand);
  return {
    property: prop,
    latitude: baseLat + dLat,
    longitude: baseLon + dLng,
    vtt,
    mees,
  };
}
