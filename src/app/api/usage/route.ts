// GET /api/usage: live cost accounting for the paid AI calls (Groq +
// ElevenLabs). No keys, prompts, transcripts, or audio are returned.
// Totals live in process memory and reset on server restart.
import { NextResponse } from "next/server";
import {
  ELEVENLABS_USD_PER_1K_CHARS,
  GROQ_INPUT_USD_PER_M_TOKEN,
  GROQ_OUTPUT_USD_PER_M_TOKEN,
  TTS_DAILY_CAP_CHARS_PER_KEY,
  getUsageTotals,
} from "@/lib/usage";

export async function GET() {
  return NextResponse.json(
    {
      ...getUsageTotals(),
      rates: {
        groqModel: "qwen/qwen3.8-27b",
        groqInputUsdPerMTokens: GROQ_INPUT_USD_PER_M_TOKEN,
        groqOutputUsdPerMTokens: GROQ_OUTPUT_USD_PER_M_TOKEN,
        elevenLabsModel: "eleven_flash_v2_5",
        elevenLabsUsdPer1kChars: ELEVENLABS_USD_PER_1K_CHARS,
        ttsDailyCapCharsPerKey: TTS_DAILY_CAP_CHARS_PER_KEY,
        ratesSource: "Groq model docs + elevenlabs.io/pricing/api, verified 3 Dec 2026",
      },
      modelLadder: [
        {
          call: "POST /api/voice/assistant",
          model: "qwen/qwen3.8-27b",
          settings: "max 180 tokens, temperature 0.65, JSON mode",
          why: "Short spoken replies with a machine-readable action; the smallest Groq model that follows JSON reliably at low latency.",
          costPer1000CallsExample:
            "About $0.72 per 1,000 calls at ~600 input + ~60 output tokens per call (worked example from the published rates, not a measured bill).",
        },
        {
          call: "POST /api/autoresearch (per candidate iteration)",
          model: "qwen/qwen3.8-27b",
          settings: "max 220 tokens, temperature 0.2, JSON mode",
          why: "One deterministic proposal per eligible retrofit; low temperature keeps the KEEP/DISCARD choice stable.",
          costPer1000CallsExample:
            "About the same per-call cost as the voice assistant; a full Fix-It plan runs a handful of iterations, not one call per measure.",
        },
        {
          call: "POST /api/voice/transcribe",
          model: "whisper-large-v3-turbo",
          settings: "8 MB upload ceiling, 10 s timeout",
          why: "Speech-to-text for the voice dock; the deterministic text fallback answers when it is down.",
          costPer1000CallsExample:
            "Counted by calls only; no cost estimated, the Groq Whisper per-hour rate was not verified for this ledger.",
        },
        {
          call: "POST /api/briefing/audio",
          model: "eleven_flash_v2_5",
          settings: "cache-first by script hash, 10,000 characters a day per street",
          why: "Low-latency British voice for spoken briefings; Flash is half the price of the standard ElevenLabs models at the same API rate.",
          costPer1000CallsExample:
            "A 400-character briefing is about $0.016; 1,000 uncached briefings about $16, $0 when served from the audio cache.",
        },
      ],
      notes: [
        "Totals reset when the server restarts; they cover this instance only.",
        "Total build-time spend is not measurable retroactively and is not claimed here.",
      ],
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
