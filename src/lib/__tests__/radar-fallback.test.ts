// Radar fallback rescue: a primary-empty commercial/campus postcode
// (L3 5TR holds no domestic EPCs) must be rescued by the nearby-postcode
// fallback wave, using only real data sources (cached EPC snapshots in a
// keyless environment, live MHCLG where a key exists). No fabricated homes.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@/lib/cache", () => ({
  cacheGet: vi.fn(() => Promise.resolve(null)),
  cacheSet: vi.fn(() => Promise.resolve()),
}));

import { buildRadarData } from "@/lib/radar-service";

function okJson(body: unknown): Promise<Response> {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

describe("radar fallback rescue for primary-empty postcodes", () => {
  beforeEach(() => {
    delete process.env.EPC_API_KEY;
    vi.spyOn(globalThis, "fetch").mockImplementation((input: unknown) => {
      const url = String(input);
      if (url.includes("api.postcodes.io/postcodes/L35TR")) {
        return okJson({
          result: {
            postcode: "L3 5TR",
            latitude: 53.4109,
            longitude: -2.9967,
            country: "England",
            admin_district: "Liverpool",
            admin_ward: "Central",
            region: "North West",
            lsoa: "E01034405",
            index_of_multiple_deprivation: 15000,
            codes: { admin_district: "E08000012", lsoa: "E01034405" },
          },
        });
      }
      if (url.includes("api.postcodes.io/postcodes?lon=")) {
        return okJson({
          result: [
            {
              postcode: "L7 4JW",
              latitude: 53.405,
              longitude: -2.97,
              country: "England",
              admin_district: "Liverpool",
              admin_ward: "Picton",
              region: "North West",
            },
            {
              postcode: "L7 7HA",
              latitude: 53.408,
              longitude: -2.98,
              country: "England",
              admin_district: "Liverpool",
              admin_ward: "Picton",
              region: "North West",
            },
            {
              postcode: "L8 1AA",
              latitude: 53.4,
              longitude: -2.96,
              country: "England",
              admin_district: "Liverpool",
              admin_ward: "Princes Park",
              region: "North West",
            },
          ],
        });
      }
      // Open-Meteo down: the weather client falls back to its built-in
      // clearly-labelled fallback snapshot, which is fine for this test.
      return Promise.resolve(new Response("unavailable", { status: 500 }));
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rescues L3 5TR with the nearest residential snapshot home and says so", async () => {
    const res = await buildRadarData({ postcode: "L3 5TR" });

    expect(res.properties.length).toBeGreaterThanOrEqual(1);
    expect(
      res.properties.some(
        (p) =>
          p.property.label === "L7 4JW Student Terrace" ||
          p.property.certificateNumber === "snapshot-l7-4jw-1",
      ),
    ).toBe(true);
    expect(res.radiusExpansionNote).toBeDefined();
    expect(res.radiusExpansionNote).toContain("1.2 km");
    expect(res.kpis.scannedCount).toBe(res.properties.length);
    // Keyless rescue comes from cached snapshots, so the response-level
    // source label must say so rather than claiming live MHCLG data.
    expect(res.epcDataSource).toBe("cached-snapshot");
  }, 30_000);
});
