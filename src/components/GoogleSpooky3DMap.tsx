"use client";

import { Component, type ReactNode, useEffect, useRef, useState } from "react";
import { AltitudeMode, APIProvider, Pin } from "@vis.gl/react-google-maps";
import { Map3D, MapMode, Marker3D } from "@vis.gl/react-google-maps/3d";
import { Layers } from "lucide-react";
import type { PostcodeInfo, RadarProperty } from "@/lib/types";

interface GoogleSpooky3DMapProps {
  apiKey: string;
  postcode: PostcodeInfo;
  properties: RadarProperty[];
  selectedCert: string | null;
  is3D: boolean;
  onSelectProperty: (certNo: string) => void;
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

function scoreHex(hauntScore: number): string {
  if (hauntScore >= 70) return "#E85D75";
  if (hauntScore >= 35) return "#E86F1F";
  return "#5EA876";
}

function Google3DCanvas({
  postcode,
  properties,
  selectedCert,
  is3D,
  satelliteOnly,
  onSelectProperty,
  onFallbackToVector,
}: Omit<GoogleSpooky3DMapProps, "apiKey"> & { satelliteOnly: boolean }) {
  const [cameraCenter, setCameraCenter] = useState<{
    lat: number;
    lng: number;
    altitude: number;
  }>({
    lat: postcode.latitude,
    lng: postcode.longitude,
    altitude: 24,
  });

  const lastPostcodeRef = useRef(
    `${postcode.latitude.toFixed(4)},${postcode.longitude.toFixed(4)}`,
  );

  useEffect(() => {
    const key = `${postcode.latitude.toFixed(4)},${postcode.longitude.toFixed(4)}`;
    if (lastPostcodeRef.current !== key) {
      lastPostcodeRef.current = key;
      setCameraCenter({ lat: postcode.latitude, lng: postcode.longitude, altitude: 24 });
    }
  }, [postcode.latitude, postcode.longitude]);

  return (
    <Map3D
      mode={satelliteOnly ? MapMode.SATELLITE : MapMode.HYBRID}
      center={cameraCenter}
      range={340}
      tilt={is3D ? 56 : 0}
      heading={-16}
      roll={0}
      internalUsageAttributionIds={["gmp_git_agentskills_v1"]}
      onError={() =>
        onFallbackToVector("Google Photorealistic 3D Tiles unavailable in this browser.")
      }
      className="h-full w-full"
    >
      {/* Clean architectural roof pins over real photorealistic 3D buildings (zero giant blocks) */}
      {properties.map((item) => {
        const selected = selectedCert === item.property.certificateNumber;
        return (
          <Marker3D
            key={`pin-${item.property.certificateNumber}`}
            position={{ lat: item.latitude, lng: item.longitude, altitude: 14 }}
            altitudeMode={AltitudeMode.RELATIVE_TO_GROUND}
            extruded
            title={`${item.property.label} · Damp Risk ${item.vtt.hauntScore}/100`}
            onClick={() => onSelectProperty(item.property.certificateNumber)}
          >
            <Pin
              background={scoreHex(item.vtt.hauntScore)}
              borderColor={selected ? "#FFE4C4" : "#120D1A"}
              glyphColor="#F2E9D8"
              glyphText={String(item.vtt.hauntScore)}
              scale={selected ? 1.25 : 0.96}
            />
          </Marker3D>
        );
      })}
    </Map3D>
  );
}

export function GoogleSpooky3DMap(props: GoogleSpooky3DMapProps) {
  const [satelliteOnly, setSatelliteOnly] = useState(false);

  return (
    <div className="relative h-full w-full bg-[#100C18]">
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

      <button
        type="button"
        onClick={() => setSatelliteOnly((prev) => !prev)}
        className="kiro-glass no-print absolute bottom-9 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-1.5 rounded-md px-3 py-1 text-[11px] font-semibold text-[#F2E9D8] hover:border-[#D9641A] sm:inline-flex"
      >
        <Layers className="h-3.5 w-3.5 text-[#E87A2E]" aria-hidden="true" />
        {satelliteOnly ? "Satellite Pure" : "Satellite Hybrid 3D"}
      </button>
    </div>
  );
}
