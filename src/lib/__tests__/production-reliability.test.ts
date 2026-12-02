// src/lib/__tests__/production-reliability.test.ts
import { describe, it, expect, beforeEach } from "vitest";
import { singleFlight } from "@/lib/single-flight";
import { cacheGetOrLoad } from "@/lib/cache";
import { checkRateLimit, resetRateLimitsForTest } from "@/lib/api-guard";
import { isHaltCommand, isLikelySelfEcho } from "@/lib/duplex-voice";
import { parseDeterministicIntent } from "@/lib/voice-intent";

describe("Backend single-flight coalescing and LRU cache", () => {
  it("coalesces concurrent cold requests into a single upstream load", async () => {
    let calls = 0;
    const loader = async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 25));
      return { ok: true, seq: calls };
    };

    const [a, b, c] = await Promise.all([
      singleFlight("test-key-1", loader),
      singleFlight("test-key-1", loader),
      singleFlight("test-key-1", loader),
    ]);

    expect(calls).toBe(1);
    expect(a).toEqual(b);
    expect(b).toEqual(c);
  });

  it("cacheGetOrLoad respects shouldCache predicate and prevents stampedes", async () => {
    let calls = 0;
    const key = `reliability-test-${Date.now()}`;
    const results = await Promise.all([
      cacheGetOrLoad(
        key,
        60,
        async () => {
          calls += 1;
          await new Promise((r) => setTimeout(r, 15));
          return { ready: true };
        },
        (v) => v.ready,
      ),
      cacheGetOrLoad(
        key,
        60,
        async () => {
          calls += 1;
          return { ready: true };
        },
        (v) => v.ready,
      ),
    ]);
    expect(calls).toBe(1);
    expect(results[0]).toEqual({ ready: true });

    // Second wave hits cache with zero extra calls
    const cached = await cacheGetOrLoad(key, 60, async () => {
      calls += 1;
      return { ready: false };
    });
    expect(calls).toBe(1);
    expect(cached).toEqual({ ready: true });
  });
});

describe("Per-IP sliding-window API rate limiter", () => {
  beforeEach(() => {
    resetRateLimitsForTest();
  });

  it("allows bursts up to limit and rejects excess with retryAfterSec >= 1", () => {
    const req = new Request("https://mouldergeist.vercel.app/api/autoresearch", {
      headers: { "x-forwarded-for": "203.0.113.42, 10.0.0.1" },
    });

    expect(checkRateLimit(req, "test-scope", 3, 60_000).allowed).toBe(true);
    expect(checkRateLimit(req, "test-scope", 3, 60_000).allowed).toBe(true);
    expect(checkRateLimit(req, "test-scope", 3, 60_000).allowed).toBe(true);

    const blocked = checkRateLimit(req, "test-scope", 3, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(1);

    // Different IP gets its own independent quota
    const otherReq = new Request("https://mouldergeist.vercel.app/api/autoresearch", {
      headers: { "x-forwarded-for": "198.51.100.7" },
    });
    expect(checkRateLimit(otherReq, "test-scope", 3, 60_000).allowed).toBe(true);
  });
});

describe("Natural full-duplex echo suppression, halt cues, and council intents", () => {
  it("recognizes short natural halt commands without treating them as self-echo", () => {
    expect(isHaltCommand("Stop")).toBe(true);
    expect(isHaltCommand("hold on!")).toBe(true);
    expect(isHaltCommand("wait")).toBe(true);
    expect(isHaltCommand("Drop temp to 14 degrees")).toBe(false);

    // Halt phrases must ALWAYS cut through even if the word appears in assistant speech
    expect(isLikelySelfEcho("stop", "Please stop condensation on cold brick walls", true)).toBe(
      false,
    );
  });

  it("suppresses single-word speaker echo during active speech while keeping genuine words", () => {
    const spoken = "Hello. I have Liverpool L15 open on the satellite atlas.";
    expect(isLikelySelfEcho("Liverpool", spoken, true)).toBe(true);
    expect(isLikelySelfEcho("Manchester", spoken, true)).toBe(false);
    expect(isLikelySelfEcho("Liverpool", spoken, false)).toBe(false);
  });

  it("parses council triage and owner voice commands cleanly", () => {
    expect(parseDeterministicIntent("Show me the priority list")).toEqual({
      type: "open_tab",
      tab: "triage",
    });
    expect(parseDeterministicIntent("Switch to owner mode")).toEqual({
      type: "set_role",
      role: "landlord",
    });
  });
});
