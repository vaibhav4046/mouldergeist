export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createRequestId } from "@/lib/api-guard";
import { fetchUkOpenContext } from "@/lib/uk-open-data";

const QuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  postcode: z.string().min(2).max(12),
  england: z.enum(["true", "false"]).default("true"),
  country: z.string().max(40).optional(),
});

// UK postcode shape (area + district + sector + unit). This checks the
// format only - a well-formed but non-existent postcode such as XX1 1XX is
// caught by the postcodes.io existence check below.
const UK_POSTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;

// Rough UK bounding box. Coordinates outside it (e.g. 0, 0 in the Atlantic)
// cannot belong to a UK postcode and are rejected rather than answered
// with null-filled ground/flood data.
const UK_LAT_MIN = 49;
const UK_LAT_MAX = 61;
const UK_LNG_MIN = -9;
const UK_LNG_MAX = 2;

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const rawLat = searchParams.get("lat");
  const rawLng = searchParams.get("lng");
  if (!rawLat?.trim() || !rawLng?.trim()) {
    return NextResponse.json(
      { error: "Query parameters lat and lng are required alongside postcode." },
      { status: 400 },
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
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { lat, lng, postcode, england, country } = parsed.data;

  const compactPostcode = postcode.trim().toUpperCase().replace(/\s+/g, '');
  if (!UK_POSTCODE_RE.test(postcode.trim())) {
    return NextResponse.json(
      { error: `Postcode "${postcode.trim()}" is not a valid UK postcode format.` },
      { status: 400 },
    );
  }
  if (lat < UK_LAT_MIN || lat > UK_LAT_MAX || lng < UK_LNG_MIN || lng > UK_LNG_MAX) {
    return NextResponse.json(
      { error: `Coordinates (${lat}, ${lng}) are outside the United Kingdom.` },
      { status: 400 },
    );
  }

  // Existence check: a well-formed but invented postcode (XX1 1XX) must
  // 400, not return 200 with null-filled ground/flood data. Fail open if
  // the lookup itself errors - a postcodes.io outage must not block real
  // postcodes.
  let resolvedCountry = country;
  try {
    const lookup = await fetch(
      `https://api.postcodes.io/postcodes/${encodeURIComponent(compactPostcode)}`,
      { signal: AbortSignal.timeout(4000) },
    );
    if (lookup.status === 404) {
      return NextResponse.json(
        { error: `Postcode "${postcode.trim()}" was not found.` },
        { status: 400 },
      );
    }
    if (lookup.ok) {
      const json = (await lookup.json()) as {
        result?: { country?: string; latitude?: number; longitude?: number };
      };
      if (json?.result?.country && !resolvedCountry) {
        resolvedCountry = json.result.country;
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
    // Lookup unavailable - proceed with the supplied coordinates.
  }

  const requestId = createRequestId();
  const context = await fetchUkOpenContext({
    lat,
    lng,
    postcode,
    isEnglandOrWales: england === "true",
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
