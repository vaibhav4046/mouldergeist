// src/lib/uk-open-data.ts
// UK open-data context: EA flood monitoring, Open-Meteo soil/rain/wind, National Grid carbon intensity.
// Zero side-effects on import; all network calls are inside fetchUkOpenContext.

import { z } from 'zod';
import { cacheGet, cacheSet } from '@/lib/cache';

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

const FloodsSchema = z.object({
  availableInRegion: z.boolean(),
  activeCount: z.number(),
  severityLabel: z.string(),
  areas: z.array(z.string()),
  stationsCount: z.number(),
  rivers: z.array(z.string()),
  note: z.string(),
});

const GroundSchema = z.object({
  // Nullable: when Open-Meteo cannot be reached (or returns no soil
  // moisture), the API must say so (null + available: false) instead of
  // silently reporting 0 mm / 0% / "Dry ground", which is wrong data.
  soilMoisturePct: z.number().nullable(),
  rainMm: z.number().nullable(),
  windKmh: z.number().nullable(),
  wetnessLabel: z.enum(["Dry ground", "Damp soil", "Soggy ground", "Unknown"]),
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

// ---------------------------------------------------------------------------
// Main function
// ---------------------------------------------------------------------------

export async function fetchUkOpenContext(params: {
  lat: number;
  lng: number;
  postcode: string;
  isEnglandOrWales: boolean;
}): Promise<UkOpenContext> {
  // 1. Cache check.
  // Cache key is versioned (v2): v1 entries could hold the old silent-zero
  // ground values (soil 0% / "Dry ground" on a failed or mis-parsed
  // Open-Meteo response), so they must not be served after this fix.
  const cacheKey = `uk-ctx:v2:${params.postcode.replace(/\s+/g, '').toUpperCase()}:${params.isEnglandOrWales ? 'ew' : 'ext'}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return cached as UkOpenContext;

  // 2. Parallel fetches — each failure is isolated with .catch(() => null)
  const [floodRaw, stationRaw, meteoRaw, gridRaw] = await Promise.all([
    // EA Floods (England & Wales only)
    params.isEnglandOrWales
      ? fetch(
          `https://environment.data.gov.uk/flood-monitoring/id/floods?lat=${params.lat}&long=${params.lng}&dist=15`,
          { signal: AbortSignal.timeout(3500) }
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      : Promise.resolve(null),

    // EA Stations (England & Wales only). dist=25 km: the previous 10 km
    // radius returned zero stations even around Liverpool, where gauges
    // exist further out along the Mersey. _limit raised to match.
    params.isEnglandOrWales
      ? fetch(
          `https://environment.data.gov.uk/flood-monitoring/id/stations?lat=${params.lat}&long=${params.lng}&dist=25&_limit=10`,
          { signal: AbortSignal.timeout(3500) }
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      : Promise.resolve(null),

    // Open-Meteo soil wetness, rain, wind. Request the hourly soil series
    // as well as current so a missing `current` field can fall back to the
    // latest hourly value instead of silently becoming 0.
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${params.lat}&longitude=${params.lng}&current=precipitation,rain,soil_moisture_0_to_1cm,wind_speed_10m&hourly=soil_moisture_0_to_1cm&forecast_days=1`,
      { signal: AbortSignal.timeout(3500) }
    )
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),

    // National Grid Carbon Intensity
    (async () => {
      const outcode = params.postcode.trim().split(/\s+/)[0].toUpperCase();
      return fetch(
        `https://api.carbonintensity.org.uk/regional/postcode/${encodeURIComponent(outcode)}`,
        { signal: AbortSignal.timeout(3500) }
      )
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
    })(),
  ]);

  // 3. Parse floods
  const floodItems: any[] | null = floodRaw?.items ?? null;
  const stationItems: any[] | null = stationRaw?.items ?? null;

  const floods: z.infer<typeof FloodsSchema> = params.isEnglandOrWales
    ? {
        availableInRegion: true,
        activeCount: floodItems?.length ?? 0,
        severityLabel: floodItems?.[0]?.severity ?? "None",
        areas: floodItems?.map((f: any) => f.floodAreaID).filter(Boolean) ?? [],
        stationsCount: stationItems?.length ?? 0,
        rivers: floodItems?.map((f: any) => f.floodArea?.riverOrSea).filter(Boolean) ?? [],
        note: "Live Environment Agency flood-monitoring data, England only — Welsh flood alerts are published by Natural Resources Wales.",
      }
    : {
        availableInRegion: false,
        activeCount: 0,
        severityLabel: "N/A",
        areas: [],
        stationsCount: 0,
        rivers: [],
        note: "Environment Agency flood sensors cover England rivers; Scotland/NI alerts are published regionally.",
      };

  // 4. Parse ground (Open-Meteo). Every field is read defensively and a
  // failed or empty response is surfaced as unavailable (nulls +
  // available: false), never as 0% soil / 0 mm rain / "Dry ground".
  // Soil moisture is a 0–1 volume fraction; the previous code applied
  // `?? 0` to a missing field, which is exactly how a live 38% reading
  // was once reported as 0% "Dry ground".
  const meteoData: any = meteoRaw;
  const meteoOk = meteoData !== null && typeof meteoData === "object";
  const currentSoil = meteoData?.current?.soil_moisture_0_to_1cm;
  const hourlySoil: unknown = meteoData?.hourly?.soil_moisture_0_to_1cm;
  const firstHourlySoil = Array.isArray(hourlySoil)
    ? hourlySoil.find((v) => typeof v === "number")
    : undefined;
  const rawSoil: number | null =
    typeof currentSoil === "number"
      ? currentSoil
      : typeof firstHourlySoil === "number"
        ? firstHourlySoil
        : typeof meteoData?.current?.soil_moisture_0_to_7cm === "number"
          ? meteoData.current.soil_moisture_0_to_7cm
          : null;
  const soilMoisturePct =
    rawSoil === null ? null : Math.round(Math.min(100, Math.max(0, rawSoil * 100)));
  const wetnessLabel: z.infer<typeof GroundSchema>['wetnessLabel'] =
    soilMoisturePct === null
      ? "Unknown"
      : soilMoisturePct < 20
        ? "Dry ground"
        : soilMoisturePct <= 35
          ? "Damp soil"
          : "Soggy ground";

  const groundAvailable =
    meteoOk && (rawSoil !== null || typeof meteoData?.current?.wind_speed_10m === "number");
  const ground: z.infer<typeof GroundSchema> = {
    soilMoisturePct,
    rainMm: typeof meteoData?.current?.rain === "number" ? meteoData.current.rain : null,
    windKmh:
      typeof meteoData?.current?.wind_speed_10m === "number"
        ? meteoData.current.wind_speed_10m
        : null,
    wetnessLabel,
    available: groundAvailable,
  };

  // 5. Parse grid (Carbon Intensity)
  const gridData: any = gridRaw;
  const generationMix: { fuel: string; perc: number }[] =
    gridData?.data?.[0]?.data?.[0]?.generationmix ?? [];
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
    intensityGco2: gridData?.data?.[0]?.data?.[0]?.intensity?.forecast ?? null,
    index: gridData?.data?.[0]?.data?.[0]?.intensity?.index ?? "",
    regionName: gridData?.data?.[0]?.shortname ?? "",
    cleanEnergyPct: cleanPct,
  };

  // 6. Build result
  const result: UkOpenContext = {
    floods,
    ground,
    grid,
    sourcesUsed: [
      ...(params.isEnglandOrWales ? ["Environment Agency Flood Monitoring API"] : []),
      "Open-Meteo",
      "UK National Grid Carbon Intensity API",
    ],
  };

  // 7. Cache and return. A result with unavailable ground data is NOT
  // cached: caching it would serve the same nulls for 10 minutes even
  // after Open-Meteo recovers, and a failed fetch must never poison the
  // cache the way the old silent-zero values did.
  if (ground.available) {
    await cacheSet(cacheKey, result, 600);
  }
  return result;
}
