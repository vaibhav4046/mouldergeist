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
  soilMoisturePct: z.number(),
  rainMm: z.number(),
  windKmh: z.number(),
  wetnessLabel: z.enum(["Dry ground", "Damp soil", "Soggy ground"]),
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
  // 1. Cache check
  const cacheKey = `uk-ctx:${params.postcode.replace(/\s+/g, '').toUpperCase()}:${params.isEnglandOrWales ? 'ew' : 'ext'}`;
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
          .then((r) => r.json())
          .catch(() => null)
      : Promise.resolve(null),

    // EA Stations (England & Wales only)
    params.isEnglandOrWales
      ? fetch(
          `https://environment.data.gov.uk/flood-monitoring/id/stations?lat=${params.lat}&long=${params.lng}&dist=10&_limit=4`,
          { signal: AbortSignal.timeout(3500) }
        )
          .then((r) => r.json())
          .catch(() => null)
      : Promise.resolve(null),

    // Open-Meteo soil wetness, rain, wind
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${params.lat}&longitude=${params.lng}&current=precipitation,rain,soil_moisture_0_to_1cm,wind_speed_10m&forecast_days=1`,
      { signal: AbortSignal.timeout(3500) }
    )
      .then((r) => r.json())
      .catch(() => null),

    // National Grid Carbon Intensity
    (async () => {
      const outcode = params.postcode.trim().split(/\s+/)[0].toUpperCase();
      return fetch(
        `https://api.carbonintensity.org.uk/regional/postcode/${encodeURIComponent(outcode)}`,
        { signal: AbortSignal.timeout(3500) }
      )
        .then((r) => r.json())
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
        note: "Live Environment Agency flood-monitoring data, England only.",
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

  // 4. Parse ground (Open-Meteo)
  const meteoData: any = meteoRaw;
  const rawSoil: number = meteoData?.current?.soil_moisture_0_to_1cm ?? 0;
  const soilMoisturePct = Math.round(Math.min(100, rawSoil * 100));
  const wetnessLabel: z.infer<typeof GroundSchema>['wetnessLabel'] =
    soilMoisturePct < 20 ? "Dry ground" : soilMoisturePct <= 35 ? "Damp soil" : "Soggy ground";

  const ground: z.infer<typeof GroundSchema> = {
    soilMoisturePct,
    rainMm: meteoData?.current?.rain ?? 0,
    windKmh: meteoData?.current?.wind_speed_10m ?? 0,
    wetnessLabel,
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

  // 7. Cache and return
  await cacheSet(cacheKey, result, 600);
  return result;
}
