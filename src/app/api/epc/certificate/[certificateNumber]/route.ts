import { NextRequest, NextResponse } from "next/server";
import { createRequestId } from "@/lib/api-guard";
import { fetchSingleCertificate } from "@/lib/connectors/epc-client";

const CERT_RE = /^[A-Za-z0-9-]{4,64}$/;

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ certificateNumber: string }> },
) {
  const requestId = createRequestId();
  const { certificateNumber } = await context.params;
  const trimmed = certificateNumber?.trim() ?? "";
  if (!trimmed || !CERT_RE.test(trimmed)) {
    return NextResponse.json(
      { error: "Invalid certificate number.", code: "INVALID_CERT" },
      { status: 400, headers: { "X-Request-Id": requestId } },
    );
  }

  const cert = await fetchSingleCertificate(trimmed);
  if (!cert) {
    return NextResponse.json(
      { error: "Certificate not found.", code: "NOT_FOUND" },
      { status: 404, headers: { "X-Request-Id": requestId } },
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
