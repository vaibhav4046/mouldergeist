import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { lookupPostcode } from "@/lib/connectors/postcode-client";
import { lookupNearbyPostcodes } from "@/lib/connectors/postcode-client";
import { fetchEpcForPostcode } from "@/lib/connectors/epc-client";
import { fetchLiveWeather } from "@/lib/connectors/weather-client";
import { computeAwaabDeadlines } from "@/lib/awaab-clock";
import { buildRadarProperty } from "@/lib/radar-builder";
import type { IndoorAssumptions, RadarProperty, RadarResponse } from "@/lib/types";

const QuerySchema = z.object({
  postcode: z.string().trim().min(2).max(16).default("L15 3JA"),
  indoorTempC: z.coerce.number().min(10).max(26).default(19),
  indoorRhPct: z.coerce.number().min(30).max(90).default(62),
});

function bandFromAvgScore(score: number | null): string {
  if (score === null) return "—";
  if (score >= 92) return "A";
  if (score >= 81) return "B";
  if (score >= 69) return "C";
  if (score >= 55) return "D";
  if (score >= 39) return "E";
  if (score >= 21) return "F";
  return "G";
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const parsed = QuerySchema.safeParse({
    postcode: sp.get("postcode") ?? "L15 3JA",
    indoorTempC: sp.get("indoorTempC") ?? 19,
    indoorRhPct: sp.get("indoorRhPct") ?? 62,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid radar query parameters." },
      { status: 400 },
    );
  }

  try {
    const postcode = await lookupPostcode(parsed.data.postcode);
    const assumptions: IndoorAssumptions = {
      indoorTempC: parsed.data.indoorTempC,
      indoorRhPct: parsed.data.indoorRhPct,
    };

    const [weather, epcResult] = await Promise.all([
      fetchLiveWeather(postcode.latitude, postcode.longitude),
      fetchEpcForPostcode(postcode.normalized, postcode.isEnglandOrWales),
    ]);

    const properties: RadarProperty[] = epcResult.properties.map((prop, idx) =>
      buildRadarProperty(prop, postcode.latitude, postcode.longitude, idx, assumptions, weather),
    );

    // Adjacent postcode enrichment — England & Wales only
    if (postcode.isEnglandOrWales) {
      const adjacentPcs = await lookupNearbyPostcodes(
        postcode.latitude,
        postcode.longitude,
        350,
        3,
      ).catch(() => []);

      const adjTargets = adjacentPcs
        .filter((p) => p.isEnglandOrWales && p.normalized !== postcode.normalized)
        .slice(0, 2);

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
          for (let i = 0; i < adjEpcResults[pi].properties.length; i++) {
            const prop = adjEpcResults[pi].properties[i];
            if (seenCerts.has(prop.certificateNumber) || properties.length >= 24) continue;
            seenCerts.add(prop.certificateNumber);
            properties.push(
              buildRadarProperty(prop, p.latitude, p.longitude, i, assumptions, weather),
            );
          }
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
      epcDataSource: epcResult.source,
      properties,
      awaabPreview: computeAwaabDeadlines(fetchedAt),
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

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "s-maxage=120, stale-while-revalidate=300",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Radar lookup failed.";
    return NextResponse.json({ error: message }, { status: 404 });
  }
}
