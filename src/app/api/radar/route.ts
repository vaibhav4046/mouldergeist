import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { buildRadarData } from "@/lib/radar-service";

const QuerySchema = z.object({
  postcode: z.string().trim().min(2).max(16),
  indoorTempC: z.coerce.number().min(10).max(26).default(19),
  indoorRhPct: z.coerce.number().min(30).max(90).default(62),
});

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  // A missing postcode is a client error, not a silent default: returning
  // the L15 3JA fallback for a bare /api/radar call hid broken callers.
  const rawPostcode = sp.get("postcode");
  if (!rawPostcode || !rawPostcode.trim()) {
    return NextResponse.json(
      { error: "Query parameter postcode is required, for example ?postcode=L15%203JA" },
      { status: 400 },
    );
  }
  const parsed = QuerySchema.safeParse({
    postcode: rawPostcode,
    indoorTempC: sp.get("indoorTempC") ?? 19,
    indoorRhPct: sp.get("indoorRhPct") ?? 62,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid radar query parameters." },
      { status: 400 },
    );
  }

  try {
    const payload = await buildRadarData(parsed.data);
    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load radar data.";
    const status = message.toLowerCase().includes("not found") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
