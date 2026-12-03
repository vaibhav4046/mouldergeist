import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, createRequestId, rateLimitResponse } from "@/lib/api-guard";
import {
  lookupNearbyPostcodes,
  normalizeUkPostcode,
} from "@/lib/connectors/postcode-client";
import { fetchEpcForPostcode } from "@/lib/connectors/epc-client";
import { fetchLiveWeather } from "@/lib/connectors/weather-client";
import { buildRadarProperty } from "@/lib/radar-builder";
import type { IndoorAssumptions, NearbyStreamResponse } from "@/lib/types";

const QuerySchema = z.object({
  lat: z.coerce.number().finite().min(49).max(61),
  lon: z.coerce.number().finite().min(-9).max(2),
  indoorTempC: z.coerce.number().min(10).max(26).default(19),
  indoorRhPct: z.coerce.number().min(30).max(90).default(62),
  limit: z.coerce.number().int().min(1).max(4).default(3),
  exclude: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const requestId = createRequestId();
  const limit = checkRateLimit(req, "radar-nearby", 45, 60_000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec, requestId);
  }

  const sp = req.nextUrl.searchParams;
  const parsed = QuerySchema.safeParse({
    lat: sp.get("lat"),
    lon: sp.get("lon"),
    indoorTempC: sp.get("indoorTempC") ?? 19,
    indoorRhPct: sp.get("indoorRhPct") ?? 62,
    limit: sp.get("limit") ?? 3,
    exclude: sp.get("exclude") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid nearby query parameters." },
      { status: 400, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }

  const { lat, lon, indoorTempC, indoorRhPct, limit: maxTargets, exclude } = parsed.data;
  const assumptions: IndoorAssumptions = { indoorTempC, indoorRhPct };

  const excludeSet = new Set(
    (exclude ?? "")
      .split(",")
      .map((s) => normalizeUkPostcode(s.trim()))
      .filter(Boolean),
  );

  const fetchedAt = new Date().toISOString();

  try {
    // Run nearby postcode discovery and live weather concurrently for faster street roaming
    const [nearby, weather] = await Promise.all([
      lookupNearbyPostcodes(lat, lon, 400, 6),
      fetchLiveWeather(lat, lon),
    ]);

    if (nearby.length === 0) {
      const payload: NearbyStreamResponse = {
        fetchedAt,
        activePostcode: null,
        discoveredPostcodes: [],
        properties: [],
        weather,
      };
      return NextResponse.json(payload, {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
          "X-Request-Id": requestId,
        },
      });
    }

    const activePostcode = nearby[0];
    const targetPostcodes = nearby
      .filter((p) => p.isEnglandOrWales && !excludeSet.has(p.normalized))
      .slice(0, maxTargets);

    if (targetPostcodes.length === 0) {
      const payload: NearbyStreamResponse = {
        fetchedAt,
        activePostcode,
        discoveredPostcodes: [],
        properties: [],
        weather,
      };
      return NextResponse.json(payload, {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
          "X-Request-Id": requestId,
        },
      });
    }

    const epcResults = await Promise.all(
      targetPostcodes.map((p) =>
        fetchEpcForPostcode(p.normalized, true, { maxEnriched: 2, timeoutMs: 2500 }),
      ),
    );

    const allProps = [];
    const seenCerts = new Set<string>();

    for (let pi = 0; pi < targetPostcodes.length; pi++) {
      const p = targetPostcodes[pi];
      const epcResult = epcResults[pi];
      for (let i = 0; i < epcResult.properties.length; i++) {
        const prop = epcResult.properties[i];
        if (seenCerts.has(prop.certificateNumber)) continue;
        seenCerts.add(prop.certificateNumber);
        allProps.push(buildRadarProperty(prop, p.latitude, p.longitude, i, assumptions, weather));
      }
    }

    const payload: NearbyStreamResponse = {
      fetchedAt,
      activePostcode,
      discoveredPostcodes: targetPostcodes.map((p) => p.normalized),
      properties: allProps,
      weather,
    };

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
        "X-Request-Id": requestId,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Nearby street lookup failed.", code: "INTERNAL_ERROR" },
      { status: 500, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }
}
