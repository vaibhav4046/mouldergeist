import * as THREE from "three";
import * as maplibregl from "maplibre-gl";
import type { RadarProperty, WeatherSnapshot } from "@/lib/types";

export interface ThreeSatelliteLayerController {
  layer: maplibregl.CustomLayerInterface;
  updateState: (params: {
    properties: RadarProperty[];
    selectedCert: string | null;
    weather: WeatherSnapshot;
    duskMode: boolean;
  }) => void;
}

interface MistColumnMeta {
  x: number;
  z: number;
  baseY: number;
  hauntScore: number;
  maxHeightM: number;
  startIndex: number;
  count: number;
}

function createRadialMistTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.92)");
    grad.addColorStop(0.38, "rgba(255, 255, 255, 0.45)");
    grad.addColorStop(0.75, "rgba(255, 255, 255, 0.10)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function scoreMistColor(score: number): THREE.Color {
  if (score >= 70) return new THREE.Color("#F05B78");
  if (score >= 35) return new THREE.Color("#EB7E2A");
  return new THREE.Color("#6FC28A");
}

/**
 * Unified Three.js WebGL CustomLayer mounted directly inside MapLibre GL JS:
 * - Zero toy cube buildings: shares the exact live satellite camera matrix
 * - Renders real-time volumetric condensation mist plumes rising from real EPC roofs
 * - Renders a rotating 3D brass surveyor halo + light filament on the selected house
 * - Renders subtle live weather dew/rain motes scaled by live Open-Meteo precipitation
 */
export function createThreeSatelliteLayer(initialOrigin: {
  lat: number;
  lng: number;
}): ThreeSatelliteLayerController {
  let mapInstance: maplibregl.Map | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let camera: THREE.Camera | null = null;

  let originLng = initialOrigin.lng;
  let originLat = initialOrigin.lat;
  let originMercator = maplibregl.MercatorCoordinate.fromLngLat(
    [originLng, originLat],
    0,
  );
  let meterScale = originMercator.meterInMercatorCoordinateUnits();

  let mistTexture: THREE.CanvasTexture | null = null;
  let mistPoints: THREE.Points | null = null;
  let mistGeo: THREE.BufferGeometry | null = null;
  let mistMat: THREE.PointsMaterial | null = null;
  let mistColumns: MistColumnMeta[] = [];
  let mistSeeds: Float32Array = new Float32Array(0);

  let weatherPoints: THREE.Points | null = null;
  let weatherGeo: THREE.BufferGeometry | null = null;
  let weatherMat: THREE.PointsMaterial | null = null;

  let selectedGroup: THREE.Group | null = null;
  let outerRing: THREE.Mesh | null = null;
  let innerRing: THREE.Mesh | null = null;
  let beamMesh: THREE.Mesh | null = null;

  let latestProps: RadarProperty[] = [];
  let latestSelectedCert: string | null = null;
  let latestPrecipMm = 0;
  let latestWindKmh = 12;
  let latestDusk = false;
  let repaintTimerId: number | null = null;

  const startMs = typeof performance !== "undefined" ? performance.now() : Date.now();
  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const tempM = new THREE.Matrix4();
  const tempL = new THREE.Matrix4();
  const rotX = new THREE.Matrix4().makeRotationAxis(
    new THREE.Vector3(1, 0, 0),
    Math.PI / 2,
  );

  function toLocalMeters(lng: number, lat: number): { x: number; z: number; y: number } {
    const mc = maplibregl.MercatorCoordinate.fromLngLat([lng, lat], 0);
    const x = (mc.x - originMercator.x) / meterScale;
    const z = (mc.y - originMercator.y) / meterScale;
    let elev = 0;
    try {
      const sampled = mapInstance?.queryTerrainElevation([lng, lat]);
      if (typeof sampled === "number" && Number.isFinite(sampled)) {
        elev = sampled;
      }
    } catch {
      elev = 0;
    }
    return { x, z, y: elev + 5.5 };
  }

  function rebuildMistAndSelection() {
    if (!scene || !mistTexture) return;

    // Recenter meter origin when dataset moves > 1.5km so float32 stays razor-stable at z=20
    if (latestProps.length > 0) {
      const first = latestProps[0];
      const approxDistDeg =
        Math.abs(first.longitude - originLng) + Math.abs(first.latitude - originLat);
      if (approxDistDeg > 0.015) {
        originLng = first.longitude;
        originLat = first.latitude;
        originMercator = maplibregl.MercatorCoordinate.fromLngLat(
          [originLng, originLat],
          0,
        );
        meterScale = originMercator.meterInMercatorCoordinateUnits();
      }
    }

    // Clear previous mist geometry
    if (mistPoints) {
      scene.remove(mistPoints);
      mistGeo?.dispose();
      mistMat?.dispose();
      mistPoints = null;
      mistGeo = null;
      mistMat = null;
    }
    mistColumns = [];

    const PARTICLES_PER_HOME = 16;
    const total = latestProps.length * PARTICLES_PER_HOME;
    if (total > 0) {
      const positions = new Float32Array(total * 3);
      const colors = new Float32Array(total * 3);
      mistSeeds = new Float32Array(total);

      let cursor = 0;
      for (let i = 0; i < latestProps.length; i++) {
        const item = latestProps[i];
        const score = item.vtt.hauntScore;
        const pos = toLocalMeters(item.longitude, item.latitude);
        const colColor = scoreMistColor(score);
        // High-risk roofs emit taller plumes (up to 34m); low-risk roofs keep subtle 6m glow
        const maxHeightM = score >= 70 ? 28 + (score - 70) * 0.25 : score >= 35 ? 16 : 6;

        mistColumns.push({
          x: pos.x,
          z: pos.z,
          baseY: pos.y,
          hauntScore: score,
          maxHeightM,
          startIndex: cursor,
          count: PARTICLES_PER_HOME,
        });

        for (let p = 0; p < PARTICLES_PER_HOME; p++) {
          const idx = cursor + p;
          const phase = p / PARTICLES_PER_HOME;
          mistSeeds[idx] = ((i * 13 + p * 7) % 100) / 100;

          const spread = score >= 70 ? 4.2 : 2.6;
          const angle = phase * Math.PI * 4 + i;
          positions[idx * 3] = pos.x + Math.cos(angle) * spread * phase;
          positions[idx * 3 + 1] = pos.y + phase * maxHeightM;
          positions[idx * 3 + 2] = pos.z + Math.sin(angle) * spread * phase;

          const intensity = score >= 70 ? 1.0 : score >= 35 ? 0.8 : 0.45;
          colors[idx * 3] = colColor.r * intensity;
          colors[idx * 3 + 1] = colColor.g * intensity;
          colors[idx * 3 + 2] = colColor.b * intensity;
        }
        cursor += PARTICLES_PER_HOME;
      }

      mistGeo = new THREE.BufferGeometry();
      mistGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      mistGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

      mistMat = new THREE.PointsMaterial({
        map: mistTexture,
        size: latestDusk ? 22 : 18,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: latestDusk ? 0.78 : 0.64,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      mistPoints = new THREE.Points(mistGeo, mistMat);
      mistPoints.frustumCulled = false;
      scene.add(mistPoints);
    }

    // Position 3D brass surveyor halo + vertical light filament over selected roof
    if (selectedGroup) {
      const sel = latestProps.find(
        (p) => p.property.certificateNumber === latestSelectedCert,
      );
      if (sel) {
        const pos = toLocalMeters(sel.longitude, sel.latitude);
        selectedGroup.position.set(pos.x, pos.y + 1.5, pos.z);
        selectedGroup.visible = true;
      } else {
        selectedGroup.visible = false;
      }
    }
  }

  function buildWeatherParticles() {
    if (!scene || !mistTexture) return;
    if (weatherPoints) {
      scene.remove(weatherPoints);
      weatherGeo?.dispose();
      weatherMat?.dispose();
    }

    const count = 160;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (((i * 73) % 420) - 210);
      positions[i * 3 + 1] = 8 + ((i * 29) % 85);
      positions[i * 3 + 2] = (((i * 97) % 420) - 210);
    }

    weatherGeo = new THREE.BufferGeometry();
    weatherGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    weatherMat = new THREE.PointsMaterial({
      map: mistTexture,
      color: new THREE.Color("#C9DDF6"),
      size: 3.4,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    weatherPoints = new THREE.Points(weatherGeo, weatherMat);
    weatherPoints.frustumCulled = false;
    scene.add(weatherPoints);
  }

  const layer: maplibregl.CustomLayerInterface = {
    id: "mouldergeist-three-atmosphere",
    type: "custom",
    renderingMode: "3d",

    onAdd(map, gl) {
      mapInstance = map;
      scene = new THREE.Scene();
      camera = new THREE.Camera();

      renderer = new THREE.WebGLRenderer({
        canvas: map.getCanvas(),
        context: gl,
        antialias: true,
      });
      renderer.autoClear = false;

      mistTexture = createRadialMistTexture();

      // Build sleek 3D Brass/Ember Surveyor Halo for the currently selected home
      selectedGroup = new THREE.Group();
      selectedGroup.visible = false;

      const outerGeo = new THREE.RingGeometry(8.5, 10.2, 48);
      outerGeo.rotateX(-Math.PI / 2);
      outerRing = new THREE.Mesh(
        outerGeo,
        new THREE.MeshBasicMaterial({
          color: "#E87A2E",
          transparent: true,
          opacity: 0.82,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      selectedGroup.add(outerRing);

      const innerGeo = new THREE.RingGeometry(5.2, 6.0, 36);
      innerGeo.rotateX(-Math.PI / 2);
      innerRing = new THREE.Mesh(
        innerGeo,
        new THREE.MeshBasicMaterial({
          color: "#F2E9D8",
          transparent: true,
          opacity: 0.68,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      innerRing.position.y = 0.6;
      selectedGroup.add(innerRing);

      const beamGeo = new THREE.CylinderGeometry(0.35, 2.2, 42, 18, 1, true);
      beamMesh = new THREE.Mesh(
        beamGeo,
        new THREE.MeshBasicMaterial({
          color: "#E87A2E",
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      beamMesh.position.y = 21;
      selectedGroup.add(beamMesh);

      scene.add(selectedGroup);
      buildWeatherParticles();
      rebuildMistAndSelection();

      // Gentle ~9 FPS atmospheric mist repaint timer (keeps UI clicks & pan ultra-snappy)
      if (!reducedMotion && typeof window !== "undefined") {
        repaintTimerId = window.setInterval(() => {
          if (
            document.visibilityState === "visible" &&
            mapInstance &&
            mapInstance.getZoom() >= 14.0 &&
            !mapInstance.isMoving()
          ) {
            mapInstance.triggerRepaint();
          }
        }, 110);
      }
    },

    render(_gl, options) {
      if (!renderer || !scene || !camera || !mapInstance) return;
      const zoom = mapInstance.getZoom();
      if (zoom < 14.0) return;

      const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
      const t = (nowMs - startMs) * 0.001;

      if (!reducedMotion) {
        // Animate rising condensation vapour columns over real roofs
        if (mistGeo && mistColumns.length > 0) {
          const posAttr = mistGeo.getAttribute("position") as THREE.BufferAttribute;
          const windDrift = Math.min(2.2, latestWindKmh / 14);
          for (let c = 0; c < mistColumns.length; c++) {
            const col = mistColumns[c];
            const speed = col.hauntScore >= 70 ? 0.32 : 0.18;
            const spreadBase = col.hauntScore >= 70 ? 4.4 : 2.5;
            for (let p = 0; p < col.count; p++) {
              const idx = col.startIndex + p;
              const phase = (p / col.count + t * speed + mistSeeds[idx]) % 1;
              const swirl = phase * Math.PI * 3 + t * 0.9 + c;
              const radius = spreadBase * (0.35 + phase * 0.95);
              posAttr.setXYZ(
                idx,
                col.x + Math.cos(swirl) * radius + phase * windDrift * 2.2,
                col.baseY + phase * col.maxHeightM,
                col.z + Math.sin(swirl) * radius,
              );
            }
          }
          posAttr.needsUpdate = true;
        }

        // Subtle pulse on selected rooftop surveyor halo
        if (selectedGroup && selectedGroup.visible) {
          const pulse = 1 + Math.sin(t * 2.6) * 0.08;
          outerRing?.scale.set(pulse, 1, pulse);
          if (innerRing) innerRing.rotation.y = t * 0.7;
          if (beamMesh) {
            const mat = beamMesh.material as THREE.MeshBasicMaterial;
            mat.opacity = latestDusk
              ? 0.26 + Math.sin(t * 2.2) * 0.06
              : 0.18 + Math.sin(t * 2.2) * 0.05;
          }
        }

        // Gentle atmospheric British dew / rain motes anchored around camera center
        if (weatherPoints && weatherGeo && weatherMat) {
          const isRaining = latestPrecipMm > 0.05;
          weatherMat.opacity = isRaining
            ? 0.42
            : latestDusk
              ? 0.24
              : 0.14;
          const posAttr = weatherGeo.getAttribute("position") as THREE.BufferAttribute;
          const fallSpeed = isRaining ? 0.75 : 0.18;
          for (let i = 0; i < posAttr.count; i++) {
            let y = posAttr.getY(i) - fallSpeed;
            if (y < 4) y = 92;
            posAttr.setY(i, y);
          }
          posAttr.needsUpdate = true;
        }
      }

      // Compute conformal local-meter -> Mercator -> Clip matrix
      tempM.fromArray(options.defaultProjectionData.mainMatrix as unknown as number[]);
      tempL
        .makeTranslation(originMercator.x, originMercator.y, originMercator.z ?? 0)
        .scale(new THREE.Vector3(meterScale, -meterScale, meterScale))
        .multiply(rotX);

      camera.projectionMatrix = tempM.multiply(tempL);

      renderer.resetState();
      renderer.render(scene, camera);
      renderer.resetState();
    },

    onRemove() {
      if (repaintTimerId !== null && typeof window !== "undefined") {
        window.clearInterval(repaintTimerId);
        repaintTimerId = null;
      }
      mistGeo?.dispose();
      mistMat?.dispose();
      weatherGeo?.dispose();
      weatherMat?.dispose();
      mistTexture?.dispose();
      outerRing?.geometry.dispose();
      (outerRing?.material as THREE.Material | undefined)?.dispose();
      innerRing?.geometry.dispose();
      (innerRing?.material as THREE.Material | undefined)?.dispose();
      beamMesh?.geometry.dispose();
      (beamMesh?.material as THREE.Material | undefined)?.dispose();
      renderer?.dispose();
      renderer = null;
      scene = null;
      camera = null;
      mapInstance = null;
    },
  };

  return {
    layer,
    updateState({ properties, selectedCert, weather, duskMode }) {
      latestProps = properties;
      latestSelectedCert = selectedCert;
      latestPrecipMm = weather.current.precipitationMm;
      latestWindKmh = weather.current.windSpeedKmh;
      latestDusk = duskMode;
      rebuildMistAndSelection();
      mapInstance?.triggerRepaint();
    },
  };
}
