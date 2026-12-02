import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { buildRadarData } from "@/lib/radar-service";

const QuerySchema = z.object({
  postcode: z.string().trim().min(2).max(16).default("L15 3JA"),
  indoorTempC: z.coerce.number().min(10).max(26).default(19),
  indoorRhPct: z.coerce.number().min(30).max(90).default(62),
});

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const parsed = QuerySchema.safeParse({
    postcode: sp.get("postcode") ?? "L15 3JA",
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
