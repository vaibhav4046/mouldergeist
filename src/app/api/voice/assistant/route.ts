// src/app/api/voice/assistant/route.ts
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { z } from "zod";
import {
  VoiceActionSchema,
  parseDeterministicIntent,
  buildActionReply,
} from "@/lib/voice-intent";

const RequestSchema = z.object({
  message: z.string().min(1).max(500),
  role: z.enum(["tenant", "landlord", "council"]),
  currentPostcode: z.string(),
  indoorTempC: z.number(),
  indoorRhPct: z.number(),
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

const GROQ_SYSTEM_PROMPT =
  "You are Dewey, a warm plain-English UK housing assistant for MoulderGeist. Reply in max 2 short friendly sentences with zero jargon, framing estimates as transparent hygrothermal models rather than physical site inspections, medical claims, legal certainty, or resident blame. Respond ONLY as JSON: { \"reply\": string, \"action\": VoiceAction | null }. VoiceAction types: scan_postcode, set_temp, set_rh, set_role, open_tab, run_fix_plan, switch_view, roam_next_street, start_tutorial.";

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

  const { message, role, currentPostcode, indoorTempC, indoorRhPct, selectedProperty } =
    parsed.data;
  const fallbackAction = parseDeterministicIntent(message);
  const apiKey = process.env.GROQ_API_KEY?.trim();

  if (apiKey) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);

      const contextSummary = `User context: role=${role}, postcode=${currentPostcode}, indoor=${indoorTempC}C/${indoorRhPct}%RH${
        selectedProperty
          ? `, selectedHome=${selectedProperty.label} (EPC ${selectedProperty.epcBand}, Haunt ${selectedProperty.hauntScore}/100, walls=${selectedProperty.walls})`
          : ""
      }`;

      const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL ?? "qwen/qwen3.8-27b",
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: GROQ_SYSTEM_PROMPT },
            { role: "user", content: `${contextSummary}\nUser said: ${message}` },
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

  return NextResponse.json({
    reply: buildActionReply(fallbackAction),
    action: fallbackAction,
    reasoner: "fallback",
  });
}
