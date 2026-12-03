// src/app/api/health/route.ts
import { NextResponse } from "next/server";
import { createRequestId } from "@/lib/api-guard";
import { getCacheStatus } from "@/lib/cache";
import { getUsageTotals } from "@/lib/usage";

const startedAt = Date.now();

export async function GET() {
  const requestId = createRequestId();
  // Fast path: process state only, no upstream calls. The usage summary is
  // a pure in-memory read; full totals live on GET /api/usage.
  const usage = getUsageTotals();
  return NextResponse.json(
    {
      status: "ok",
      service: "mouldergeist",
      uptimeSec: Math.round((Date.now() - startedAt) / 1000),
      cache: getCacheStatus(),
      usage: {
        groqCalls: usage.groqCalls,
        ttsCalls: usage.ttsCalls,
        whisperCalls: usage.whisperCalls,
        estimatedUsdTotal: usage.estimatedUsdTotal,
        url: "/api/usage",
      },
      features: {
        threeD: true,
        voiceAssistant: Boolean(process.env.GROQ_API_KEY),
        tts: Boolean(process.env.ELEVENLABS_API_KEY),
        liveEpc: Boolean(process.env.EPC_API_KEY),
      },
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "no-store",
        "X-Request-Id": requestId,
      },
    },
  );
}
