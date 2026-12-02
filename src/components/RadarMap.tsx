"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import {
  BookOpen,
  Compass,
  Eye,
  Layers,
  Moon,
  RotateCcw,
  Satellite,
  Sun,
} from "lucide-react";
import type { PostcodeInfo, RadarProperty } from "@/lib/types";
import { GoogleSpooky3DMap } from "@/components/GoogleSpooky3DMap";

interface RadarMapProps {
  postcode: PostcodeInfo;
  properties: RadarProperty[];
  selectedCert: string | null;
  discoveredPostcodesCount?: number;
  streaming?: boolean;
  onSelectProperty: (certNo: string) => void;
  onRoamStream?: (lat: number, lng: number) => void;
}

const LIBERTY_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const ESRI_CLARITY_TILES =
  "https://clarity.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const AWS_TERRARIUM_DEM_TILES =
  "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";
const CARTO_LABELS_FALLBACK_TILES =
  "https://a.basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}@2x.png";

const googleMapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ?? "";

function riskColor(score: number): string {
  if (score >= 70) return "#E85D75";
  if (score >= 35) return "#E86F1F";
  return "#5EA876";
}

function riskLabel(score: number): string {
  if (score >= 70) return "High Damp Risk";
  if (score >= 35) return "Watch";
  return "Low Risk";
}

function shortAddress(label: string): string {
  const first = label.split(",")[0]?.trim() ?? label;
  return first.length > 26 ? `${first.slice(0, 24)}…` : first;
}

function haversineMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const aa =
    s1 * s1 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * s2 * s2;
  return 2 * R * Math.atan2(Math.sqrt(aa), Math.sqrt(1 - aa));
}

function buildHeatmapPoints(
  properties: RadarProperty[],
): GeoJSON.FeatureCollection<GeoJSON.Point> {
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
        weight: Math.max(0.18, item.vtt.hauntScore / 100),
      },
    })),
  };
}

function buildSatelliteHybridStyle(
  rawStyle: maplibregl.StyleSpecification | null,
  initialHeat: GeoJSON.FeatureCollection<GeoJSON.Point>,
): maplibregl.StyleSpecification {
  const sources: maplibregl.StyleSpecification["sources"] = {
    "uk-satellite-clarity": {
      type: "raster",
      tiles: [ESRI_CLARITY_TILES],
      tileSize: 256,
      maxzoom: 18,
      attribution: "© Esri · © OpenFreeMap / OSM",
    },
    "uk-terrain-dem": {
      type: "raster-dem",
      tiles: [AWS_TERRARIUM_DEM_TILES],
      tileSize: 256,
      encoding: "terrarium",
      maxzoom: 14,
    },
    "mould-heat-points": {
      type: "geojson",
      data: initialHeat,
    },
  };

  const hybridVectorLayers: maplibregl.LayerSpecification[] = [];

  if (rawStyle?.sources?.openmaptiles) {
    sources.openmaptiles = rawStyle.sources.openmaptiles;

    // 1. Subtle architectural roof footprint outlines (toggled OFF by default so real roofs shine cleanly)
    const buildingBase = (rawStyle.layers ?? []).find((l) => l.id === "building");
    if (buildingBase && "source" in buildingBase && "source-layer" in buildingBase) {
      hybridVectorLayers.push({
        id: "osm-building-outlines",
        type: "line",
        source: buildingBase.source,
        "source-layer": buildingBase["source-layer"],
        minzoom: 15,
        layout: {
          visibility: "none",
        },
        paint: {
          "line-color": "rgba(232, 111, 31, 0.52)",
          "line-width": 1.1,
        },
      } as maplibregl.LayerSpecification);
    }

    // 2. Subtle Google-Maps-Hybrid road guidelines (fade down at close zoom so real painted asphalt dominates)
    const allowedRoadIds = new Set([
      "road_motorway",
      "road_trunk_primary",
      "road_secondary_tertiary",
      "road_minor",
      "road_major_rail",
    ]);

    for (const layer of rawStyle.layers ?? []) {
      const id = layer.id.toLowerCase();

      if (layer.type === "line" && allowedRoadIds.has(id)) {
        const isMajor = id.includes("motorway") || id.includes("trunk");
        const isSecondary = id.includes("secondary");
        const isRail = id.includes("rail");
        const paint: Record<string, unknown> = {
          ...(layer.paint as Record<string, unknown> | undefined),
          "line-color": isRail
            ? "rgba(183, 166, 232, 0.45)"
            : isMajor
              ? "rgba(240, 178, 86, 0.72)"
              : isSecondary
                ? "rgba(244, 234, 213, 0.56)"
                : "rgba(244, 234, 213, 0.28)",
          "line-opacity": [
            "interpolate",
            ["linear"],
            ["zoom"],
            12,
            isMajor ? 0.72 : 0.45,
            16,
            isMajor ? 0.42 : 0.24,
            18,
            isMajor ? 0.22 : 0.12,
          ],
        };
        hybridVectorLayers.push({ ...layer, paint } as maplibregl.LayerSpecification);
        continue;
      }

      // 3. Crisp Google-Maps-Hybrid street names, river names, parks, stations & places
      if (
        layer.type === "symbol" &&
        !id.includes("one_way") &&
        !id.includes("shield-us") &&
        !id.includes("country")
      ) {
        const isWater = id.includes("water");
        const isMajorPlace =
          id.includes("city") || id.includes("town") || id.includes("village");
        const paint: Record<string, unknown> = {
          ...(layer.paint as Record<string, unknown> | undefined),
          "text-color": isWater
            ? "#B9D8F6"
            : isMajorPlace
              ? "#FFF7E8"
              : "#F6EFE2",
          "text-halo-color": "rgba(13, 10, 20, 0.92)",
          "text-halo-width": isMajorPlace ? 2.2 : 1.75,
          "text-halo-blur": 0.45,
        };
        hybridVectorLayers.push({ ...layer, paint } as maplibregl.LayerSpecification);
      }
    }
  } else {
    // Offline/fallback label raster if OpenFreeMap style fetch fails
    sources["carto-labels-fallback"] = {
      type: "raster",
      tiles: [CARTO_LABELS_FALLBACK_TILES],
      tileSize: 256,
      maxzoom: 19,
    };
    hybridVectorLayers.push({
      id: "carto-labels-layer",
      type: "raster",
      source: "carto-labels-fallback",
      paint: { "raster-opacity": 0.92 },
    });
  }

  return {
    version: 8,
    name: "MoulderGeist UK Satellite Hybrid",
    glyphs:
      rawStyle?.glyphs ?? "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sprite: rawStyle?.sprite,
    sources,
    layers: [
      {
        id: "background",
        type: "background",
        paint: { "background-color": "#100C18" },
      },
      {
        id: "uk-satellite-layer",
        type: "raster",
        source: "uk-satellite-clarity",
        paint: {
          "raster-brightness-min": 0.02,
          "raster-brightness-max": 0.98,
          "raster-contrast": 0.08,
          "raster-saturation": 0.06,
          "raster-hue-rotate": 0,
        },
      },
      {
        id: "mould-heatmap",
        type: "heatmap",
        source: "mould-heat-points",
        maxzoom: 20,
        paint: {
          "heatmap-weight": ["get", "weight"],
          "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 13, 0.7, 17.5, 1.05],
          "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 13, 22, 17.5, 36],
          "heatmap-opacity": 0.34,
          "heatmap-color": [
            "interpolate",
            ["linear"],
            ["heatmap-density"],
            0,
            "rgba(16, 12, 24, 0)",
            0.25,
            "rgba(123, 77, 255, 0.24)",
            0.55,
            "rgba(232, 111, 31, 0.48)",
            1,
            "rgba(232, 93, 117, 0.76)",
          ],
        },
      },
      ...hybridVectorLayers,
    ],
  };
}

export function RadarMap({
  postcode,
  properties,
  selectedCert,
  discoveredPostcodesCount = 1,
  streaming = false,
  onSelectProperty,
  onRoamStream,
}: RadarMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  const selectRef = useRef(onSelectProperty);
  selectRef.current = onSelectProperty;
  const roamStreamRef = useRef(onRoamStream);
  roamStreamRef.current = onRoamStream;

  const lastCenteredRef = useRef<string>(
    `${postcode.latitude.toFixed(4)},${postcode.longitude.toFixed(4)}`,
  );
  const lastStreamPosRef = useRef<{ lat: number; lng: number }>({
    lat: postcode.latitude,
    lng: postcode.longitude,
  });

  const [mapReady, setMapReady] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [is3D, setIs3D] = useState(true);
  const [satMood, setSatMood] = useState<"daylight" | "dusk">("daylight");
  const [showRoofLines, setShowRoofLines] = useState(false);
  const [showList, setShowList] = useState(true);
  const [mapEngine, setMapEngine] = useState<"google-3d" | "satellite-3d">(
    googleMapsApiKey.length > 0 ? "google-3d" : "satellite-3d",
  );
  const [googleFallbackNote, setGoogleFallbackNote] = useState<string | null>(null);

  const effectiveReady =
    mapEngine === "google-3d" && googleMapsApiKey.length > 0 ? true : mapReady;

  const heatPoints = useMemo(() => buildHeatmapPoints(properties), [properties]);
  const latestHeatRef = useRef(heatPoints);
  latestHeatRef.current = heatPoints;

  // Smoothly explore down the real street (~175m) & stream neighboring EPC homes
  const exploreNextStreet = useCallback(() => {
    const map = mapRef.current;
    const baseLat = map ? map.getCenter().lat : lastStreamPosRef.current.lat;
    const baseLng = map ? map.getCenter().lng : lastStreamPosRef.current.lng;
    const bearingRad = ((map?.getBearing() ?? -16) * Math.PI) / 180;
    const distM = 175;
    const nextLat = baseLat + (Math.cos(bearingRad) * distM) / 111320;
    const nextLng =
      baseLng +
      (Math.sin(bearingRad) * distM) / (111320 * Math.cos((baseLat * Math.PI) / 180));

    lastStreamPosRef.current = { lat: nextLat, lng: nextLng };
    map?.easeTo({
      center: [nextLng, nextLat],
      duration: 900,
      essential: true,
    });
    roamStreamRef.current?.(nextLat, nextLng);
  }, []);

  const resetCamera = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: [postcode.longitude, postcode.latitude],
      zoom: postcode.isEnglandOrWales ? 17.2 : 16.0,
      pitch: is3D ? 42 : 0,
      bearing: is3D ? -16 : 0,
      duration: 850,
      essential: true,
    });
  }, [postcode.latitude, postcode.longitude, postcode.isEnglandOrWales, is3D]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    let cancelled = false;
    let map: maplibregl.Map | null = null;

    async function initMap() {
      let rawStyle: maplibregl.StyleSpecification | null = null;
      try {
        const res = await fetch(LIBERTY_STYLE_URL);
        if (res.ok) {
          rawStyle = (await res.json()) as maplibregl.StyleSpecification;
        }
      } catch {
        // Fallback style includes Esri Clarity satellite + Carto labels
      }

      if (cancelled || !el) return;

      const style = buildSatelliteHybridStyle(rawStyle, latestHeatRef.current);

      try {
        maplibregl.setWorkerUrl("/maplibre-gl-worker.js");
        map = new maplibregl.Map({
          container: el,
          style,
          center: [postcode.longitude, postcode.latitude],
          zoom: postcode.isEnglandOrWales ? 17.2 : 16.0,
          minZoom: 5.5,
          maxZoom: 20.2,
          pitch: 42,
          bearing: -16,
          maxPitch: 66,
          canvasContextAttributes: { antialias: true },
          attributionControl: false,
        });
      } catch {
        setWebglUnavailable(true);
        return;
      }

      mapRef.current = map;
      map.addControl(
        new maplibregl.NavigationControl({ showCompass: true, visualizePitch: true }),
        "top-right",
      );
      map.addControl(new maplibregl.ScaleControl({ maxWidth: 100, unit: "metric" }), "bottom-right");
      map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
      // Collapse attribution pill by default (MapLibre v6 uses <details open>)
      const collapseAttrib = () => {
        const attrib = el.querySelector(".maplibregl-ctrl-attrib");
        attrib?.removeAttribute("open");
        attrib?.classList.remove("maplibregl-compact-show");
      };
      window.requestAnimationFrame(collapseAttrib);

      map.on("error", () => {
        // Ignore transient tile errors in headless/offline contexts
      });

      // Stream live neighboring EPC streets seamlessly as user pans across real UK roads
      map.on("moveend", () => {
        if (!map) return;
        if (map.getZoom() < 14.5) return;
        const c = map.getCenter();
        const moved = haversineMeters(
          lastStreamPosRef.current.lat,
          lastStreamPosRef.current.lng,
          c.lat,
          c.lng,
        );
        if (moved >= 150) {
          lastStreamPosRef.current = { lat: c.lat, lng: c.lng };
          roamStreamRef.current?.(c.lat, c.lng);
        }
      });

      map.once("load", () => {
        if (cancelled || !map) return;
        collapseAttrib();
        try {
          map.setTerrain({ source: "uk-terrain-dem", exaggeration: 1.35 });
        } catch {
          // Terrain DEM optional on software WebGL
        }
        try {
          map.setSky({
            "sky-color": "#1E263B",
            "sky-horizon-blend": 0.45,
            "horizon-color": "#45395A",
            "horizon-fog-blend": 0.55,
            "fog-color": "#1A1326",
            "fog-ground-blend": 0.65,
          });
        } catch {
          // Atmospheric sky optional
        }
        setMapReady(true);
      });
    }

    void initMap();

    return () => {
      cancelled = true;
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map?.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Toggle 3D Terrain Tilt vs 2D Top-Down Satellite View
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    try {
      if (is3D) {
        map.setTerrain({ source: "uk-terrain-dem", exaggeration: 1.35 });
      } else {
        map.setTerrain(null);
      }
    } catch {
      // Ignore if terrain unsupported
    }
    map.easeTo({
      pitch: is3D ? 42 : 0,
      bearing: is3D ? -16 : 0,
      duration: 600,
    });
  }, [is3D, mapReady]);

  // Toggle Daylight Satellite vs Gothic Dusk Satellite seamlessly without reloading tiles
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    try {
      if (map.getLayer("uk-satellite-layer")) {
        if (satMood === "dusk") {
          map.setPaintProperty("uk-satellite-layer", "raster-brightness-min", 0.0);
          map.setPaintProperty("uk-satellite-layer", "raster-brightness-max", 0.54);
          map.setPaintProperty("uk-satellite-layer", "raster-contrast", 0.28);
          map.setPaintProperty("uk-satellite-layer", "raster-saturation", -0.36);
          map.setPaintProperty("uk-satellite-layer", "raster-hue-rotate", -18);
        } else {
          map.setPaintProperty("uk-satellite-layer", "raster-brightness-min", 0.02);
          map.setPaintProperty("uk-satellite-layer", "raster-brightness-max", 0.98);
          map.setPaintProperty("uk-satellite-layer", "raster-contrast", 0.08);
          map.setPaintProperty("uk-satellite-layer", "raster-saturation", 0.06);
          map.setPaintProperty("uk-satellite-layer", "raster-hue-rotate", 0);
        }
      }
    } catch {
      // Ignore style transition races
    }
  }, [satMood, mapReady]);

  // Toggle optional hairline OSM building outlines
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    try {
      if (map.getLayer("osm-building-outlines")) {
        map.setLayoutProperty(
          "osm-building-outlines",
          "visibility",
          showRoofLines ? "visible" : "none",
        );
      }
    } catch {
      // Optional layer
    }
  }, [showRoofLines, mapReady]);

  // Fly smoothly whenever searched postcode changes
  useEffect(() => {
    const map = mapRef.current;
    const key = `${postcode.latitude.toFixed(4)},${postcode.longitude.toFixed(4)}`;
    if (lastCenteredRef.current === key) return;
    lastCenteredRef.current = key;
    lastStreamPosRef.current = { lat: postcode.latitude, lng: postcode.longitude };
    if (!map) return;
    map.flyTo({
      center: [postcode.longitude, postcode.latitude],
      zoom: postcode.isEnglandOrWales ? 17.2 : 16.0,
      pitch: is3D ? 42 : 0,
      bearing: is3D ? -16 : 0,
      duration: 850,
      essential: true,
    });
  }, [postcode.latitude, postcode.longitude, postcode.isEnglandOrWales, is3D]);

  // Update thermal roof heatmap & grounded architectural property markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const heatSrc = map.getSource("mould-heat-points") as maplibregl.GeoJSONSource | undefined;
    if (heatSrc) heatSrc.setData(heatPoints);

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = properties.map((item) => {
      const color = riskColor(item.vtt.hauntScore);
      const isSelected = selectedCert === item.property.certificateNumber;

      const wrapper = document.createElement("button");
      wrapper.type = "button";
      wrapper.title = `${item.property.label} · EPC ${item.property.currentBand} · Damp Risk ${item.vtt.hauntScore}/100`;
      wrapper.setAttribute(
        "aria-label",
        `${item.property.label}, Damp Risk ${item.vtt.hauntScore}`,
      );
      wrapper.style.display = "flex";
      wrapper.style.flexDirection = "column";
      wrapper.style.alignItems = "center";
      wrapper.style.cursor = "pointer";
      wrapper.style.background = "transparent";
      wrapper.style.border = "none";
      wrapper.style.padding = "0";
      wrapper.style.zIndex = isSelected ? "20" : "5";

      if (isSelected) {
        const tag = document.createElement("span");
        tag.textContent = shortAddress(item.property.label);
        tag.style.marginBottom = "4px";
        tag.style.padding = "2px 7px";
        tag.style.borderRadius = "4px";
        tag.style.background = "rgba(18, 13, 26, 0.94)";
        tag.style.border = "1px solid rgba(232, 111, 31, 0.85)";
        tag.style.color = "#F2E9D8";
        tag.style.fontSize = "10px";
        tag.style.fontWeight = "600";
        tag.style.whiteSpace = "nowrap";
        tag.style.boxShadow = "0 4px 12px rgba(0,0,0,0.6)";
        wrapper.appendChild(tag);
      }

      const badge = document.createElement("span");
      badge.textContent = String(item.vtt.hauntScore);
      badge.style.width = isSelected ? "30px" : "24px";
      badge.style.height = isSelected ? "30px" : "24px";
      badge.style.borderRadius = "9999px";
      badge.style.backgroundColor = "rgba(18, 13, 26, 0.94)";
      badge.style.color = "#F2E9D8";
      badge.style.fontFamily = "var(--font-mono), monospace";
      badge.style.fontSize = isSelected ? "11px" : "10px";
      badge.style.fontWeight = "700";
      badge.style.display = "flex";
      badge.style.alignItems = "center";
      badge.style.justifyContent = "center";
      badge.style.border = isSelected ? "2.5px solid #E86F1F" : `2px solid ${color}`;
      badge.style.boxShadow = isSelected
        ? "0 0 0 4px rgba(232,111,31,0.34), 0 6px 16px rgba(0,0,0,0.75)"
        : `0 4px 10px rgba(0,0,0,0.65), 0 0 8px ${color}55`;
      wrapper.appendChild(badge);

      const pointer = document.createElement("span");
      pointer.style.width = "0";
      pointer.style.height = "0";
      pointer.style.borderLeft = "5px solid transparent";
      pointer.style.borderRight = "5px solid transparent";
      pointer.style.borderTop = isSelected ? "7px solid #E86F1F" : `6px solid ${color}`;
      pointer.style.marginTop = "-1px";
      wrapper.appendChild(pointer);

      wrapper.addEventListener("click", (ev) => {
        ev.stopPropagation();
        selectRef.current(item.property.certificateNumber);
        map.easeTo({
          center: [item.longitude, item.latitude],
          duration: 550,
        });
      });

      return new maplibregl.Marker({ element: wrapper, anchor: "bottom" })
        .setLngLat([item.longitude, item.latitude])
        .addTo(map);
    });
  }, [heatPoints, mapReady, properties, selectedCert]);

  return (
    <div
      data-testid="radar-map-container"
      data-map-ready={effectiveReady ? "true" : "false"}
      className="relative flex h-full w-full flex-col overflow-hidden bg-[#100C18] sm:block"
    >
      <div
        className="relative h-72 w-full shrink-0 sm:h-full"
        aria-label="Interactive UK real satellite damp and thermal atlas"
      >
        <div
          className={`${mapEngine === "google-3d" && googleMapsApiKey.length > 0 ? "hidden" : ""} h-full w-full`}
        >
          <div ref={containerRef} className="h-full w-full" />
        </div>

        {mapEngine === "google-3d" && googleMapsApiKey.length > 0 && (
          <GoogleSpooky3DMap
            apiKey={googleMapsApiKey}
            postcode={postcode}
            properties={properties}
            selectedCert={selectedCert}
            is3D={is3D}
            onSelectProperty={onSelectProperty}
            onFallbackToVector={(reason) => {
              setGoogleFallbackNote(reason);
              setMapEngine("satellite-3d");
            }}
          />
        )}
      </div>

      {/* Subtle top gothic ink horizon frame + optional Gothic Dusk moonlit tint */}
      {satMood === "dusk" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(109,78,194,0.16)_0%,rgba(22,12,42,0.42)_72%,rgba(12,8,20,0.62)_100%)] mix-blend-multiply"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-[#120D1A]/65 via-[#120D1A]/18 to-transparent"
      />

      {/* Top-Right Real Satellite Controls */}
      <div className="no-print absolute top-3 right-12 z-10 flex flex-wrap items-center justify-end gap-1.5">
        {googleMapsApiKey.length > 0 && (
          <button
            type="button"
            data-testid="map-engine-toggle"
            onClick={() => {
              setMapEngine((prev) =>
                prev === "google-3d" ? "satellite-3d" : "google-3d",
              );
              setGoogleFallbackNote(null);
            }}
            className="kiro-glass inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-semibold text-[#F2E9D8] transition hover:border-[#D9641A]"
          >
            <Satellite className="h-3.5 w-3.5 text-[#E87A2E]" aria-hidden="true" />
            {mapEngine === "google-3d" ? "Google 3D" : "Esri Satellite"}
          </button>
        )}

        <button
          type="button"
          data-testid="sat-style-toggle"
          onClick={() => setSatMood((prev) => (prev === "daylight" ? "dusk" : "daylight"))}
          className="kiro-glass inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-semibold text-[#F2E9D8] transition hover:border-[#D9641A]"
        >
          {satMood === "daylight" ? (
            <>
              <Sun className="h-3.5 w-3.5 text-[#E87A2E]" aria-hidden="true" />
              Satellite
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-[#BFB0E8]" aria-hidden="true" />
              Gothic Dusk
            </>
          )}
        </button>

        <button
          type="button"
          data-testid="tilt-toggle-btn"
          onClick={() => setIs3D((prev) => !prev)}
          aria-pressed={is3D}
          className="kiro-glass inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-semibold text-[#F2E9D8] transition hover:border-[#D9641A]"
        >
          <Layers className="h-3.5 w-3.5 text-[#BFB0E8]" aria-hidden="true" />
          {is3D ? "3D Terrain" : "2D Top-Down"}
        </button>

        <button
          type="button"
          data-testid="roof-lines-toggle"
          onClick={() => setShowRoofLines((prev) => !prev)}
          aria-pressed={showRoofLines}
          className={`kiro-glass hidden items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition sm:inline-flex ${
            showRoofLines
              ? "border-[#E87A2E]/75 text-[#F6C89F]"
              : "text-[#C9BEA8] hover:border-[#D9641A] hover:text-[#F2E9D8]"
          }`}
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          Roof Lines
        </button>

        <button
          type="button"
          data-testid="roam-move-north"
          onClick={exploreNextStreet}
          className="kiro-glass inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-semibold text-[#F2E9D8] transition hover:border-[#D9641A]"
        >
          <Compass className="h-3.5 w-3.5 text-[#E87A2E]" aria-hidden="true" />
          {streaming ? "Loading..." : "Explore Next Street"}
        </button>

        <button
          type="button"
          onClick={resetCamera}
          className="kiro-glass hidden items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-semibold text-[#C9BEA8] transition hover:border-[#D9641A] hover:text-[#F2E9D8] md:inline-flex"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset View
        </button>
      </div>

      {googleFallbackNote && (
        <div className="kiro-glass no-print absolute top-14 right-12 z-20 flex max-w-xs items-start gap-2 rounded-md px-3 py-2 text-xs text-[#F2E9D8] shadow-lg">
          <span className="flex-1">Switched to Esri Satellite: {googleFallbackNote}</span>
          <button
            type="button"
            aria-label="Dismiss note"
            onClick={() => setGoogleFallbackNote(null)}
            className="shrink-0 font-bold text-[#BFB0E8] hover:text-[#F2E9D8]"
          >
            x
          </button>
        </div>
      )}

      {webglUnavailable && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <p className="kiro-glass rounded-md px-3 py-1.5 text-xs text-[#BFB0E8]">
            WebGL satellite view unavailable in this browser context
          </p>
        </div>
      )}

      {/* Top-Left Bookish Street Homes Index */}
      {properties.length > 0 && (
        <aside
          aria-label="Scanned properties"
          className="kiro-glass no-print z-10 mx-3 mt-3 rounded-lg p-2.5 shadow-2xl sm:absolute sm:top-3 sm:left-3 sm:mx-0 sm:mt-0 sm:w-72"
        >
          <button
            type="button"
            onClick={() => setShowList((v) => !v)}
            className="flex w-full items-center justify-between border-b border-[#F2E9D8]/15 px-1 pb-1.5 text-left"
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F2E9D8]">
              <BookOpen className="h-3.5 w-3.5 text-[#E87A2E]" aria-hidden="true" />
              {properties.length} Homes · {postcode.normalized}
            </span>
            <span className="font-mono-num text-[10px] text-[#C9BEA8]">
              {discoveredPostcodesCount} {discoveredPostcodesCount === 1 ? "street" : "streets"}{" "}
              {showList ? "▾" : "▸"}
            </span>
          </button>

          {showList && (
            <div className="mt-2 max-h-36 space-y-1 overflow-y-auto pr-0.5 xl:max-h-52">
              {properties.map((item) => {
                const active = selectedCert === item.property.certificateNumber;
                const color = riskColor(item.vtt.hauntScore);
                return (
                  <button
                    key={item.property.certificateNumber}
                    type="button"
                    data-testid="property-pin-btn"
                    onClick={() => {
                      onSelectProperty(item.property.certificateNumber);
                      mapRef.current?.easeTo({
                        center: [item.longitude, item.latitude],
                        zoom: Math.max(mapRef.current.getZoom(), 17.6),
                        duration: 550,
                      });
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs transition ${
                      active
                        ? "border-[#E86F1F] bg-[#E86F1F]/16 text-[#F2E9D8]"
                        : "border-[#F2E9D8]/12 bg-[#120D1A]/65 text-[#C9BEA8] hover:border-[#F2E9D8]/35 hover:text-[#F2E9D8]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-[#F2E9D8]">
                        {item.property.label}
                      </div>
                      <div className="font-mono-num text-[10px] text-[#C9BEA8]">
                        EPC {item.property.currentBand} · {riskLabel(item.vtt.hauntScore)}
                      </div>
                    </div>
                    <span
                      style={{ color, borderColor: `${color}88` }}
                      className="font-mono-num shrink-0 rounded border bg-[#120D1A]/90 px-1.5 py-0.5 text-[11px] font-bold"
                    >
                      {item.vtt.hauntScore}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
