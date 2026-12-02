"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as maplibregl from "maplibre-gl";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  Compass,
  Navigation,
  Orbit,
} from "lucide-react";
import { DeweyDoodle } from "@/components/DeweyDoodle";
import { GtaMinimap } from "@/components/SpookyAssets";
import type { MascotState, PostcodeInfo, RadarProperty } from "@/lib/types";
import { GoogleSpooky3DMap } from "@/components/GoogleSpooky3DMap";
import { Satellite } from "lucide-react";

interface RadarMapProps {
  postcode: PostcodeInfo;
  properties: RadarProperty[];
  selectedCert: string | null;
  discoveredPostcodesCount?: number;
  streaming?: boolean;
  onSelectProperty: (certNo: string) => void;
  onRoamStream?: (lat: number, lng: number) => void;
}

const LIBERTY_3D_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const googleMapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ?? "";

function scoreColor(hauntScore: number): string {
  if (hauntScore >= 70) return "#FF3B7F";
  if (hauntScore >= 35) return "#FF7A1A";
  return "#7B4DFF";
}

function crownColor(hauntScore: number, isSelected: boolean): string {
  if (isSelected) return "#FFE4C4";
  if (hauntScore >= 70) return "#FF94B5";
  if (hauntScore >= 35) return "#FFC794";
  return "#E4D7FF";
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

function bearingDegrees(fromLat: number, fromLng: number, toLat: number, toLng: number): number {
  const dLon = ((toLng - fromLng) * Math.PI) / 180;
  const y = Math.sin(dLon) * Math.cos((toLat * Math.PI) / 180);
  const x =
    Math.cos((fromLat * Math.PI) / 180) * Math.sin((toLat * Math.PI) / 180) -
    Math.sin((fromLat * Math.PI) / 180) * Math.cos((toLat * Math.PI) / 180) * Math.cos(dLon);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function hexRing(lng: number, lat: number, radiusLng: number, radiusLat: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i + Math.PI / 6;
    pts.push([lng + Math.cos(angle) * radiusLng, lat + Math.sin(angle) * radiusLat]);
  }
  pts.push(pts[0]);
  return pts;
}

function buildHeatmapPoints(properties: RadarProperty[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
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
        weight: Math.max(0.15, item.vtt.hauntScore / 100),
      },
    })),
  };
}

function buildSpireCollections(
  properties: RadarProperty[],
  selectedCert: string | null,
): {
  pedestals: GeoJSON.FeatureCollection<GeoJSON.Polygon>;
  spires: GeoJSON.FeatureCollection<GeoJSON.Polygon>;
  crowns: GeoJSON.FeatureCollection<GeoJSON.Polygon>;
} {
  const pedestals: GeoJSON.Feature<GeoJSON.Polygon>[] = [];
  const spires: GeoJSON.Feature<GeoJSON.Polygon>[] = [];
  const crowns: GeoJSON.Feature<GeoJSON.Polygon>[] = [];

  for (const item of properties) {
    const selected = selectedCert === item.property.certificateNumber;
    const height = Math.round(18 + (Math.min(100, Math.max(0, item.vtt.hauntScore)) / 100) * 76);
    const topHeight = selected ? height + 14 : height;
    const baseColor = selected ? "#FF7A1A" : scoreColor(item.vtt.hauntScore);
    const props = {
      certificateNumber: item.property.certificateNumber,
      label: item.property.label,
      hauntScore: item.vtt.hauntScore,
      height: topHeight,
      color: baseColor,
      crownColor: crownColor(item.vtt.hauntScore, selected),
    };

    pedestals.push({
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [hexRing(item.longitude, item.latitude, 0.00028, 0.00019)],
      },
      properties: props,
    });

    spires.push({
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [
          hexRing(
            item.longitude,
            item.latitude,
            selected ? 0.00022 : 0.00015,
            selected ? 0.00014 : 0.0001,
          ),
        ],
      },
      properties: props,
    });

    crowns.push({
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [hexRing(item.longitude, item.latitude, 0.00011, 0.000075)],
      },
      properties: props,
    });
  }

  return {
    pedestals: { type: "FeatureCollection", features: pedestals },
    spires: { type: "FeatureCollection", features: spires },
    crowns: { type: "FeatureCollection", features: crowns },
  };
}

function buildKiroPurpleStyle(
  rawStyle: maplibregl.StyleSpecification,
  initialHeat: GeoJSON.FeatureCollection<GeoJSON.Point>,
  initialLayers: ReturnType<typeof buildSpireCollections>,
): maplibregl.StyleSpecification {
  const transformedLayers = (rawStyle.layers ?? [])
    .filter((layer) => layer.type !== "raster")
    .map((layer) => {
      const id = layer.id.toLowerCase();
      const paint: Record<string, unknown> = { ...(layer.paint as Record<string, unknown> | undefined) };

      if (layer.type === "background") {
        paint["background-color"] = "#0D0A14";
        return { ...layer, paint };
      }
      if (layer.type === "fill") {
        if (id.includes("water") || id.includes("ocean") || id.includes("river")) {
          paint["fill-color"] = "#140D2E";
        } else if (
          id.includes("park") ||
          id.includes("grass") ||
          id.includes("wood") ||
          id.includes("forest") ||
          id.includes("cemetery")
        ) {
          paint["fill-color"] = "#142119";
        } else if (id.includes("building")) {
          paint["fill-color"] = "#1D1336";
          paint["fill-outline-color"] = "#5936A8";
        } else {
          paint["fill-color"] = "#130D20";
        }
        return { ...layer, paint };
      }
      if (layer.type === "line") {
        if (id.includes("water") || id.includes("river")) {
          paint["line-color"] = "#2C1C5C";
        } else if (id.includes("motorway") || id.includes("trunk") || id.includes("primary")) {
          paint["line-color"] = "#7B4DFF";
        } else if (id.includes("secondary") || id.includes("tertiary")) {
          paint["line-color"] = "#5936A8";
        } else if (id.includes("rail")) {
          paint["line-color"] = "#3E2678";
        } else if (id.includes("boundary")) {
          paint["line-color"] = "#4A2E8C";
        } else {
          paint["line-color"] = "#2D1E52";
        }
        return { ...layer, paint };
      }
      if (layer.type === "symbol") {
        paint["text-color"] = "#C9B8FF";
        paint["text-halo-color"] = "#0D0A14";
        paint["text-halo-width"] = 1.5;
        return { ...layer, paint };
      }
      if (layer.type === "fill-extrusion") {
        paint["fill-extrusion-color"] = [
          "interpolate",
          ["linear"],
          ["coalesce", ["get", "render_height"], 10],
          0,
          "#2D1B54",
          14,
          "#472A8A",
          35,
          "#6D42D6",
          75,
          "#9166FF",
        ];
        paint["fill-extrusion-opacity"] = 0.92;
        return {
          ...layer,
          minzoom: Math.min(layer.minzoom ?? 14, 13),
          paint,
        };
      }
      return layer;
    });

  return {
    ...rawStyle,
    light: {
      anchor: "viewport",
      color: "#d8c7ff",
      intensity: 0.45,
      position: [1.3, 210, 35],
    },
    sources: {
      ...rawStyle.sources,
      "mould-heat-points": {
        type: "geojson",
        data: initialHeat,
      },
      "mould-3d-pedestals": {
        type: "geojson",
        data: initialLayers.pedestals,
      },
      "mould-3d-spires": {
        type: "geojson",
        data: initialLayers.spires,
      },
      "mould-3d-crowns": {
        type: "geojson",
        data: initialLayers.crowns,
      },
    },
    layers: [
      ...(transformedLayers as maplibregl.LayerSpecification[]),
      {
        id: "mould-heatmap",
        type: "heatmap",
        source: "mould-heat-points",
        maxzoom: 19,
        paint: {
          "heatmap-weight": ["get", "weight"],
          "heatmap-intensity": 1.15,
          "heatmap-radius": 44,
          "heatmap-opacity": 0.46,
          "heatmap-color": [
            "interpolate",
            ["linear"],
            ["heatmap-density"],
            0,
            "rgba(13, 10, 20, 0)",
            0.25,
            "rgba(123, 77, 255, 0.35)",
            0.55,
            "rgba(255, 122, 26, 0.55)",
            1,
            "rgba(255, 59, 127, 0.85)",
          ],
        },
      },
      {
        id: "mould-3d-pedestals",
        type: "fill-extrusion",
        source: "mould-3d-pedestals",
        paint: {
          "fill-extrusion-color": ["get", "color"],
          "fill-extrusion-height": 4,
          "fill-extrusion-base": 0,
          "fill-extrusion-opacity": 0.45,
        },
      },
      {
        id: "mould-3d-spires",
        type: "fill-extrusion",
        source: "mould-3d-spires",
        paint: {
          "fill-extrusion-color": ["get", "color"],
          "fill-extrusion-height": ["get", "height"],
          "fill-extrusion-base": 4,
          "fill-extrusion-opacity": 0.9,
        },
      },
      {
        id: "mould-3d-crowns",
        type: "fill-extrusion",
        source: "mould-3d-crowns",
        paint: {
          "fill-extrusion-color": ["get", "crownColor"],
          "fill-extrusion-height": ["+", ["get", "height"], 5],
          "fill-extrusion-base": ["get", "height"],
          "fill-extrusion-opacity": 0.96,
        },
      },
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
  const playerMarkerRef = useRef<maplibregl.Marker | null>(null);
  const [playerPortalEl, setPlayerPortalEl] = useState<HTMLDivElement | null>(null);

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
  const [orbiting, setOrbiting] = useState(false);
  const [roamEnabled, setRoamEnabled] = useState(true);
  const [bearingDeg, setBearingDeg] = useState(-24);

  const [mapEngine, setMapEngine] = useState<"google-3d" | "kiro-3d">(
    googleMapsApiKey.length > 0 ? "google-3d" : "kiro-3d"
  );
  const [showGoogleKeyHint, setShowGoogleKeyHint] = useState(false);
  const [googleFallbackNote, setGoogleFallbackNote] = useState<string | null>(null);

  const effectiveReady =
    mapEngine === "google-3d" && googleMapsApiKey.length > 0 ? true : mapReady;

  const [deweyPos, setDeweyPos] = useState<{
    lat: number;
    lng: number;
    headingDeg: number;
    moving: boolean;
  }>({
    lat: postcode.latitude,
    lng: postcode.longitude,
    headingDeg: 0,
    moving: false,
  });
  const deweyPosRef = useRef(deweyPos);
  deweyPosRef.current = deweyPos;

  const spireCollections = useMemo(
    () => buildSpireCollections(properties, selectedCert),
    [properties, selectedCert],
  );
  const heatPoints = useMemo(() => buildHeatmapPoints(properties), [properties]);

  const latestLayersRef = useRef(spireCollections);
  latestLayersRef.current = spireCollections;
  const latestHeatRef = useRef(heatPoints);
  latestHeatRef.current = heatPoints;

  // Find closest property to playable Dewey for local aura mood & proximity prompt
  const nearestProperty = useMemo(() => {
    let best: { item: RadarProperty; distM: number } | null = null;
    for (const item of properties) {
      const distM = haversineMeters(deweyPos.lat, deweyPos.lng, item.latitude, item.longitude);
      if (!best || distM < best.distM) {
        best = { item, distM };
      }
    }
    return best;
  }, [properties, deweyPos.lat, deweyPos.lng]);
  const nearestRef = useRef(nearestProperty);
  nearestRef.current = nearestProperty;

  const playerState: { state: MascotState; score: number } = useMemo(() => {
    if (nearestProperty) {
      return {
        state: nearestProperty.item.vtt.mascotState,
        score: nearestProperty.item.vtt.hauntScore,
      };
    }
    return { state: "calm", score: 18 };
  }, [nearestProperty]);

  const glideDeweyTo = useCallback(
    (targetLat: number, targetLng: number, shouldStream = true) => {
      const start = deweyPosRef.current;
      const heading = bearingDegrees(start.lat, start.lng, targetLat, targetLng);
      const startTime = performance.now();
      const duration = 520;

      const tick = (now: number) => {
        const t = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const lat = start.lat + (targetLat - start.lat) * eased;
        const lng = start.lng + (targetLng - start.lng) * eased;
        const next = { lat, lng, headingDeg: heading, moving: t < 1 };
        setDeweyPos(next);
        mapRef.current?.panTo([lng, lat], { duration: 40 });
        if (t < 1) {
          window.requestAnimationFrame(tick);
        } else if (shouldStream) {
          const moved = haversineMeters(
            lastStreamPosRef.current.lat,
            lastStreamPosRef.current.lng,
            lat,
            lng,
          );
          if (moved >= 105) {
            lastStreamPosRef.current = { lat, lng };
            roamStreamRef.current?.(lat, lng);
          }
        }
      };
      window.requestAnimationFrame(tick);
    },
    [],
  );

  // Nudge Dewey ~145m via D-pad buttons (triggers chunk streaming cleanly)
  const stepDeweyDirection = useCallback(
    (dLatM: number, dLngM: number) => {
      const curr = deweyPosRef.current;
      const latDelta = dLatM / 111320;
      const lngDelta = dLngM / (111320 * Math.cos((curr.lat * Math.PI) / 180));
      glideDeweyTo(curr.lat + latDelta, curr.lng + lngDelta, true);
    },
    [glideDeweyTo],
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    let cancelled = false;
    let map: maplibregl.Map | null = null;

    async function initMap() {
      let initialStyle: maplibregl.StyleSpecification | string = {
        version: 8,
        sources: {},
        layers: [
          {
            id: "background",
            type: "background",
            paint: { "background-color": "#0D0A14" },
          },
        ],
      };

      try {
        const res = await fetch(LIBERTY_3D_STYLE_URL);
        if (res.ok) {
          const rawStyle = (await res.json()) as maplibregl.StyleSpecification;
          initialStyle = buildKiroPurpleStyle(
            rawStyle,
            latestHeatRef.current,
            latestLayersRef.current,
          );
        }
      } catch {
        // Keep nocturnal Kiro fallback if network unavailable
      }

      if (cancelled || !el) return;

      try {
        maplibregl.setWorkerUrl("/maplibre-gl-worker.js");
        map = new maplibregl.Map({
          container: el,
          style: initialStyle,
          center: [postcode.longitude, postcode.latitude],
          zoom: postcode.isEnglandOrWales ? 15.8 : 14.5,
          pitch: 58,
          bearing: -24,
          maxPitch: 75,
          canvasContextAttributes: { antialias: true },
          attributionControl: false,
        });
      } catch {
        setWebglUnavailable(true);
        return;
      }

      mapRef.current = map;
      map.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-right");
      map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");

      map.on("error", () => {
        // Ignore transient tile errors in offline/headless contexts
      });

      map.on("rotate", () => {
        if (map) setBearingDeg(map.getBearing());
      });

      map.on("click", "mould-3d-spires", (ev) => {
        const cert = ev.features?.[0]?.properties?.certificateNumber;
        if (typeof cert === "string" && cert.length > 0) {
          selectRef.current(cert);
        }
      });

      // Click anywhere else on map to glide playable Dewey toward that street spot
      map.on("click", (ev) => {
        if (!map) return;
        const hitSpires = map.queryRenderedFeatures(ev.point, { layers: ["mould-3d-spires"] });
        if (hitSpires.length > 0) return;
        glideDeweyTo(ev.lngLat.lat, ev.lngLat.lng, true);
      });

      map.on("mouseenter", "mould-3d-spires", () => {
        if (map?.getCanvas()) map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "mould-3d-spires", () => {
        if (map?.getCanvas()) map.getCanvas().style.cursor = "";
      });

      // Create playable Dewey player DOM node mounted via React Portal
      const portalNode = document.createElement("div");
      portalNode.style.pointerEvents = "none";
      const pMarker = new maplibregl.Marker({ element: portalNode, anchor: "center" })
        .setLngLat([postcode.longitude, postcode.latitude])
        .addTo(map);
      playerMarkerRef.current = pMarker;
      setPlayerPortalEl(portalNode);

      map.once("load", () => {
        if (!cancelled) setMapReady(true);
      });
    }

    void initMap();

    return () => {
      cancelled = true;
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      playerMarkerRef.current?.remove();
      playerMarkerRef.current = null;
      setPlayerPortalEl(null);
      map?.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update player marker coordinates on move
  useEffect(() => {
    playerMarkerRef.current?.setLngLat([deweyPos.lng, deweyPos.lat]);
  }, [deweyPos.lat, deweyPos.lng]);

  // WASD / Arrow keyboard roam + E inspect shortcut (never hijacks inputs)
  useEffect(() => {
    if (!roamEnabled) return;
    const keys = new Set<string>();
    let raf = 0;
    let lastTime = performance.now();

    const stepLoop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      let vNorth = 0;
      let vEast = 0;
      if (keys.has("KeyW") || keys.has("ArrowUp")) vNorth += 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) vNorth -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) vEast += 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) vEast -= 1;

      if (vNorth !== 0 || vEast !== 0) {
        const len = Math.hypot(vNorth, vEast) || 1;
        const speedMps = keys.has("ShiftLeft") || keys.has("ShiftRight") ? 175 : 85;
        const distM = speedMps * dt;
        const curr = deweyPosRef.current;

        // Rotate input vector by current map camera bearing so W always moves forward into screen
        const rad = ((mapRef.current?.getBearing() ?? 0) * Math.PI) / 180;
        const nComp = (vNorth / len) * Math.cos(rad) - (vEast / len) * Math.sin(rad);
        const eComp = (vNorth / len) * Math.sin(rad) + (vEast / len) * Math.cos(rad);

        const nextLat = curr.lat + (nComp * distM) / 111320;
        const nextLng =
          curr.lng + (eComp * distM) / (111320 * Math.cos((curr.lat * Math.PI) / 180));
        const headingDeg = ((Math.atan2(eComp, nComp) * 180) / Math.PI + 360) % 360;

        setDeweyPos({ lat: nextLat, lng: nextLng, headingDeg, moving: true });
        mapRef.current?.panTo([nextLng, nextLat], { duration: 60 });

        const distFromStream = haversineMeters(
          lastStreamPosRef.current.lat,
          lastStreamPosRef.current.lng,
          nextLat,
          nextLng,
        );
        if (distFromStream >= 110) {
          lastStreamPosRef.current = { lat: nextLat, lng: nextLng };
          roamStreamRef.current?.(nextLat, nextLng);
        }
        raf = window.requestAnimationFrame(stepLoop);
      } else {
        raf = 0;
        setDeweyPos((prev) => (prev.moving ? { ...prev, moving: false } : prev));
      }
    };

    const isFormFocused = () => {
      const active = document.activeElement as HTMLElement | null;
      if (!active) return false;
      const tag = active.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || active.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isFormFocused()) return;
      if (e.code === "KeyE" && nearestRef.current && nearestRef.current.distM <= 70) {
        selectRef.current(nearestRef.current.item.property.certificateNumber);
        return;
      }
      if (
        [
          "KeyW",
          "KeyA",
          "KeyS",
          "KeyD",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
          "ShiftLeft",
          "ShiftRight",
        ].includes(e.code)
      ) {
        if (e.code.startsWith("Arrow")) e.preventDefault();
        keys.add(e.code);
        if (!raf) {
          lastTime = performance.now();
          raf = window.requestAnimationFrame(stepLoop);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [roamEnabled]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.easeTo({
      pitch: is3D ? 58 : 0,
      bearing: is3D ? -24 : 0,
      duration: 600,
    });
  }, [is3D, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !orbiting) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    const stopOrbit = () => setOrbiting(false);
    map.on("mousedown", stopOrbit);
    map.on("touchstart", stopOrbit);
    map.on("wheel", stopOrbit);

    const step = () => {
      map.rotateTo((map.getBearing() + 0.16) % 360, { duration: 0 });
      raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(raf);
      map.off("mousedown", stopOrbit);
      map.off("touchstart", stopOrbit);
      map.off("wheel", stopOrbit);
    };
  }, [orbiting, mapReady]);

  // Fast-travel only when root searched postcode changes
  useEffect(() => {
    const map = mapRef.current;
    const key = `${postcode.latitude.toFixed(4)},${postcode.longitude.toFixed(4)}`;
    if (lastCenteredRef.current === key) return;
    lastCenteredRef.current = key;
    lastStreamPosRef.current = { lat: postcode.latitude, lng: postcode.longitude };
    setDeweyPos({
      lat: postcode.latitude,
      lng: postcode.longitude,
      headingDeg: 0,
      moving: false,
    });
    if (!map) return;
    map.flyTo({
      center: [postcode.longitude, postcode.latitude],
      zoom: postcode.isEnglandOrWales ? 15.8 : 14.5,
      pitch: is3D ? 58 : 0,
      bearing: is3D ? -24 : 0,
      duration: 900,
      essential: true,
    });
  }, [postcode.latitude, postcode.longitude, postcode.isEnglandOrWales, is3D]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const heatSrc = map.getSource("mould-heat-points") as maplibregl.GeoJSONSource | undefined;
    if (heatSrc) heatSrc.setData(heatPoints);

    const pedSrc = map.getSource("mould-3d-pedestals") as maplibregl.GeoJSONSource | undefined;
    if (pedSrc) pedSrc.setData(spireCollections.pedestals);

    const spireSrc = map.getSource("mould-3d-spires") as maplibregl.GeoJSONSource | undefined;
    if (spireSrc) spireSrc.setData(spireCollections.spires);

    const crownSrc = map.getSource("mould-3d-crowns") as maplibregl.GeoJSONSource | undefined;
    if (crownSrc) crownSrc.setData(spireCollections.crowns);

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = properties.map((item) => {
      const color = scoreColor(item.vtt.hauntScore);
      const isSelected = selectedCert === item.property.certificateNumber;
      const el = document.createElement("button");
      el.type = "button";
      el.title = `${item.property.label} · Haunt ${item.vtt.hauntScore}/100`;
      el.setAttribute("aria-label", `${item.property.label}, Haunt Score ${item.vtt.hauntScore}`);
      el.textContent = String(item.vtt.hauntScore);
      el.style.width = isSelected ? "30px" : "24px";
      el.style.height = isSelected ? "30px" : "24px";
      el.style.borderRadius = "9999px";
      el.style.backgroundColor = "rgba(13, 10, 20, 0.9)";
      el.style.color = "#F4EFE6";
      el.style.fontFamily = "var(--font-mono), monospace";
      el.style.fontSize = isSelected ? "11px" : "10px";
      el.style.fontWeight = "700";
      el.style.display = "flex";
      el.style.alignItems = "center";
      el.style.justifyContent = "center";
      el.style.border = isSelected ? "2.5px solid #FF7A1A" : `2px solid ${color}`;
      el.style.boxShadow = isSelected
        ? "0 0 0 4px rgba(255,122,26,0.34), 0 0 18px rgba(123,77,255,0.65)"
        : `0 0 10px ${color}66`;
      el.style.cursor = "pointer";
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onSelectProperty(item.property.certificateNumber);
      });
      return new maplibregl.Marker({ element: el })
        .setLngLat([item.longitude, item.latitude])
        .addTo(map);
    });
  }, [spireCollections, heatPoints, mapReady, properties, selectedCert, onSelectProperty]);

  return (
    <div
      data-testid="radar-map-container"
      data-map-ready={effectiveReady ? "true" : "false"}
      className="relative flex h-full w-full flex-col overflow-hidden bg-[#0D0A14] sm:block"
    >
      <div
        className="relative h-64 w-full shrink-0 sm:h-full"
        aria-label="Interactive 3D GTA Roam UK mould risk map"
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
            deweyPos={deweyPos}
            is3D={is3D}
            orbiting={orbiting}
            onSelectProperty={onSelectProperty}
            onGlideTo={(lat, lng) => glideDeweyTo(lat, lng, true)}
            onHeadingChange={setBearingDeg}
            onFallbackToVector={(reason) => {
              setGoogleFallbackNote(reason);
              setMapEngine("kiro-3d");
            }}
          />
        )}
      </div>

      {/* Atmospheric Kiro-purple skyline twilight vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#0D0A14]/75 via-[#7B4DFF]/10 to-transparent"
      />

      {/* Top-Right 3D Camera & GTA Roam Controls */}
      <div className="no-print absolute top-3 right-14 z-10 flex flex-wrap items-center justify-end gap-1.5">
        {/* Map engine toggle */}
        <button
          type="button"
          data-testid="map-engine-toggle"
          onClick={() => {
            if (googleMapsApiKey.length > 0) {
              setMapEngine((prev) => (prev === "google-3d" ? "kiro-3d" : "google-3d"));
              setGoogleFallbackNote(null);
            } else {
              setShowGoogleKeyHint((prev) => !prev);
            }
          }}
          aria-pressed={mapEngine === "google-3d"}
          className={`kiro-glass inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
            mapEngine === "google-3d"
              ? "border-[#7FA65A]/80 text-[#B7E38C]"
              : "text-[#C9B8FF] hover:border-[#7B4DFF]"
          }`}
        >
          <Satellite className="h-3.5 w-3.5" aria-hidden="true" />
          {mapEngine === "google-3d" ? "Google 3D Sat" : "Kiro 3D Vector"}
        </button>
        <button
          type="button"
          onClick={() => setRoamEnabled((prev) => !prev)}
          data-testid="roam-toggle-btn"
          aria-pressed={roamEnabled}
          className={`kiro-glass inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
            roamEnabled
              ? "border-[#7FA65A]/80 text-[#B7E38C]"
              : "text-[#C9B8FF] hover:border-[#7B4DFF]"
          }`}
        >
          <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
          {roamEnabled ? "Roam WASD" : "Roam Off"}
        </button>

        {/* Compact D-Pad for mouse/touch/automation roaming */}
        <div
          role="group"
          aria-label="Roam Dewey directions"
          className="kiro-glass hidden items-center gap-0.5 rounded-lg p-0.5 sm:inline-flex"
        >
          <button
            type="button"
            data-testid="roam-move-west"
            aria-label="Glide Dewey West 145 metres"
            onClick={() => stepDeweyDirection(0, -145)}
            className="rounded p-1 text-[#C9B8FF] hover:bg-[#7B4DFF]/30 hover:text-[#F4EFE6]"
          >
            <ArrowLeft className="h-3 w-3" />
          </button>
          <button
            type="button"
            data-testid="roam-move-north"
            aria-label="Glide Dewey North 145 metres"
            onClick={() => stepDeweyDirection(145, 0)}
            className="rounded p-1 text-[#C9B8FF] hover:bg-[#7B4DFF]/30 hover:text-[#F4EFE6]"
          >
            <ArrowUp className="h-3 w-3" />
          </button>
          <button
            type="button"
            data-testid="roam-move-south"
            aria-label="Glide Dewey South 145 metres"
            onClick={() => stepDeweyDirection(-145, 0)}
            className="rounded p-1 text-[#C9B8FF] hover:bg-[#7B4DFF]/30 hover:text-[#F4EFE6]"
          >
            <ArrowDown className="h-3 w-3" />
          </button>
          <button
            type="button"
            data-testid="roam-move-east"
            aria-label="Glide Dewey East 145 metres"
            onClick={() => stepDeweyDirection(0, 145)}
            className="rounded p-1 text-[#C9B8FF] hover:bg-[#7B4DFF]/30 hover:text-[#F4EFE6]"
          >
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setIs3D((prev) => !prev)}
          aria-pressed={is3D}
          className="kiro-glass inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-[#F4EFE6] transition hover:border-[#7B4DFF]"
        >
          <Box className="h-3.5 w-3.5 text-[#C9B8FF]" aria-hidden="true" />
          {is3D ? "3D Tilt" : "2D Flat"}
        </button>

        <button
          type="button"
          onClick={() => setOrbiting((prev) => !prev)}
          aria-pressed={orbiting}
          className={`kiro-glass inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
            orbiting
              ? "border-[#FF7A1A]/75 text-[#FFBA7A]"
              : "text-[#C9B8FF] hover:border-[#7B4DFF] hover:text-[#F4EFE6]"
          }`}
        >
          {orbiting ? (
            <Orbit className="h-3.5 w-3.5 animate-spin text-[#FF7A1A]" aria-hidden="true" />
          ) : (
            <Compass className="h-3.5 w-3.5 text-[#7B4DFF]" aria-hidden="true" />
          )}
          Orbit
        </button>
      </div>

      {/* GTA Proximity Interact Prompt when Dewey nears a Spire */}
      {nearestProperty && nearestProperty.distM <= 65 && (
        <button
          type="button"
          onClick={() => onSelectProperty(nearestProperty.item.property.certificateNumber)}
          data-testid="proximity-inspect-prompt"
          className="kiro-glass no-print absolute bottom-3 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-2 rounded-full border-[#FF7A1A]/70 px-4 py-1.5 text-xs text-[#F4EFE6] shadow-[0_0_24px_rgba(255,122,26,0.35)] sm:inline-flex"
        >
          <span className="font-mono-num rounded bg-[#FF7A1A] px-1.5 py-0.5 text-[10px] font-bold text-[#0D0A14]">
            E
          </span>
          <span className="max-w-44 truncate font-semibold">
            {nearestProperty.item.property.label}
          </span>
          <span className="font-mono-num text-[11px] text-[#FFB273]">
            Haunt {nearestProperty.item.vtt.hauntScore}
          </span>
        </button>
      )}

      {/* GTA Circular Roam Minimap Radar (Desktop Bottom-Right) */}
      <GtaMinimap
        centerLat={deweyPos.lat}
        centerLng={deweyPos.lng}
        headingDeg={deweyPos.headingDeg}
        bearingDeg={bearingDeg}
        properties={properties}
        selectedCert={selectedCert}
        discoveredPostcodesCount={discoveredPostcodesCount}
        streaming={streaming}
      />

      {webglUnavailable && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <p className="kiro-glass rounded-lg px-3 py-1.5 text-xs text-[#C9B8FF]">
            3D WebGL view unavailable in this browser context
          </p>
        </div>
      )}

      {(showGoogleKeyHint || googleFallbackNote) && (
        <div className="kiro-glass no-print absolute top-14 right-14 z-20 flex max-w-xs items-start gap-2 rounded-xl px-3 py-2 text-xs text-[#F4EFE6] shadow-lg">
          <span className="flex-1">
            {googleFallbackNote
              ? `Switched to Kiro 3D Vector: ${googleFallbackNote}`
              : "Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY for Photorealistic 3D Satellite"}
          </span>
          <button
            type="button"
            aria-label="Dismiss hint"
            onClick={() => {
              setShowGoogleKeyHint(false);
              setGoogleFallbackNote(null);
            }}
            className="shrink-0 font-bold text-[#C9B8FF] hover:text-[#F4EFE6]"
          >
            x
          </button>
        </div>
      )}

      {/* Frosted Kiro-Purple Glass Scanned Properties List */}
      {properties.length > 0 && (
        <aside
          aria-label="Scanned properties"
          className="kiro-glass no-print z-10 mx-3 mt-3 max-h-52 overflow-y-auto rounded-xl p-2.5 shadow-2xl sm:absolute sm:top-3 sm:left-3 sm:mx-0 sm:mt-0 sm:max-h-60 sm:w-72"
        >
          <div className="mb-2 flex items-center justify-between border-b border-[#7B4DFF]/25 px-1 pb-1.5">
            <span className="text-[11px] font-bold tracking-wide text-[#F4EFE6]">
              3D Spires ({properties.length})
            </span>
            <span className="font-mono-num text-[11px] text-[#C9B8FF]">
              {discoveredPostcodesCount} blocks · {postcode.normalized}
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
                      ? "border-[#FF7A1A] bg-[#7B4DFF]/20 text-[#F4EFE6] shadow-[0_0_12px_rgba(255,122,26,0.22)]"
                      : "border-[#7B4DFF]/25 bg-[#0D0A14]/55 text-[#C9B8FF] hover:border-[#7B4DFF]/70 hover:text-[#F4EFE6]"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{item.property.label}</div>
                    <div className="font-mono-num text-[10px] text-[#C9B8FF]/80">
                      EPC {item.property.currentBand} ({item.property.currentScore}) · VTT{" "}
                      {item.vtt.vttIndex.toFixed(1)}
                    </div>
                  </div>
                  <span
                    style={{ color, borderColor: `${color}88` }}
                    className="font-mono-num shrink-0 rounded border bg-[#0D0A14]/85 px-1.5 py-0.5 text-[11px] font-bold"
                  >
                    {item.vtt.hauntScore}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>
      )}

      {/* Playable Pixar-Lit Dewey Avatar Portal Mounted Directly on 3D Map */}
      {playerPortalEl &&
        createPortal(
          <div
            data-testid="gta-player-dewey"
            className="relative flex h-16 w-16 items-center justify-center"
          >
            <span
              aria-hidden="true"
              className="absolute inset-1 rounded-full border-2 border-[#A8EB42]/60 bg-[#7B4DFF]/20 shadow-[0_0_24px_rgba(123,77,255,0.75)]"
            />
            <DeweyDoodle
              state={playerState.state}
              hauntScore={playerState.score}
              moving={deweyPos.moving}
              headingDeg={deweyPos.headingDeg}
              compact
              className="relative z-10 h-14 w-14 drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)]"
            />
          </div>,
          playerPortalEl,
        )}
    </div>
  );
}
