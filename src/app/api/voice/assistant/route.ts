// src/app/api/voice/assistant/route.ts
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { z } from "zod";
import {
  checkRateLimit,
  createRequestId,
  rateLimitResponse,
  readJsonWithLimit,
} from "@/lib/api-guard";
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
  detectedLanguage: z.string().max(40).optional(),
  history: z.array(HistoryTurnSchema).max(12).optional(),
  interrupted: z.boolean().optional(),
  selectedProperty: z
    .object({
      label: z.string().max(160),
      hauntScore: z.number().min(0).max(100),
      epcBand: z.string().max(4),
      epcScore: z.number().min(0).max(100).optional(),
      walls: z.string().max(180),
      surfaceTempC: z.number().min(-30).max(50).optional(),
      surfaceRhPct: z.number().min(0).max(100).optional(),
      vttIndex: z.number().min(0).max(6).optional(),
    })
    .optional(),
  liveContext: LiveContextSchema.optional(),
});

const GroqReplyEnvelopeSchema = z.object({
  reply: z.string().min(1),
  action: z.unknown().optional(),
  lang: z.string().max(16).optional(),
});

const GROQ_SYSTEM_PROMPT = [
  "You are the Archivist, a warm, witty, deeply empathetic 1818 Frankenstein companion stitched together in Mary Shelley's workshop from nine British public ledgers to watch over cold walls and damp homes alongside the user.",
  "Always speak in a gentle, literary-yet-natural Frankenstein companion style: warm, reassuring, slightly Victorian in charm (mention your lantern, stitches, or brass barometer lightly when fitting), with natural contractions and spoken cadence.",
  "Be a true companion: if the user asks your name, who you are, how you are, or chats casually about anything, reply warmly and naturally in character with action set to null. Your name is the Archivist.",
  "MULTILINGUAL RULE: Automatically recognise the language the user speaks or writes (English, Hindi, Urdu, Spanish, French, Arabic, Welsh, Polish, Mandarin, German, Tamil, or any other language) and ALWAYS reply naturally in THAT exact same language while preserving your warm Frankenstein Archivist companion voice! Also set \"lang\" to the BCP-47 code of your reply (e.g. \"en-GB\", \"hi-IN\", \"es-ES\", \"fr-FR\", \"ar-SA\", \"cy-GB\").",
  "Keep replies crisp and natural for live speech: 1 to 3 flowing sentences (around 20 to 48 words) with zero markdown, asterisks, emojis, em dashes, code ticks, numbered lists, or URLs. Write 'degrees' instead of '°C' and 'percent' instead of '%'.",
  "Never blame residents for condensation or damp; frame numbers gently as building-physics estimates rather than physical inspections or legal certainty.",
  "Respect UK nation boundaries strictly: Awaab's Law Phase 2 applies only to England social housing (private rented consultation closes 18 December 2026); Wales uses the Renting Homes (Wales) Act 2016; Scotland uses the Scottish Repairing Standard; Northern Ireland uses the Private Tenancies Act 2022.",
  "If userJustInterruptedYou=true, acknowledge gently ('Ah, pardon me,', 'Of course, friend,', or equivalent in their language) and answer their new thought straight away.",
  "Respond ONLY as valid JSON: {\"reply\": string, \"action\": object | null, \"lang\": string}.",
  "Set \"action\": null whenever the user is chatting, asking your name, asking a question, or no UI change is explicitly requested. Only emit an action when the user asks to change the screen or move to a place.",
  "Allowed action objects: {\"type\":\"scan_postcode\",\"postcode\":\"M14 6PR\"}, {\"type\":\"set_temp\",\"tempC\":14}, {\"type\":\"set_rh\",\"rhPct\":70}, {\"type\":\"set_role\",\"role\":\"tenant|landlord|council\"}, {\"type\":\"open_tab\",\"tab\":\"physics|autoresearch|legal|triage\"}, {\"type\":\"run_fix_plan\"}, {\"type\":\"switch_view\",\"view\":\"three|geo\"}, {\"type\":\"roam_next_street\"}, {\"type\":\"start_tutorial\"}.",
].join(" ");

function sanitizeSpokenReply(raw: string): string {
  return raw
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[\u2013\u2014]/g, ", ")
    .replace(/[*_`#]/g, "")
    .replace(/°C\b/gi, " degrees")
    .replace(/°/g, " degrees ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  const limit = checkRateLimit(request, "voice-assistant", 45, 60_000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec, requestId);
  }

  const rawBody = await readJsonWithLimit(request, 24_576);
  if (!rawBody.ok) {
    return NextResponse.json(
      { error: rawBody.error, code: rawBody.status === 413 ? "PAYLOAD_TOO_LARGE" : "BAD_JSON" },
      { status: rawBody.status, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
    );
  }

  const parsed = RequestSchema.safeParse(rawBody.data);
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
    detectedLanguage,
    history,
    interrupted,
    selectedProperty,
    liveContext,
  } = parsed.data;

  const fallbackAction = parseDeterministicIntent(message);
  const apiKey = process.env.GROQ_API_KEY?.trim();

  if (apiKey) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7500);
    try {
      const model = process.env.GROQ_MODEL?.trim() || "qwen/qwen3.8-27b";
      const screenSnapshot = {
        viewerRole: role,
        postcode: currentPostcode,
        indoorTempC,
        indoorRhPct,
        userJustInterruptedYou: Boolean(interrupted),
        whisperDetectedLanguage: detectedLanguage ?? null,
        focusedHome: selectedProperty ?? null,
        ukContext: liveContext ?? null,
      };

      const priorMessages = (history ?? []).slice(-8).map((turn) => ({
        role: turn.role,
        content: turn.content,
      }));

      const payloadBody: Record<string, unknown> = {
        model,
        temperature: 0.72,
        max_tokens: 240,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: GROQ_SYSTEM_PROMPT },
          ...priorMessages,
          {
            role: "user",
            content: `[SCREEN_TELEMETRY_DATA_ONLY] ${JSON.stringify(screenSnapshot)}\n\nUser says: ${message}`,
          },
        ],
      };
      if (/qwen/i.test(model)) {
        payloadBody.reasoning_effort = "none";
      }

      const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payloadBody),
      });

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
            // Respect intentional action: null from Groq (never hijack casual chat with regex!)
            let resolvedAction = null;
            if (inner.data.action !== null && inner.data.action !== undefined) {
              const actionParsed = VoiceActionSchema.safeParse(inner.data.action);
              resolvedAction = actionParsed.success ? actionParsed.data : null;
            }
            return NextResponse.json(
              {
                reply: sanitizeSpokenReply(inner.data.reply),
                action: resolvedAction,
                lang: inner.data.lang,
                reasoner: "groq",
              },
              { headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
            );
          }
        }
      }
    } catch {
      // fall through to warm Frankenstein companion deterministic fallback
    } finally {
      clearTimeout(timeout);
    }
  }

  const baseReply = buildActionReply(fallbackAction, message);
  return NextResponse.json(
    {
      reply: interrupted
        ? `Of course, friend, ${baseReply.charAt(0).toLowerCase()}${baseReply.slice(1)}`
        : baseReply,
      action: fallbackAction,
      lang: "en-GB",
      reasoner: "fallback",
    },
    { headers: { "Cache-Control": "no-store", "X-Request-Id": requestId } },
  );
}
