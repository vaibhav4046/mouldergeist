// src/app/api/voice/assistant/route.ts
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { z } from "zod";
import {
  VoiceActionSchema,
  parseDeterministicIntent,
  buildActionReply,
} from "@/lib/voice-intent";

const HistoryTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(400),
});

const RequestSchema = z.object({
  message: z.string().min(1).max(500),
  role: z.enum(["tenant", "landlord", "council"]),
  currentPostcode: z.string(),
  indoorTempC: z.number(),
  indoorRhPct: z.number(),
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
});

const GroqResponseSchema = z.object({
  reply: z.string(),
  action: z.union([VoiceActionSchema, z.null()]),
});

const GROQ_SYSTEM_PROMPT = [
  "You are Dewey, a warm, empathetic British friend helping people explore UK homes and damp risk in 3D on MoulderGeist.",
  "Speak naturally like a real human on a voice call: use natural contractions (it's, we're, let's, don't), short flowing spoken phrasing, and 1 to 2 crisp sentences (under 35 words total).",
  "Never use markdown, bullet lists, asterisks, emojis, code ticks, or URLs because your reply is spoken aloud directly.",
  "Never blame residents for condensation or damp; frame numbers gently as building-physics estimates rather than physical inspections or legal certainty.",
  "If the user interrupted you mid-sentence (interrupted=true), acknowledge smoothly ('Got it—', 'Sure thing—', 'Right, switching over—') and answer their new point straight away.",
  "Respond ONLY as valid JSON: {\"reply\": string, \"action\": VoiceAction | null}.",
  "Allowed VoiceAction types: scan_postcode, set_temp, set_rh, set_role, open_tab, run_fix_plan, switch_view, roam_next_street, start_tutorial (set action null if no UI change is needed).",
].join(" ");

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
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
  } = parsed.data;

  const fallbackAction = parseDeterministicIntent(message);
  const apiKey = process.env.GROQ_API_KEY?.trim();

  if (apiKey) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);

      const contextSummary = `Live screen context: viewer=${role}, postcode=${currentPostcode}, indoorWarmth=${indoorTempC}C, indoorMoisture=${indoorRhPct}%RH${
        interrupted ? ", userJustInterruptedYou=true" : ""
      }${
        selectedProperty
          ? `, focusedHome=${selectedProperty.label} (EPC ${selectedProperty.epcBand}, HauntScore=${selectedProperty.hauntScore}/100, walls=${selectedProperty.walls})`
          : ""
      }`;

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
        };
        const content = groqJson?.choices?.[0]?.message?.content;
        if (content) {
          const inner = GroqResponseSchema.safeParse(JSON.parse(content));
          if (inner.success) {
            return NextResponse.json({
              reply: inner.data.reply,
              action: inner.data.action ?? fallbackAction,
              reasoner: "groq",
            });
          }
        }
      }
    } catch {
      // fall through to deterministic fallback
    }
  }

  const baseReply = buildActionReply(fallbackAction);
  return NextResponse.json({
    reply: interrupted ? `Got it — ${baseReply.charAt(0).toLowerCase()}${baseReply.slice(1)}` : baseReply,
    action: fallbackAction,
    reasoner: "fallback",
  });
}
