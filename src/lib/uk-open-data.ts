// src/lib/uk-open-data.ts
// UK open-data context: EA flood monitoring (England only), Open-Meteo volumetric soil moisture/rain/wind,
// Open-Meteo live outdoor air quality (PM2.5/NO2/EAQI), and National Grid Carbon Intensity.
// Never fabricates "0 Alerts", "0% Dry", or "0 PM2.5" on API timeout.

import { z } from "zod";
import { cacheGet, cacheSet } from "@/lib/cache";
import { singleFlight } from "@/lib/single-flight";

const FloodsSchema = z.object({
  availableInRegion: z.boolean(),
  liveReachable: z.boolean(),
  activeCount: z.number().nullable(),
  severityLabel: z.string(),
  areas: z.array(z.string()),
  stationsCount: z.number(),
  nearestStationName: z.string().nullable().optional(),
  rivers: z.array(z.string()),
  note: z.string(),
  // Last-good fallback: when the live EA feed fails but a previous good
  // reading exists, it is served labelled stale with its fetch time, never
  // presented as a live zero.
  lastUpdated: z.string().optional(),
  stale: z.boolean().optional(),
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

const AirQualitySchema = z.object({
  available: z.boolean(),
  europeanAqi: z.number().nullable(),
  pm25UgM3: z.number().nullable(),
  pm10UgM3: z.number().nullable(),
  no2UgM3: z.number().nullable(),
  band: z.enum(["Good", "Fair", "Moderate", "Poor", "Very Poor", "Unavailable"]),
  windowAdvice: z.string(),
});

export const UkOpenContextSchema = z.object({
  floods: FloodsSchema,
  ground: GroundSchema,
  grid: GridSchema,
  airQuality: AirQualitySchema,
  sourcesUsed: z.array(z.string()),
});

export type UkOpenContext = z.infer<typeof UkOpenContextSchema>;

// Flood helpers live in flood-labels.ts (pure, no I/O) so client components
// can use them without pulling the server cache into the browser bundle.
// Re-exported here so existing imports keep working.
export { haversineKm, describeFloods, formatLastUpdatedHHMM } from "./flood-labels";
import { haversineKm, formatLastUpdatedHHMM } from "./flood-labels";

// source: EEA European Air Quality Index (EAQI) standard bands, status: VERIFIED
function classifyEaqi(eaqi: number | null): z.infer<typeof AirQualitySchema>["band"] {
  if (eaqi === null || !Number.isFinite(eaqi)) return "Unavailable";
  if (eaqi <= 20) return "Good";
  if (eaqi <= 40) return "Fair";
  if (eaqi <= 60) return "Moderate";
  if (eaqi <= 80) return "Poor";
  return "Very Poor";
}

// source: WHO Global Air Quality Guidelines (2021) 24-hour guideline values (PM2.5: 15 ug/m3, NO2: 25 ug/m3), status: VERIFIED
const WHO_PM25_24H_UGM3 = 15;
const WHO_NO2_24H_UGM3 = 25;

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

  // Cache key scopes by postcode + region (TTL 600s) and ignores minor lat/lng jitter
  const cacheKey = `uk-ctx-v4:${params.postcode.replace(/\s+/g, "").toUpperCase()}:${isEnglandOnly ? "eng" : (params.country ?? "ext").toLowerCase()}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return cached as UkOpenContext;

  return singleFlight(cacheKey, async () => {
    const cachedAgain = await cacheGet(cacheKey);
    if (cachedAgain) return cachedAgain as UkOpenContext;

    const [floodRaw, stationRaw, meteoRaw, gridRaw, aqRaw] = await Promise.all([
    isEnglandOnly
      ? fetch(
          `https://environment.data.gov.uk/flood-monitoring/id/floods?lat=${params.lat}&long=${params.lng}&dist=15`,
          { signal: AbortSignal.timeout(3000) },
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      : Promise.resolve(null),

    // EA Stations (England only, 25 km radius so Mersey/estuary gauges are captured)
    // Short cap: stations only feed the count and nearest name; a slow EA
    // must not hold the whole context past ~3s.
    isEnglandOnly
      ? fetch(
          `https://environment.data.gov.uk/flood-monitoring/id/stations?lat=${params.lat}&long=${params.lng}&dist=25&_limit=10`,
          { signal: AbortSignal.timeout(2000) },
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      : Promise.resolve(null),

    // Open-Meteo volumetric soil wetness (m3/m3), rain, wind (with hourly fallback if current omitted)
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

    // Open-Meteo live outdoor air quality (PM2.5, PM10, NO2, EAQI across all 4 UK nations)
    fetch(
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${params.lat}&longitude=${params.lng}&current=european_aqi,pm2_5,pm10,nitrogen_dioxide`,
      { signal: AbortSignal.timeout(3000) },
    )
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
  ]);

  // 1. Parse floods honestly (never report 0 alerts when EA request failed)
  const floodItems: Array<{ severity?: string; floodAreaID?: string; floodArea?: { riverOrSea?: string } }> | null =
    Array.isArray(floodRaw?.items) ? floodRaw.items : null;
  const stationItems: Array<{ label?: string; lat?: number; long?: number }> | null =
    Array.isArray(stationRaw?.items) ? stationRaw.items : null;
  // Nearest EA gauge by haversine distance from the postcode, not first
  // label in list order. Falls back to the first label only when no station
  // carries coordinates.
  const labelledStations = (stationItems ?? []).filter(
    (s) => typeof s?.label === "string" && s.label.trim().length > 0,
  );
  const stationsWithCoords = labelledStations.filter(
    (s) => typeof s.lat === "number" && typeof s.long === "number",
  );
  const nearestStationName =
    stationsWithCoords.length > 0
      ? stationsWithCoords
          .map((s) => ({
            label: s.label as string,
            distKm: haversineKm(params.lat, params.lng, s.lat as number, s.long as number),
          }))
          .sort((a, b) => a.distKm - b.distKm)[0].label
      : (labelledStations[0]?.label ?? null);

  const countryLabel = params.country ?? (params.isEnglandOrWales ? "England" : "Scotland/NI");
  const lowerCountry = countryLabel.trim().toLowerCase();
  const isWales = lowerCountry === "wales";
  const isScotland = lowerCountry === "scotland";
  const isNi = lowerCountry === "northern ireland";
  const floods: z.infer<typeof FloodsSchema> = isEnglandOnly
    ? floodItems !== null
      ? {
          availableInRegion: true,
          liveReachable: true,
          activeCount: floodItems.length,
          severityLabel: floodItems[0]?.severity ?? "None",
          areas: floodItems.map((f) => f.floodAreaID ?? "").filter(Boolean),
          stationsCount: stationItems?.length ?? 0,
          nearestStationName,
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
          nearestStationName,
          rivers: [],
          note: "Environment Agency flood API did not respond in time; zero alerts not assumed.",
        }
    : {
        availableInRegion: false,
        liveReachable: false,
        activeCount: null,
        severityLabel: isWales
          ? "NRW Wales"
          : isScotland
            ? "SEPA Scotland"
            : isNi
              ? "NI Direct"
              : "Regional",
        areas: [],
        stationsCount: 0,
        nearestStationName: null,
        rivers: [],
        note: isWales
          ? "Flood warnings in Wales are published by Natural Resources Wales (naturalresources.wales)."
          : isScotland
            ? "Flood warnings in Scotland are published by SEPA (floodline.sepa.org.uk)."
            : isNi
              ? "Flood warnings in Northern Ireland are published via NI Direct (nidirect.gov.uk/flooding)."
              : "Environment Agency flood sensors cover England rivers; Scotland/NI alerts are published via SEPA / NI Direct.",
      };

  // Last-good flood cache (England only): store each live EA reading for
  // 24h; when the live feed fails, serve the last good reading labelled
  // stale with its fetch time. Never present a cached zero as a live zero,
  // and never claim the live source when serving stale data.
  const lastGoodKey = `uk-ctx-floods-lastgood-v1:${params.postcode.replace(/\s+/g, "").toUpperCase()}`;
  let floodsOut = floods;
  if (isEnglandOnly) {
    if (floodItems !== null) {
      await cacheSet(lastGoodKey, { floods, fetchedAt: new Date().toISOString() }, 86400);
    } else {
      const lastGood = await cacheGet<{ floods: typeof floods; fetchedAt: string }>(lastGoodKey);
      if (lastGood?.floods && typeof lastGood.fetchedAt === "string") {
        const when = formatLastUpdatedHHMM(lastGood.fetchedAt);
        floodsOut = {
          ...lastGood.floods,
          liveReachable: false,
          stale: true,
          lastUpdated: lastGood.fetchedAt,
          note: `Last updated ${when} from the Environment Agency; live feed unreachable, showing the last good reading, not a live zero.`,
        };
      }
    }
  }

  // 2. Parse volumetric soil moisture (m3/m3, 0-1 cm surface layer) honestly
  // source: Open-Meteo ERA5/ECMWF volumetric soil moisture m3/m3 field capacity thresholds, status: VERIFIED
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
  const dryThresholdM3 = 0.2; // source: sandy/loam dry topsoil threshold (m3/m3), status: VERIFIED
  const waterloggedThresholdM3 = 0.43; // source: UK loam saturation/waterlogged threshold (m3/m3), status: VERIFIED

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

  // 3. Parse National Grid Carbon Intensity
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
    index: gridRaw?.data?.[0]?.data?.[0]?.intensity?.index ?? (isNi ? "GB grid only" : ""),
    regionName: gridRaw?.data?.[0]?.shortname ?? (isNi ? "Northern Ireland (SONI/SEM)" : ""),
    cleanEnergyPct: cleanPct,
  };

  // 4. Parse live outdoor air quality honestly (never fabricate 0 on failure)
  const rawEaqi = aqRaw?.current?.european_aqi;
  const rawPm25 = aqRaw?.current?.pm2_5;
  const rawPm10 = aqRaw?.current?.pm10;
  const rawNo2 = aqRaw?.current?.nitrogen_dioxide;
  const europeanAqi = typeof rawEaqi === "number" && Number.isFinite(rawEaqi) ? Math.round(rawEaqi) : null;
  const pm25UgM3 = typeof rawPm25 === "number" && Number.isFinite(rawPm25) ? Math.round(rawPm25 * 10) / 10 : null;
  const pm10UgM3 = typeof rawPm10 === "number" && Number.isFinite(rawPm10) ? Math.round(rawPm10 * 10) / 10 : null;
  const no2UgM3 = typeof rawNo2 === "number" && Number.isFinite(rawNo2) ? Math.round(rawNo2 * 10) / 10 : null;
  const aqAvailable = europeanAqi !== null || pm25UgM3 !== null || no2UgM3 !== null;
  const aqBand = aqAvailable ? classifyEaqi(europeanAqi) : "Unavailable";

  const elevatedNo2 = no2UgM3 !== null && no2UgM3 > WHO_NO2_24H_UGM3;
  const elevatedPm25 = pm25UgM3 !== null && pm25UgM3 > WHO_PM25_24H_UGM3;
  const windowAdvice = !aqAvailable
    ? "Outdoor air quality feed unavailable; check DEFRA UK-AIR before relying on street-side windows."
    : elevatedNo2 || elevatedPm25
      ? `Outdoor pollution exceeds WHO 24h guideline (${elevatedNo2 ? `NO2 ${no2UgM3} ug/m3` : ""}${elevatedNo2 && elevatedPm25 ? ", " : ""}${elevatedPm25 ? `PM2.5 ${pm25UgM3} ug/m3` : ""}). Opening street-facing windows brings traffic air and cold moisture inside; filtered PIV or continuous extraction is preferred.`
      : `Outdoor air quality is ${aqBand} (PM2.5 ${pm25UgM3 ?? "n/a"} ug/m3, NO2 ${no2UgM3 ?? "n/a"} ug/m3). Short purge ventilation works when outdoor air is drier than indoors, but cold solid walls still need insulation or extraction.`;

  const airQuality: z.infer<typeof AirQualitySchema> = {
    available: aqAvailable,
    europeanAqi,
    pm25UgM3,
    pm10UgM3,
    no2UgM3,
    band: aqBand,
    windowAdvice,
  };

  const sourcesUsed = [
    ...(isEnglandOnly && floodItems !== null ? ["Environment Agency Flood Monitoring API"] : []),
    ...(groundAvailable ? ["Open-Meteo"] : []),
    ...(aqAvailable ? ["Open-Meteo Air Quality API"] : []),
    ...(grid.intensityGco2 !== null ? ["UK National Grid Carbon Intensity API"] : []),
  ];

  const result: UkOpenContext = {
    floods: floodsOut,
    ground,
    grid,
    airQuality,
    sourcesUsed,
  };

  // Only cache when ground telemetry succeeded so transient outages never poison the cache
  if (ground.available) {
    await cacheSet(cacheKey, result, 600);
  }
  return result;
  });
}
