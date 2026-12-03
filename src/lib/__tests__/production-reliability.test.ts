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
    expect(parseDeterministicIntent("Why are you called the Archivist?")).toBeNull();
  });

  it("generates tenure-accurate and 4-nation-accurate inspection request letters", async () => {
    const { buildInspectionNoticeLetter } = await import("../notice-letter");
    const { computeAwaabDeadlines } = await import("../awaab-clock");
    const baseWeather = {
      latitude: 53.4,
      longitude: -2.9,
      fetchedAt: "2026-12-02T12:00:00.000Z",
      current: { tempC: 6, rhPct: 85, dewPointC: 3.7, precipitationMm: 0, windSpeedKmh: 12, surfacePressureHpa: 1012 },
      hourly: [],
      dataSource: "live-open-meteo" as const,
    };
    const engPostcode = {
      query: "L15 3JA",
      normalized: "L15 3JA",
      latitude: 53.4,
      longitude: -2.9,
      country: "England",
      adminDistrict: "Liverpool",
      region: "North West",
      isEnglandOrWales: true,
    };
    const engAwaab = computeAwaabDeadlines("2026-12-02T09:00:00.000Z", undefined, true, "England");
    const socialLetter = buildInspectionNoticeLetter({
      postcode: engPostcode,
      weather: baseWeather,
      assumptions: { indoorTempC: 16, indoorRhPct: 68 },
      awaab: engAwaab,
      reportedDate: "2026-12-02",
      tenure: "social",
    });
    const privateLetter = buildInspectionNoticeLetter({
      postcode: engPostcode,
      weather: baseWeather,
      assumptions: { indoorTempC: 16, indoorRhPct: 68 },
      awaab: engAwaab,
      reportedDate: "2026-12-02",
      tenure: "private",
    });
    expect(socialLetter).toContain("Awaab's Law Phase 2");
    expect(privateLetter).toContain("Homes (Fitness for Human Habitation) Act 2018");
    expect(privateLetter).toContain("do not apply yet");
  });

  it("keeps postcode jitter order-independent and within postcode-street footprint (~24m)", async () => {
    const { deterministicJitter } = await import("../radar-builder");
    const a = deterministicJitter("38140473", 0);
    const b = deterministicJitter("38140473", 17);
    expect(a).toEqual(b);
    expect(Math.abs(a.dLat)).toBeLessThan(0.0003);
    expect(Math.abs(a.dLng)).toBeLessThan(0.0004);
  });

  it("does not reject upgrades on low-risk homes (<8) due to residual floor", async () => {
    const { runAutoresearchRatchet } = await import("../autoresearch");
    const res = await runAutoresearchRatchet({
      wallDescription: "Cavity wall, filled cavity",
      epcScore: 60,
      epcBand: "D",
      indoor: { indoorTempC: 20, indoorRhPct: 50 },
      outdoorTempC: 14,
      outdoorRhPct: 70,
      hourlyForecast: [],
      budgetCapGBP: 5000,
      disableNetwork: true,
    });
    expect(res.baseline.hauntScore).toBeLessThan(8);
    expect(res.iterations.every((it) => !it.reason.includes("increases condensation risk"))).toBe(true);
  });
});
