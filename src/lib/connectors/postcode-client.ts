import type { PostcodeInfo } from "@/lib/types";

interface CachedEntry {
  expiresAt: number;
  value: PostcodeInfo;
}

const CACHE_TTL_MS = 30 * 60 * 1000;
const postcodeCache = new Map<string, CachedEntry>();

export function normalizeUkPostcode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (cleaned.length >= 5) {
    return `${cleaned.slice(0, -3)} ${cleaned.slice(-3)}`;
  }
  return cleaned;
}

export async function lookupPostcode(rawQuery: string): Promise<PostcodeInfo> {
  const normalized = normalizeUkPostcode(rawQuery);
  if (!normalized) {
    throw new Error("Please enter a valid UK postcode.");
  }

  const cached = postcodeCache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const compact = normalized.replace(/\s+/g, "");
  const postcodeUrl = `https://api.postcodes.io/postcodes/${encodeURIComponent(compact)}`;
  const res = await fetch(postcodeUrl, { signal: AbortSignal.timeout(10000) });

  if (res.ok) {
    const json = (await res.json()) as {
      result?: {
        postcode?: string;
        latitude?: number;
        longitude?: number;
        country?: string;
        admin_district?: string;
        region?: string;
      };
    };
    const r = json.result;
    if (r && typeof r.latitude === "number" && typeof r.longitude === "number") {
      const country = r.country ?? "Unknown";
      const info: PostcodeInfo = {
        query: rawQuery.trim(),
        normalized: r.postcode ?? normalized,
        latitude: r.latitude,
        longitude: r.longitude,
        country,
        adminDistrict: r.admin_district ?? "Unknown",
        region: r.region ?? country,
        isEnglandOrWales: country === "England" || country === "Wales",
      };
      postcodeCache.set(normalized, { expiresAt: Date.now() + CACHE_TTL_MS, value: info });
      return info;
    }
  }

  // Fallback to outcode lookup (e.g., "L15", "LS6", "EH1")
  const outcode = normalized.split(" ")[0];
  const outRes = await fetch(
    `https://api.postcodes.io/outcodes/${encodeURIComponent(outcode)}`,
    { signal: AbortSignal.timeout(6000) },
  );
  if (outRes.ok) {
    const json = (await outRes.json()) as {
      result?: {
        outcode?: string;
        latitude?: number;
        longitude?: number;
        country?: string[];
        admin_district?: string[];
      };
    };
    const r = json.result;
    if (r && typeof r.latitude === "number" && typeof r.longitude === "number") {
      const country = Array.isArray(r.country) && r.country[0] ? r.country[0] : "Unknown";
      const info: PostcodeInfo = {
        query: rawQuery.trim(),
        normalized: r.outcode ?? outcode,
        latitude: r.latitude,
        longitude: r.longitude,
        country,
        adminDistrict:
          Array.isArray(r.admin_district) && r.admin_district[0]
            ? r.admin_district[0]
            : "Unknown",
        region: country,
        isEnglandOrWales: country === "England" || country === "Wales",
      };
      postcodeCache.set(normalized, { expiresAt: Date.now() + CACHE_TTL_MS, value: info });
      return info;
    }
  }

  throw new Error(`UK postcode "${rawQuery.trim()}" was not found.`);
}

interface NearbyCacheEntry {
  expiresAt: number;
  value: import("@/lib/types").PostcodeInfo[];
}
const nearbyCache = new Map<string, NearbyCacheEntry>();
const NEARBY_TTL_MS = 30 * 60 * 1000;

export async function lookupNearbyPostcodes(
  lat: number,
  lon: number,
  radiusMeters = 350,
  limit = 4,
): Promise<import("@/lib/types").PostcodeInfo[]> {
  const cacheKey = `${lat.toFixed(3)},${lon.toFixed(3)},${radiusMeters},${limit}`;
  const cached = nearbyCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }
  try {
    const url = `https://api.postcodes.io/postcodes?lon=${lon}&lat=${lat}&radius=${radiusMeters}&limit=${limit}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return [];
    const json = (await res.json()) as { result?: unknown[] | null };
    if (!Array.isArray(json.result) || json.result.length === 0) return [];
    const results: import("@/lib/types").PostcodeInfo[] = (
      json.result as Array<Record<string, unknown>>
    )
      .filter((item) => typeof item.postcode === "string")
      .map((item) => {
        const country = typeof item.country === "string" ? item.country : "Unknown";
        return {
          query: String(item.postcode),
          normalized: normalizeUkPostcode(String(item.postcode)),
          latitude: typeof item.latitude === "number" ? item.latitude : lat,
          longitude: typeof item.longitude === "number" ? item.longitude : lon,
          country,
          adminDistrict:
            typeof item.admin_district === "string" ? item.admin_district : "Unknown",
          adminWard: typeof item.admin_ward === "string" ? item.admin_ward : undefined,
          region: typeof item.region === "string" ? item.region : country,
          isEnglandOrWales: country === "England" || country === "Wales",
        };
      });
    nearbyCache.set(cacheKey, { expiresAt: Date.now() + NEARBY_TTL_MS, value: results });
    return results;
  } catch {
    return [];
  }
}
