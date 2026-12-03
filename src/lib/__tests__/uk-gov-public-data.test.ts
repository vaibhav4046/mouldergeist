// src/lib/__tests__/uk-gov-public-data.test.ts
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import fc from "fast-check";

vi.mock("@/lib/cache", () => ({
  cacheGet: vi.fn(() => Promise.resolve(null)),
  cacheSet: vi.fn(() => Promise.resolve()),
}));

import { computeImdSummary } from "@/lib/connectors/postcode-client";
import { fetchUkOpenContext } from "@/lib/uk-open-data";
import { assessUkGrants } from "@/lib/uk-grants";
import { buildCouncilTriageCsv, escapeCsvCell, rankCouncilTriage } from "@/lib/council-triage";
import { buildRadarProperty } from "@/lib/radar-builder";
import type { EpcProperty, PostcodeInfo, WeatherSnapshot } from "@/lib/types";

const SAMPLE_WEATHER: WeatherSnapshot = {
  latitude: 53.398,
  longitude: -2.945,
  fetchedAt: "2026-12-02T22:00:00.000Z",
  current: {
    tempC: 6.5,
    rhPct: 86,
    dewPointC: 4.3,
    precipitationMm: 0.4,
    windSpeedKmh: 16,
    surfacePressureHpa: 1009,
  },
  hourly: [],
  dataSource: "live-open-meteo",
};

const EDGE_HILL_POSTCODE: PostcodeInfo = {
  query: "L7 4JW",
  normalized: "L7 4JW",
  latitude: 53.397956,
  longitude: -2.945477,
  country: "England",
  adminDistrict: "Liverpool",
  adminDistrictCode: "E08000012",
  region: "North West",
  adminWard: "Edge Hill",
  lsoa: "Liverpool 035G",
  lsoaCode: "E01034401",
  parliamentaryConstituency: "Liverpool Wavertree",
  nhsHealthBoard: "NHS Cheshire and Merseyside Integrated Care Board",
  imdRank: 1788,
  imdScaleTotal: 32844,
  imdDecile: 1,
  imdScaleName: "England IMD",
  isEnglandOrWales: true,
};

function makeProp(overrides: Partial<EpcProperty>): EpcProperty {
  return {
    certificateNumber: overrides.certificateNumber ?? "0000-0000-0000-0000-0001",
    uprn: overrides.uprn ?? "10000001",
    label: overrides.label ?? "12 Terrace Street",
    postcode: overrides.postcode ?? "L7 4JW",
    postTown: "LIVERPOOL",
    council: "Liverpool",
    registrationDate: "2022-05-01",
    currentBand: overrides.currentBand ?? "E",
    currentScore: overrides.currentScore ?? 48,
    potentialBand: "C",
    potentialScore: 76,
    totalFloorAreaSqm: 84,
    walls: overrides.walls ?? "Solid brick, as built, no insulation (assumed)",
    roofs: "Pitched, 100 mm loft insulation",
    floors: "Suspended, no insulation (assumed)",
    windows: "Fully double glazed",
    heating: "Boiler and radiators, mains gas",
    enriched: true,
    audit: overrides.audit ?? {
      assumedFields: ["Walls", "Floor"],
      riskFlags: ["Walls: uninsulated"],
      dataConfidence: "heavily-assumed",
    },
    dataSource: "live-mhclg",
  };
}

beforeEach(() => {
  vi.restoreAllMocks();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ONS IMD deprivation summary", () => {
  it("computes verified deciles for England, Wales, Scotland, and NI", () => {
    const edgeHill = computeImdSummary(1788, "England");
    expect(edgeHill).toEqual({
      imdRank: 1788,
      imdScaleTotal: 32844,
      imdDecile: 1,
      imdScaleName: "England IMD",
    });

    const cardiff = computeImdSummary(897, "Wales");
    expect(cardiff?.imdDecile).toBe(5);
    expect(cardiff?.imdScaleName).toBe("Wales WIMD");

    const edinburgh = computeImdSummary(2592, "Scotland");
    expect(edinburgh?.imdDecile).toBe(4);
    expect(edinburgh?.imdScaleName).toBe("Scotland SIMD");

    expect(computeImdSummary(null, "England")).toBeNull();
    expect(computeImdSummary(0, "England")).toBeNull();
  });

  it("PBT: always clamps decile to 1..10 across all four UK nations for any positive rank", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 50000 }),
        fc.constantFrom("England", "Wales", "Scotland", "Northern Ireland"),
        (rank, country) => {
          const res = computeImdSummary(rank, country);
          expect(res).not.toBeNull();
          expect(res!.imdDecile).toBeGreaterThanOrEqual(1);
          expect(res!.imdDecile).toBeLessThanOrEqual(10);
          expect(res!.imdScaleTotal).toBeGreaterThanOrEqual(res!.imdRank);
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe("Open-Meteo live outdoor air quality in fetchUkOpenContext", () => {
  it("flags elevated NO2/PM2.5 above WHO 2021 guidelines honestly", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url.includes("air-quality-api.open-meteo.com")) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                current: { european_aqi: 56, pm2_5: 12.1, pm10: 22.6, nitrogen_dioxide: 52.0 },
              }),
          });
        }
        if (url.includes("api.open-meteo.com")) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                current: { soil_moisture_0_to_1cm: 0.36, rain: 0.2, wind_speed_10m: 14 },
              }),
          });
        }
        if (url.includes("carbonintensity.org.uk")) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                data: [{ shortname: "North West England", data: [{ intensity: { forecast: 90, index: "low" }, generationmix: [{ fuel: "wind", perc: 60 }] }] }],
              }),
          });
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ items: [] }) });
      }),
    );

    const ctx = await fetchUkOpenContext({
      lat: 53.393,
      lng: -2.934,
      postcode: "L15 3JA",
      isEnglandOrWales: true,
      country: "England",
    });

    expect(ctx.airQuality.available).toBe(true);
    expect(ctx.airQuality.band).toBe("Moderate");
    expect(ctx.airQuality.no2UgM3).toBe(52);
    expect(ctx.airQuality.windowAdvice).toContain("NO2 52 ug/m3");
    expect(ctx.sourcesUsed).toContain("Open-Meteo Air Quality API");
  });

  it("never fabricates 0 PM2.5/NO2 when air-quality API fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url.includes("air-quality-api.open-meteo.com")) {
          return Promise.reject(new Error("timeout"));
        }
        if (url.includes("api.open-meteo.com")) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ current: { soil_moisture_0_to_1cm: 0.31, wind_speed_10m: 10 } }),
          });
        }
        return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
      }),
    );

    const ctx = await fetchUkOpenContext({
      lat: 53.393,
      lng: -2.934,
      postcode: "L15 3JB",
      isEnglandOrWales: true,
      country: "England",
    });

    expect(ctx.airQuality.available).toBe(false);
    expect(ctx.airQuality.pm25UgM3).toBeNull();
    expect(ctx.airQuality.no2UgM3).toBeNull();
    expect(ctx.airQuality.band).toBe("Unavailable");
  });
});

describe("Nation-gated UK Government retrofit grant signposting", () => {
  it("matches England Warm Homes: Local Grant strongly on IMD Decile 1 + EPC E", () => {
    const schemes = assessUkGrants({
      country: "England",
      epcBand: "E",
      imdDecile: 1,
      role: "council",
      cleanEnergyPct: 62,
    });
    const localGrant = schemes.find((s) => s.id === "warm-homes-local-grant");
    expect(localGrant?.fitLevel).toBe("strong");
    expect(schemes.some((s) => s.id === "warm-homes-social-housing")).toBe(true);
    expect(schemes.every((s) => !/guaranteed/i.test(s.whyRelevant + s.fundingSummary))).toBe(true);
  });

  it("never returns England-only grants for Wales or Scotland", () => {
    const wales = assessUkGrants({ country: "Wales", epcBand: "E", imdDecile: 2, role: "tenant" });
    expect(wales.some((s) => s.id === "warm-homes-nest-wales")).toBe(true);
    expect(wales.some((s) => s.id === "warm-homes-local-grant")).toBe(false);

    const scotland = assessUkGrants({ country: "Scotland", epcBand: "E", imdDecile: 2, role: "tenant" });
    expect(scotland.some((s) => s.id === "home-energy-scotland")).toBe(true);
    expect(scotland.some((s) => s.nation === "England")).toBe(false);
  });
});

describe("Council street priority triage and formula-safe CSV export", () => {
  it("ranks high-risk solid brick homes above modern insulated homes deterministically", () => {
    const coldBrick = buildRadarProperty(
      makeProp({
        certificateNumber: "cert-cold",
        uprn: "1001",
        label: "=CMD('bad'), 14 Cold Terrace",
        currentBand: "E",
        currentScore: 46,
        walls: "Solid brick, as built, no insulation (assumed)",
      }),
      53.398,
      -2.945,
      0,
      { indoorTempC: 16, indoorRhPct: 68 },
      SAMPLE_WEATHER,
    );

    const warmModern = buildRadarProperty(
      makeProp({
        certificateNumber: "cert-warm",
        uprn: "1002",
        label: "2 Modern Flat",
        currentBand: "B",
        currentScore: 84,
        walls: "Modern insulated cavity wall",
        audit: { assumedFields: [], riskFlags: [], dataConfidence: "measured" },
      }),
      53.398,
      -2.945,
      1,
      { indoorTempC: 16, indoorRhPct: 68 },
      SAMPLE_WEATHER,
    );

    const summary = rankCouncilTriage([warmModern, coldBrick], EDGE_HILL_POSTCODE);
    expect(summary.totalHomes).toBe(2);
    expect(summary.rows[0].certificateNumber).toBe("cert-cold");
    expect(summary.rows[0].rank).toBe(1);
    expect(summary.rows[0].tier).toBe("Immediate");
    expect(summary.rows[1].certificateNumber).toBe("cert-warm");

    const csv = buildCouncilTriageCsv(summary.rows, EDGE_HILL_POSTCODE, SAMPLE_WEATHER, null);
    const lines = csv.split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("Parliamentary Constituency");
    expect(lines[0]).toContain("NHS Health Board");
    // Formula injection must be neutralized with leading single quote
    expect(lines[1]).toContain(`"'=CMD('bad'), 14 Cold Terrace"`);
    expect(lines[1]).toContain("E08000012");
    expect(lines[1]).toContain("Liverpool Wavertree");
  });

  it("PBT: escapeCsvCell neutralizes leading spreadsheet formula characters", () => {
    fc.assert(
      fc.property(
        fc.constantFrom("=", "+", "-", "@"),
        fc.string({ minLength: 1, maxLength: 40 }),
        (prefix, rest) => {
          const cell = `${prefix}${rest}`;
          const escaped = escapeCsvCell(cell);
          const unquoted = escaped.startsWith('"') ? escaped.slice(1) : escaped;
          if (/^-?\d+(\.\d+)?$/.test(cell.trim())) {
            expect(unquoted).toBe(cell);
          } else {
            expect(unquoted.startsWith("'")).toBe(true);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
