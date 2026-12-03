import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkRateLimit,
  createRequestId,
  rateLimitResponse,
  readJsonWithLimit,
} from "@/lib/api-guard";
import {
  checkAndRecordTts,
  recordTtsCacheHit,
  TTS_DAILY_CAP_CHARS_PER_KEY,
} from "@/lib/usage";
import { classifyRiskBand } from "@/lib/vtt-engine";

const RequestSchema = z.object({
  role: z.enum(["tenant", "landlord", "council"]).default("tenant"),
  country: z.string().max(40).optional(),
  tenure: z.enum(["social", "private", "owner"]).optional(),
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

const MAX_AUDIO_CACHE = 96;
const audioCache = new Map<string, Buffer>();

function spokenDate(iso?: string): string {
  if (!iso || iso.length < 10) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
}

function buildRoleScript(data: z.infer<typeof RequestSchema>): string {
  const band = classifyRiskBand(data.hauntScore);
  const riskBand = band === "high" ? "high" : band === "watch" ? "moderate" : "low";
  const score = Math.round(data.hauntScore);
  const plan = data.autoresearchPlan
    ? ` Top modelled upgrade: ${data.autoresearchPlan}.`
    : "";

  const lowerCountry = (data.country ?? "").trim().toLowerCase();
  const hasAwaabDates = Boolean(data.awaabDeadlines?.investigation10wdIso);
  const isEngland = lowerCountry ? lowerCountry === "england" : hasAwaabDates;
  const invDate = spokenDate(data.awaabDeadlines?.investigation10wdIso);

  const nationStatutoryLine = isEngland
    ? data.tenure === "private"
      ? "For private rented homes in England, local councils can inspect under the Housing Act and issue Category 1 fines up to seven thousand pounds."
      : invDate
        ? `For England social housing under Awaab's Law Phase 2, investigation runs within ten working days, by ${invDate}.`
        : "For England social housing, Awaab's Law Phase 2 sets ten working days to investigate significant damp hazards."
    : lowerCountry === "wales"
      ? "In Wales, Awaab's Law does not apply; landlord fitness duties sit under the Renting Homes Wales Act 2016."
      : lowerCountry === "scotland"
        ? "In Scotland, homes are covered by the Scottish Repairing Standard rather than England's Awaab's Law."
        : lowerCountry === "northern ireland"
          ? "In Northern Ireland, tenancies sit under the Private Tenancies Act 2022 and local council Environmental Health."
          : "Check your UK nation's statutory repairing guidance.";

  if (data.role === "tenant") {
    return (
      `Archivist brief for ${data.propertySummary}. ` +
      `Modelled damp risk is ${riskBand} at ${score} out of 100. ` +
      `Cold external walls drive corner condensation; low room warmth often reflects heating costs, never resident blame. ` +
      `${nationStatutoryLine}${plan} This is a model, not an inspection.`
    );
  }

  if (data.role === "landlord") {
    const meesLine =
      isEngland || lowerCountry === "wales"
        ? "Under 2030 minimum energy rules, England and Wales rentals target EPC Band C with a ten thousand pound cost cap."
        : nationStatutoryLine;
    return (
      `Landlord summary for ${data.propertySummary}. ` +
      `Estimated damp risk is ${score} out of 100, ${riskBand} risk. ` +
      `${meesLine}${plan} Screening estimate only.`
    );
  }

  return (
    `Council triage note for ${data.propertySummary}. ` +
    `Hygrothermal model indicates ${riskBand} condensation risk at ${score} out of 100. ` +
    `${nationStatutoryLine}${plan} Screening estimate only, not a physical inspection.`
  );
}

export async function POST(req: NextRequest) {
  const requestId = createRequestId();
  const limit = checkRateLimit(req, "briefing-audio", 30, 60_000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec, requestId);
  }

  const rawBody = await readJsonWithLimit(req, 16_384);
  if (!rawBody.ok) {
    return NextResponse.json(
      { error: rawBody.error },
      { status: rawBody.status, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }

  const parsed = RequestSchema.safeParse(rawBody.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid briefing parameters." },
      { status: 400, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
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
        "Cache-Control": "no-store",
        "X-Request-Id": requestId,
        "X-MoulderGeist-Audio-Cache": "hit",
      },
    });
  }

  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        fallback: true,
        script,
        reason: "ELEVENLABS_API_KEY not configured",
      },
      { headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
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
            stability: 0.42,
            similarity_boost: 0.82,
            style: 0.35,
            use_speaker_boost: true,
          },
        }),
        signal: AbortSignal.timeout(12000),
      },
    );

    if (!res.ok) {
      return NextResponse.json(
        {
          fallback: true,
          script,
          reason: `ElevenLabs returned HTTP ${res.status}`,
        },
        { headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
      );
    }

    const buf = Buffer.from(await res.arrayBuffer());
    if (audioCache.size >= MAX_AUDIO_CACHE) {
      const oldest = audioCache.keys().next().value;
      if (oldest) audioCache.delete(oldest);
    }
    audioCache.set(hash, buf);

    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
        "X-Request-Id": requestId,
        "X-MoulderGeist-Audio-Cache": "miss",
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        fallback: true,
        script,
        reason: err instanceof Error ? err.message : "Audio synthesis unavailable",
      },
      { headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }
}
