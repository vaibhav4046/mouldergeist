import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { assessVttRisk, saturationVapourPressurePa } from "@/lib/vtt-engine";
import {
  computeAwaabDeadlines,
  ENGLAND_WALES_BANK_HOLIDAYS_2026_2027,
} from "@/lib/awaab-clock";
import { assessMees2030 } from "@/lib/mees-2030";
import {
  auditAssumedFabric,
  deduplicateByLatestRegistration,
  fetchEpcForPostcode,
} from "@/lib/connectors/epc-client";
import { buildRadarProperty } from "@/lib/radar-builder";
import type { RawEpcSearchRow } from "@/lib/types";

describe("MoulderGeist Physics & Statutory PBT Suite", () => {
  it("1. Bounds: 0 <= hauntScore <= 100 and 0 <= vttIndex <= 6 for all valid inputs", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 10, max: 26, noNaN: true }),
        fc.double({ min: 25, max: 95, noNaN: true }),
        fc.double({ min: -10, max: 25, noNaN: true }),
        fc.double({ min: 30, max: 100, noNaN: true }),
        fc.double({ min: 0.15, max: 2.5, noNaN: true }),
        (indoorTempC, indoorRhPct, outdoorTempC, outdoorRhPct, uVal) => {
          const res = assessVttRisk({
            wallDescription: "Solid brick",
            indoor: { indoorTempC, indoorRhPct },
            outdoorTempC,
            outdoorRhPct,
            hourlyForecast: [],
            overrideWallUValue: uVal,
          });
          expect(res.hauntScore).toBeGreaterThanOrEqual(0);
          expect(res.hauntScore).toBeLessThanOrEqual(100);
          expect(res.vttIndex).toBeGreaterThanOrEqual(0);
          expect(res.vttIndex).toBeLessThanOrEqual(6);
        },
      ),
      { numRuns: 120 },
    );
  });

  it("2. Monotonicity: higher wall U-value with Tout < Tin never increases surfaceTempC", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 15, max: 24, noNaN: true }),
        fc.double({ min: -5, max: 14, noNaN: true }),
        fc.double({ min: 0.2, max: 1.2, noNaN: true }),
        fc.double({ min: 1.21, max: 2.5, noNaN: true }),
        (indoorTempC, outdoorTempC, lowU, highU) => {
          const coolWall = assessVttRisk({
            wallDescription: "Insulated",
            indoor: { indoorTempC, indoorRhPct: 60 },
            outdoorTempC,
            outdoorRhPct: 80,
            hourlyForecast: [],
            overrideWallUValue: lowU,
          });
          const leakyWall = assessVttRisk({
            wallDescription: "Solid brick",
            indoor: { indoorTempC, indoorRhPct: 60 },
            outdoorTempC,
            outdoorRhPct: 80,
            hourlyForecast: [],
            overrideWallUValue: highU,
          });
          expect(leakyWall.surfaceTempC).toBeLessThanOrEqual(coolWall.surfaceTempC);
        },
      ),
      { numRuns: 120 },
    );
  });

  it("3. Monotonicity: higher indoorRhPct never decreases surfaceRhPct or hauntScore", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 14, max: 22, noNaN: true }),
        fc.double({ min: -5, max: 15, noNaN: true }),
        fc.double({ min: 30, max: 60, noNaN: true }),
        fc.double({ min: 61, max: 95, noNaN: true }),
        (indoorTempC, outdoorTempC, lowRh, highRh) => {
          const rLow = assessVttRisk({
            wallDescription: "Solid brick, no insulation",
            indoor: { indoorTempC, indoorRhPct: lowRh },
            outdoorTempC,
            outdoorRhPct: 85,
            hourlyForecast: [],
          });
          const rHigh = assessVttRisk({
            wallDescription: "Solid brick, no insulation",
            indoor: { indoorTempC, indoorRhPct: highRh },
            outdoorTempC,
            outdoorRhPct: 85,
            hourlyForecast: [],
          });
          expect(rHigh.surfaceRhPct).toBeGreaterThanOrEqual(rLow.surfaceRhPct);
          expect(rHigh.hauntScore).toBeGreaterThanOrEqual(rLow.hauntScore);
        },
      ),
      { numRuns: 120 },
    );
  });

  it("4. Fuel-poverty shock: dropping Tin from 20°C to 14°C at constant vapour load increases surfaceRhPct", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 40, max: 75, noNaN: true }),
        fc.double({ min: -5, max: 12, noNaN: true }),
        (rhAt20, outdoorTempC) => {
          const eIn = (rhAt20 / 100) * saturationVapourPressurePa(20);
          const rhAt14 = Math.min(100, (eIn / saturationVapourPressurePa(14)) * 100);
          const warm = assessVttRisk({
            wallDescription: "Solid brick, no insulation",
            indoor: { indoorTempC: 20, indoorRhPct: rhAt20 },
            outdoorTempC,
            outdoorRhPct: 85,
            hourlyForecast: [],
          });
          const cold = assessVttRisk({
            wallDescription: "Solid brick, no insulation",
            indoor: { indoorTempC: 14, indoorRhPct: rhAt14 },
            outdoorTempC,
            outdoorRhPct: 85,
            hourlyForecast: [],
          });
          expect(cold.surfaceRhPct).toBeGreaterThanOrEqual(warm.surfaceRhPct);
          expect(cold.hauntScore).toBeGreaterThanOrEqual(warm.hauntScore);
        },
      ),
      { numRuns: 120 },
    );
  });

  it("5. Deduplication invariant: latest registrationDate always wins per UPRN regardless of shuffle", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 100000, max: 999999 }),
        fc.shuffledSubarray([
          { suffix: "old", date: "2018-04-01" },
          { suffix: "mid", date: "2021-06-15" },
          { suffix: "new", date: "2025-11-20" },
        ], { minLength: 3, maxLength: 3 }),
        (uprn, ordered) => {
          const rows: RawEpcSearchRow[] = ordered.map((item) => ({
            certificateNumber: `cert-${uprn}-${item.suffix}`,
            uprn: String(uprn),
            registrationDate: item.date,
          }));
          const deduped = deduplicateByLatestRegistration(rows);
          expect(deduped).toHaveLength(1);
          expect(deduped[0].registrationDate).toBe("2025-11-20");
          expect(deduped[0].certificateNumber).toBe(`cert-${uprn}-new`);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("6. Assumed-fabric audit: any field containing 'assumed' populates assumedFields", () => {
    fc.assert(
      fc.property(
        fc.constantFrom("assumed", "ASSUMED", "AsSuMeD"),
        fc.string({ minLength: 1, maxLength: 20 }),
        (assumedToken, prefix) => {
          const audit = auditAssumedFabric({
            walls: `${prefix} (${assumedToken})`,
            roofs: "Pitched, 270 mm loft insulation",
            floors: "Suspended insulated",
            windows: "Fully double glazed",
            heating: "Boiler and radiators, mains gas",
          });
          expect(audit.assumedFields).toContain("Walls");
          expect(audit.dataConfidence).not.toBe("measured");
        },
      ),
      { numRuns: 100 },
    );
  });

  it("7. Awaab's Law clock: working-day deadlines land Mon-Fri off bank holidays, emergency is +24h", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 500 }),
        (dayOffset) => {
          const base = new Date(Date.UTC(2026, 0, 1, 10, 30, 0) + dayOffset * 86_400_000);
          const d = computeAwaabDeadlines(base.toISOString());
          expect(Date.parse(d.emergency24hIso) - Date.parse(d.reportedAtIso)).toBe(86_400_000);

          for (const iso of [
            d.investigation10wdIso,
            d.writtenSummary3wdIso,
            d.safetyWork5wdIso,
            d.preventativeStart5wdIso,
          ]) {
            const dt = new Date(iso);
            const weekday = dt.getUTCDay();
            expect(weekday).toBeGreaterThanOrEqual(1);
            expect(weekday).toBeLessThanOrEqual(5);
            expect(ENGLAND_WALES_BANK_HOLIDAYS_2026_2027.has(iso.slice(0, 10))).toBe(false);
          }
        },
      ),
      { numRuns: 120 },
    );
  });

  it("8. Regional boundary guard & MEES cap bounds: non-EW returns empty EPC and MEES cap >= 0", async () => {
    const scot = await fetchEpcForPostcode("EH1 1YZ", false);
    expect(scot.properties).toEqual([]);
    expect(scot.source).toBe("outside-ew-scope");

    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100 }),
        fc.integer({ min: 0, max: 500000 }),
        fc.integer({ min: 0, max: 20000 }),
        (score, valueGBP, priorSpend) => {
          const mees = assessMees2030(score, "D", valueGBP, priorSpend);
          expect(mees.effectiveCapGBP).toBeGreaterThanOrEqual(0);
          expect(mees.effectiveCapGBP).toBeLessThanOrEqual(10000);
          expect(mees.remainingCapGBP).toBeGreaterThanOrEqual(0);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("9. buildRadarProperty keeps coordinate jitter within 0.003 deg of postcode anchor", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 49.0, max: 61.0, noNaN: true }),
        fc.double({ min: -8.0, max: 2.0, noNaN: true }),
        fc.integer({ min: 0, max: 50 }),
        fc.string({ minLength: 4, maxLength: 16 }),
        (anchorLat, anchorLng, index, uprn) => {
          const built = buildRadarProperty(
            {
              certificateNumber: `cert-${uprn}`,
              uprn,
              label: "Test Home",
              postcode: "L15 3JA",
              postTown: "Liverpool",
              council: "Liverpool",
              registrationDate: "2024-01-15",
              currentBand: "D",
              currentScore: 60,
              potentialBand: "C",
              potentialScore: 76,
              totalFloorAreaSqm: 82,
              walls: "Solid brick, no insulation",
              roofs: "Pitched, 150 mm loft insulation",
              floors: "Suspended, no insulation (assumed)",
              windows: "Fully double glazed",
              heating: "Boiler and radiators, mains gas",
              enriched: true,
              audit: auditAssumedFabric({
                walls: "Solid brick, no insulation",
                roofs: "Pitched, 150 mm loft insulation",
                floors: "Suspended, no insulation (assumed)",
                windows: "Fully double glazed",
                heating: "Boiler and radiators, mains gas",
              }),
              dataSource: "live-mhclg",
            },
            anchorLat,
            anchorLng,
            index,
            { indoorTempC: 19, indoorRhPct: 62 },
            {
              latitude: anchorLat,
              longitude: anchorLng,
              fetchedAt: "2026-12-01T12:00:00Z",
              current: {
                tempC: 7,
                rhPct: 85,
                dewPointC: 4.6,
                precipitationMm: 0,
                windSpeedKmh: 12,
                surfacePressureHpa: 1012,
              },
              hourly: [],
              dataSource: "live-open-meteo",
            },
          );
          expect(Number.isFinite(built.latitude)).toBe(true);
          expect(Number.isFinite(built.longitude)).toBe(true);
          expect(Math.abs(built.latitude - anchorLat)).toBeLessThan(0.003);
          expect(Math.abs(built.longitude - anchorLng)).toBeLessThan(0.003);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("10. assessVttRisk handles arbitrary hourlyForecast lengths (0..12) and extreme outdoor temps (-10..25C) keeping vttIndex finite in [0,6] and hauntScore integer in [0,100]", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            time: fc.constant("1970-01-01T00:00:00.000Z"),
            tempC: fc.double({ min: -10, max: 25, noNaN: true }),
            rhPct: fc.double({ min: 30, max: 100, noNaN: true }),
            dewPointC: fc.double({ min: -20, max: 25, noNaN: true }),
            precipitationMm: fc.double({ min: 0, max: 50, noNaN: true }),
          }),
          { minLength: 0, maxLength: 12 },
        ),
        fc.double({ min: -10, max: 25, noNaN: true }),
        fc.double({ min: 15, max: 24, noNaN: true }),
        fc.double({ min: 40, max: 85, noNaN: true }),
        (hourlyForecast, outdoorTempC, indoorTempC, indoorRhPct) => {
          const res = assessVttRisk({
            wallDescription: "Solid brick",
            indoor: { indoorTempC, indoorRhPct },
            outdoorTempC,
            outdoorRhPct: 80,
            hourlyForecast,
          });
          expect(Number.isFinite(res.vttIndex)).toBe(true);
          expect(res.vttIndex).toBeGreaterThanOrEqual(0);
          expect(res.vttIndex).toBeLessThanOrEqual(6);
          expect(Number.isInteger(res.hauntScore)).toBe(true);
          expect(res.hauntScore).toBeGreaterThanOrEqual(0);
          expect(res.hauntScore).toBeLessThanOrEqual(100);
        },
      ),
      { numRuns: 150 },
    );
  });
});
