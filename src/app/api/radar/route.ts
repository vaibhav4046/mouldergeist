import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { lookupPostcode } from "@/lib/connectors/postcode-client";
import { fetchEpcForPostcode } from "@/lib/connectors/epc-client";
import { fetchLiveWeather } from "@/lib/connectors/weather-client";
import { assessVttRisk } from "@/lib/vtt-engine";
import { computeAwaabDeadlines } from "@/lib/awaab-clock";
import { assessMees2030 } from "@/lib/mees-2030";
import type { IndoorAssumptions, RadarProperty, RadarResponse } from "@/lib/types";

const QuerySchema = z.object({
  postcode: z.string().trim().min(2).max(16).default("L15 3JA"),
  indoorTempC: z.coerce.number().min(10).max(26).default(19),
  indoorRhPct: z.coerce.number().min(30).max(90).default(62),
});

function deterministicJitter(seedStr: string, index: number): { dLat: number; dLng: number } {
  let hash = 2166136261 ^ index;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const angle = ((hash >>> 0) % 360) * (Math.PI / 180);
  const radius = 0.00035 + (((hash >>> 8) % 100) / 100) * 0.0014;
  return {
    dLat: Math.sin(angle) * radius,
    dLng: Math.cos(angle) * radius * 1.45,
  };
}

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

    const properties: RadarProperty[] = epcResult.properties.map((prop, idx) => {
      const { dLat, dLng } = deterministicJitter(prop.uprn || prop.certificateNumber, idx);
      const vtt = assessVttRisk({
        wallDescription: prop.walls,
        indoor: assumptions,
        outdoorTempC: weather.current.tempC,
        outdoorRhPct: weather.current.rhPct,
        hourlyForecast: weather.hourly,
      });
      const mees = assessMees2030(prop.currentScore, prop.currentBand);
      return {
        property: prop,
        latitude: postcode.latitude + dLat,
        longitude: postcode.longitude + dLng,
        vtt,
        mees,
      };
    });

    const scannedCount = properties.length;
    const avgEpcScore =
      scannedCount > 0
        ? Math.round(
            properties.reduce((acc, p) => acc + p.property.currentScore, 0) / scannedCount,
          )
        : null;
    const belowC = properties.filter((p) => !p.mees.compliant2030).length;
    const criticalCount = properties.filter((p) => p.vtt.mascotState === "breach").length;
    const assumedCount = properties.filter((p) => p.property.audit.assumedFields.length > 0).length;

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
        assumedFabricRatePct: scannedCount > 0 ? Math.round((assumedCount / scannedCount) * 100) : 0,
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
