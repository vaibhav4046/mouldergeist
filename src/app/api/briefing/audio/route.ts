import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, createRequestId, rateLimitResponse } from "@/lib/api-guard";
import {
  checkAndRecordTts,
  recordTtsCacheHit,
  TTS_DAILY_CAP_CHARS_PER_KEY,
} from "@/lib/usage";

const RequestSchema = z.object({
  role: z.enum(["tenant", "landlord", "council"]).default("tenant"),
  propertySummary: z.string().min(1).max(280).default("Liverpool street"),
  hauntScore: z.number().min(0).max(100).default(50),
  vttIndex: z.number().min(0).max(6).default(2.0),
  awaabDeadlines: z
    .object({
      emergency24hIso: z.string().optional(),
      investigation10wdIso: z.string().optional(),
    })
    .optional(),
  autoresearchPlan: z.string().max(240).optional(),
  customScript: z.string().min(1).max(420).optional(),
});

const audioCache = new Map<string, Buffer>();

function shortDate(iso?: string): string {
  if (!iso) return "statutory review";
  return iso.slice(0, 10);
}

function buildRoleScript(data: z.infer<typeof RequestSchema>): string {
  const riskBand =
    data.hauntScore >= 70 ? "high" : data.hauntScore >= 35 ? "moderate" : "low";
  const vtt = data.vttIndex.toFixed(1);
  const score = Math.round(data.hauntScore);
  const plan = data.autoresearchPlan
    ? ` Top modelled step: ${data.autoresearchPlan}.`
    : "";

  if (data.role === "tenant") {
    return (
      `MoulderGeist risk brief for ${data.propertySummary}. ` +
      `Modelled mould risk is ${riskBand} with a Haunt Score of ${score} out of 100 and VTT index ${vtt}. ` +
      `Cold internal surfaces raise condensation risk; low indoor temperatures often reflect heating costs, never resident blame. ` +
      `For social housing under Awaab's Law Phase 2, investigation runs within 10 working days (by ${shortDate(data.awaabDeadlines?.investigation10wdIso)}).` +
      `${plan} This is a model, not an inspection.`
    );
  }

  if (data.role === "landlord") {
    return (
      `Compliance summary for ${data.propertySummary}. ` +
      `Estimated Haunt Score is ${score} out of 100, VTT index ${vtt} (${riskBand} risk). ` +
      `Under 2030 MEES, England and Wales rentals require EPC Band C by 1 October 2030 with a £10,000 cost cap, and qualifying spend from October 2025 counts. ` +
      `Category 1 hazards already carry council fines up to £7,000.` +
      `${plan} Model estimate only.`
    );
  }

  return (
    `Council triage note for ${data.propertySummary}. ` +
    `Hygrothermal model indicates ${riskBand} condensation risk (Haunt Score ${score}, VTT ${vtt}). ` +
    `Awaab's Law Phase 2 emergency target is 24 hours (${shortDate(data.awaabDeadlines?.emergency24hIso)}) and significant investigation is 10 working days (${shortDate(data.awaabDeadlines?.investigation10wdIso)}). ` +
    `Private Category 1 penalties reach £7,000.` +
    `${plan} Screening estimate only, not an HHSRS inspection.`
  );
}

export async function POST(req: NextRequest) {
  const requestId = createRequestId();
  const limit = checkRateLimit(req, "briefing-audio", 40, 60_000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec, requestId);
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = RequestSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid briefing parameters." }, { status: 400 });
  }

  const script = parsed.data.customScript
    ? parsed.data.customScript.trim()
    : buildRoleScript(parsed.data);
  const hash = crypto.createHash("sha256").update(script).digest("hex");

  const cached = audioCache.get(hash);
  if (cached) {
    recordTtsCacheHit();
    return new NextResponse(new Uint8Array(cached), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "X-MoulderGeist-Audio-Cache": "hit",
      },
    });
  }

  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({
      fallback: true,
      script,
      reason: "ELEVENLABS_API_KEY not configured",
    });
  }

  // Per-street daily TTS budget (cache-first routing means repeat briefings
  // cost nothing). Over the cap, serve the written script instead of audio.
  const tts = checkAndRecordTts({
    key: parsed.data.propertySummary,
    characters: script.length,
    model: "eleven_flash_v2_5",
  });
  if (!tts.allowed) {
    return NextResponse.json({
      fallback: true,
      script,
      reason: `TTS daily cap reached for this street (${TTS_DAILY_CAP_CHARS_PER_KEY.toLocaleString()} characters a day); the written script is served instead.`,
    });
  }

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
          text: script,
          model_id: "eleven_flash_v2_5",
          voice_settings: {
            stability: 0.4,
            similarity_boost: 0.82,
            style: 0.3,
            use_speaker_boost: true,
          },
        }),
        signal: AbortSignal.timeout(12000),
      },
    );

    if (!res.ok) {
      return NextResponse.json({
        fallback: true,
        script,
        reason: `ElevenLabs returned HTTP ${res.status}`,
      });
    }

    // Stream dynamic conversational replies immediately for lowest time-to-first-audio
    if (parsed.data.customScript && res.body) {
      return new NextResponse(res.body, {
        status: 200,
        headers: {
          "Content-Type": "audio/mpeg",
          "X-MoulderGeist-Audio-Cache": "stream",
        },
      });
    }

    const buf = Buffer.from(await res.arrayBuffer());
    if (audioCache.size > 64) {
      const oldest = audioCache.keys().next().value;
      if (oldest) audioCache.delete(oldest);
    }
    audioCache.set(hash, buf);

    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "X-MoulderGeist-Audio-Cache": "miss",
      },
    });
  } catch (err) {
    return NextResponse.json({
      fallback: true,
      script,
      reason: err instanceof Error ? err.message : "Audio synthesis unavailable",
    });
  }
}
