"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TelemetryHeader } from "@/components/TelemetryHeader";
import { RadarMap } from "@/components/RadarMap";
import { HygrothermalHud } from "@/components/HygrothermalHud";
import { ExorcismDrawer } from "@/components/ExorcismDrawer";
import { KpiStrip } from "@/components/KpiStrip";
import { RegionalBoundaryBanner } from "@/components/RegionalBoundaryBanner";
import { type DistrictToastPayload, SpookyDistrictToast } from "@/components/SpookyAssets";
import { assessVttRisk, saturationVapourPressurePa } from "@/lib/vtt-engine";
import { assessMees2030 } from "@/lib/mees-2030";
import type {
  EpcProperty,
  IndoorAssumptions,
  MascotState,
  NearbyStreamResponse,
  PersonaRole,
  RadarProperty,
  RadarResponse,
} from "@/lib/types";

function bandFromScore(score: number | null): string {
  if (score === null) return "—";
  if (score >= 92) return "A";
  if (score >= 81) return "B";
  if (score >= 69) return "C";
  if (score >= 55) return "D";
  if (score >= 39) return "E";
  if (score >= 21) return "F";
  return "G";
}

export function MoulderGeistCockpit() {
  const [radar, setRadar] = useState<RadarResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState<PersonaRole>("tenant");
  const [selectedCert, setSelectedCert] = useState<string | null>(null);
  const [assumptions, setAssumptions] = useState<IndoorAssumptions>({
    indoorTempC: 19,
    indoorRhPct: 62,
  });
  const [streaming, setStreaming] = useState(false);
  const [discoveredPostcodesCount, setDiscoveredPostcodesCount] = useState(1);
  const [districtToast, setDistrictToast] = useState<DistrictToastPayload | null>(null);

  const discoveredPostcodesRef = useRef<Set<string>>(new Set());
  const streamingRef = useRef(false);
  const toastTimerRef = useRef<number | undefined>(undefined);
  const assumptionsRef = useRef(assumptions);
  assumptionsRef.current = assumptions;

  const scanPostcode = useCallback(async (postcode: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/radar?postcode=${encodeURIComponent(postcode)}&indoorTempC=${assumptionsRef.current.indoorTempC}&indoorRhPct=${assumptionsRef.current.indoorRhPct}`,
      );
      const data = (await res.json()) as RadarResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? `Radar request failed (${res.status})`);
      }
      const nextSet = new Set<string>([data.postcode.normalized]);
      for (const item of data.properties) {
        if (item.property.postcode) nextSet.add(item.property.postcode);
      }
      discoveredPostcodesRef.current = nextSet;
      setDiscoveredPostcodesCount(nextSet.size);
      setRadar(data);
      const isDesktop = typeof window !== "undefined" && window.innerWidth >= 1024;
      setSelectedCert(
        isDesktop ? (data.properties[0]?.property.certificateNumber ?? null) : null,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load radar telemetry.");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRoamStream = useCallback(async (lat: number, lng: number) => {
    if (streamingRef.current) return;
    streamingRef.current = true;
    setStreaming(true);
    try {
      const exclude = Array.from(discoveredPostcodesRef.current).join(",");
      const res = await fetch(
        `/api/radar/nearby?lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}&indoorTempC=${assumptionsRef.current.indoorTempC}&indoorRhPct=${assumptionsRef.current.indoorRhPct}&exclude=${encodeURIComponent(exclude)}&limit=3`,
      );
      if (!res.ok) return;
      const data = (await res.json()) as NearbyStreamResponse;
      if (!data.discoveredPostcodes.length && !data.properties.length) return;

      for (const pc of data.discoveredPostcodes) {
        discoveredPostcodesRef.current.add(pc);
      }
      setDiscoveredPostcodesCount(discoveredPostcodesRef.current.size);

      let addedHomes = 0;
      setRadar((prev) => {
        if (!prev) return prev;
        const existingCerts = new Set(prev.properties.map((p) => p.property.certificateNumber));
        const fresh = data.properties.filter(
          (p) => !existingCerts.has(p.property.certificateNumber),
        );
        addedHomes = fresh.length;
        const merged = [...prev.properties, ...fresh].slice(0, 60);
        return {
          ...prev,
          weather: data.weather,
          properties: merged,
        };
      });

      const activePc = data.activePostcode;
      if (activePc) {
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        setDistrictToast({
          id: Date.now(),
          postcode: activePc.normalized,
          ward: activePc.adminWard ?? activePc.adminDistrict,
          district: activePc.adminDistrict,
          addedHomes: addedHomes || data.properties.length,
        });
        toastTimerRef.current = window.setTimeout(() => setDistrictToast(null), 3600);
      }
    } catch {
      // Ignore transient network hiccups while roaming smoothly
    } finally {
      streamingRef.current = false;
      setStreaming(false);
    }
  }, []);

  useEffect(() => {
    scanPostcode("L15 3JA");
  }, [scanPostcode]);

  const liveProperties: RadarProperty[] = useMemo(() => {
    if (!radar) return [];
    return radar.properties.map((item) => {
      const vtt = assessVttRisk({
        wallDescription: item.property.walls,
        indoor: assumptions,
        outdoorTempC: radar.weather.current.tempC,
        outdoorRhPct: radar.weather.current.rhPct,
        hourlyForecast: radar.weather.hourly,
      });
      return {
        ...item,
        vtt,
        mees: assessMees2030(item.property.currentScore, item.property.currentBand),
      };
    });
  }, [radar, assumptions]);

  const liveKpis = useMemo(() => {
    if (!radar) {
      return {
        scannedCount: 0,
        avgEpcScore: null,
        avgEpcBand: "—",
        belowCPercent: 0,
        criticalMouldCount: 0,
        assumedFabricRatePct: 0,
      };
    }
    const scannedCount = liveProperties.length;
    const avgEpcScore =
      scannedCount > 0
        ? Math.round(
            liveProperties.reduce((acc, p) => acc + p.property.currentScore, 0) / scannedCount,
          )
        : null;
    const belowC = liveProperties.filter((p) => !p.mees.compliant2030).length;
    const criticalMouldCount = liveProperties.filter(
      (p) => p.vtt.mascotState === "breach",
    ).length;
    const assumedCount = liveProperties.filter(
      (p) => p.property.audit.assumedFields.length > 0,
    ).length;

    return {
      scannedCount,
      avgEpcScore,
      avgEpcBand: bandFromScore(avgEpcScore),
      belowCPercent: scannedCount > 0 ? Math.round((belowC / scannedCount) * 100) : 0,
      criticalMouldCount,
      assumedFabricRatePct:
        scannedCount > 0 ? Math.round((assumedCount / scannedCount) * 100) : 0,
    };
  }, [radar, liveProperties]);

  const overallMascotState: MascotState = useMemo(() => {
    if (liveProperties.some((p) => p.vtt.mascotState === "breach")) return "breach";
    if (liveProperties.some((p) => p.vtt.mascotState === "warn")) return "warn";
    return "calm";
  }, [liveProperties]);

  const overallHauntScore: number = useMemo(() => {
    if (liveProperties.length === 0) return 16;
    return Math.max(...liveProperties.map((p) => p.vtt.hauntScore));
  }, [liveProperties]);

  const selectedProperty = useMemo(() => {
    if (!selectedCert) return null;
    return (
      liveProperties.find((p) => p.property.certificateNumber === selectedCert) ?? null
    );
  }, [liveProperties, selectedCert]);

  async function handleSelectProperty(certNo: string) {
    setSelectedCert(certNo);
    const target = radar?.properties.find((p) => p.property.certificateNumber === certNo);
    if (target && !target.property.enriched) {
      try {
        const res = await fetch(`/api/epc/certificate/${encodeURIComponent(certNo)}`);
        if (!res.ok) return;
        const json = (await res.json()) as { data?: EpcProperty };
        if (!json.data) return;
        setRadar((prev) =>
          prev
            ? {
                ...prev,
                properties: prev.properties.map((p) =>
                  p.property.certificateNumber === certNo
                    ? { ...p, property: json.data! }
                    : p,
                ),
              }
            : prev,
        );
      } catch {
        // Keep summary property if enrichment call fails
      }
    }
  }

  function handleIndoorTempChange(newTempC: number) {
    setAssumptions((prev) => {
      const eIn = (prev.indoorRhPct / 100) * saturationVapourPressurePa(prev.indoorTempC);
      const nextRh = Math.round(
        Math.min(85, Math.max(40, (eIn / saturationVapourPressurePa(newTempC)) * 100)),
      );
      return { indoorTempC: newTempC, indoorRhPct: nextRh };
    });
  }

  function handleIndoorRhChange(newRhPct: number) {
    setAssumptions((prev) => ({ ...prev, indoorRhPct: newRhPct }));
  }

  const fallbackWeather = radar?.weather ?? {
    latitude: 53.395,
    longitude: -2.928,
    fetchedAt: new Date().toISOString(),
    current: {
      tempC: 7,
      rhPct: 84,
      dewPointC: 4.5,
      precipitationMm: 0,
      windSpeedKmh: 14,
      surfacePressureHpa: 1012,
    },
    hourly: [],
    dataSource: "cached-fallback" as const,
  };

  const fallbackPostcode = radar?.postcode ?? {
    query: "L15 3JA",
    normalized: "L15 3JA",
    latitude: 53.395,
    longitude: -2.928,
    country: "England",
    adminDistrict: "Liverpool",
    region: "North West",
    isEnglandOrWales: true,
  };

  return (
    <div className="flex min-h-screen w-screen flex-col bg-[#0D0A14] text-[#F4EFE6] sm:h-screen sm:overflow-hidden">
      <TelemetryHeader
        currentPostcode={fallbackPostcode.normalized}
        adminDistrict={fallbackPostcode.adminDistrict}
        fetchedAt={radar?.fetchedAt ?? ""}
        epcDataSource={radar?.epcDataSource ?? "live-mhclg"}
        weatherSource={fallbackWeather.dataSource}
        role={role}
        mascotState={overallMascotState}
        hauntScore={overallHauntScore}
        loading={loading}
        onSearch={scanPostcode}
        onRoleChange={setRole}
      />

      <main id="main-content" className="relative flex flex-1 flex-col sm:flex-row sm:overflow-hidden">
        <div className="relative flex flex-1 flex-col sm:block">
          <RadarMap
            postcode={fallbackPostcode}
            properties={liveProperties}
            selectedCert={selectedCert}
            discoveredPostcodesCount={discoveredPostcodesCount}
            streaming={streaming}
            onSelectProperty={handleSelectProperty}
            onRoamStream={handleRoamStream}
          />

          <SpookyDistrictToast toast={districtToast} />

          {/* Single frosted Kiro-purple Hygrothermal HUD */}
          <div className="z-10 p-3 sm:absolute sm:right-auto sm:bottom-3 sm:left-3 sm:p-0">
            <HygrothermalHud
              weather={fallbackWeather}
              assumptions={assumptions}
              onIndoorTempChange={handleIndoorTempChange}
              onIndoorRhChange={handleIndoorRhChange}
            />
          </div>

          {/* Regional Boundary Honesty Banner (Scotland / Northern Ireland) */}
          {radar && !radar.postcode.isEnglandOrWales && (
            <div className="absolute inset-x-4 top-6 z-20 flex justify-center">
              <RegionalBoundaryBanner postcode={radar.postcode} weather={radar.weather} />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="kiro-glass absolute top-4 left-1/2 z-30 -translate-x-1/2 rounded-xl border border-[#FF4D84]/60 px-4 py-2 text-xs text-[#FF8CB4] shadow-xl"
            >
              {error}
            </div>
          )}
        </div>

        {selectedProperty && (
          <div className="fixed inset-0 z-30 lg:static lg:inset-auto lg:h-full">
            <ExorcismDrawer
              selected={selectedProperty}
              weather={fallbackWeather}
              assumptions={assumptions}
              role={role}
              onClose={() => setSelectedCert(null)}
            />
          </div>
        )}
      </main>

      <KpiStrip kpis={liveKpis} />
    </div>
  );
}
