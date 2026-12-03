import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, createRequestId, rateLimitResponse } from "@/lib/api-guard";
import { fetchSingleCertificate } from "@/lib/connectors/epc-client";

const CERT_RE = /^[A-Za-z0-9-]{4,64}$/;

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ certificateNumber: string }> },
) {
  const requestId = createRequestId();
  const limit = checkRateLimit(req, "epc-cert", 60, 60_000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec, requestId);
  }

  const { certificateNumber } = await context.params;
  const trimmed = certificateNumber?.trim() ?? "";
  if (!trimmed || !CERT_RE.test(trimmed)) {
    return NextResponse.json(
      { error: "Invalid certificate number.", code: "INVALID_CERT" },
      { status: 400, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }

  if (!process.env.EPC_API_KEY?.trim()) {
    return NextResponse.json(
      { error: "Live EPC certificate lookup is unconfigured.", code: "UPSTREAM_UNAVAILABLE" },
      { status: 503, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }

  const cert = await fetchSingleCertificate(trimmed);
  if (!cert) {
    return NextResponse.json(
      { error: "Certificate not found.", code: "NOT_FOUND" },
      { status: 404, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }
  return NextResponse.json(
    { data: cert },
    {
      headers: {
        "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600",
        "X-Request-Id": requestId,
      },
    },
  );
}
