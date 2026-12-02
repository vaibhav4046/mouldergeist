import { Suspense } from "react";
import { MoulderGeistCockpit } from "@/components/MoulderGeistCockpit";
import type { PersonaRole } from "@/lib/types";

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

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0D0A14]" />}>
      <MoulderGeistCockpit
        initialPostcode={initialPostcode}
        initialRole={initialRole}
        skipTourDefault={skipTourDefault}
      />
    </Suspense>
  );
}
