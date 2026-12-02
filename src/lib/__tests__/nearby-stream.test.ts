import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const MOCK_ENGLAND_ITEM = {
  postcode: "L15 3JA",
  latitude: 53.401,
  longitude: -2.9,
  country: "England",
  admin_district: "Liverpool",
  admin_ward: "Wavertree",
  region: "North West",
};

const MOCK_SCOTLAND_ITEM = {
  postcode: "EH1 1AA",
  latitude: 55.9,
  longitude: -3.18,
  country: "Scotland",
  admin_district: "City of Edinburgh",
  admin_ward: "Calton Hill",
  region: "Scotland",
};

const MOCK_WALES_ITEM = {
  postcode: "CF10 1AA",
  latitude: 51.48,
  longitude: -3.18,
  country: "Wales",
  admin_district: "Cardiff",
  admin_ward: "Butetown",
  region: "Wales",
};

function makeOkResponse(result: unknown) {
  return Promise.resolve(
    new Response(JSON.stringify({ result }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

function makeErrorResponse(status = 500) {
  return Promise.resolve(new Response("error", { status }));
}

describe("lookupNearbyPostcodes", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("maps England result to PostcodeInfo with correct fields", async () => {
    vi.spyOn(globalThis, "fetch").mockReturnValueOnce(makeOkResponse([MOCK_ENGLAND_ITEM]));
    const { lookupNearbyPostcodes } = await import("@/lib/connectors/postcode-client");
    const results = await lookupNearbyPostcodes(53.4, -2.9, 400, 6);
    expect(results).toHaveLength(1);
    const r = results[0];
    expect(r.normalized).toBe("L15 3JA");
    expect(r.adminWard).toBe("Wavertree");
    expect(r.isEnglandOrWales).toBe(true);
    expect(r.country).toBe("England");
    expect(r.latitude).toBe(53.401);
    expect(r.longitude).toBe(-2.9);
  });

  it("maps Wales result with isEnglandOrWales true", async () => {
    vi.spyOn(globalThis, "fetch").mockReturnValueOnce(makeOkResponse([MOCK_WALES_ITEM]));
    const { lookupNearbyPostcodes } = await import("@/lib/connectors/postcode-client");
    const results = await lookupNearbyPostcodes(51.48, -3.18, 400, 6);
    expect(results[0].isEnglandOrWales).toBe(true);
  });

  it("maps Scotland result with isEnglandOrWales false (boundary honesty)", async () => {
    vi.spyOn(globalThis, "fetch").mockReturnValueOnce(makeOkResponse([MOCK_SCOTLAND_ITEM]));
    const { lookupNearbyPostcodes } = await import("@/lib/connectors/postcode-client");
    const results = await lookupNearbyPostcodes(55.9, -3.18, 400, 6);
    expect(results).toHaveLength(1);
    expect(results[0].isEnglandOrWales).toBe(false);
    expect(results[0].adminWard).toBe("Calton Hill");
  });

  it("returns [] on HTTP error", async () => {
    vi.spyOn(globalThis, "fetch").mockReturnValueOnce(makeErrorResponse(500));
    const { lookupNearbyPostcodes } = await import("@/lib/connectors/postcode-client");
    const results = await lookupNearbyPostcodes(53.4, -2.9, 400, 6);
    expect(results).toEqual([]);
  });

  it("returns [] when result is null", async () => {
    vi.spyOn(globalThis, "fetch").mockReturnValueOnce(makeOkResponse(null));
    const { lookupNearbyPostcodes } = await import("@/lib/connectors/postcode-client");
    const results = await lookupNearbyPostcodes(53.4, -2.9, 400, 6);
    expect(results).toEqual([]);
  });

  it("returns [] when result is empty array", async () => {
    vi.spyOn(globalThis, "fetch").mockReturnValueOnce(makeOkResponse([]));
    const { lookupNearbyPostcodes } = await import("@/lib/connectors/postcode-client");
    const results = await lookupNearbyPostcodes(53.4, -2.9, 400, 6);
    expect(results).toEqual([]);
  });

  it("returns [] when fetch throws", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("network error"));
    const { lookupNearbyPostcodes } = await import("@/lib/connectors/postcode-client");
    const results = await lookupNearbyPostcodes(53.4, -2.9, 400, 6);
    expect(results).toEqual([]);
  });

  it("caches results: fetch called once for two identical calls", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockReturnValue(makeOkResponse([MOCK_ENGLAND_ITEM]));
    const { lookupNearbyPostcodes } = await import("@/lib/connectors/postcode-client");
    await lookupNearbyPostcodes(53.111, -2.111, 350, 4);
    await lookupNearbyPostcodes(53.111, -2.111, 350, 4);
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe("exclusion filtering logic", () => {
  it("excludes named postcodes from discoveredPostcodes", async () => {
    const { normalizeUkPostcode } = await import("@/lib/connectors/postcode-client");
    const allPostcodes = ["L15 3JA", "L15 3HA", "L15 2AB"].map((p) => normalizeUkPostcode(p));
    const excludeRaw = "L15 3JA,L15 3HA";
    const excludeSet = new Set(
      excludeRaw.split(",").map((s: string) => normalizeUkPostcode(s.trim())).filter(Boolean),
    );
    const discovered = allPostcodes.filter((p) => !excludeSet.has(p));
    expect(discovered).toEqual(["L15 2AB"]);
    expect(discovered).not.toContain("L15 3JA");
    expect(discovered).not.toContain("L15 3HA");
  });
});
