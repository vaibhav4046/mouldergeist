// src/app/api/voice/transcribe/route.ts
export const runtime = "nodejs";

import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "GROQ_API_KEY not configured for Whisper transcription" },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data" }, { status: 400 });
  }

  const audio = formData.get("audio");
  if (!audio || !(audio instanceof Blob)) {
    return NextResponse.json({ error: "Missing audio field" }, { status: 400 });
  }

  const outForm = new FormData();
  outForm.append("file", audio, "audio.webm");
  outForm.append("model", "whisper-large-v3-turbo");
  outForm.append("language", "en");

  const groqRes = await fetch(
    "https://api.groq.com/openai/v1/audio/transcriptions",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: outForm,
    }
  );

  if (!groqRes.ok) {
    const err = await groqRes.text().catch(() => "unknown error");
    return NextResponse.json({ error: err }, { status: groqRes.status });
  }

  const json = (await groqRes.json()) as { text?: string };
  return NextResponse.json({ text: json.text ?? "" });
}
