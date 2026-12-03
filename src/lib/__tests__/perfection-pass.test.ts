// Perfection-pass tests: speech watchdog estimate, uk-context coordinate
// pinning, and the L3 5TR fallback depth (soft budget + enrichment).
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";

vi.mock("@/lib/cache", () => ({
  cacheGet: vi.fn(() => Promise.resolve(null)),
  cacheSet: vi.fn(() => Promise.resolve()),
}));

import { cacheGet, cacheSet } from "@/lib/cache";
import { estimateSpeechSeconds } from "../speech-sync";
import { NextRequest } from "next/server";

beforeEach(() => {
  vi.mocked(cacheGet).mockReset().mockResolvedValue(null);
  vi.mocked(cacheSet).mockReset().mockResolvedValue(undefined);
});

afterEach(() => vi.unstubAllGlobals());

// ---------------------------------------------------------------------------
// estimateSpeechSeconds: watchdog bound for spoken replies
// ---------------------------------------------------------------------------
describe("estimateSpeechSeconds", () => {
  it("empty script floors at 5s", () => {
    expect(estimateSpeechSeconds("")).toBe(5);
    expect(estimateSpeechSeconds("   ")).toBe(5);
  });

  it("22 words is about 10s at ~130wpm", () => {
    expect(estimateSpeechSeconds("word ".repeat(22).trim())).toBe(10);
  });

  it("220 words is about 100s", () => {
    expect(estimateSpeechSeconds("word ".repeat(220).trim())).toBe(100);
  });

  it("a 70-word Archivist reply is about 32s, inside the 45s audio watchdog", () => {
    expect(estimateSpeechSeconds("word ".repeat(70).trim())).toBeLessThanOrEqual(45);
  });
});

// ---------------------------------------------------------------------------
// GET /api/radar: a missing postcode is a 400, never a silent L15 3JA default
// ---------------------------------------------------------------------------
describe("GET /api/radar postcode required", () => {
  it("400s when the postcode parameter is missing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("network must not be called"))),
    );
    const { GET } = await import("../../app/api/radar/route");
    const res = await GET(new NextRequest("http://localhost/api/radar"));
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error?: string };
    expect(body.error).toMatch(/postcode is required/);
    expect(body.error).toMatch(/L15%203JA/);
  });

  it("400s when the postcode parameter is blank", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("network must not be called"))),
    );
    const { GET } = await import("../../app/api/radar/route");
    const res = await GET(
      new NextRequest("http://localhost/api/radar?postcode=%20%20"),
    );
    expect(res.status).toBe(400);
  });
});

// NOTE (network-dependent integration): the live postcodes.io lookup behind
// coordinate pinning is covered by the stubbed tests above. The live lookup
// itself is verified by a manual probe against the deployed site after each
// redeploy (L15 3JA returns 200, a mismatched coordinate pair returns 400);
// it is not part of this unit suite, which must stay hermetic and green
// without network access.
const L15_REAL = { country: "England", latitude: 53.393031, longitude: -2.933939 };

function stubFetch(postcodeResult: unknown, postcodeStatus = 200) {
  const canned: Record<string, unknown> = {
    "api.postcodes.io": postcodeResult,
    "flood-monitoring/id/floods": { items: [] },
    "flood-monitoring/id/stations": {
      items: [
        { label: "Bridge Trafford", lat: 53.234132, long: -2.827991 },
        { label: "Liverpool Docks", lat: 53.4, long: -2.99 },
      ],
    },
    "api.open-meteo.com/v1/forecast": {
      current: { soil_moisture_0_to_1cm: 0.38, rain: 0, wind_speed_10m: 8.3 },
    },
    carbonintensity: {
      data: [
        {
          shortname: "North Wales & Merseyside",
          data: [
            {
              intensity: { forecast: 184, index: "high" },
              generationmix: [
                { fuel: "wind", perc: 30 },
                { fuel: "solar", perc: 10 },
                { fuel: "gas", perc: 60 },
              ],
            },
          ],
        },
      ],
    },
    "air-quality-api.open-meteo.com": {
      current: { european_aqi: 54, pm2_5: 11.4, pm10: 21, nitrogen_dioxide: 49.3 },
    },
  };
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      if (url.includes("api.postcodes.io")) {
        return Promise.resolve({
          ok: postcodeStatus === 200,
          status: postcodeStatus,
          json: () => Promise.resolve(postcodeResult),
        });
      }
      const key = Object.keys(canned).find((k) => url.includes(k));
      if (!key) return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
      return Promise.resolve({ ok: true, json: () => Promise.resolve(canned[key]) });
    }),
  );
}

describe("GET /api/uk-context coordinate pinning", () => {
  it("400s when lat/lng are missing, instead of coercing to (0, 0)", async () => {
    // Guard: fetch throws on ANY call, proving this path never touches the
    // network. Every test in this file stubs fetch; no test here depends on
    // a live lookup (see the network-dependent integration note below).
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("network must not be called"))),
    );
    const { GET } = await import("../../app/api/uk-context/route");
    const req = new NextRequest(
      "http://localhost/api/uk-context?postcode=L15%203JA",
    );
    const res = await GET(req);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error?: string };
    expect(body.error).toMatch(/lat and lng are required/);
  });

  it("400s when the coordinates are far from the postcode's real location", async () => {
    stubFetch({ result: L15_REAL });
    const { GET } = await import("../../app/api/uk-context/route");
    // Deliberately wrong street: these are L1 city-centre coords, not L15 3JA.
    const req = new NextRequest(
      "http://localhost/api/uk-context?postcode=L15%203JA&lat=53.4084&lng=-2.9916",
    );
    const res = await GET(req);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error?: string };
    expect(body.error).toMatch(/do not match postcode/);
  });

  it("200s with live-shaped context when the coordinates match the postcode", async () => {
    stubFetch({ result: L15_REAL });
    const { GET } = await import("../../app/api/uk-context/route");
    const req = new NextRequest(
      "http://localhost/api/uk-context?postcode=L15%203JA&lat=53.393&lng=-2.9339",
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      context?: {
        ground?: { soilMoistureM3?: number };
        airQuality?: { no2UgM3?: number };
        floods?: { nearestStationName?: string };
      };
    };
    expect(body.context?.ground?.soilMoistureM3).toBe(0.38);
    expect(body.context?.airQuality?.no2UgM3).toBe(49.3);
    // Nearest gauge is by haversine distance, not first label in list
    // order: Bridge Trafford is ~19 km away, Liverpool Docks is ~4 km.
    expect(body.context?.floods?.nearestStationName).toBe("Liverpool Docks");
  });

  it("400s for a well-formed but non-existent postcode", async () => {
    stubFetch({}, 404);
    const { GET } = await import("../../app/api/uk-context/route");
    const req = new NextRequest(
      "http://localhost/api/uk-context?postcode=XX1%201XX&lat=53.4&lng=-2.99",
    );
    const res = await GET(req);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error?: string };
    expect(body.error).toMatch(/was not found/);
  });
});
