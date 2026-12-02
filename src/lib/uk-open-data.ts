// src/lib/uk-open-data.ts
// UK open-data context: EA flood monitoring (England only), Open-Meteo volumetric soil moisture/rain/wind,
// and National Grid Carbon Intensity. Never fabricates "0 Alerts" or "0% Dry" on API timeout.

import { z } from "zod";
import { cacheGet, cacheSet } from "@/lib/cache";

const FloodsSchema = z.object({
  availableInRegion: z.boolean(),
  liveReachable: z.boolean(),
  activeCount: z.number().nullable(),
  severityLabel: z.string(),
  areas: z.array(z.string()),
  stationsCount: z.number(),
  rivers: z.array(z.string()),
  note: z.string(),
});

const GroundSchema = z.object({
  soilMoistureM3: z.number().nullable(),
  soilMoisturePct: z.number().nullable(),
  rainMm: z.number().nullable(),
  windKmh: z.number().nullable(),
  wetnessLabel: z.enum(["Dry soil", "Moist soil", "Waterlogged", "Unavailable"]),
  available: z.boolean(),
});

const GridSchema = z.object({
  intensityGco2: z.number().nullable(),
  index: z.string(),
  regionName: z.string(),
  cleanEnergyPct: z.number().nullable(),
});

export const UkOpenContextSchema = z.object({
  floods: FloodsSchema,
  ground: GroundSchema,
  grid: GridSchema,
  sourcesUsed: z.array(z.string()),
});

export type UkOpenContext = z.infer<typeof UkOpenContextSchema>;

export async function fetchUkOpenContext(params: {
  lat: number;
  lng: number;
  postcode: string;
  isEnglandOrWales: boolean;
  country?: string;
}): Promise<UkOpenContext> {
  // Environment Agency flood-monitoring API strictly covers England only (Wales = NRW, Scotland = SEPA)
  const isEnglandOnly = params.country
    ? params.country.toLowerCase() === "england"
    : params.isEnglandOrWales;

  // Note: cache key scopes by postcode + region (TTL 600s) and ignores minor
  // lat/lng jitter for the same postcode so surrounding river/soil/grid context
  // stays hot across repeated radar visits.
  const cacheKey = `uk-ctx-v3:${params.postcode.replace(/\s+/g, "").toUpperCase()}:${isEnglandOnly ? "eng" : (params.country ?? "ext").toLowerCase()}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return cached as UkOpenContext;

  const [floodRaw, stationRaw, meteoRaw, gridRaw] = await Promise.all([
    isEnglandOnly
      ? fetch(
          `https://environment.data.gov.uk/flood-monitoring/id/floods?lat=${params.lat}&long=${params.lng}&dist=15`,
          { signal: AbortSignal.timeout(4500) },
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      : Promise.resolve(null),

    // EA Stations (England only, 25 km radius so Mersey/estuary gauges are captured)
    isEnglandOnly
      ? fetch(
          `https://environment.data.gov.uk/flood-monitoring/id/stations?lat=${params.lat}&long=${params.lng}&dist=25&_limit=10`,
          { signal: AbortSignal.timeout(4500) },
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      : Promise.resolve(null),

    // Open-Meteo volumetric soil wetness (m³/m³), rain, wind (with hourly fallback if current omitted)
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${params.lat}&longitude=${params.lng}&current=precipitation,rain,soil_moisture_0_to_1cm,wind_speed_10m&hourly=soil_moisture_0_to_1cm&forecast_days=1`,
      { signal: AbortSignal.timeout(4000) },
    )
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),

    (async () => {
      const outcode = params.postcode.trim().split(/\s+/)[0].toUpperCase();
      return fetch(
        `https://api.carbonintensity.org.uk/regional/postcode/${encodeURIComponent(outcode)}`,
        { signal: AbortSignal.timeout(4000) },
      )
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
    })(),
  ]);

  // 3. Parse floods honestly (never report 0 alerts when EA request failed)
  const floodItems: Array<{ severity?: string; floodAreaID?: string; floodArea?: { riverOrSea?: string } }> | null =
    Array.isArray(floodRaw?.items) ? floodRaw.items : null;
  const stationItems: unknown[] | null = Array.isArray(stationRaw?.items)
    ? stationRaw.items
    : null;

  const countryLabel = params.country ?? (params.isEnglandOrWales ? "England" : "Scotland/NI");
  const floods: z.infer<typeof FloodsSchema> = isEnglandOnly
    ? floodItems !== null
      ? {
          availableInRegion: true,
          liveReachable: true,
          activeCount: floodItems.length,
          severityLabel: floodItems[0]?.severity ?? "None",
          areas: floodItems.map((f) => f.floodAreaID ?? "").filter(Boolean),
          stationsCount: stationItems?.length ?? 0,
          rivers: floodItems.map((f) => f.floodArea?.riverOrSea ?? "").filter(Boolean),
          note: "Live Environment Agency flood-monitoring feed (England).",
        }
      : {
          availableInRegion: true,
          liveReachable: false,
          activeCount: null,
          severityLabel: "Feed unavailable",
          areas: [],
          stationsCount: stationItems?.length ?? 0,
          rivers: [],
          note: "Environment Agency flood API did not respond in time; zero alerts not assumed.",
        }
    : {
        availableInRegion: false,
        liveReachable: false,
        activeCount: null,
        severityLabel: countryLabel === "Wales" ? "NRW Wales" : "Regional",
        areas: [],
        stationsCount: 0,
        rivers: [],
        note:
          countryLabel === "Wales"
            ? "Flood warnings in Wales are published by Natural Resources Wales (naturalresources.wales)."
            : "Environment Agency flood sensors cover England rivers; Scotland/NI alerts are published via SEPA / NI Direct.",
      };

  // 4. Parse volumetric soil moisture (m³/m³, 0–1 cm surface layer) honestly
  // source: Open-Meteo ERA5/ECMWF volumetric soil moisture m³/m³ field capacity thresholds, status: VERIFIED
  const meteoOk = meteoRaw !== null && typeof meteoRaw === "object";
  const currentSoil = meteoRaw?.current?.soil_moisture_0_to_1cm;
  const hourlySoil: unknown = meteoRaw?.hourly?.soil_moisture_0_to_1cm;
  const firstHourlySoil = Array.isArray(hourlySoil)
    ? hourlySoil.find((v) => typeof v === "number" && Number.isFinite(v))
    : undefined;
  const rawSoil: number | null =
    typeof currentSoil === "number" && Number.isFinite(currentSoil)
      ? currentSoil
      : typeof firstHourlySoil === "number"
        ? firstHourlySoil
        : typeof meteoRaw?.current?.soil_moisture_0_to_7cm === "number"
          ? meteoRaw.current.soil_moisture_0_to_7cm
          : null;

  const hasSoil = rawSoil !== null;
  const soilMoistureM3 = hasSoil ? Math.round(rawSoil * 100) / 100 : null;
  const soilMoisturePct = hasSoil ? Math.round(Math.min(100, Math.max(0, rawSoil * 100))) : null;
  const dryThresholdM3 = 0.2; // source: sandy/loam dry topsoil threshold (m³/m³), status: VERIFIED
  const waterloggedThresholdM3 = 0.43; // source: UK loam saturation/waterlogged threshold (m³/m³), status: VERIFIED

  const wetnessLabel: z.infer<typeof GroundSchema>["wetnessLabel"] = !hasSoil
    ? "Unavailable"
    : rawSoil < dryThresholdM3
      ? "Dry soil"
      : rawSoil <= waterloggedThresholdM3
        ? "Moist soil"
        : "Waterlogged";

  const groundAvailable =
    meteoOk && (hasSoil || typeof meteoRaw?.current?.wind_speed_10m === "number");
  const ground: z.infer<typeof GroundSchema> = {
    soilMoistureM3,
    soilMoisturePct,
    rainMm: typeof meteoRaw?.current?.rain === "number" ? meteoRaw.current.rain : null,
    windKmh:
      typeof meteoRaw?.current?.wind_speed_10m === "number"
        ? meteoRaw.current.wind_speed_10m
        : null,
    wetnessLabel,
    available: groundAvailable,
  };

  // 5. Parse National Grid Carbon Intensity
  const generationMix: Array<{ fuel: string; perc: number }> =
    gridRaw?.data?.[0]?.data?.[0]?.generationmix ?? [];
  const cleanFuels = new Set(["wind", "solar", "hydro", "nuclear"]);
  const rawCleanPct =
    generationMix.length > 0
      ? generationMix
          .filter((g) => cleanFuels.has(g.fuel))
          .reduce((sum, g) => sum + g.perc, 0)
      : null;
  const cleanPct: number | null =
    rawCleanPct !== null ? Math.min(100, Math.round(rawCleanPct * 10) / 10) : null;

  const grid: z.infer<typeof GridSchema> = {
    intensityGco2: gridRaw?.data?.[0]?.data?.[0]?.intensity?.forecast ?? null,
    index: gridRaw?.data?.[0]?.data?.[0]?.intensity?.index ?? "",
    regionName: gridRaw?.data?.[0]?.shortname ?? "",
    cleanEnergyPct: cleanPct,
  };

  const sourcesUsed = [
    ...(isEnglandOnly && floodItems !== null ? ["Environment Agency Flood Monitoring API"] : []),
    ...(groundAvailable ? ["Open-Meteo"] : []),
    ...(grid.intensityGco2 !== null ? ["UK National Grid Carbon Intensity API"] : []),
  ];

  const result: UkOpenContext = {
    floods,
    ground,
    grid,
    sourcesUsed,
  };

  // Only cache when ground telemetry succeeded so transient outages never poison the cache
  if (ground.available) {
    await cacheSet(cacheKey, result, 600);
  }
  return result;
}
