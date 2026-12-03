// src/app/api/health/route.ts
import { NextResponse } from "next/server";
import { createRequestId } from "@/lib/api-guard";
import { getCacheStatus } from "@/lib/cache";

const startedAt = Date.now();

export async function GET() {
  const requestId = createRequestId();
  const cache = getCacheStatus();
  const status = cache.backend === "redis" && !cache.connected ? "degraded" : "ok";

  return NextResponse.json(
    {
      status,
      service: "mouldergeist",
      uptimeSec: Math.round((Date.now() - startedAt) / 1000),
      cache,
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
