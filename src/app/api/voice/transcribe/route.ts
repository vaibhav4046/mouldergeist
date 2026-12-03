// src/app/api/voice/transcribe/route.ts
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { checkRateLimit, createRequestId, rateLimitResponse } from "@/lib/api-guard";
import { recordWhisperCall } from "@/lib/usage";

const MAX_AUDIO_BYTES = 8 * 1024 * 1024; // 8 MB upload ceiling

export async function POST(request: Request) {
  const requestId = createRequestId();
  const limit = checkRateLimit(request, "voice-transcribe", 30, 60_000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec, requestId);
  }

  const contentLen = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLen) && contentLen > MAX_AUDIO_BYTES + 65_536) {
    return NextResponse.json(
      { error: "Audio clip exceeds 8 MB ceiling.", code: "PAYLOAD_TOO_LARGE" },
      { status: 413, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }

  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "GROQ_API_KEY not configured for Whisper transcription", code: "UNCONFIGURED" },
      { status: 503, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart form data", code: "BAD_MULTIPART" },
      { status: 400, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }

  const audio = formData.get("audio");
  if (!audio || !(audio instanceof Blob)) {
    return NextResponse.json(
      { error: "Missing audio field", code: "MISSING_AUDIO" },
      { status: 400, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }

  if (audio.size === 0 || audio.size > MAX_AUDIO_BYTES) {
    return NextResponse.json(
      { error: "Audio clip must be between 1 byte and 8 MB.", code: "INVALID_AUDIO_SIZE" },
      { status: 413, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }

  // Omit hardcoded "language" so Groq whisper-large-v3-turbo natively identifies
  // any spoken language (99+ languages: English, Hindi, Urdu, Welsh, Spanish, Arabic, etc.).
  const outForm = new FormData();
  outForm.append("file", audio, "audio.webm");
  outForm.append("model", "whisper-large-v3-turbo");
  outForm.append("response_format", "verbose_json");

  try {
    const groqRes = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: outForm,
      signal: AbortSignal.timeout(10_000),
    });

    if (!groqRes.ok) {
      return NextResponse.json(
        { error: `Transcription service returned HTTP ${groqRes.status}.`, code: "UPSTREAM_ERROR" },
        {
          status: groqRes.status >= 500 ? 502 : groqRes.status,
          headers: { "Cache-Control": "no-store", "X-Request-Id": requestId },
        },
      );
    }

    const json = (await groqRes.json()) as { text?: string; language?: string };
    recordWhisperCall("/api/voice/transcribe");
    return NextResponse.json(
      {
        text: (json.text ?? "").trim(),
        language: typeof json.language === "string" ? json.language : undefined,
      },
      { headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  } catch (err) {
    const isTimeout = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    return NextResponse.json(
      {
        error: isTimeout
          ? "Transcription timed out. Please try speaking again."
          : "Transcription service temporarily unreachable.",
        code: isTimeout ? "UPSTREAM_TIMEOUT" : "UPSTREAM_ERROR",
      },
      { status: isTimeout ? 504 : 502, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }
}
