import { lookupPostcode, lookupNearbyPostcodes } from "@/lib/connectors/postcode-client";
import { fetchEpcForPostcode } from "@/lib/connectors/epc-client";
import { fetchLiveWeather } from "@/lib/connectors/weather-client";
import { computeAwaabDeadlines } from "@/lib/awaab-clock";
import { buildRadarProperty } from "@/lib/radar-builder";
import { cacheGet, cacheSet } from "@/lib/cache";
import type { IndoorAssumptions, RadarProperty, RadarResponse } from "@/lib/types";

function bandFromAvgScore(score: number | null): string {
  if (score === null) return "N/A";
  if (score >= 92) return "A";
  if (score >= 81) return "B";
  if (score >= 69) return "C";
  if (score >= 55) return "D";
  if (score >= 39) return "E";
  if (score >= 21) return "F";
  return "G";
}

/**
 * Shared server-side radar loader used by both GET /api/radar and /radar SSR.
 * Handles England & Wales progressive residential radius expansion when a
 * central-city commercial or campus postcode (e.g. L1 1JD, L1 8JQ, L3 5TR)
 * has zero domestic EPCs directly registered at its exact centroid.
 * Never fabricates EPC records outside England & Wales (Scotland / NI).
 */
export async function buildRadarData(params: {
  postcode: string;
  indoorTempC?: number;
  indoorRhPct?: number;
}): Promise<RadarResponse> {
  const indoorTempC = params.indoorTempC ?? 19;
  const indoorRhPct = params.indoorRhPct ?? 62;
  const cacheKey = `radar-v2:${params.postcode.replace(/\s+/g, "").toUpperCase()}:${indoorTempC}:${indoorRhPct}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return cached as RadarResponse;

  const postcode = await lookupPostcode(params.postcode);
  const assumptions: IndoorAssumptions = { indoorTempC, indoorRhPct };

  const [weather, epcResult] = await Promise.all([
    fetchLiveWeather(postcode.latitude, postcode.longitude),
    fetchEpcForPostcode(postcode.normalized, postcode.isEnglandOrWales),
  ]);

  let epcDataSource = epcResult.source;
  let radiusExpansionNote: string | undefined;

  const properties: RadarProperty[] = epcResult.properties.map((prop, idx) =>
    buildRadarProperty(prop, postcode.latitude, postcode.longitude, idx, assumptions, weather),
  );

  // Adjacent residential postcode enrichment (England & Wales only)
  if (postcode.isEnglandOrWales) {
    const primaryWasEmpty = properties.length === 0;
    const searchRadiusM = primaryWasEmpty ? 1200 : 350;
    const searchLimit = primaryWasEmpty ? 14 : 3;
    const maxAdjToQuery = primaryWasEmpty ? 10 : 2;

    const adjacentPcs = await lookupNearbyPostcodes(
      postcode.latitude,
      postcode.longitude,
      searchRadiusM,
      searchLimit,
    ).catch(() => []);

    const adjTargets = adjacentPcs
      .filter((p) => p.isEnglandOrWales && p.normalized !== postcode.normalized)
      .slice(0, maxAdjToQuery);

    if (adjTargets.length > 0) {
      const adjEpcResults = await Promise.all(
        adjTargets.map((p) =>
          fetchEpcForPostcode(p.normalized, true).catch(() => ({
            properties: [],
            source: "none-found" as const,
          })),
        ),
      );

      const seenCerts = new Set<string>(
        properties.map((p) => p.property.certificateNumber),
      );

      for (let pi = 0; pi < adjTargets.length; pi++) {
        const p = adjTargets[pi];
        const res = adjEpcResults[pi];
        for (let i = 0; i < res.properties.length; i++) {
          const prop = res.properties[i];
          if (seenCerts.has(prop.certificateNumber) || properties.length >= 24) continue;
          seenCerts.add(prop.certificateNumber);
          properties.push(
            buildRadarProperty(prop, p.latitude, p.longitude, i, assumptions, weather),
          );
        }
        if (properties.length >= 24) break;
      }

      if (primaryWasEmpty && properties.length > 0) {
        epcDataSource = "live-mhclg";
        radiusExpansionNote = `No domestic EPCs registered directly at ${postcode.normalized} (commercial/campus postcode). Showing ${properties.length} nearest residential EPC homes within 1.2 km.`;
      }
    }
  }

  const scannedCount = properties.length;
  const avgEpcScore =
    scannedCount > 0
      ? Math.round(
          properties.reduce((acc, p) => acc + p.property.currentScore, 0) / scannedCount,
        )
      : null;
  const belowC = properties.filter((p) => !p.mees.compliant2030).length;
  const criticalCount = properties.filter((p) => p.vtt.mascotState === "breach").length;
  const assumedCount = properties.filter(
    (p) => p.property.audit.assumedFields.length > 0,
  ).length;

  const fetchedAt = new Date().toISOString();
  const payload: RadarResponse = {
    fetchedAt,
    postcode,
    weather,
    assumptions,
    epcDataSource,
    ...(radiusExpansionNote ? { radiusExpansionNote } : {}),
    properties,
    awaabPreview: computeAwaabDeadlines(
      fetchedAt,
      undefined,
      postcode.country === "England",
      postcode.country,
    ),
    kpis: {
      scannedCount,
      avgEpcScore,
      avgEpcBand: bandFromAvgScore(avgEpcScore),
      belowCPercent: scannedCount > 0 ? Math.round((belowC / scannedCount) * 100) : 0,
      criticalMouldCount: criticalCount,
      assumedFabricRatePct:
        scannedCount > 0 ? Math.round((assumedCount / scannedCount) * 100) : 0,
    },
  };

  await cacheSet(cacheKey, payload, 300);
  return payload;
}
