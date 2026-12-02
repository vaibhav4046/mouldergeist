import { NextRequest, NextResponse } from "next/server";
import { fetchSingleCertificate } from "@/lib/connectors/epc-client";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ certificateNumber: string }> },
) {
  const { certificateNumber } = await context.params;
  if (!certificateNumber || certificateNumber.length > 64) {
    return NextResponse.json({ error: "Invalid certificate number." }, { status: 400 });
  }

  const cert = await fetchSingleCertificate(certificateNumber);
  if (!cert) {
    return NextResponse.json({ error: "Certificate not found." }, { status: 404 });
  }
  return NextResponse.json({ data: cert });
}
