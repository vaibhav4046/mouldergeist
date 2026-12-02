export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { fetchUkOpenContext } from "@/lib/uk-open-data";

const QuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  postcode: z.string().min(2).max(12),
  england: z.enum(["true", "false"]).default("true"),
  country: z.string().max(40).optional(),
});

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const parsed = QuerySchema.safeParse({
    lat: searchParams.get("lat"),
    lng: searchParams.get("lng"),
    postcode: searchParams.get("postcode"),
    england: searchParams.get("england") ?? "true",
    country: searchParams.get("country") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { lat, lng, postcode, england, country } = parsed.data;
  const context = await fetchUkOpenContext({
    lat,
    lng,
    postcode,
    isEnglandOrWales: england === "true",
    country,
  });
  return NextResponse.json({ context });
}
