// Cost accounting: Groq token math, ElevenLabs character math, and the
// per-street daily TTS cap. Rates are the providers' published API rates
// (Groq qwen/qwen3.8-27b $0.80/$4.00 per 1M tokens; ElevenLabs Flash v2.5
// $0.04 per 1,000 characters), verified 3 Dec 2026.
import { describe, it, expect } from "vitest";
import {
  checkAndRecordTts,
  getUsageTotals,
  recordGroqCall,
  recordTtsCacheHit,
  TTS_DAILY_CAP_CHARS_PER_KEY,
} from "../usage";

describe("usage ledger", () => {
  it("prices Groq input at $0.80 and output at $4.00 per million tokens", () => {
    const before = getUsageTotals();
    recordGroqCall({
      route: "/api/voice/assistant",
      model: "qwen/qwen3.8-27b",
      promptTokens: 1_000_000,
      completionTokens: 250_000,
    });
    const after = getUsageTotals();
    expect(after.groqCalls - before.groqCalls).toBe(1);
    expect(after.groqPromptTokens - before.groqPromptTokens).toBe(1_000_000);
    expect(after.groqCompletionTokens - before.groqCompletionTokens).toBe(250_000);
    // 1M input x $0.80 + 0.25M output x $4.00 = $0.80 + $1.00 = $1.80.
    expect(after.groqEstimatedUsd - before.groqEstimatedUsd).toBeCloseTo(1.8, 6);
  });

  it("prices ElevenLabs Flash v2.5 at $0.04 per 1,000 characters", () => {
    const before = getUsageTotals();
    const res = checkAndRecordTts({
      key: "usage-test-street-a",
      characters: 400,
      model: "eleven_flash_v2_5",
    });
    expect(res.allowed).toBe(true);
    const after = getUsageTotals();
    expect(after.ttsCalls - before.ttsCalls).toBe(1);
    expect(after.ttsChars - before.ttsChars).toBe(400);
    expect(after.ttsEstimatedUsd - before.ttsEstimatedUsd).toBeCloseTo(0.016, 6);
  });

  it("enforces the per-street daily TTS cap and counts blocks", () => {
    const key = `usage-test-street-b-${Date.now()}`;
    const first = checkAndRecordTts({
      key,
      characters: TTS_DAILY_CAP_CHARS_PER_KEY,
      model: "eleven_flash_v2_5",
    });
    expect(first.allowed).toBe(true);
    const before = getUsageTotals();
    const blocked = checkAndRecordTts({
      key,
      characters: 1,
      model: "eleven_flash_v2_5",
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.cappedAtChars).toBe(TTS_DAILY_CAP_CHARS_PER_KEY);
    const after = getUsageTotals();
    expect(after.ttsCapBlocks - before.ttsCapBlocks).toBe(1);
    expect(after.ttsCalls - before.ttsCalls).toBe(0);
  });

  it("cache hits are counted but never billed", () => {
    const before = getUsageTotals();
    recordTtsCacheHit();
    const after = getUsageTotals();
    expect(after.ttsCacheHits - before.ttsCacheHits).toBe(1);
    expect(after.ttsChars - before.ttsChars).toBe(0);
    expect(after.estimatedUsdTotal - before.estimatedUsdTotal).toBe(0);
  });
});

describe("GET /api/usage", () => {
  it("returns totals, rates, and the model ladder", async () => {
    const { GET } = await import("../../app/api/usage/route");
    const res = await GET();
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      groqCalls?: number;
      rates?: { groqModel?: string; elevenLabsModel?: string };
      modelLadder?: Array<{ call?: string }>;
    };
    expect(typeof body.groqCalls).toBe("number");
    expect(body.rates?.groqModel).toBe("qwen/qwen3.8-27b");
    expect(body.rates?.elevenLabsModel).toBe("eleven_flash_v2_5");
    expect(body.modelLadder?.map((m) => m.call)).toContain("POST /api/voice/assistant");
  });
});
