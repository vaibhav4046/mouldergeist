"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PanelRightOpen } from "lucide-react";
import { TelemetryHeader } from "@/components/TelemetryHeader";
import { RadarMap } from "@/components/RadarMap";
import { HygrothermalHud } from "@/components/HygrothermalHud";
import { type DrawerTab, ExorcismDrawer } from "@/components/ExorcismDrawer";
import { KpiStrip } from "@/components/KpiStrip";
import { RegionalBoundaryBanner } from "@/components/RegionalBoundaryBanner";
import { type DistrictToastPayload, SpookyDistrictToast } from "@/components/SpookyAssets";
import { VoiceConciergeDock } from "@/components/VoiceConciergeDock";
import { GuidedTour } from "@/components/GuidedTour";
import { assessVttRisk, saturationVapourPressurePa } from "@/lib/vtt-engine";
import { assessMees2030 } from "@/lib/mees-2030";
import type { VoiceAction } from "@/lib/voice-intent";
import type { UkOpenContext } from "@/lib/uk-open-data";
import type {
  EpcProperty,
  IndoorAssumptions,
  MascotState,
  NearbyStreamResponse,
  PersonaRole,
  RadarProperty,
  RadarResponse,
} from "@/lib/types";

interface MoulderGeistCockpitProps {
  initialPostcode?: string;
  initialRole?: PersonaRole;
  skipTourDefault?: boolean;
  initialRadar?: RadarResponse | null;
  initialUkContext?: UkOpenContext | null;
}

function bandFromScore(score: number | null): string {
  if (score === null) return "N/A";
  if (score >= 92) return "A";
  if (score >= 81) return "B";
  if (score >= 69) return "C";
  if (score >= 55) return "D";
  if (score >= 39) return "E";
  if (score >= 21) return "F";
  return "G";
}

export function MoulderGeistCockpit({
  initialPostcode = "L15 3JA",
  initialRole = "tenant",
  skipTourDefault = false,
  initialRadar = null,
  initialUkContext = null,
}: MoulderGeistCockpitProps) {
  const [radar, setRadar] = useState<RadarResponse | null>(initialRadar);
  const [loading, setLoading] = useState(!initialRadar);
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState<PersonaRole>(initialRole);
  const [selectedCert, setSelectedCert] = useState<string | null>(
    initialRadar?.properties[0]?.property.certificateNumber ?? null,
  );
  const [forcedTab, setForcedTab] = useState<DrawerTab | undefined>(undefined);
  const [runPlanSignal, setRunPlanSignal] = useState(0);
  const [roamSignal, setRoamSignal] = useState(0);
  const [tiltToggleSignal, setTiltToggleSignal] = useState(0);
  const [nationDrawerOpen, setNationDrawerOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [ukContext, setUkContext] = useState<UkOpenContext | null>(initialUkContext);

  const [assumptions, setAssumptions] = useState<IndoorAssumptions>({
    indoorTempC: 19,
    indoorRhPct: 62,
  });
  const [streaming, setStreaming] = useState(false);
  const [discoveredPostcodesCount, setDiscoveredPostcodesCount] = useState(1);
  const [districtToast, setDistrictToast] = useState<DistrictToastPayload | null>(null);

  const discoveredPostcodesRef = useRef<Set<string>>(new Set());
  const lastUkContextPostcodeRef = useRef<string | null>(
    initialUkContext && initialRadar?.postcode.normalized ? initialRadar.postcode.normalized : null,
  );
  const streamingRef = useRef(false);
  const toastTimerRef = useRef<number | undefined>(undefined);
  const assumptionsRef = useRef(assumptions);
  assumptionsRef.current = assumptions;

  // Keep skipTourDefault prop honored without blocking first-visit satellite reveal
  void skipTourDefault;

  const closeTour = () => {
    setTourOpen(false);
    try {
      window.localStorage.setItem("mouldergeist_tour_done", "1");
    } catch {
      // Ignore
    }
  };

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
      setNationDrawerOpen(false);
      const isDesktop = typeof window !== "undefined" && window.innerWidth >= 1024;
      setSelectedCert(
        isDesktop ? (data.properties[0]?.property.certificateNumber ?? null) : null,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load radar telemetry.";
      // Postcode errors get a next step, not a dead end.
      setError(
        /postcode|not found/i.test(message)
          ? `${message} Check the spelling or try Liverpool L15 3JA.`
          : message,
      );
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
      // Ignore transient network errors while roaming
    } finally {
      streamingRef.current = false;
      setStreaming(false);
    }
  }, []);

  const initialHydratedRef = useRef(Boolean(initialRadar));

  useEffect(() => {
    if (initialHydratedRef.current) {
      initialHydratedRef.current = false;
      if (initialRadar) {
        const nextSet = new Set<string>([initialRadar.postcode.normalized]);
        for (const item of initialRadar.properties) {
          if (item.property.postcode) nextSet.add(item.property.postcode);
        }
        discoveredPostcodesRef.current = nextSet;
        setDiscoveredPostcodesCount(nextSet.size);
        if (typeof window !== "undefined" && window.innerWidth < 1024) {
          setSelectedCert(null);
        }
      }
      return;
    }
    void scanPostcode(initialPostcode);
  }, [scanPostcode, initialPostcode, initialRadar]);

  useEffect(() => {
    const pc = radar?.postcode;
    if (!pc) return;
    if (lastUkContextPostcodeRef.current === pc.normalized) {
      return;
    }
    lastUkContextPostcodeRef.current = pc.normalized;
    const ac = new AbortController();
    const { latitude, longitude, normalized, isEnglandOrWales, country } = pc;
    fetch(
      `/api/uk-context?lat=${latitude.toFixed(5)}&lng=${longitude.toFixed(5)}&postcode=${encodeURIComponent(normalized)}&england=${isEnglandOrWales ? "true" : "false"}&country=${encodeURIComponent(country)}`,
      { signal: ac.signal },
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { context?: UkOpenContext } | null) => {
        if (json?.context) setUkContext(json.context);
      })
      .catch(() => {
        // Non-blocking surrounding context
      });
    return () => ac.abort();
  }, [radar?.postcode]);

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
        avgEpcBand: "N/A",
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
                    ? {
                        ...p,
                        property: {
                          ...json.data!,
                          council: json.data!.council || p.property.council,
                        },
                      }
                    : p,
                ),
              }
            : prev,
        );
      } catch {
        // Keep summary property if enrichment fails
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

  function handleVoiceAction(action: VoiceAction) {
    switch (action.type) {
      case "scan_postcode":
        void scanPostcode(action.postcode);
        break;
      case "set_temp":
        handleIndoorTempChange(action.tempC);
        break;
      case "set_rh":
        handleIndoorRhChange(action.rhPct);
        break;
      case "set_role":
        setRole(action.role);
        break;
      case "open_tab":
        if (action.tab === "triage") {
          setRole("council");
        }
        if (!selectedCert && liveProperties[0]) {
          setSelectedCert(liveProperties[0].property.certificateNumber);
        }
        setForcedTab(action.tab);
        break;
      case "run_fix_plan":
        if (!selectedCert && liveProperties[0]) {
          setSelectedCert(liveProperties[0].property.certificateNumber);
        }
        setForcedTab("autoresearch");
        setRunPlanSignal((n) => n + 1);
        break;
      case "switch_view":
        setTiltToggleSignal((n) => n + 1);
        break;
      case "roam_next_street": {
        setRoamSignal((n) => n + 1);
        break;
      }
      case "start_tutorial":
        setTourOpen(true);
        break;
    }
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
    query: initialPostcode,
    normalized: initialPostcode,
    latitude: 53.395,
    longitude: -2.928,
    country: "England",
    adminDistrict: "Liverpool",
    region: "North West",
    isEnglandOrWales: true,
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#120D1A] text-[#F2E9D8] sm:h-screen sm:overflow-hidden">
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
        onRoleChange={(nextRole) => {
          setRole(nextRole);
          if (nextRole === "council" && !selectedCert && liveProperties[0]) {
            setSelectedCert(liveProperties[0].property.certificateNumber);
          }
        }}
        onOpenTour={() => setTourOpen(true)}
      />

      <main id="main-content" className="relative flex flex-1 flex-col sm:flex-row sm:overflow-hidden">
        <h1 className="sr-only">
          MoulderGeist Street Damp Atlas: {fallbackPostcode.normalized} ({fallbackPostcode.adminDistrict})
        </h1>
        <div className="relative flex flex-1 flex-col sm:block">
          <RadarMap
            postcode={fallbackPostcode}
            weather={fallbackWeather}
            properties={liveProperties}
            selectedCert={selectedCert}
            discoveredPostcodesCount={discoveredPostcodesCount}
            radiusExpansionNote={radar?.radiusExpansionNote}
            streaming={streaming}
            roamSignal={roamSignal}
            tiltToggleSignal={tiltToggleSignal}
            onSelectProperty={handleSelectProperty}
            onRoamStream={handleRoamStream}
          />

          <SpookyDistrictToast toast={districtToast} />

          {/* Re-Open Home Details chip (visible above HUD on mobile, clear of Voice Dock on desktop) */}
          {!selectedProperty && !nationDrawerOpen && liveProperties.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedCert(liveProperties[0].property.certificateNumber)}
              data-testid="inspect-selected-home-btn"
              className="kiro-glass no-print mx-3 mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border-[#F2E9D8]/28 px-3.5 py-2 text-xs font-bold text-[#F2E9D8] hover:border-[#D9641A] sm:absolute sm:top-auto sm:right-3 sm:bottom-20 sm:z-20 sm:mx-0 sm:mt-0 sm:py-1.5"
            >
              <PanelRightOpen className="h-3.5 w-3.5 text-[#E87A2E]" />
              Inspect Selected Home
            </button>
          )}

          {/* Home Heating Simulator, Flood Gauges, Air Quality, IMD & Outdoor Weather */}
          <div className="z-20 p-3 sm:absolute sm:right-auto sm:bottom-3 sm:left-3 sm:p-0">
            <HygrothermalHud
              weather={fallbackWeather}
              assumptions={assumptions}
              postcode={fallbackPostcode}
              ukContext={ukContext}
              onIndoorTempChange={handleIndoorTempChange}
              onIndoorRhChange={handleIndoorRhChange}
            />
          </div>

          {/* Floating Archivist Voice Dock anchored cleanly at bottom-right inside map column */}
          <VoiceConciergeDock
            role={role}
            currentPostcode={fallbackPostcode.normalized}
            postcode={fallbackPostcode}
            weather={fallbackWeather}
            ukContext={ukContext}
            indoorTempC={assumptions.indoorTempC}
            indoorRhPct={assumptions.indoorRhPct}
            mascotState={overallMascotState}
            hauntScore={overallHauntScore}
            selectedProperty={selectedProperty}
            onAction={handleVoiceAction}
          />

          {/* Stacked Top Map Notices (never overlap each other) */}
          <div className="pointer-events-none absolute inset-x-4 top-16 z-20 flex flex-col items-center gap-2">
            {radar && !radar.postcode.isEnglandOrWales && (
              <div className="pointer-events-auto w-full">
                <RegionalBoundaryBanner
                  postcode={radar.postcode}
                  weather={radar.weather}
                  onOpenNationRights={() => {
                    setForcedTab("legal");
                    setNationDrawerOpen(true);
                  }}
                />
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="kiro-glass pointer-events-auto rounded-xl border border-[#B83B56]/65 px-4 py-2 text-xs text-[#F08CA2] shadow-xl"
              >
                {error}
              </div>
            )}

            {radar?.message && !loading && (
              <div
                role="status"
                className="kiro-glass pointer-events-auto max-w-lg rounded-xl border border-[#E87A2E]/55 px-4 py-2 text-xs text-[#F2E9D8] shadow-xl"
              >
                {radar.message}
              </div>
            )}
          </div>
        </div>

        {(selectedProperty || nationDrawerOpen) && (
          <div className="fixed inset-0 z-40 lg:static lg:inset-auto lg:h-full">
            <ExorcismDrawer
              selected={selectedProperty}
              allProperties={liveProperties}
              postcode={fallbackPostcode}
              weather={fallbackWeather}
              ukContext={ukContext}
              assumptions={assumptions}
              role={role}
              forcedTab={forcedTab}
              runPlanSignal={runPlanSignal}
              onSelectProperty={handleSelectProperty}
              onClose={() => {
                setSelectedCert(null);
                setNationDrawerOpen(false);
              }}
            />
          </div>
        )}
      </main>

      <GuidedTour
        open={tourOpen}
        role={role}
        onRoleSelect={setRole}
        onDropTempDemo={() => {
          handleIndoorTempChange(14);
          closeTour();
        }}
        onClose={closeTour}
      />

      <KpiStrip kpis={liveKpis} loading={loading && !radar} />
    </div>
  );
}
