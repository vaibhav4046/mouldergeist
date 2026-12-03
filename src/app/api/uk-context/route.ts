export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, createRequestId, rateLimitResponse } from "@/lib/api-guard";
import { normalizeUkPostcode } from "@/lib/connectors/postcode-client";
import { fetchUkOpenContext } from "@/lib/uk-open-data";

const QuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  postcode: z.string().min(2).max(12),
  england: z.enum(["true", "false"]).default("true"),
  country: z.string().max(40).optional(),
});

// Full UK postcode or UK outcode (e.g. L15 3JA, L153JA, or L15)
const UK_POSTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;
const UK_OUTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?$/i;

const UK_LAT_MIN = 49;
const UK_LAT_MAX = 61;
const UK_LNG_MIN = -9;
const UK_LNG_MAX = 2;

export async function GET(req: NextRequest) {
  const requestId = createRequestId();
  const limit = checkRateLimit(req, "uk-context", 60, 60_000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec, requestId);
  }

  const { searchParams } = req.nextUrl;
  const rawLat = searchParams.get("lat");
  const rawLng = searchParams.get("lng");
  if (!rawLat?.trim() || !rawLng?.trim()) {
    return NextResponse.json(
      { error: "Query parameters lat and lng are required alongside postcode." },
      { status: 400, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }
  const parsed = QuerySchema.safeParse({
    lat: rawLat,
    lng: rawLng,
    postcode: searchParams.get("postcode"),
    england: searchParams.get("england") ?? "true",
    country: searchParams.get("country") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }
  const { lat, lng, postcode, england, country } = parsed.data;

  const trimmed = postcode.trim();
  const isFull = UK_POSTCODE_RE.test(trimmed);
  const isOutcode = !isFull && UK_OUTCODE_RE.test(trimmed);
  if (!isFull && !isOutcode) {
    return NextResponse.json(
      { error: `Postcode "${trimmed}" is not a valid UK postcode format.` },
      { status: 400, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }
  if (lat < UK_LAT_MIN || lat > UK_LAT_MAX || lng < UK_LNG_MIN || lng > UK_LNG_MAX) {
    return NextResponse.json(
      { error: `Coordinates (${lat}, ${lng}) are outside the United Kingdom.` },
      { status: 400, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }

  const normalizedPostcode = normalizeUkPostcode(trimmed);
  const compactPostcode = normalizedPostcode.replace(/\s+/g, "");

  // Always prefer authoritative postcodes.io country when reachable so callers cannot spoof nation boundaries.
  let resolvedCountry = country;
  try {
    const endpoint = isFull
      ? `https://api.postcodes.io/postcodes/${encodeURIComponent(compactPostcode)}`
      : `https://api.postcodes.io/outcodes/${encodeURIComponent(compactPostcode)}`;
    const lookup = await fetch(endpoint, { signal: AbortSignal.timeout(4000) });
    if (lookup.status === 404) {
      return NextResponse.json(
        { error: `Postcode "${trimmed}" was not found.` },
        { status: 400, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
      );
    }
    if (lookup.ok) {
      const json = (await lookup.json()) as {
        result?: { country?: string | string[]; latitude?: number; longitude?: number };
      };
      const c = json?.result?.country;
      if (typeof c === "string" && c.trim()) {
        resolvedCountry = c.trim();
      } else if (Array.isArray(c) && typeof c[0] === "string" && c[0].trim()) {
        resolvedCountry = c[0].trim();
      }
      // Coordinate pinning: supplied lat/lng far from the postcode's real
      // location are rejected, so a mismatched call can never poison the
      // postcode cache with another street's weather, flood and air data.
      const realLat = json?.result?.latitude;
      const realLng = json?.result?.longitude;
      if (typeof realLat === "number" && typeof realLng === "number") {
        const latOff = Math.abs(lat - realLat);
        const lngOff = Math.abs(lng - realLng);
        if (latOff > 0.05 || lngOff > 0.05) {
          return NextResponse.json(
            {
              error: `Coordinates (${lat}, ${lng}) do not match postcode "${postcode.trim()}" (expected near ${realLat}, ${realLng}).`,
            },
            { status: 400 },
          );
        }
      }
      }
  } catch {
    // Lookup unavailable - proceed with supplied coordinates.
  }

  const isEw = resolvedCountry
    ? resolvedCountry.toLowerCase() === "england" || resolvedCountry.toLowerCase() === "wales"
    : england === "true";

  const context = await fetchUkOpenContext({
    lat,
    lng,
    postcode: normalizedPostcode,
    isEnglandOrWales: isEw,
    country: resolvedCountry,
  });
  return NextResponse.json(
    { context },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        "X-Request-Id": requestId,
      },
    },
  );
}
