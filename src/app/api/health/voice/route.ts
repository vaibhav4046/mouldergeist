// GET /api/health/voice: voice dependency health.
// Without ?probe=1 it reports configuration only and makes no paid calls.
// With ?probe=1 it runs one tiny Groq completion and one short ElevenLabs
// synthesis and reports each dependency ok/down with latency. It never
// returns audio or keys. The probe calls are recorded in the usage ledger
// like any other paid call.
import { NextRequest, NextResponse } from "next/server";
import { checkAndRecordTts, recordGroqCall } from "@/lib/usage";

export const runtime = "nodejs";

const PROBE_TEXT = "MoulderGeist check.";

async function probeGroq(apiKey: string): Promise<{
  ok: boolean;
  latencyMs: number;
  error?: string;
}> {
  const started = Date.now();
  const model = process.env.GROQ_MODEL ?? "qwen/qwen3.8-27b";
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: "Reply with the single word: ok" }],
        max_tokens: 8,
        temperature: 0,
      }),
      signal: AbortSignal.timeout(7500),
    });
    if (!res.ok) {
      return { ok: false, latencyMs: Date.now() - started, error: `HTTP ${res.status}` };
    }
    const json = (await res.json()) as {
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    if (json?.usage) {
      recordGroqCall({
        route: "/api/health/voice",
        model,
        promptTokens: typeof json.usage.prompt_tokens === "number" ? json.usage.prompt_tokens : 0,
        completionTokens:
          typeof json.usage.completion_tokens === "number" ? json.usage.completion_tokens : 0,
      });
    }
    return { ok: true, latencyMs: Date.now() - started };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : "probe failed",
    };
  }
}

async function probeElevenLabs(apiKey: string): Promise<{
  ok: boolean;
  latencyMs: number;
  error?: string;
}> {
  const started = Date.now();
  const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || "JBFqnCBsd6RMkjVDRZzb";
  try {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream?optimize_streaming_latency=4&output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: PROBE_TEXT,
          model_id: "eleven_flash_v2_5",
          voice_settings: { stability: 0.4, similarity_boost: 0.82, style: 0.3 },
        }),
        signal: AbortSignal.timeout(12000),
      },
    );
    if (!res.ok) {
      return { ok: false, latencyMs: Date.now() - started, error: `HTTP ${res.status}` };
    }
    // Drain the audio without returning it.
    await res.arrayBuffer();
    const tts = checkAndRecordTts({
      key: "health-voice-probe",
      characters: PROBE_TEXT.length,
      model: "eleven_flash_v2_5",
    });
    if (!tts.allowed) {
      return { ok: false, latencyMs: Date.now() - started, error: "TTS daily cap reached" };
    }
    return { ok: true, latencyMs: Date.now() - started };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : "probe failed",
    };
  }
}

export async function GET(req: NextRequest) {
  const groqConfigured = Boolean(process.env.GROQ_API_KEY?.trim());
  const ttsConfigured = Boolean(process.env.ELEVENLABS_API_KEY?.trim());
  const probe = req.nextUrl.searchParams.get("probe") === "1";

  if (!probe) {
    return NextResponse.json(
      {
        status: "ok",
        voiceAssistantConfigured: groqConfigured,
        ttsConfigured,
        probe: "add ?probe=1 to run one tiny live Groq + ElevenLabs check",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const [groq, elevenlabs] = await Promise.all([
    groqConfigured
      ? probeGroq(process.env.GROQ_API_KEY as string)
      : Promise.resolve({
          ok: false,
          latencyMs: 0,
          error: "GROQ_API_KEY not configured",
        }),
    ttsConfigured
      ? probeElevenLabs(process.env.ELEVENLABS_API_KEY as string)
      : Promise.resolve({
          ok: false,
          latencyMs: 0,
          error: "ELEVENLABS_API_KEY not configured",
        }),
  ]);
  const ok = groq.ok && elevenlabs.ok;
  return NextResponse.json(
    { status: ok ? "ok" : "degraded", groq, elevenlabs },
    { headers: { "Cache-Control": "no-store" } },
  );
}
