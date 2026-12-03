import type { HourlyWeatherPoint, WeatherSnapshot } from "@/lib/types";

const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_WEATHER_CACHE = 500;
const weatherCache = new Map<string, { expiresAt: number; value: WeatherSnapshot }>();

function setWeatherCache(key: string, value: WeatherSnapshot): void {
  if (weatherCache.has(key)) {
    weatherCache.delete(key);
  } else if (weatherCache.size >= MAX_WEATHER_CACHE) {
    const oldest = weatherCache.keys().next().value;
    if (oldest !== undefined) weatherCache.delete(oldest);
  }
  weatherCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
}

function buildFallbackWeather(latitude: number, longitude: number): WeatherSnapshot {
  const now = new Date();
  const hourly: HourlyWeatherPoint[] = Array.from({ length: 72 }, (_, idx) => {
    const t = new Date(now.getTime() + idx * 3600_000).toISOString();
    const wave = Math.sin((idx / 24) * Math.PI * 2);
    const tempC = Number((6.2 + wave * 2.1).toFixed(1));
    const rhPct = Math.round(86 - wave * 6);
    const dewPointC = Number((tempC - (100 - rhPct) / 5).toFixed(1));
    return { time: t, tempC, rhPct, dewPointC, precipitationMm: 0.2 };
  });

  return {
    latitude,
    longitude,
    fetchedAt: now.toISOString(),
    current: {
      tempC: 6.2,
      rhPct: 86,
      dewPointC: 4.0,
      precipitationMm: 0.2,
      windSpeedKmh: 16.5,
      surfacePressureHpa: 1008,
    },
    hourly,
    dataSource: "cached-fallback",
  };
}

export async function fetchLiveWeather(
  latitude: number,
  longitude: number,
): Promise<WeatherSnapshot> {
  const cacheKey = `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
    `&current=temperature_2m,relative_humidity_2m,dew_point_2m,precipitation,wind_speed_10m,surface_pressure` +
    `&hourly=temperature_2m,relative_humidity_2m,dew_point_2m,precipitation` +
    `&forecast_days=3&timezone=Europe%2FLondon`;

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) {
      return buildFallbackWeather(latitude, longitude);
    }

    const json = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        dew_point_2m?: number;
        precipitation?: number;
        wind_speed_10m?: number;
        surface_pressure?: number;
      };
      hourly?: {
        time?: string[];
        temperature_2m?: number[];
        relative_humidity_2m?: number[];
        dew_point_2m?: number[];
        precipitation?: number[];
      };
    };

    const times = json.hourly?.time ?? [];
    const temps = json.hourly?.temperature_2m ?? [];
    const rhs = json.hourly?.relative_humidity_2m ?? [];
    const dews = json.hourly?.dew_point_2m ?? [];
    const precs = json.hourly?.precipitation ?? [];

    const hourly: HourlyWeatherPoint[] = times.slice(0, 72).map((time, i) => ({
      time,
      tempC: Number(temps[i] ?? 7),
      rhPct: Number(rhs[i] ?? 84),
      dewPointC: Number(dews[i] ?? 4.5),
      precipitationMm: Number(precs[i] ?? 0),
    }));

    const snapshot: WeatherSnapshot = {
      latitude,
      longitude,
      fetchedAt: new Date().toISOString(),
      current: {
        tempC: Number(json.current?.temperature_2m ?? hourly[0]?.tempC ?? 7),
        rhPct: Number(json.current?.relative_humidity_2m ?? hourly[0]?.rhPct ?? 84),
        dewPointC: Number(json.current?.dew_point_2m ?? hourly[0]?.dewPointC ?? 4.5),
        precipitationMm: Number(json.current?.precipitation ?? 0),
        windSpeedKmh: Number(json.current?.wind_speed_10m ?? 12),
        surfacePressureHpa: Number(json.current?.surface_pressure ?? 1012),
      },
      hourly,
      dataSource: "live-open-meteo",
    };

    setWeatherCache(cacheKey, snapshot);
    return snapshot;
  } catch {
    return buildFallbackWeather(latitude, longitude);
  }
}
