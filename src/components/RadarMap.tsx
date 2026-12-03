"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import {
  BookOpen,
  Building2,
  Compass,
  Layers,
  Moon,
  RotateCcw,
  Satellite,
  Sparkles,
  Sun,
} from "lucide-react";
import type { PostcodeInfo, RadarProperty, WeatherSnapshot } from "@/lib/types";
import { classifyRiskBand, riskBandLabel } from "@/lib/vtt-engine";
import { GoogleSpooky3DMap } from "@/components/GoogleSpooky3DMap";
import {
  createThreeSatelliteLayer,
  type ThreeSatelliteLayerController,
} from "@/lib/three-satellite-layer";

interface RadarMapProps {
  postcode: PostcodeInfo;
  weather: WeatherSnapshot;
  properties: RadarProperty[];
  selectedCert: string | null;
  discoveredPostcodesCount?: number;
  radiusExpansionNote?: string;
  streaming?: boolean;
  roamSignal?: number;
  tiltToggleSignal?: number;
  onSelectProperty: (certNo: string) => void;
  onRoamStream?: (lat: number, lng: number) => void;
}

const LIBERTY_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const ESRI_CLARITY_TILES =
  "https://clarity.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const ESRI_WORLD_IMAGERY_TILES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const AWS_TERRARIUM_DEM_TILES =
  "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";
const CARTO_LABELS_FALLBACK_TILES =
  "https://a.basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}@2x.png";

const googleMapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ?? "";

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
  );
}

function riskColor(score: number): string {
  const band = classifyRiskBand(score);
  if (band === "high") return "#E85D75";
  if (band === "watch") return "#E87A2E";
  return "#5EA876";
}

function riskLabel(score: number): string {
  return riskBandLabel(score);
}

function shortAddress(label: string): string {
  const first = label.split(",")[0]?.trim() ?? label;
  return first.length > 26 ? `${first.slice(0, 24)}…` : first;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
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

function buildUnifiedSatelliteStyle(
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
    "uk-satellite-world": {
      type: "raster",
      tiles: [ESRI_WORLD_IMAGERY_TILES],
      tileSize: 256,
      minzoom: 18,
      maxzoom: 19,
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

    // 1. Optional Real OSM 3D Building Relief + Crisp Roof Outlines (toggled via "3D Roofs")
    const building3d = (rawStyle.layers ?? []).find((l) => l.id === "building-3d");
    const buildingBase = (rawStyle.layers ?? []).find((l) => l.id === "building");

    if (building3d && "source" in building3d && "source-layer" in building3d) {
      hybridVectorLayers.push({
        id: "osm-buildings-3d-glass",
        type: "fill-extrusion",
        source: building3d.source,
        "source-layer": building3d["source-layer"],
        minzoom: 15,
        layout: {
          visibility: "none",
        },
        paint: {
          "fill-extrusion-color": [
            "interpolate",
            ["linear"],
            ["coalesce", ["get", "render_height"], 8],
            0,
            "#2B213D",
            14,
            "#3C2D56",
            32,
            "#543E78",
          ],
          "fill-extrusion-height": ["coalesce", ["get", "render_height"], 8],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
          "fill-extrusion-opacity": 0.42,
        },
      } as maplibregl.LayerSpecification);
    }

    if (buildingBase && "source" in buildingBase && "source-layer" in buildingBase) {
      hybridVectorLayers.push({
        id: "osm-building-outlines",
        type: "line",
        source: buildingBase.source,
        "source-layer": buildingBase["source-layer"],
        minzoom: 15.5,
        layout: {
          visibility: "none",
        },
        paint: {
          "line-color": "rgba(232, 122, 46, 0.62)",
          "line-width": 1.15,
        },
      } as maplibregl.LayerSpecification);
    }

    // 2. Subtle Google-Maps-Hybrid road guidelines (fade down at close zoom so real painted asphalt shines)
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
            ? "rgba(191, 176, 232, 0.48)"
            : isMajor
              ? "rgba(240, 178, 86, 0.78)"
              : isSecondary
                ? "rgba(246, 239, 226, 0.62)"
                : "rgba(246, 239, 226, 0.30)",
          "line-opacity": [
            "interpolate",
            ["linear"],
            ["zoom"],
            12,
            isMajor ? 0.72 : 0.45,
            16,
            isMajor ? 0.40 : 0.22,
            18.5,
            isMajor ? 0.16 : 0.08,
          ],
        };
        hybridVectorLayers.push({ ...layer, paint } as maplibregl.LayerSpecification);
        continue;
      }

      // 3. High-Readability Google-Maps-Style Labels (filter noisy micro-POI clutter)
      if (
        layer.type === "symbol" &&
        !id.includes("one_way") &&
        !id.includes("shield-us") &&
        !id.includes("country") &&
        id !== "poi_r20"
      ) {
        const isWater = id.includes("water");
        const isMajorPlace =
          id.includes("city") || id.includes("town") || id.includes("village");
        const isRoadLabel = id.includes("highway-name");

        const layout: Record<string, unknown> = {
          ...(layer.layout as Record<string, unknown> | undefined),
        };
        if (isRoadLabel) {
          layout["text-size"] = [
            "interpolate",
            ["linear"],
            ["zoom"],
            13,
            11,
            16,
            13,
            19,
            15.5,
          ];
        } else if (isMajorPlace) {
          layout["text-size"] = [
            "interpolate",
            ["linear"],
            ["zoom"],
            10,
            13,
            15,
            16,
            18,
            18,
          ];
        }

        const paint: Record<string, unknown> = {
          ...(layer.paint as Record<string, unknown> | undefined),
          "text-color": isWater ? "#CBE4FF" : "#FFFFFF",
          "text-halo-color": "rgba(10, 7, 16, 0.96)",
          "text-halo-width": isMajorPlace ? 2.8 : 2.4,
          "text-halo-blur": 0.45,
        };
        hybridVectorLayers.push({ ...layer, layout, paint } as maplibregl.LayerSpecification);
      }
    }
  } else {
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
      paint: { "raster-opacity": 0.95 },
    });
  }

  return {
    version: 8,
    name: "MoulderGeist Unified Real-Time Satellite + Three.js Atlas",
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
          "raster-brightness-max": 0.99,
          "raster-contrast": 0.1,
          "raster-saturation": 0.08,
          "raster-hue-rotate": 0,
        },
      },
      {
        id: "uk-satellite-world-layer",
        type: "raster",
        source: "uk-satellite-world",
        minzoom: 18,
        paint: {
          "raster-opacity": ["interpolate", ["linear"], ["zoom"], 18.0, 0, 18.6, 1],
          "raster-brightness-min": 0.02,
          "raster-brightness-max": 0.99,
          "raster-contrast": 0.12,
          "raster-saturation": 0.08,
          "raster-hue-rotate": 0,
        },
      },
      {
        id: "mould-heatmap",
        type: "heatmap",
        source: "mould-heat-points",
        maxzoom: 21,
        paint: {
          "heatmap-weight": ["get", "weight"],
          "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 13, 0.65, 18, 0.95],
          "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 13, 20, 18, 34],
          "heatmap-opacity": 0.3,
          "heatmap-color": [
            "interpolate",
            ["linear"],
            ["heatmap-density"],
            0,
            "rgba(16, 12, 24, 0)",
            0.25,
            "rgba(109, 78, 194, 0.22)",
            0.55,
            "rgba(232, 122, 46, 0.45)",
            1,
            "rgba(232, 93, 117, 0.72)",
          ],
        },
      },
      ...hybridVectorLayers,
    ],
  };
}

export function RadarMap({
  postcode,
  weather,
  properties,
  selectedCert,
  discoveredPostcodesCount = 1,
  radiusExpansionNote,
  streaming = false,
  roamSignal = 0,
  tiltToggleSignal = 0,
  onSelectProperty,
  onRoamStream,
}: RadarMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const hoverPopupRef = useRef<maplibregl.Popup | null>(null);
  const threeCtrlRef = useRef<ThreeSatelliteLayerController | null>(null);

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
  const [show3DRoofs, setShow3DRoofs] = useState(false);
  const [showThreeMist, setShowThreeMist] = useState(true);
  const [showList, setShowList] = useState(true);
  const [zoomLevel, setZoomLevel] = useState<number>(17.2);
  const [mapEngine, setMapEngine] = useState<"google-3d" | "satellite-3d">(
    googleMapsApiKey.length > 0 ? "google-3d" : "satellite-3d",
  );
  const [googleFallbackNote, setGoogleFallbackNote] = useState<string | null>(null);

  const effectiveReady =
    mapEngine === "google-3d" && googleMapsApiKey.length > 0 ? true : mapReady;

  const heatPoints = useMemo(() => buildHeatmapPoints(properties), [properties]);
  const latestHeatRef = useRef(heatPoints);
  latestHeatRef.current = heatPoints;
  const latestPropsRef = useRef(properties);
  latestPropsRef.current = properties;
  const latestSelectedRef = useRef(selectedCert);
  latestSelectedRef.current = selectedCert;
  const latestWeatherRef = useRef(weather);
  latestWeatherRef.current = weather;
  const latestDuskRef = useRef(satMood === "dusk");
  latestDuskRef.current = satMood === "dusk";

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
      duration: prefersReducedMotion() ? 0 : 900,
    });
    roamStreamRef.current?.(nextLat, nextLng);
  }, []);

  useEffect(() => {
    if (roamSignal > 0) {
      exploreNextStreet();
    }
  }, [roamSignal, exploreNextStreet]);

  useEffect(() => {
    if (tiltToggleSignal > 0) {
      setIs3D((prev) => !prev);
    }
  }, [tiltToggleSignal]);

  const resetCamera = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: [postcode.longitude, postcode.latitude],
      zoom: postcode.isEnglandOrWales ? 17.2 : 16.0,
      pitch: is3D ? 44 : 0,
      bearing: is3D ? -16 : 0,
      duration: prefersReducedMotion() ? 0 : 850,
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
        // Fallback style includes Esri Clarity + Esri World Imagery + Carto labels
      }

      if (cancelled || !el) return;

      const style = buildUnifiedSatelliteStyle(rawStyle, latestHeatRef.current);

      try {
        maplibregl.setWorkerUrl("/maplibre-gl-worker.js");
        map = new maplibregl.Map({
          container: el,
          style,
          center: [postcode.longitude, postcode.latitude],
          zoom: postcode.isEnglandOrWales ? 17.2 : 16.0,
          minZoom: 5.5,
          maxZoom: 20.8,
          pitch: 44,
          bearing: -16,
          maxPitch: 68,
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
      map.addControl(
        new maplibregl.ScaleControl({ maxWidth: 100, unit: "metric" }),
        "bottom-right",
      );
      map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");

      const collapseAttrib = () => {
        const attrib = el.querySelector(".maplibregl-ctrl-attrib");
        attrib?.removeAttribute("open");
        attrib?.classList.remove("maplibregl-compact-show");
      };
      window.requestAnimationFrame(collapseAttrib);

      hoverPopupRef.current = new maplibregl.Popup({
        closeButton: false,
        closeOnClick: false,
        offset: 36,
        className: "mg-hover-popup",
      });

      map.on("error", () => {
        // Ignore transient tile errors in offline/headless contexts
      });

      map.on("zoom", () => {
        if (map) setZoomLevel(Math.round(map.getZoom() * 10) / 10);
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

        // Mount unified real-time Three.js CustomLayer directly on MapLibre's live WebGL camera
        try {
          const ctrl = createThreeSatelliteLayer({
            lat: postcode.latitude,
            lng: postcode.longitude,
          });
          threeCtrlRef.current = ctrl;
          map.addLayer(ctrl.layer);
          ctrl.updateState({
            properties: latestPropsRef.current,
            selectedCert: latestSelectedRef.current,
            weather: latestWeatherRef.current,
            duskMode: latestDuskRef.current,
          });
          // Re-sync rooftop terrain elevations once DEM tiles finish settling
          map.once("idle", () => {
            threeCtrlRef.current?.updateState({
              properties: latestPropsRef.current,
              selectedCert: latestSelectedRef.current,
              weather: latestWeatherRef.current,
              duskMode: latestDuskRef.current,
            });
          });
        } catch {
          // Gracefully skip Three.js custom layer if WebGL context restricts custom layers
        }

        setMapReady(true);
      });
    }

    void initMap();

    return () => {
      cancelled = true;
      hoverPopupRef.current?.remove();
      hoverPopupRef.current = null;
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      threeCtrlRef.current = null;
      map?.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push live heating slider / weather / selection changes directly into the Three.js layer (<2ms)
  useEffect(() => {
    if (!mapReady || !threeCtrlRef.current) return;
    threeCtrlRef.current.updateState({
      properties,
      selectedCert,
      weather,
      duskMode: satMood === "dusk",
    });
  }, [properties, selectedCert, weather, satMood, mapReady]);

  // Toggle Three.js live mist/halo layer visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    try {
      if (map.getLayer("mouldergeist-three-atmosphere")) {
        map.setLayoutProperty(
          "mouldergeist-three-atmosphere",
          "visibility",
          showThreeMist ? "visible" : "none",
        );
      }
    } catch {
      // Optional layer
    }
  }, [showThreeMist, mapReady]);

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
      pitch: is3D ? 44 : 0,
      bearing: is3D ? -16 : 0,
      duration: prefersReducedMotion() ? 0 : 600,
    });
  }, [is3D, mapReady]);

  // Toggle Daylight Satellite vs Gothic Dusk Satellite across BOTH Clarity + z19 World Imagery layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const rasterIds = ["uk-satellite-layer", "uk-satellite-world-layer"];
    try {
      for (const layerId of rasterIds) {
        if (!map.getLayer(layerId)) continue;
        if (satMood === "dusk") {
          map.setPaintProperty(layerId, "raster-brightness-min", 0.0);
          map.setPaintProperty(layerId, "raster-brightness-max", 0.56);
          map.setPaintProperty(layerId, "raster-contrast", 0.26);
          map.setPaintProperty(layerId, "raster-saturation", -0.34);
          map.setPaintProperty(layerId, "raster-hue-rotate", -16);
        } else {
          map.setPaintProperty(layerId, "raster-brightness-min", 0.02);
          map.setPaintProperty(layerId, "raster-brightness-max", 0.99);
          map.setPaintProperty(layerId, "raster-contrast", 0.1);
          map.setPaintProperty(layerId, "raster-saturation", 0.08);
          map.setPaintProperty(layerId, "raster-hue-rotate", 0);
        }
      }
    } catch {
      // Ignore style transition races
    }
  }, [satMood, mapReady]);

  // Toggle Real OSM 3D Building Relief + Crisp Roof Outlines
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const vis = show3DRoofs ? "visible" : "none";
    try {
      if (map.getLayer("osm-buildings-3d-glass")) {
        map.setLayoutProperty("osm-buildings-3d-glass", "visibility", vis);
      }
      if (map.getLayer("osm-building-outlines")) {
        map.setLayoutProperty("osm-building-outlines", "visibility", vis);
      }
    } catch {
      // Optional layers
    }
  }, [show3DRoofs, mapReady]);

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
      pitch: is3D ? 44 : 0,
      bearing: is3D ? -16 : 0,
      duration: prefersReducedMotion() ? 0 : 850,
    });
  }, [postcode.latitude, postcode.longitude, postcode.isEnglandOrWales, is3D]);

  // Update thermal roof heatmap & high-readability grounded property pins + instant hover card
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
      wrapper.setAttribute(
        "aria-label",
        `${item.property.label}, EPC ${item.property.currentBand}, Damp Risk ${item.vtt.hauntScore}`,
      );
      wrapper.style.display = "flex";
      wrapper.style.flexDirection = "column";
      wrapper.style.alignItems = "center";
      wrapper.style.cursor = "pointer";
      wrapper.style.background = "transparent";
      wrapper.style.border = "none";
      wrapper.style.padding = "0";
      wrapper.style.zIndex = isSelected ? "12" : "5";

      if (isSelected) {
        const tag = document.createElement("span");
        tag.textContent = `${shortAddress(item.property.label)} · ${riskLabel(item.vtt.hauntScore)}`;
        tag.style.marginBottom = "5px";
        tag.style.padding = "3px 9px";
        tag.style.borderRadius = "6px";
        tag.style.background = "rgba(15, 11, 22, 0.96)";
        tag.style.border = `1.5px solid ${color}`;
        tag.style.color = "#FFFFFF";
        tag.style.fontSize = "11px";
        tag.style.fontWeight = "700";
        tag.style.letterSpacing = "0.01em";
        tag.style.whiteSpace = "nowrap";
        tag.style.boxShadow = "0 6px 18px rgba(0,0,0,0.72)";
        wrapper.appendChild(tag);
      }

      const badge = document.createElement("span");
      badge.textContent = String(item.vtt.hauntScore);
      badge.style.width = isSelected ? "34px" : "28px";
      badge.style.height = isSelected ? "34px" : "28px";
      badge.style.borderRadius = "9999px";
      badge.style.backgroundColor = "rgba(15, 11, 22, 0.96)";
      badge.style.color = "#FFFFFF";
      badge.style.fontFamily = "var(--font-mono), monospace";
      badge.style.fontSize = isSelected ? "12px" : "11px";
      badge.style.fontWeight = "700";
      badge.style.display = "flex";
      badge.style.alignItems = "center";
      badge.style.justifyContent = "center";
      badge.style.border = isSelected ? `2.5px solid #E87A2E` : `2px solid ${color}`;
      badge.style.boxShadow = isSelected
        ? "0 0 0 4px rgba(232,122,46,0.36), 0 8px 20px rgba(0,0,0,0.82)"
        : `0 4px 12px rgba(0,0,0,0.75), 0 0 8px ${color}66`;
      wrapper.appendChild(badge);

      const pointer = document.createElement("span");
      pointer.style.width = "0";
      pointer.style.height = "0";
      pointer.style.borderLeft = "6px solid transparent";
      pointer.style.borderRight = "6px solid transparent";
      pointer.style.borderTop = isSelected ? "8px solid #E87A2E" : `7px solid ${color}`;
      pointer.style.marginTop = "-1px";
      wrapper.appendChild(pointer);

      const showHoverCard = () => {
        if (!hoverPopupRef.current) return;
        const safeLabel = escapeHtml(item.property.label);
        const safeWalls = escapeHtml(item.property.walls.split(",")[0] ?? item.property.walls);
        const safeRisk = escapeHtml(riskLabel(item.vtt.hauntScore));
        hoverPopupRef.current
          .setLngLat([item.longitude, item.latitude])
          .setHTML(
            `<div style="min-width:205px;font-family:var(--font-sans),sans-serif;color:#F2E9D8;">
              <div style="font-size:12px;font-weight:700;line-height:1.25;color:#FFFFFF;">${safeLabel}</div>
              <div style="margin-top:4px;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;">
                <span style="color:${color};font-weight:700;">${safeRisk} · ${item.vtt.hauntScore}/100</span>
                <span style="color:#DDD3C0;">EPC ${escapeHtml(item.property.currentBand)}</span>
              </div>
              <div style="margin-top:4px;border-top:1px solid rgba(242,233,216,0.16);padding-top:4px;font-size:10.5px;color:#DDD3C0;">
                Corner <strong style="color:#FFFFFF;">${item.vtt.surfaceTempC.toFixed(1)}°C</strong> · Surface <strong style="color:#FFB37A;">${Math.round(item.vtt.surfaceRhPct)}% RH</strong>
              </div>
              <div style="margin-top:2px;font-size:10px;color:#BFB0E8;">${safeWalls}</div>
            </div>`,
          )
          .addTo(map);
      };

      wrapper.addEventListener("mouseenter", showHoverCard);
      wrapper.addEventListener("focus", showHoverCard);
      wrapper.addEventListener("mouseleave", () => {
        hoverPopupRef.current?.remove();
      });
      wrapper.addEventListener("blur", () => {
        hoverPopupRef.current?.remove();
      });

      wrapper.addEventListener("click", (ev) => {
        ev.stopPropagation();
        hoverPopupRef.current?.remove();
        selectRef.current(item.property.certificateNumber);
        map.easeTo({
          center: [item.longitude, item.latitude],
          zoom: Math.max(map.getZoom(), 18.6),
          duration: prefersReducedMotion() ? 0 : 650,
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
      data-three-layer={showThreeMist ? "active" : "hidden"}
      className="relative flex h-full w-full flex-col overflow-hidden bg-[#100C18] sm:block"
    >
      <div
        className="relative h-72 w-full shrink-0 sm:h-full"
        aria-label="Unified real-time UK satellite and Three.js 3D damp atlas"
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

      {/* Subtle top gothic ink horizon frame + softened Gothic Dusk moonlit tint */}
      {satMood === "dusk" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(109,78,194,0.10)_0%,rgba(22,12,42,0.22)_72%,rgba(12,8,20,0.34)_100%)] mix-blend-multiply"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-[#120D1A]/65 via-[#120D1A]/18 to-transparent"
      />

      {/* Top-Right Unified Real-Time Satellite + Three.js Controls */}
      <div className="no-print absolute top-3 right-12 z-30 flex flex-wrap items-center justify-end gap-1">
        {googleMapsApiKey.length > 0 && (
          <button
            type="button"
            data-testid="map-engine-toggle"
            aria-pressed={mapEngine === "google-3d"}
            onClick={() => {
              setMapEngine((prev) =>
                prev === "google-3d" ? "satellite-3d" : "google-3d",
              );
              setGoogleFallbackNote(null);
            }}
            className="kiro-glass inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold text-[#F2E9D8] transition hover:border-[#D9641A]"
          >
            <Satellite className="h-3.5 w-3.5 text-[#E87A2E]" aria-hidden="true" />
            {mapEngine === "google-3d" ? "Google 3D" : "Esri Satellite"}
          </button>
        )}

        <button
          type="button"
          data-testid="sat-style-toggle"
          aria-pressed={satMood === "dusk"}
          onClick={() => setSatMood((prev) => (prev === "daylight" ? "dusk" : "daylight"))}
          className="kiro-glass inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold text-[#F2E9D8] transition hover:border-[#D9641A]"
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
          className="kiro-glass inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold text-[#F2E9D8] transition hover:border-[#D9641A]"
        >
          <Layers className="h-3.5 w-3.5 text-[#BFB0E8]" aria-hidden="true" />
          {is3D ? "3D Terrain" : "2D Top-Down"}
        </button>

        <button
          type="button"
          data-testid="three-mist-toggle"
          onClick={() => setShowThreeMist((prev) => !prev)}
          aria-pressed={showThreeMist}
          className={`kiro-glass hidden items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold transition sm:inline-flex ${
            showThreeMist
              ? "border-[#E87A2E]/75 text-[#FFF2E2]"
              : "text-[#DDD3C0] hover:border-[#D9641A] hover:text-[#FFFFFF]"
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 text-[#E87A2E]" aria-hidden="true" />
          3D Mist
        </button>

        <button
          type="button"
          data-testid="roof-lines-toggle"
          onClick={() => setShow3DRoofs((prev) => !prev)}
          aria-pressed={show3DRoofs}
          className={`kiro-glass hidden items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold transition md:inline-flex ${
            show3DRoofs
              ? "border-[#BFB0E8]/75 text-[#FFFFFF]"
              : "text-[#DDD3C0] hover:border-[#D9641A] hover:text-[#FFFFFF]"
          }`}
        >
          <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
          3D Roofs
        </button>

        <button
          type="button"
          data-testid="roam-move-north"
          onClick={exploreNextStreet}
          className="kiro-glass inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold text-[#F2E9D8] transition hover:border-[#D9641A]"
        >
          <Compass className="h-3.5 w-3.5 text-[#E87A2E]" aria-hidden="true" />
          {streaming ? "Loading..." : "Next Street"}
        </button>

        <button
          type="button"
          onClick={resetCamera}
          className="kiro-glass hidden items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold text-[#DDD3C0] transition hover:border-[#D9641A] hover:text-[#FFFFFF] 2xl:inline-flex"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset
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

      {/* Top-Left High-Readability Street Homes Index + Inline Risk Legend */}
      {properties.length > 0 && (
        <aside
          aria-label="Scanned properties"
          className="kiro-glass no-print z-20 mx-3 mt-3 rounded-lg p-2.5 shadow-2xl sm:absolute sm:top-3 sm:left-3 sm:mx-0 sm:mt-0 sm:w-64 2xl:w-72"
        >
          <button
            type="button"
            onClick={() => setShowList((v) => !v)}
            aria-expanded={showList}
            className="flex w-full items-center justify-between border-b border-[#F2E9D8]/16 px-1 pb-1.5 text-left"
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FFFFFF]">
              <BookOpen className="h-3.5 w-3.5 text-[#E87A2E]" aria-hidden="true" />
              {properties.length} Homes · {postcode.normalized}
            </span>
            <span className="font-mono-num text-[11px] text-[#DDD3C0]">
              {discoveredPostcodesCount} {discoveredPostcodesCount === 1 ? "street" : "streets"}{" "}
              {showList ? "▾" : "▸"}
            </span>
          </button>

          {/* Compact High-Readability Map Legend + Live Zoom Readout */}
          <div className="mt-1.5 flex items-center justify-between gap-2 px-1 text-[10px] text-[#DDD3C0]">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#5EA876]" />
                Low
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#E87A2E]" />
                Watch
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#E85D75]" />
                High
              </span>
            </div>
            <span className="font-mono-num text-[#BFB0E8]">
              {zoomLevel >= 18.4 ? `z${zoomLevel.toFixed(1)} HD` : `z${zoomLevel.toFixed(1)}`}
            </span>
          </div>

          <p className="mt-1 px-1 text-[10px] text-[#C9BEA8]/85">
            Pins anchored near postcode centroid (MHCLG open data)
          </p>

          {radiusExpansionNote && (
            <p className="mt-1.5 rounded border border-[#D9641A]/45 bg-[#120D1A]/85 px-2 py-1 text-[10px] leading-snug text-[#FFB37A]">
              {radiusExpansionNote}
            </p>
          )}

          {showList && (
            <div className="mt-2 max-h-[min(11rem,15vh)] space-y-1 overflow-y-auto pr-0.5 2xl:max-h-[min(14rem,24vh)]">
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
                        zoom: Math.max(mapRef.current.getZoom(), 18.6),
                        duration: prefersReducedMotion() ? 0 : 650,
                      });
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs transition ${
                      active
                        ? "border-[#E87A2E] bg-[#E87A2E]/18 text-[#FFFFFF]"
                        : "border-[#F2E9D8]/14 bg-[#120D1A]/75 text-[#DDD3C0] hover:border-[#F2E9D8]/40 hover:text-[#FFFFFF]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-[#FFFFFF]">
                        {item.property.label}
                      </div>
                      <div className="font-mono-num text-[10.5px] text-[#DDD3C0]">
                        EPC {item.property.currentBand} · {riskLabel(item.vtt.hauntScore)}
                        {item.property.audit.dataConfidence !== "measured"
                          ? " · Low confidence"
                          : ""}
                      </div>
                    </div>
                    <span
                      style={{ color, borderColor: `${color}99` }}
                      className="font-mono-num shrink-0 rounded border bg-[#120D1A]/95 px-1.5 py-0.5 text-[11px] font-bold"
                    >
                      {item.vtt.hauntScore}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {showList &&
            properties.some((p) => p.property.audit.dataConfidence !== "measured") && (
              <p className="mt-1.5 text-[10px] leading-snug text-[#C9BEA8]">
                Low confidence scores use assumed EPC fabric data; assumed fabric widens the
                score range.
              </p>
            )}
        </aside>
      )}
    </div>
  );
}
