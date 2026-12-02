import { Suspense } from "react";
import { MoulderGeistCockpit } from "@/components/MoulderGeistCockpit";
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

function normalizeRole(raw?: string): PersonaRole {
  if (raw === "landlord" || raw === "council") return raw;
  return "tenant";
}

export default async function RadarPage({ searchParams }: RadarPageProps) {
  const sp = await searchParams;
  const initialPostcode = sp.postcode?.trim() || "L15 3JA";
  const initialRole = normalizeRole(sp.role);
  const skipTourDefault = sp.skipTour === "1";

  // Server-hydrate initial postcode & UK context so SSR ships real homes, KPIs, and weather
  // immediately (zero "Loading..." / zeroed KPIs on first byte, and usable even without JS)
  let initialRadar: RadarResponse | null = null;
  let initialUkContext: UkOpenContext | null = null;

  try {
    initialRadar = await buildRadarData({
      postcode: initialPostcode,
      indoorTempC: 19,
      indoorRhPct: 62,
    });
    if (initialRadar) {
      initialUkContext = await fetchUkOpenContext({
        lat: initialRadar.postcode.latitude,
        lng: initialRadar.postcode.longitude,
        postcode: initialRadar.postcode.normalized,
        isEnglandOrWales: initialRadar.postcode.isEnglandOrWales,
        country: initialRadar.postcode.country,
      }).catch(() => null);
    }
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
              MoulderGeist Street Ledger — {initialRadar.postcode.normalized} (
              {initialRadar.postcode.adminDistrict})
            </h1>
            <p className="mt-2 text-xs text-[#DDD3C0]">
              JavaScript is disabled. Showing live server-rendered GOV.UK EPC and Open-Meteo
              condensation estimates ({initialRadar.weather.current.tempC.toFixed(1)}°C outside,{" "}
              {Math.round(initialRadar.weather.current.rhPct)}% outdoor RH).
            </p>
            {initialRadar.properties.length > 0 ? (
              <ul className="mt-4 space-y-2">
                {initialRadar.properties.slice(0, 12).map((item) => (
                  <li
                    key={item.property.certificateNumber}
                    className="rounded border border-[#F2E9D8]/20 p-3 text-xs"
                  >
                    <strong>{item.property.label}</strong> ({item.property.postcode}) — EPC{" "}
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
