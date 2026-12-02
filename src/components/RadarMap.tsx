"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import { MapPin } from "lucide-react";
import type { PostcodeInfo, RadarProperty } from "@/lib/types";

interface RadarMapProps {
  postcode: PostcodeInfo;
  properties: RadarProperty[];
  selectedCert: string | null;
  onSelectProperty: (certNo: string) => void;
}

const DEFAULT_STYLE =
  process.env.NEXT_PUBLIC_MAP_STYLE_URL || "https://tiles.openfreemap.org/styles/dark";

function scoreColor(hauntScore: number): string {
  if (hauntScore >= 70) return "#F43F5E";
  if (hauntScore >= 35) return "#F59E0B";
  return "#22D3EE";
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
        style: DEFAULT_STYLE,
        center: [postcode.longitude, postcode.latitude],
        zoom: 15.2,
        attributionControl: false,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

    map.on("error", () => {
      // Ignore tile host transient errors in offline/restricted environments
    });

    map.on("load", () => {
      if (!map.getSource("mould-pins")) {
        map.addSource("mould-pins", {
          type: "geojson",
          data: geojson,
        });

        map.addLayer({
          id: "mould-heat",
          type: "heatmap",
          source: "mould-pins",
          paint: {
            "heatmap-weight": ["interpolate", ["linear"], ["get", "hauntScore"], 0, 0.1, 100, 1],
            "heatmap-intensity": 1.1,
            "heatmap-radius": 34,
            "heatmap-opacity": 0.45,
            "heatmap-color": [
              "interpolate",
              ["linear"],
              ["heatmap-density"],
              0,
              "rgba(8,11,16,0)",
              0.25,
              "#22D3EE",
              0.6,
              "#F59E0B",
              1,
              "#F43F5E",
            ],
          },
        });

        map.addLayer({
          id: "mould-circles",
          type: "circle",
          source: "mould-pins",
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 6, 16, 11],
            "circle-color": ["get", "color"],
            "circle-stroke-width": 2,
            "circle-stroke-color": "#080B10",
            "circle-opacity": 0.92,
          },
        });

        map.on("click", "mould-circles", (e: maplibregl.MapLayerMouseEvent) => {
          const cert = e.features?.[0]?.properties?.certificateNumber;
          if (typeof cert === "string") {
            onSelectProperty(cert);
          }
        });

        map.on("mouseenter", "mould-circles", () => {
          map.getCanvas().style.cursor = "pointer";
        });
        map.on("mouseleave", "mould-circles", () => {
          map.getCanvas().style.cursor = "";
        });
      }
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
    map.flyTo({
      center: [postcode.longitude, postcode.latitude],
      zoom: postcode.isEnglandOrWales ? 15.2 : 12.5,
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
      el.style.width = isSelected ? "22px" : "16px";
      el.style.height = isSelected ? "22px" : "16px";
      el.style.borderRadius = "9999px";
      el.style.backgroundColor = color;
      el.style.border = isSelected ? "3px solid #F8FAFC" : "2px solid #080B10";
      el.style.boxShadow = `0 0 18px ${color}`;
      el.style.cursor = "pointer";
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
      className="relative h-full w-full overflow-hidden bg-[#080B10] bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.09)_0%,rgba(168,85,247,0.05)_38%,transparent_72%)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(148,163,184,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.05)_1px,transparent_1px)] bg-[size:48px_48px]"
      />
      <div
        ref={containerRef}
        className="relative h-full w-full"
        aria-label="Interactive UK mould risk radar map"
      />

      {webglUnavailable && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.08),transparent_65%)]">
          <p className="rounded-lg border border-slate-400/20 bg-[#0F141D]/90 px-3 py-1.5 text-xs text-slate-300">
            Radar grid active (WebGL map tiles unavailable in this browser context)
          </p>
        </div>
      )}

      {/* Scanned Properties Pin List */}
      {properties.length > 0 && (
        <aside
          aria-label="Scanned property pins"
          className="no-print absolute top-3 left-3 z-10 max-h-56 w-72 overflow-y-auto rounded-xl border border-slate-400/20 bg-[#0F141D]/92 p-2.5 shadow-2xl backdrop-blur-md"
        >
          <div className="mb-1.5 flex items-center justify-between px-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-slate-300 uppercase">
              <MapPin className="h-3 w-3 text-cyan-300" />
              Scanned UPRNs ({properties.length})
            </span>
            <span className="font-mono-num text-[10px] text-slate-400">
              {postcode.normalized}
            </span>
          </div>
          <div className="space-y-1">
            {properties.map((item) => {
              const active = selectedCert === item.property.certificateNumber;
              const tierClass =
                item.vtt.hauntScore >= 70
                  ? "text-rose-300 border-rose-400/40 bg-rose-500/10"
                  : item.vtt.hauntScore >= 35
                    ? "text-amber-300 border-amber-400/40 bg-amber-500/10"
                    : "text-cyan-300 border-cyan-400/40 bg-cyan-500/10";
              return (
                <button
                  key={item.property.certificateNumber}
                  type="button"
                  data-testid="property-pin-btn"
                  onClick={() => onSelectProperty(item.property.certificateNumber)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                    active
                      ? "border-cyan-400 bg-cyan-500/15 text-slate-50"
                      : "border-slate-400/10 bg-[#080B10]/70 text-slate-300 hover:border-slate-400/35"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{item.property.label}</div>
                    <div className="font-mono-num text-[10px] text-slate-400">
                      EPC {item.property.currentBand} ({item.property.currentScore}) · VTT{" "}
                      {item.vtt.vttIndex.toFixed(1)}
                    </div>
                  </div>
                  <span
                    className={`font-mono-num shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-bold ${tierClass}`}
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
