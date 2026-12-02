"use client";

import { Component, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AltitudeMode, APIProvider, Pin } from "@vis.gl/react-google-maps";
import {
  Map3D,
  type Map3DClickEvent,
  MapMode,
  Marker3D,
  Polygon3D,
} from "@vis.gl/react-google-maps/3d";
import { Layers } from "lucide-react";
import type { PostcodeInfo, RadarProperty } from "@/lib/types";

interface GoogleSpooky3DMapProps {
  apiKey: string;
  postcode: PostcodeInfo;
  properties: RadarProperty[];
  selectedCert: string | null;
  deweyPos: {
    lat: number;
    lng: number;
    headingDeg: number;
    moving: boolean;
  };
  is3D: boolean;
  orbiting: boolean;
  onSelectProperty: (certNo: string) => void;
  onGlideTo: (lat: number, lng: number) => void;
  onHeadingChange: (headingDeg: number) => void;
  onFallbackToVector: (reason: string) => void;
}

class Google3DErrorBoundary extends Component<
  { children: ReactNode; onError: (msg: string) => void },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode; onError: (msg: string) => void }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    this.props.onError(error.message || "Google 3D Satellite initialization failed.");
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function spireColorRgba(hauntScore: number, isSelected: boolean): string {
  if (isSelected) return "rgba(255, 122, 26, 0.78)";
  if (hauntScore >= 70) return "rgba(255, 59, 127, 0.74)";
  if (hauntScore >= 35) return "rgba(255, 122, 26, 0.68)";
  return "rgba(123, 77, 255, 0.7)";
}

function scoreHex(hauntScore: number): string {
  if (hauntScore >= 70) return "#FF3B7F";
  if (hauntScore >= 35) return "#FF7A1A";
  return "#7B4DFF";
}

function buildHexCoordinates(
  lat: number,
  lng: number,
  altitude: number,
  radiusLat: number,
  radiusLng: number,
): google.maps.LatLngAltitudeLiteral[] {
  const pts: google.maps.LatLngAltitudeLiteral[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i + Math.PI / 6;
    pts.push({
      lat: lat + Math.sin(angle) * radiusLat,
      lng: lng + Math.cos(angle) * radiusLng,
      altitude,
    });
  }
  pts.push(pts[0]);
  return pts;
}

function Google3DCanvas({
  postcode,
  properties,
  selectedCert,
  deweyPos,
  is3D,
  orbiting,
  satelliteOnly,
  onSelectProperty,
  onGlideTo,
  onHeadingChange,
  onFallbackToVector,
}: Omit<GoogleSpooky3DMapProps, "apiKey"> & { satelliteOnly: boolean }) {
  const [heading, setHeading] = useState(24);
  const [cameraCenter, setCameraCenter] = useState<{ lat: number; lng: number; altitude: number }>({
    lat: postcode.latitude,
    lng: postcode.longitude,
    altitude: 30,
  });

  const lastPostcodeRef = useRef(`${postcode.latitude.toFixed(4)},${postcode.longitude.toFixed(4)}`);

  useEffect(() => {
    const key = `${postcode.latitude.toFixed(4)},${postcode.longitude.toFixed(4)}`;
    if (lastPostcodeRef.current !== key) {
      lastPostcodeRef.current = key;
      setCameraCenter({ lat: postcode.latitude, lng: postcode.longitude, altitude: 30 });
    }
  }, [postcode.latitude, postcode.longitude]);

  useEffect(() => {
    if (deweyPos.moving) {
      setCameraCenter({ lat: deweyPos.lat, lng: deweyPos.lng, altitude: 28 });
    }
  }, [deweyPos.lat, deweyPos.lng, deweyPos.moving]);

  useEffect(() => {
    if (!orbiting) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      setHeading((prev) => {
        const next = (prev + 0.6) % 360;
        onHeadingChange(next);
        return next;
      });
    }, 32);
    return () => window.clearInterval(id);
  }, [orbiting, onHeadingChange]);

  const hexSpireData = useMemo(() => {
    return properties.map((item) => {
      const selected = selectedCert === item.property.certificateNumber;
      const altitude = Math.round(18 + (Math.min(100, Math.max(0, item.vtt.hauntScore)) / 100) * 68);
      const outerCoordinates = buildHexCoordinates(
        item.latitude,
        item.longitude,
        altitude,
        selected ? 0.00014 : 0.000095,
        selected ? 0.00021 : 0.000145,
      );
      return {
        item,
        selected,
        altitude,
        outerCoordinates,
        fillColor: spireColorRgba(item.vtt.hauntScore, selected),
        strokeColor: selected ? "#FFE4C4" : scoreHex(item.vtt.hauntScore),
      };
    });
  }, [properties, selectedCert]);

  const handleMapClick = useCallback(
    (ev: Map3DClickEvent) => {
      const pos = ev.detail?.position;
      if (!pos) return;
      const lat = typeof pos.lat === "number" ? pos.lat : undefined;
      const lng = typeof pos.lng === "number" ? pos.lng : undefined;
      if (typeof lat === "number" && typeof lng === "number") {
        setCameraCenter({ lat, lng, altitude: 28 });
        onGlideTo(lat, lng);
      }
    },
    [onGlideTo],
  );

  return (
    <Map3D
      mode={satelliteOnly ? MapMode.SATELLITE : MapMode.HYBRID}
      center={cameraCenter}
      range={360}
      tilt={is3D ? 64 : 0}
      heading={heading}
      roll={0}
      internalUsageAttributionIds={["gmp_git_agentskills_v1"]}
      onHeadingChanged={(ev) => {
        const h = ev.map3d?.heading;
        if (typeof h === "number") {
          setHeading(h);
          onHeadingChange(h);
        }
      }}
      onClick={handleMapClick}
      onError={() => onFallbackToVector("Google Photorealistic 3D Tiles unavailable in this browser.")}
      className="h-full w-full"
    >
      {/* Extruded 3D Hexagonal Spectral Towers over Real Photorealistic Buildings */}
      {hexSpireData.map(({ item, selected, altitude, outerCoordinates, fillColor, strokeColor }) => (
        <Polygon3D
          key={`poly-${item.property.certificateNumber}`}
          extruded
          drawsOccludedSegments
          altitudeMode={AltitudeMode.RELATIVE_TO_GROUND}
          outerCoordinates={outerCoordinates}
          fillColor={fillColor}
          strokeColor={strokeColor}
          strokeWidth={selected ? 3 : 2}
          onClick={() => onSelectProperty(item.property.certificateNumber)}
        />
      ))}

      {/* Crown Score Beacons above Extruded 3D Spires */}
      {hexSpireData.map(({ item, selected, altitude }) => (
        <Marker3D
          key={`pin-${item.property.certificateNumber}`}
          position={{ lat: item.latitude, lng: item.longitude, altitude: altitude + 8 }}
          altitudeMode={AltitudeMode.RELATIVE_TO_GROUND}
          extruded
          title={`${item.property.label} · Haunt ${item.vtt.hauntScore}/100`}
          onClick={() => onSelectProperty(item.property.certificateNumber)}
        >
          <Pin
            background={scoreHex(item.vtt.hauntScore)}
            borderColor={selected ? "#FFE4C4" : "#0D0A14"}
            glyphColor="#F4EFE6"
            glyphText={String(item.vtt.hauntScore)}
            scale={selected ? 1.28 : 1}
          />
        </Marker3D>
      ))}

      {/* Playable GTA Dewey Beacon on Photorealistic 3D Street */}
      <Marker3D
        position={{ lat: deweyPos.lat, lng: deweyPos.lng, altitude: 24 }}
        altitudeMode={AltitudeMode.RELATIVE_TO_GROUND}
        extruded
        label="DEWEY"
        title="Playable Dewey Spectral Roam Avatar"
      >
        <Pin
          background="#7B4DFF"
          borderColor="#A8EB42"
          glyphColor="#A8EB42"
          glyphText="D"
          scale={1.25}
        />
      </Marker3D>
    </Map3D>
  );
}

export function GoogleSpooky3DMap(props: GoogleSpooky3DMapProps) {
  const [satelliteOnly, setSatelliteOnly] = useState(false);

  return (
    <div className="relative h-full w-full bg-[#0D0A14]">
      <Google3DErrorBoundary onError={props.onFallbackToVector}>
        <APIProvider
          apiKey={props.apiKey}
          libraries={["maps3d", "marker"]}
          language="en-GB"
          region="GB"
        >
          <Google3DCanvas {...props} satelliteOnly={satelliteOnly} />
        </APIProvider>
      </Google3DErrorBoundary>

      {/* Subtle Spooky Moonlit Nocturnal Tint (preserves map detail & leaves bottom Google attribution clear) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 bottom-8 bg-[radial-gradient(circle_at_50%_45%,rgba(123,77,255,0.12)_0%,rgba(28,12,56,0.34)_75%,rgba(13,10,20,0.52)_100%)] mix-blend-color"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#0D0A14]/75 via-[#7B4DFF]/15 to-transparent"
      />

      {/* Google Hybrid vs Pure Satellite Toggle */}
      <button
        type="button"
        onClick={() => setSatelliteOnly((prev) => !prev)}
        className="kiro-glass no-print absolute bottom-9 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-[#C9B8FF] hover:border-[#7B4DFF] hover:text-[#F4EFE6] sm:inline-flex"
      >
        <Layers className="h-3.5 w-3.5 text-[#7B4DFF]" aria-hidden="true" />
        {satelliteOnly ? "Satellite Pure" : "Satellite Hybrid 3D"}
      </button>
    </div>
  );
}
