import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, createRequestId, rateLimitResponse } from "@/lib/api-guard";
import { runAutoresearchRatchet } from "@/lib/autoresearch";
import type { HourlyWeatherPoint } from "@/lib/types";

// ---------------------------------------------------------------------------
// Request schema
// ---------------------------------------------------------------------------

const HourlyWeatherPointSchema = z.object({
  time: z.string(),
  tempC: z.number(),
  rhPct: z.number(),
  dewPointC: z.number(),
  precipitationMm: z.number(),
}) satisfies z.ZodType<HourlyWeatherPoint>;

const BodySchema = z.object({
  wallDescription: z.string().min(1).max(200),
  roofDescription: z.string().max(200).optional(),
  windowDescription: z.string().max(200).optional(),
  currentWallUValue: z.number().min(0.1).max(5).optional(),
  epcScore: z.number().min(1).max(100),
  epcBand: z.string().min(1).max(1),
  indoorTempC: z.number().min(10).max(26),
  indoorRhPct: z.number().min(20).max(100),
  outdoorTempC: z.number().min(-20).max(45),
  outdoorRhPct: z.number().min(10).max(100),
  hourlyForecast: z.array(HourlyWeatherPointSchema).max(72).optional(),
  budgetCapGBP: z.number().min(0).max(100000).optional(),
  // EPC fabric evidence beyond the walls string (roofs, floors, windows),
  // used to skip measures the EPC already lists as present.
  fabricNotes: z.string().max(500).optional(),
  existingMeasureIds: z.array(z.string().max(64)).max(16).optional(),
});

// ---------------------------------------------------------------------------
// POST /api/autoresearch
// ---------------------------------------------------------------------------

export async function POST(req: NextRequest): Promise<NextResponse> {
  const requestId = createRequestId();
  const limit = checkRateLimit(req, "autoresearch", 20, 60_000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec, requestId);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request parameters.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const {
    wallDescription,
    roofDescription,
    windowDescription,
    currentWallUValue,
    epcScore,
    epcBand,
    indoorTempC,
    indoorRhPct,
    outdoorTempC,
    outdoorRhPct,
    hourlyForecast,
    budgetCapGBP,
    fabricNotes,
    existingMeasureIds,
  } = parsed.data;

  try {
    const result = await runAutoresearchRatchet({
      wallDescription,
      roofDescription,
      windowDescription,
      currentWallUValue,
      epcScore,
      epcBand,
      indoor: { indoorTempC, indoorRhPct },
      outdoorTempC,
      outdoorRhPct,
      hourlyForecast: hourlyForecast ?? [],
      budgetCapGBP,
      fabricNotes,
      existingMeasureIds,
    });

    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Autoresearch ratchet failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
