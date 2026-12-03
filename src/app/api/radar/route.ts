import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, createRequestId, rateLimitResponse } from "@/lib/api-guard";
import { buildRadarData } from "@/lib/radar-service";

const QuerySchema = z.object({
  postcode: z.string().trim().min(2).max(16),
  indoorTempC: z.coerce.number().min(10).max(26).default(19),
  indoorRhPct: z.coerce.number().min(30).max(90).default(62),
});

export async function GET(req: NextRequest) {
  const requestId = createRequestId();
  const limit = checkRateLimit(req, "radar", 60, 60_000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec, requestId);
  }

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
      { error: "Invalid radar query parameters.", code: "BAD_QUERY" },
      { status: 400, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }

  try {
    const payload = await buildRadarData(parsed.data);
    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
        "X-Request-Id": requestId,
      },
    });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "";
    const lower = rawMsg.toLowerCase();
    if (lower.includes("valid uk postcode")) {
      return NextResponse.json(
        { error: rawMsg, code: "INVALID_POSTCODE" },
        { status: 400, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
      );
    }
    if (lower.includes("not found")) {
      return NextResponse.json(
        { error: rawMsg, code: "NOT_FOUND" },
        { status: 404, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
      );
    }
    return NextResponse.json(
      { error: "Unable to load radar telemetry right now.", code: "INTERNAL_ERROR" },
      { status: 500, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }
}
