// Cost accounting for the paid AI calls (Groq + ElevenLabs).
// Every Groq chat completion and every ElevenLabs synthesis is logged here
// in memory with its tokens/characters, and cost is estimated from the
// providers' published API rates (verified 3 Dec 2026):
// - Groq qwen/qwen3.8-27b: $0.80 input / $4.00 output per 1M tokens
//   (Groq model docs, console.groq.com/docs/models, checked 19 Nov 2026).
// - ElevenLabs eleven_flash_v2_5: $0.04 per 1,000 characters
//   (elevenlabs.io/pricing/api, Oct-Nov 2026).
// Groq Whisper transcription is counted by calls only: its per-hour rate
// was not verified for this ledger, so no cost is estimated for it.
// Totals are exposed on GET /api/usage and summarised in /api/health.
// No keys, prompts, transcripts, or audio are stored. Counts live in
// process memory and reset on server restart; that is stated in the docs
// rather than hidden.

export const GROQ_INPUT_USD_PER_M_TOKEN = 0.8;
export const GROQ_OUTPUT_USD_PER_M_TOKEN = 4.0;
export const ELEVENLABS_USD_PER_1K_CHARS = 0.04;
// Per-postcode daily TTS budget: a spoken briefing script is at most 420
// characters, so 10,000 characters a day is about 20 briefings for one
// street. Cache-first routing means repeat briefings cost nothing.
export const TTS_DAILY_CAP_CHARS_PER_KEY = 10_000;

export interface UsageEntry {
  at: string;
  kind: "groq" | "tts" | "whisper";
  route: string;
  model?: string;
  promptTokens?: number;
  completionTokens?: number;
  characters?: number;
  estimatedUsd?: number;
}

export interface UsageTotals {
  groqCalls: number;
  groqPromptTokens: number;
  groqCompletionTokens: number;
  groqEstimatedUsd: number;
  ttsCalls: number;
  ttsChars: number;
  ttsCacheHits: number;
  ttsEstimatedUsd: number;
  ttsCapBlocks: number;
  whisperCalls: number;
  estimatedUsdTotal: number;
  since: string;
  recent: UsageEntry[];
}

const startedAt = new Date().toISOString();
const recent: UsageEntry[] = [];
const MAX_RECENT = 20;

const totals = {
  groqCalls: 0,
  groqPromptTokens: 0,
  groqCompletionTokens: 0,
  groqEstimatedUsd: 0,
  ttsCalls: 0,
  ttsChars: 0,
  ttsCacheHits: 0,
  ttsEstimatedUsd: 0,
  ttsCapBlocks: 0,
  whisperCalls: 0,
};

// Per-key TTS spend in the current UTC day, for the daily cap.
const ttsDailyByKey = new Map<string, { day: string; chars: number }>();

function utcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

function pushRecent(entry: UsageEntry): void {
  recent.unshift(entry);
  if (recent.length > MAX_RECENT) recent.pop();
}

function roundUsd(n: number): number {
  return Math.round(n * 1_000_000) / 1_000_000;
}

export function recordGroqCall(params: {
  route: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
}): void {
  const estimatedUsd =
    (params.promptTokens / 1_000_000) * GROQ_INPUT_USD_PER_M_TOKEN +
    (params.completionTokens / 1_000_000) * GROQ_OUTPUT_USD_PER_M_TOKEN;
  totals.groqCalls += 1;
  totals.groqPromptTokens += params.promptTokens;
  totals.groqCompletionTokens += params.completionTokens;
  totals.groqEstimatedUsd += estimatedUsd;
  pushRecent({
    at: new Date().toISOString(),
    kind: "groq",
    route: params.route,
    model: params.model,
    promptTokens: params.promptTokens,
    completionTokens: params.completionTokens,
    estimatedUsd: roundUsd(estimatedUsd),
  });
}

export function recordWhisperCall(route: string): void {
  totals.whisperCalls += 1;
  pushRecent({ at: new Date().toISOString(), kind: "whisper", route });
}

// Returns false (and counts a cap block) when the key already spent its
// daily TTS budget; the caller should then serve the text fallback.
export function checkAndRecordTts(params: {
  key: string;
  characters: number;
  model: string;
}): { allowed: boolean; cappedAtChars: number } {
  const day = utcDay();
  const bucket = ttsDailyByKey.get(params.key);
  const spentToday = bucket && bucket.day === day ? bucket.chars : 0;
  if (spentToday + params.characters > TTS_DAILY_CAP_CHARS_PER_KEY) {
    totals.ttsCapBlocks += 1;
    return { allowed: false, cappedAtChars: TTS_DAILY_CAP_CHARS_PER_KEY };
  }
  ttsDailyByKey.set(params.key, { day, chars: spentToday + params.characters });
  const estimatedUsd = (params.characters / 1000) * ELEVENLABS_USD_PER_1K_CHARS;
  totals.ttsCalls += 1;
  totals.ttsChars += params.characters;
  totals.ttsEstimatedUsd += estimatedUsd;
  pushRecent({
    at: new Date().toISOString(),
    kind: "tts",
    route: "/api/briefing/audio",
    model: params.model,
    characters: params.characters,
    estimatedUsd: roundUsd(estimatedUsd),
  });
  return { allowed: true, cappedAtChars: TTS_DAILY_CAP_CHARS_PER_KEY };
}

export function recordTtsCacheHit(): void {
  totals.ttsCacheHits += 1;
}

export function getUsageTotals(): UsageTotals {
  const estimatedUsdTotal = totals.groqEstimatedUsd + totals.ttsEstimatedUsd;
  return {
    ...totals,
    groqEstimatedUsd: roundUsd(totals.groqEstimatedUsd),
    ttsEstimatedUsd: roundUsd(totals.ttsEstimatedUsd),
    estimatedUsdTotal: roundUsd(estimatedUsdTotal),
    since: startedAt,
    recent: [...recent],
  };
}
