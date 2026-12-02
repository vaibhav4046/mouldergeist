// Manual asset generator for MoulderGeist mascot sheet via Gemini Nano Banana 2.1.
// Usage: GEMINI_API_KEY=... node scripts/generate-mascot-nb2.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const apiKey = process.env.GEMINI_API_KEY?.trim();
if (!apiKey) {
  console.error("Set GEMINI_API_KEY to run manual Nano Banana 2.1 generation.");
  process.exit(1);
}

const PROMPT =
  "Three Victorian brass scientific lantern capsules side-by-side on #080B10 deep obsidian background: " +
  "left lantern holds a calm glowing phosphor cyan condensation spirit; " +
  "center lantern holds a curious amber mist spirit with water droplets on glass; " +
  "right lantern holds an alarmed spore-crimson spectral spirit with faint purple telemetry arcs. " +
  "Clean studio sprite sheet, crisp 1:3 horizontal composition, no text.";

async function main() {
  const endpoint =
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-nano-banana-2.1:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: PROMPT }] }],
      generationConfig: { responseModalities: ["IMAGE"] },
    }),
  });
  if (!res.ok) {
    throw new Error(`NB2 API HTTP ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  const part = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  if (!part) throw new Error("No image data returned by gemini-nano-banana-2.1");

  const outDir = path.resolve("public/assets/mascot");
  mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "mouldergeist-sheet.png");
  writeFileSync(outPath, Buffer.from(part.inlineData.data, "base64"));
  console.log(`Saved generated sprite sheet to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
