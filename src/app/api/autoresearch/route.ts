import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkRateLimit,
  createRequestId,
  rateLimitResponse,
  readJsonWithLimit,
} from "@/lib/api-guard";
import { runAutoresearchRatchet } from "@/lib/autoresearch";
import type { HourlyWeatherPoint } from "@/lib/types";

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
  fabricNotes: z.string().max(500).optional(),
  existingMeasureIds: z.array(z.string().max(64)).max(16).optional(),
  outdoorAirQuality: z
    .object({
      no2UgM3: z.number().nullable().optional(),
      pm25UgM3: z.number().nullable().optional(),
      band: z.string().max(32).optional(),
    })
    .optional(),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  const requestId = createRequestId();
  const limit = checkRateLimit(req, "autoresearch", 20, 60_000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec, requestId);
  }

  const rawBody = await readJsonWithLimit(req, 65_536);
  if (!rawBody.ok) {
    return NextResponse.json(
      { error: rawBody.error, code: rawBody.status === 413 ? "PAYLOAD_TOO_LARGE" : "BAD_JSON" },
      { status: rawBody.status, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }

  const parsed = BodySchema.safeParse(rawBody.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request parameters.", issues: parsed.error.issues },
      { status: 400, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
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
    outdoorAirQuality,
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
      outdoorAirQuality,
    });

    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store", "X-Request-Id": requestId },
    });
  } catch {
    return NextResponse.json(
      { error: "Fix-It physics evaluation failed right now.", code: "INTERNAL_ERROR" },
      { status: 500, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }
}
