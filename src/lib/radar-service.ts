import { lookupPostcode, lookupNearbyPostcodes } from "@/lib/connectors/postcode-client";
import { fetchEpcForPostcode } from "@/lib/connectors/epc-client";
import { fetchLiveWeather } from "@/lib/connectors/weather-client";
import { computeAwaabDeadlines } from "@/lib/awaab-clock";
import { buildRadarProperty } from "@/lib/radar-builder";
import { cacheGet, cacheSet } from "@/lib/cache";
import { singleFlight } from "@/lib/single-flight";
import type { IndoorAssumptions, PostcodeInfo, RadarProperty, RadarResponse } from "@/lib/types";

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

function postcodeSector(normalized: string): string {
  const parts = normalized.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] ?? normalized;
  return `${parts[0]} ${parts[1][0] ?? ""}`.trim();
}

// Non-geographic / institutional UK outcodes (e.g. L69 University of Liverpool)
// rarely hold domestic EPCs. Deprioritising them lets campus postcodes like
// L3 5TR reach adjacent residential terraces (e.g. L7 7HA at 180 m) in a
// single parallel lookup wave.
const INSTITUTIONAL_OUTCODE_RE = /^(L69|M99|EC99|SW99|W1A|E98|SE99|N1C|BS98|B99|G58|EH99)\b/i;

function selectFallbackTargets(
  nearby: PostcodeInfo[],
  primary: PostcodeInfo,
  maxTargets: number,
): PostcodeInfo[] {
  const eligible = nearby.filter(
    (p) => p.isEnglandOrWales && p.normalized !== primary.normalized,
  );
  if (eligible.length <= maxTargets) return eligible;

  const primarySector = postcodeSector(primary.normalized);
  const picked: PostcodeInfo[] = [];
  const seen = new Set<string>();
  const sectorCounts = new Map<string, number>();

  const tryAdd = (p: PostcodeInfo, maxPerSector: number): boolean => {
    if (picked.length >= maxTargets || seen.has(p.normalized)) return false;
    const sec = postcodeSector(p.normalized);
    const count = sectorCounts.get(sec) ?? 0;
    if (count >= maxPerSector) return false;
    seen.add(p.normalized);
    sectorCounts.set(sec, count + 1);
    picked.push(p);
    return true;
  };

  // Pass 1: closest non-institutional postcodes in different sectors first
  for (const p of eligible) {
    if (INSTITUTIONAL_OUTCODE_RE.test(p.normalized)) continue;
    if (postcodeSector(p.normalized) === primarySector) continue;
    tryAdd(p, 2);
  }
  // Pass 2: closest non-institutional postcodes in any sector (covers dense city centres like L1 8JQ / L1 1JD)
  for (const p of eligible) {
    if (INSTITUTIONAL_OUTCODE_RE.test(p.normalized)) continue;
    tryAdd(p, 4);
  }
  // Pass 3: fill any remaining slots by distance
  for (const p of eligible) {
    tryAdd(p, maxTargets);
  }

  return picked;
}

/**
 * Shared server-side radar loader used by both GET /api/radar and /radar SSR.
 * Runs postcode nearby discovery concurrently with weather and primary EPC so
 * commercial/campus England & Wales postcodes (L1 1JD, L1 8JQ, L3 5TR) resolve
 * nearest residential terraces within 1.2 km in a single fast fallback wave.
 * Never fabricates EPC records outside England & Wales (Scotland / NI).
 */
export async function buildRadarData(params: {
  postcode: string;
  indoorTempC?: number;
  indoorRhPct?: number;
  preloadedPostcode?: PostcodeInfo;
}): Promise<RadarResponse> {
  const indoorTempC = params.indoorTempC ?? 19;
  const indoorRhPct = params.indoorRhPct ?? 62;
  const cacheKey = `radar-v4:${params.postcode.replace(/\s+/g, "").toUpperCase()}:${indoorTempC}:${indoorRhPct}`;
  const cached = await cacheGet<RadarResponse>(cacheKey);
  if (cached) return cached;

  return singleFlight(cacheKey, async () => {
    const cachedAgain = await cacheGet<RadarResponse>(cacheKey);
    if (cachedAgain) return cachedAgain;

    const postcode = params.preloadedPostcode ?? (await lookupPostcode(params.postcode));
  const assumptions: IndoorAssumptions = { indoorTempC, indoorRhPct };

  // Run weather, primary EPC, and nearby postcode discovery concurrently in Wave 1
  const [weather, epcResult, nearbyAll] = await Promise.all([
    fetchLiveWeather(postcode.latitude, postcode.longitude),
    fetchEpcForPostcode(postcode.normalized, postcode.isEnglandOrWales, {
      maxEnriched: 6,
      timeoutMs: 3500,
    }),
    postcode.isEnglandOrWales
      ? lookupNearbyPostcodes(postcode.latitude, postcode.longitude, 1200, 100).catch(() => [])
      : Promise.resolve([] as PostcodeInfo[]),
  ]);

  let epcDataSource = epcResult.source;
  let radiusExpansionNote: string | undefined;

  const properties: RadarProperty[] = epcResult.properties.map((prop, idx) =>
    buildRadarProperty(prop, postcode.latitude, postcode.longitude, idx, assumptions, weather),
  );

  // Adjacent residential postcode enrichment (England & Wales only)
  if (postcode.isEnglandOrWales && nearbyAll.length > 0) {
    const primaryWasEmpty = properties.length === 0;
    const adjTargets = primaryWasEmpty
      ? selectFallbackTargets(nearbyAll, postcode, 10)
      : nearbyAll
          .filter((p) => p.isEnglandOrWales && p.normalized !== postcode.normalized)
          .slice(0, 2);

    if (adjTargets.length > 0) {
      const seenCerts = new Set<string>(
        properties.map((p) => p.property.certificateNumber),
      );

      // Stream fallback results in parallel with a soft 1400 ms budget once
      // residential homes are found, preventing one slow MHCLG postcode from
      // dragging cold SSR TTFB past 2s. Primary-empty postcodes (L3 5TR)
      // enrich 2 homes per nearby postcode so the rescued atlas is a real
      // street, not a 5-home stub.
      // The response-level source label must reflect what actually rescued
      // the atlas: a keyless environment rescues from cached snapshots, and
      // calling that "live-mhclg" would mislabel the badge.
      const rescuedSources = new Set<string>();

      await new Promise<void>((resolve) => {
        let settled = 0;
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          clearTimeout(softTimer);
          clearTimeout(hardTimer);
          resolve();
        };

        const softTimer = setTimeout(() => {
          if (properties.length > 0) finish();
        }, 1400);
        const hardTimer = setTimeout(finish, 1800);

        for (const p of adjTargets) {
          void fetchEpcForPostcode(p.normalized, true, {
            maxEnriched: 2,
            timeoutMs: 1600,
          })
            .catch(() => ({ properties: [], source: "none-found" as const }))
            .then((res) => {
              if (!done) {
                let added = 0;
                for (let i = 0; i < res.properties.length; i++) {
                  const prop = res.properties[i];
                  if (seenCerts.has(prop.certificateNumber) || properties.length >= 24) continue;
                  seenCerts.add(prop.certificateNumber);
                  properties.push(
                    buildRadarProperty(prop, p.latitude, p.longitude, i, assumptions, weather),
                  );
                  added += 1;
                }
                if (added > 0) rescuedSources.add(res.source);
              }
              settled += 1;
              if (properties.length >= 24 || settled >= adjTargets.length) {
                finish();
              }
            });
        }
      });

      if (primaryWasEmpty && properties.length > 0) {
        epcDataSource = rescuedSources.has("live-mhclg")
          ? "live-mhclg"
          : "cached-snapshot";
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

  // Shorten TTL when weather or EPC degraded to fallback so transient upstream
  // blips never poison the cache for 5 minutes.
  const isDegraded =
    weather.dataSource === "cached-fallback" || epcDataSource === "cached-snapshot";
  await cacheSet(cacheKey, payload, isDegraded ? 20 : 300);
  return payload;
  });
}
