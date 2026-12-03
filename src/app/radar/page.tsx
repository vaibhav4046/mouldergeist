import { Suspense } from "react";
import type { Metadata } from "next";
import { MoulderGeistCockpit } from "@/components/MoulderGeistCockpit";
import { lookupPostcode } from "@/lib/connectors/postcode-client";
import { buildRadarData } from "@/lib/radar-service";
import { fetchUkOpenContext, type UkOpenContext } from "@/lib/uk-open-data";
import type { PersonaRole, RadarResponse } from "@/lib/types";

interface RadarPageProps {
  searchParams: Promise<{
    postcode?: string;
    role?: string;
    skipTour?: string;
  }>;
}

export async function generateMetadata({ searchParams }: RadarPageProps): Promise<Metadata> {
  const sp = await searchParams;
  const pc = (sp.postcode?.trim() || "L15 3JA").toUpperCase();
  return {
    title: `${pc} Street Damp Atlas | MoulderGeist`,
    description: `Live UK satellite building-physics damp atlas, EPC fabric audit, outdoor air quality, and statutory guidance for ${pc}.`,
  };
}

function normalizeRole(raw?: string): PersonaRole {
  if (raw === "landlord" || raw === "council") return raw;
  return "tenant";
}

function withSoftTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise.catch(() => fallback),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

export default async function RadarPage({ searchParams }: RadarPageProps) {
  const sp = await searchParams;
  const initialPostcode = sp.postcode?.trim() || "L15 3JA";
  const initialRole = normalizeRole(sp.role);
  const skipTourDefault = sp.skipTour === "1";

  // Resolve postcode once, then fetch radar EPC/weather and UK open-data context
  // concurrently so cold fallback postcodes stay under 2s TTFB with full SSR HTML.
  let initialRadar: RadarResponse | null = null;
  let initialUkContext: UkOpenContext | null = null;

  try {
    const resolvedPostcode = await lookupPostcode(initialPostcode);
    const [radarResult, ukResult] = await Promise.all([
      buildRadarData({
        postcode: initialPostcode,
        indoorTempC: 19,
        indoorRhPct: 62,
        preloadedPostcode: resolvedPostcode,
      }),
      withSoftTimeout(
        fetchUkOpenContext({
          lat: resolvedPostcode.latitude,
          lng: resolvedPostcode.longitude,
          postcode: resolvedPostcode.normalized,
          isEnglandOrWales: resolvedPostcode.isEnglandOrWales,
          country: resolvedPostcode.country,
        }),
        1100,
        null,
      ),
    ]);
    initialRadar = radarResult;
    initialUkContext = ukResult;
  } catch {
    initialRadar = null;
  }

  return (
    <>
      <Suspense fallback={<div className="min-h-screen bg-[#120D1A]" />}>
        <MoulderGeistCockpit
          initialPostcode={initialPostcode}
          initialRole={initialRole}
          skipTourDefault={skipTourDefault}
          initialRadar={initialRadar}
          initialUkContext={initialUkContext}
        />
      </Suspense>

      {initialRadar && (
        <noscript>
          <section className="mx-auto max-w-4xl border-t border-[#F2E9D8]/20 bg-[#120D1A] p-6 text-sm text-[#F2E9D8]">
            <h1 className="font-display text-xl font-bold">
              MoulderGeist Street Ledger: {initialRadar.postcode.normalized} (
              {initialRadar.postcode.adminDistrict})
            </h1>
            <p className="mt-2 text-xs text-[#DDD3C0]">
              JavaScript is disabled. Showing live server-rendered GOV.UK EPC, ONS geography, and
              Open-Meteo condensation estimates ({initialRadar.weather.current.tempC.toFixed(1)}°C
              outside, {Math.round(initialRadar.weather.current.rhPct)}% outdoor RH
              {initialRadar.postcode.adminWard ? `, Ward: ${initialRadar.postcode.adminWard}` : ""}
              {initialRadar.postcode.imdDecile
                ? `, ${initialRadar.postcode.imdScaleName ?? "IMD"} Decile ${initialRadar.postcode.imdDecile}/10`
                : ""}
              {initialRadar.postcode.nhsHealthBoard
                ? `, ${initialRadar.postcode.nhsHealthBoard}`
                : ""}
              ).
            </p>
            {initialRadar.properties.length > 0 ? (
              <ul className="mt-4 space-y-2">
                {initialRadar.properties.slice(0, 12).map((item) => (
                  <li
                    key={item.property.certificateNumber}
                    className="rounded border border-[#F2E9D8]/20 p-3 text-xs"
                  >
                    <strong>{item.property.label}</strong> ({item.property.postcode}): EPC{" "}
                    {item.property.currentBand} ({item.property.currentScore}) · Modelled Damp Risk{" "}
                    {item.vtt.hauntScore}/100 · Corner {item.vtt.surfaceTempC.toFixed(1)}°C (
                    {Math.round(item.vtt.surfaceRhPct)}% RH) · {item.property.walls}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-xs text-[#FFB37A]">
                Zero England &amp; Wales domestic EPC records found for{" "}
                {initialRadar.postcode.normalized} ({initialRadar.postcode.country}).
              </p>
            )}
          </section>
        </noscript>
      )}
    </>
  );
}
