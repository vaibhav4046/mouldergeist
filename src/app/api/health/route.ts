// src/app/api/health/route.ts
import { NextResponse } from "next/server";
import { getCacheStatus } from "@/lib/cache";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "mouldergeist",
    cache: getCacheStatus(),
    features: {
      threeD: true,
      voiceAssistant: Boolean(process.env.GROQ_API_KEY),
      tts: Boolean(process.env.ELEVENLABS_API_KEY),
      liveEpc: Boolean(process.env.EPC_API_KEY),
    },
    timestamp: new Date().toISOString(),
  });
}
