// src/lib/__tests__/voice-and-cache.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// ---------------------------------------------------------------------------
// Cache tests
// ---------------------------------------------------------------------------
describe("cache (memory fallback)", () => {
  beforeEach(() => {
    // Ensure REDIS_URL is not set so we always use the memory store
    vi.stubEnv("REDIS_URL", "");
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("cacheGet returns null on a miss", async () => {
    const { cacheGet } = await import("../cache");
    expect(await cacheGet("missing-key-xyz")).toBeNull();
  });

  it("cacheSet then cacheGet returns the stored value", async () => {
    const { cacheGet, cacheSet } = await import("../cache");
    await cacheSet("hello", { x: 42 }, 60);
    expect(await cacheGet<{ x: number }>("hello")).toEqual({ x: 42 });
  });

  it("cacheGet returns null after TTL expires", async () => {
    const { cacheGet, cacheSet } = await import("../cache");
    await cacheSet("ttl-key", "value", 10); // 10-second TTL
    vi.advanceTimersByTime(11_000);
    expect(await cacheGet("ttl-key")).toBeNull();
  });

  it("getCacheStatus returns memory backend when no REDIS_URL", async () => {
    const { getCacheStatus } = await import("../cache");
    expect(getCacheStatus()).toEqual({ backend: "memory", connected: true });
  });
});

// ---------------------------------------------------------------------------
// parseDeterministicIntent tests
// ---------------------------------------------------------------------------
describe("parseDeterministicIntent", () => {
  // Dynamic import so module resolves fresh
  async function parse(msg: string) {
    const { parseDeterministicIntent } = await import("../voice-intent");
    return parseDeterministicIntent(msg);
  }

  it('city "liverpool" maps to its postcode', async () => {
    expect(await parse("liverpool")).toEqual({
      type: "scan_postcode",
      postcode: "L15 3JA",
    });
  });

  it('city "Manchester" (mixed case) maps to its postcode', async () => {
    expect(await parse("Manchester")).toEqual({
      type: "scan_postcode",
      postcode: "M14 6PR",
    });
  });

  it("raw UK postcode SW1A 2AA", async () => {
    expect(await parse("SW1A 2AA")).toEqual({
      type: "scan_postcode",
      postcode: "SW1A 2AA",
    });
  });

  it("lowercase postcode sw1a 2aa is normalised", async () => {
    expect(await parse("sw1a 2aa")).toEqual({
      type: "scan_postcode",
      postcode: "SW1A 2AA",
    });
  });

  it("extracts temperature from phrase", async () => {
    expect(await parse("turn the heating down to 16 degrees")).toEqual({
      type: "set_temp",
      tempC: 16,
    });
  });

  it("clamps temperature to minimum 12", async () => {
    expect(await parse("drop temp to 9")).toEqual({
      type: "set_temp",
      tempC: 12,
    });
  });

  it("extracts humidity percentage", async () => {
    expect(await parse("75% humidity")).toEqual({
      type: "set_rh",
      rhPct: 75,
    });
  });

  it('"I am a renter" sets role to tenant', async () => {
    expect(await parse("I am a renter")).toEqual({
      type: "set_role",
      role: "tenant",
    });
  });

  it('"I am the landlord" sets role to landlord', async () => {
    expect(await parse("I am the landlord")).toEqual({
      type: "set_role",
      role: "landlord",
    });
  });

  it('"council inspector" sets role to council', async () => {
    expect(await parse("council inspector")).toEqual({
      type: "set_role",
      role: "council",
    });
  });

  it('"build fix plan" triggers run_fix_plan', async () => {
    expect(await parse("build fix plan")).toEqual({ type: "run_fix_plan" });
  });

  it('"cheapest upgrade" triggers run_fix_plan', async () => {
    expect(await parse("cheapest upgrade")).toEqual({ type: "run_fix_plan" });
  });

  it('"fix mould" triggers run_fix_plan', async () => {
    expect(await parse("fix mould")).toEqual({ type: "run_fix_plan" });
  });

  it('"show me the physics" opens physics tab', async () => {
    expect(await parse("show me the physics")).toEqual({
      type: "open_tab",
      tab: "physics",
    });
  });

  it('"explain why" opens physics tab', async () => {
    expect(await parse("explain why")).toEqual({
      type: "open_tab",
      tab: "physics",
    });
  });

  it('"show my rights" opens legal tab', async () => {
    expect(await parse("show my rights")).toEqual({
      type: "open_tab",
      tab: "legal",
    });
  });

  it('"geo map" switches to geo view', async () => {
    expect(await parse("geo map")).toEqual({
      type: "switch_view",
      view: "geo",
    });
  });

  it('"3d street" switches to three view', async () => {
    expect(await parse("3d street")).toEqual({
      type: "switch_view",
      view: "three",
    });
  });

  it('"roam" triggers roam_next_street', async () => {
    expect(await parse("roam")).toEqual({ type: "roam_next_street" });
  });

  it('"start tutorial" triggers start_tutorial', async () => {
    expect(await parse("start tutorial")).toEqual({ type: "start_tutorial" });
  });

  it('"hello there" returns null', async () => {
    expect(await parse("hello there")).toBeNull();
  });
});
