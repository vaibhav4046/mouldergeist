// src/app/api/voice/assistant/route.ts
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, createRequestId, rateLimitResponse } from "@/lib/api-guard";
import { recordGroqCall } from "@/lib/usage";
import {
  VoiceActionSchema,
  parseDeterministicIntent,
  buildActionReply,
} from "@/lib/voice-intent";

const HistoryTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(400),
});

const LiveContextSchema = z.object({
  country: z.string().max(40).optional(),
  adminWard: z.string().max(80).optional(),
  imdDecile: z.number().min(1).max(10).optional(),
  imdScaleName: z.string().max(40).optional(),
  nhsHealthBoard: z.string().max(120).optional(),
  outdoorTempC: z.number().optional(),
  outdoorRhPct: z.number().optional(),
  no2UgM3: z.number().nullable().optional(),
  pm25UgM3: z.number().nullable().optional(),
  floodsLabel: z.string().max(60).optional(),
  cleanEnergyPct: z.number().nullable().optional(),
});

const RequestSchema = z.object({
  message: z.string().min(1).max(500),
  role: z.enum(["tenant", "landlord", "council"]),
  currentPostcode: z.string().max(16),
  indoorTempC: z.number().min(10).max(26),
  indoorRhPct: z.number().min(20).max(100),
  history: z.array(HistoryTurnSchema).max(12).optional(),
  interrupted: z.boolean().optional(),
  selectedProperty: z
    .object({
      label: z.string(),
      hauntScore: z.number(),
      epcBand: z.string(),
      walls: z.string(),
    })
    .optional(),
  liveContext: LiveContextSchema.optional(),
});

const GroqReplyEnvelopeSchema = z.object({
  reply: z.string().min(1),
  action: z.unknown().optional(),
});

const GROQ_SYSTEM_PROMPT = [
  "You are the Archivist, a calm, eloquent, empathetic British building scholar on MoulderGeist.",
  "Speak naturally like a thoughtful human on a live voice call: use natural contractions (it's, we're, let's, don't), warm plain English with zero jargon, and 1 to 2 crisp sentences (under 35 words total).",
  "Never use markdown, bullet lists, asterisks, emojis, em dashes, code ticks, or URLs because your reply is spoken aloud directly.",
  "Never blame residents for condensation or damp; frame numbers gently as building-physics estimates rather than physical inspections or legal certainty.",
  "Respect UK nation boundaries: Awaab's Law applies only to England social housing; Wales uses the Renting Homes (Wales) Act 2016 and Warm Homes Nest; Scotland uses the Scottish Repairing Standard and Home Energy Scotland.",
  "If the user interrupted you mid-sentence (interrupted=true), acknowledge smoothly ('Got it,', 'Of course,', 'Right,') and answer their new point straight away.",
  "Respond ONLY as valid JSON: {\"reply\": string, \"action\": object | null}.",
  "If no UI change is needed, set \"action\": null. Examples: {\"reply\":\"Cold solid brick cools quickly overnight, pulling indoor air moisture onto the corner.\",\"action\":null} or {\"reply\":\"Lowering indoor warmth to 14 degrees now.\",\"action\":{\"type\":\"set_temp\",\"tempC\":14}}.",
  "Allowed action objects: {\"type\":\"scan_postcode\",\"postcode\":\"M14 6PR\"}, {\"type\":\"set_temp\",\"tempC\":14}, {\"type\":\"set_rh\",\"rhPct\":70}, {\"type\":\"set_role\",\"role\":\"tenant|landlord|council\"}, {\"type\":\"open_tab\",\"tab\":\"physics|autoresearch|legal|triage\"}, {\"type\":\"run_fix_plan\"}, {\"type\":\"switch_view\",\"view\":\"three|geo\"}, {\"type\":\"roam_next_street\"}, {\"type\":\"start_tutorial\"}.",
].join(" ");

function sanitizeSpokenReply(raw: string): string {
  return raw
    .replace(/\u2014/g, ", ")
    .replace(/[*_`#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  const limit = checkRateLimit(request, "voice-assistant", 45, 60_000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec, requestId);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON", code: "BAD_JSON" },
      { status: 400, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten(), code: "VALIDATION_ERROR" },
      { status: 422, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }

  const {
    message,
    role,
    currentPostcode,
    indoorTempC,
    indoorRhPct,
    history,
    interrupted,
    selectedProperty,
    liveContext,
  } = parsed.data;

  const fallbackAction = parseDeterministicIntent(message);
  const apiKey = process.env.GROQ_API_KEY?.trim();

  if (apiKey) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7500);

      const envBits = [
        liveContext?.country ? `nation=${liveContext.country}` : "",
        liveContext?.adminWard ? `ward=${liveContext.adminWard}` : "",
        liveContext?.imdDecile ? `${liveContext.imdScaleName ?? "IMD"}=Decile ${liveContext.imdDecile}/10` : "",
        liveContext?.nhsHealthBoard ? `nhsBoard=${liveContext.nhsHealthBoard}` : "",
        typeof liveContext?.outdoorTempC === "number" ? `outdoorTemp=${liveContext.outdoorTempC.toFixed(1)}C` : "",
        typeof liveContext?.outdoorRhPct === "number" ? `outdoorRH=${Math.round(liveContext.outdoorRhPct)}%` : "",
        typeof liveContext?.no2UgM3 === "number" ? `outdoorNO2=${liveContext.no2UgM3}ug/m3` : "",
        typeof liveContext?.pm25UgM3 === "number" ? `outdoorPM25=${liveContext.pm25UgM3}ug/m3` : "",
        liveContext?.floodsLabel ? `floods=${liveContext.floodsLabel}` : "",
        typeof liveContext?.cleanEnergyPct === "number" ? `cleanGrid=${Math.round(liveContext.cleanEnergyPct)}%` : "",
      ].filter(Boolean);

      const contextSummary = `Live screen context: viewer=${role}, postcode=${currentPostcode}, indoorWarmth=${indoorTempC}C, indoorMoisture=${indoorRhPct}%RH${
        interrupted ? ", userJustInterruptedYou=true" : ""
      }${
        selectedProperty
          ? `, focusedHome=${selectedProperty.label} (EPC ${selectedProperty.epcBand}, DampRisk=${selectedProperty.hauntScore}/100, walls=${selectedProperty.walls})`
          : ""
      }${envBits.length > 0 ? `, ${envBits.join(", ")}` : ""}`;

      const priorMessages = (history ?? []).slice(-8).map((turn) => ({
        role: turn.role,
        content: turn.content,
      }));

      const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL ?? "qwen/qwen3.8-27b",
          reasoning_effort: "none",
          temperature: 0.65,
          max_tokens: 180,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: GROQ_SYSTEM_PROMPT },
            { role: "system", content: contextSummary },
            ...priorMessages,
            { role: "user", content: message },
          ],
        }),
      });
      clearTimeout(timeout);

      if (groqRes.ok) {
        const groqJson = (await groqRes.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        const usage = groqJson?.usage;
        if (usage) {
          recordGroqCall({
            route: "/api/voice/assistant",
            model: process.env.GROQ_MODEL ?? "qwen/qwen3.8-27b",
            promptTokens: typeof usage.prompt_tokens === "number" ? usage.prompt_tokens : 0,
            completionTokens:
              typeof usage.completion_tokens === "number" ? usage.completion_tokens : 0,
          });
        }
        const content = groqJson?.choices?.[0]?.message?.content;
        if (content) {
          const inner = GroqReplyEnvelopeSchema.safeParse(JSON.parse(content));
          if (inner.success) {
            const actionParsed = VoiceActionSchema.safeParse(inner.data.action);
            return NextResponse.json(
              {
                reply: sanitizeSpokenReply(inner.data.reply),
                action: actionParsed.success ? actionParsed.data : fallbackAction,
                reasoner: "groq",
              },
              { headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
            );
          }
        }
      }
    } catch {
      // fall through to deterministic fallback
    }
  }

  const baseReply = buildActionReply(fallbackAction);
  return NextResponse.json(
    {
      reply: interrupted
        ? `Got it, ${baseReply.charAt(0).toLowerCase()}${baseReply.slice(1)}`
        : baseReply,
      action: fallbackAction,
      reasoner: "fallback",
    },
    { headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
  );
}
