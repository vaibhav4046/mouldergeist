import { Suspense } from "react";
import { headers } from "next/headers";
import { MoulderGeistCockpit } from "@/components/MoulderGeistCockpit";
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

// Fetch the first radar payload on the server so the first paint already
// shows real KPIs (homes scanned, avg EPC, mould counts) instead of
// "Loading…" and zeroed counts. Failures fall back to null — the cockpit
// then fetches client-side exactly as before.
async function fetchInitialRadar(postcode: string): Promise<RadarResponse | null> {
  try {
    const host = (await headers()).get("host");
    if (!host) return null;
    const protocol = host.includes("localhost") || host.startsWith("127.") ? "http" : "https";
    const res = await fetch(
      `${protocol}://${host}/api/radar?postcode=${encodeURIComponent(postcode)}&indoorTempC=19&indoorRhPct=62`,
      { cache: "no-store", signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as RadarResponse;
    if (!data || !Array.isArray(data.properties)) return null;
    return data;
  } catch {
    return null;
  }
}

export default async function RadarPage({ searchParams }: RadarPageProps) {
  const sp = await searchParams;
  const initialPostcode = sp.postcode?.trim() || "L15 3JA";
  const initialRole = normalizeRole(sp.role);
  const skipTourDefault = sp.skipTour === "1";
  const initialRadar = await fetchInitialRadar(initialPostcode);

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0D0A14] px-4 text-center text-sm text-[#F2E9D8]">
          Loading the satellite atlas for {initialPostcode}…
        </div>
      }
    >
      <MoulderGeistCockpit
        initialPostcode={initialPostcode}
        initialRole={initialRole}
        skipTourDefault={skipTourDefault}
        initialRadar={initialRadar}
      />
    </Suspense>
  );
}
