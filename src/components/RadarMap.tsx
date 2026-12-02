"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { PostcodeInfo, RadarProperty } from "@/lib/types";

interface RadarMapProps {
  postcode: PostcodeInfo;
  properties: RadarProperty[];
  selectedCert: string | null;
  onSelectProperty: (certNo: string) => void;
}

const OSM_DARK_PLUM_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    "osm-tiles": {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      maxzoom: 19,
      attribution: "© OpenStreetMap contributors",
    },
  },
  layers: [
    {
      id: "osm-raster",
      type: "raster",
      source: "osm-tiles",
      minzoom: 0,
      maxzoom: 20,
    },
  ],
};

function scoreColor(hauntScore: number): string {
  if (hauntScore >= 70) return "#F27887";
  if (hauntScore >= 35) return "#F5B651";
  return "#5FD1C4";
}

function buildGeoJson(properties: RadarProperty[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: "FeatureCollection",
    features: properties.map((item) => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [item.longitude, item.latitude],
      },
      properties: {
        certificateNumber: item.property.certificateNumber,
        label: item.property.label,
        hauntScore: item.vtt.hauntScore,
        band: item.property.currentBand,
        color: scoreColor(item.vtt.hauntScore),
      },
    })),
  };
}

export function RadarMap({
  postcode,
  properties,
  selectedCert,
  onSelectProperty,
}: RadarMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const lastCenteredRef = useRef<string>(`${postcode.latitude.toFixed(4)},${postcode.longitude.toFixed(4)}`);
  const [mapReady, setMapReady] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const geojson = useMemo(() => buildGeoJson(properties), [properties]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: el,
        style: OSM_DARK_PLUM_STYLE,
        center: [postcode.longitude, postcode.latitude],
        zoom: 15,
        attributionControl: false,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");

    map.on("error", () => {
      // Ignore transient tile errors
    });

    map.on("load", () => {
      setMapReady(true);
    });

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const key = `${postcode.latitude.toFixed(4)},${postcode.longitude.toFixed(4)}`;
    if (lastCenteredRef.current === key) return;
    lastCenteredRef.current = key;
    map.flyTo({
      center: [postcode.longitude, postcode.latitude],
      zoom: postcode.isEnglandOrWales ? 14.6 : 12.5,
      essential: true,
    });
  }, [postcode.latitude, postcode.longitude, postcode.isEnglandOrWales]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (mapReady) {
      const src = map.getSource("mould-pins") as maplibregl.GeoJSONSource | undefined;
      if (src) {
        src.setData(geojson);
      }
    }

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = properties.map((item) => {
      const color = scoreColor(item.vtt.hauntScore);
      const isSelected = selectedCert === item.property.certificateNumber;
      const el = document.createElement("button");
      el.type = "button";
      el.title = `${item.property.label} · Haunt ${item.vtt.hauntScore}/100`;
      el.setAttribute("aria-label", `${item.property.label}, Haunt Score ${item.vtt.hauntScore}`);
      el.textContent = String(item.vtt.hauntScore);
      el.style.width = isSelected ? "32px" : "26px";
      el.style.height = isSelected ? "32px" : "26px";
      el.style.borderRadius = "9999px";
      el.style.backgroundColor = "#110D16";
      el.style.color = color;
      el.style.fontFamily = "var(--font-mono), monospace";
      el.style.fontSize = isSelected ? "11px" : "10px";
      el.style.fontWeight = "700";
      el.style.display = "flex";
      el.style.alignItems = "center";
      el.style.justifyContent = "center";
      el.style.border = isSelected ? "2.5px solid #EE7B24" : `2px solid ${color}`;
      el.style.boxShadow = isSelected
        ? "0 0 0 4px rgba(238,123,36,0.28), 0 4px 12px rgba(0,0,0,0.6)"
        : "0 2px 8px rgba(0,0,0,0.55)";
      el.style.cursor = "pointer";
      el.style.transition = "transform 150ms ease, border-color 150ms ease";
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onSelectProperty(item.property.certificateNumber);
      });
      return new maplibregl.Marker({ element: el })
        .setLngLat([item.longitude, item.latitude])
        .addTo(map);
    });
  }, [geojson, mapReady, properties, selectedCert, onSelectProperty]);

  return (
    <div
      data-testid="radar-map-container"
      className="relative flex h-full w-full flex-col overflow-hidden bg-[#110D16] sm:block"
    >
      <div
        ref={containerRef}
        className="moulder-map relative h-64 w-full shrink-0 sm:h-full"
        aria-label="Interactive UK mould risk map"
      />

      {webglUnavailable && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <p className="rounded-lg border border-[#2F263B] bg-[#191422] px-3 py-1.5 text-xs text-[#C8BFD6]">
            Map tiles unavailable in this browser context
          </p>
        </div>
      )}

      {/* Solid matte Scanned Properties list */}
      {properties.length > 0 && (
        <aside
          aria-label="Scanned properties"
          className="no-print z-10 mx-3 mt-3 max-h-52 overflow-y-auto rounded-xl border border-[#2F263B] bg-[#191422] p-2.5 shadow-xl sm:absolute sm:top-3 sm:left-3 sm:mx-0 sm:mt-0 sm:max-h-56 sm:w-72"
        >
          <div className="mb-2 flex items-center justify-between border-b border-[#2F263B] px-1 pb-1.5">
            <span className="text-[11px] font-bold tracking-wide text-[#F4EFE6]">
              Scanned Homes ({properties.length})
            </span>
            <span className="font-mono-num text-[11px] text-[#C8BFD6]">
              {postcode.normalized}
            </span>
          </div>
          <div className="space-y-1">
            {properties.map((item) => {
              const active = selectedCert === item.property.certificateNumber;
              const color = scoreColor(item.vtt.hauntScore);
              return (
                <button
                  key={item.property.certificateNumber}
                  type="button"
                  data-testid="property-pin-btn"
                  onClick={() => onSelectProperty(item.property.certificateNumber)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                    active
                      ? "border-[#EE7B24] bg-[#14101C] text-[#F4EFE6]"
                      : "border-[#2F263B]/70 bg-[#14101C]/70 text-[#C8BFD6] hover:border-[#EE7B24]/50 hover:text-[#F4EFE6]"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{item.property.label}</div>
                    <div className="font-mono-num text-[10px] text-[#C8BFD6]/80">
                      EPC {item.property.currentBand} ({item.property.currentScore}) · VTT{" "}
                      {item.vtt.vttIndex.toFixed(1)}
                    </div>
                  </div>
                  <span
                    style={{ color, borderColor: `${color}66` }}
                    className="font-mono-num shrink-0 rounded border bg-[#110D16] px-1.5 py-0.5 text-[11px] font-bold"
                  >
                    {item.vtt.hauntScore}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>
      )}
    </div>
  );
}
