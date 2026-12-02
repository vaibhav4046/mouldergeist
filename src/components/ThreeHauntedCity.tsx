"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  ArrowCounterClockwise,
  BookOpenText,
  CaretDown,
  CaretUp,
  Compass,
  GlobeHemisphereWest,
} from "@phosphor-icons/react";
import { CompassRoseSvg } from "@/components/FrankensteinArt";
import type { PostcodeInfo, RadarProperty } from "@/lib/types";

interface ThreeHauntedCityProps {
  postcode: PostcodeInfo;
  properties: RadarProperty[];
  selectedCert: string | null;
  discoveredPostcodesCount?: number;
  streaming?: boolean;
  onSelectProperty: (certNo: string) => void;
  onRoamStream?: (lat: number, lng: number) => void;
  onSwitchToGeoMap: () => void;
}

interface HouseWorldEntry {
  cert: string;
  item: RadarProperty;
  x: number;
  z: number;
  group: THREE.Group;
  windowMat: THREE.MeshStandardMaterial;
  auraMesh: THREE.Sprite;
  auraMat: THREE.SpriteMaterial;
  selectRing: THREE.Mesh;
}

function projectToStreetCoords(
  items: RadarProperty[],
  anchorLat: number,
  anchorLng: number,
): Array<{ item: RadarProperty; x: number; z: number }> {
  const latM = 111320;
  const lngM = 111320 * Math.cos((anchorLat * Math.PI) / 180);

  const placed: Array<{ item: RadarProperty; x: number; z: number }> = [];
  items.forEach((item, idx) => {
    let x = Math.max(-72, Math.min(72, (item.longitude - anchorLng) * lngM * 0.28));
    let z = Math.max(-72, Math.min(72, -(item.latitude - anchorLat) * latM * 0.28));

    // Keep central Victorian cobblestone lane clear (x outside [-7.5, 7.5])
    if (Math.abs(x) < 8.5) {
      x = x < 0 ? -9.5 : 9.5;
    }

    for (let pass = 0; pass < 3; pass++) {
      for (const other of placed) {
        const dx = x - other.x;
        const dz = z - other.z;
        const dist = Math.hypot(dx, dz) || 0.1;
        if (dist < 11.5) {
          const push = (11.5 - dist) * 0.65;
          const angle = dist > 0.2 ? Math.atan2(dz, dx) : idx * 2.39996;
          x += Math.cos(angle) * push;
          z += Math.sin(angle) * push;
        }
      }
      if (Math.abs(x) < 8.5) {
        x = x < 0 ? -9.5 : 9.5;
      }
    }

    placed.push({ item, x, z });
  });
  return placed;
}

function riskColors(hauntScore: number): {
  windowColor: number;
  auraColor: number;
  badgeText: string;
  badgeHex: string;
} {
  if (hauntScore >= 70) {
    return {
      windowColor: 0xe85b7c,
      auraColor: 0xd9466a,
      badgeText: "High Damp Risk",
      badgeHex: "#F08CA2",
    };
  }
  if (hauntScore >= 35) {
    return {
      windowColor: 0xe88b3a,
      auraColor: 0xd9641a,
      badgeText: "Condensation Watch",
      badgeHex: "#FFB37A",
    };
  }
  return {
    windowColor: 0xf4d29a,
    auraColor: 0x7e5bef,
    badgeText: "Warm & Dry",
    badgeHex: "#94C79E",
  };
}

function createVictorianBrickTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Pale weathered lime mortar
  ctx.fillStyle = "#5c505b";
  ctx.fillRect(0, 0, 256, 256);

  const brickH = 16;
  const brickW = 36;
  for (let row = 0; row < 16; row++) {
    const offset = (row % 2) * (brickW / 2);
    for (let col = -1; col < 8; col++) {
      const v = (row * 17 + col * 31) % 24;
      const r = 104 + v;
      const g = 78 + Math.round(v * 0.7);
      const b = 86 + Math.round(v * 0.8);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(col * brickW + offset + 1.5, row * brickH + 1.5, brickW - 3, brickH - 3);
    }
  }

  // Limestone string-course horizontal band
  ctx.fillStyle = "#9d9087";
  ctx.fillRect(0, 124, 256, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.5);
  return tex;
}

function createSashWindowTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Warm illuminated interior pane base
  const grad = ctx.createLinearGradient(0, 0, 0, 96);
  grad.addColorStop(0, "#fff2d9");
  grad.addColorStop(1, "#d9c2a3");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 96);

  // Dark Victorian wooden sash frame & 6-pane mullions
  ctx.strokeStyle = "#1c1424";
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 58, 90);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(32, 0);
  ctx.lineTo(32, 96);
  ctx.moveTo(0, 32);
  ctx.lineTo(64, 32);
  ctx.moveTo(0, 64);
  ctx.lineTo(64, 64);
  ctx.stroke();

  return new THREE.CanvasTexture(canvas);
}

function createCobbleTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#181322";
  ctx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 16; row++) {
    const off = (row % 2) * 14;
    for (let col = -1; col < 10; col++) {
      const shade = 34 + ((row * 13 + col * 19) % 18);
      ctx.fillStyle = `rgb(${shade + 4}, ${shade}, ${shade + 12})`;
      ctx.fillRect(col * 28 + off + 2, row * 16 + 2, 24, 12);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 28);
  return tex;
}

function createSoftGlowTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,0.95)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.42)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function buildVictorianHouse(
  entry: { item: RadarProperty; x: number; z: number },
  brickTex: THREE.CanvasTexture | null,
  sashTex: THREE.CanvasTexture | null,
  mistTex: THREE.CanvasTexture | null,
): HouseWorldEntry {
  const { item, x, z } = entry;
  const { hauntScore } = item.vtt;
  const colors = riskColors(hauntScore);

  const group = new THREE.Group();
  group.position.set(x, 0, z);
  // Orient front facade neatly toward central street lane
  group.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
  group.userData = { cert: item.property.certificateNumber };

  const width = 6.2;
  const depth = 5.4;
  const bodyHeight = 5.4 + (item.property.currentScore < 65 ? 0.75 : 0);

  // Carved stone foundation plinth + front steps
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x6b6069,
    roughness: 0.85,
  });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, 0.75, depth + 0.35), stoneMat);
  plinth.position.y = 0.375;
  plinth.receiveShadow = true;
  plinth.userData = { cert: item.property.certificateNumber };
  group.add(plinth);

  const step = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.36, 1.1), stoneMat);
  step.position.set(0, 0.18, depth / 2 + 0.52);
  group.add(step);

  // Weathered Victorian masonry brick body
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xc2b3a8,
    map: brickTex ?? undefined,
    roughness: 0.86,
    metalness: 0.05,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, bodyHeight, depth), wallMat);
  body.position.y = 0.75 + bodyHeight / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  body.userData = { cert: item.property.certificateNumber };
  group.add(body);

  // Limestone cornice molding beneath roof eaves
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(width + 0.38, 0.28, depth + 0.38), stoneMat);
  cornice.position.y = 0.75 + bodyHeight + 0.1;
  group.add(cornice);

  // Pitched slate Victorian gable roof
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x2a2339,
    roughness: 0.65,
    metalness: 0.18,
  });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.95, 3.1, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1, 1, depth / width);
  roof.position.y = 0.75 + bodyHeight + 1.6;
  roof.castShadow = true;
  roof.userData = { cert: item.property.certificateNumber };
  group.add(roof);

  // Brick chimney stack + twin terracotta pots
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.3, 0.92), wallMat);
  chimney.position.set(1.6, 0.75 + bodyHeight + 1.9, -0.6);
  group.add(chimney);
  const potMat = new THREE.MeshStandardMaterial({ color: 0x9b5a3c, roughness: 0.8 });
  for (const offset of [-0.22, 0.22]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.48, 8), potMat);
    pot.position.set(1.6 + offset, 0.75 + bodyHeight + 3.2, -0.6);
    group.add(pot);
  }

  // Mullioned 6-pane Victorian sash windows + cream limestone lintels & sills
  const windowMat = new THREE.MeshStandardMaterial({
    color: colors.windowColor,
    map: sashTex ?? undefined,
    emissive: colors.windowColor,
    emissiveMap: sashTex ?? undefined,
    emissiveIntensity: 1.15,
    roughness: 0.3,
  });

  const winPositions: Array<[number, number, number]> = [
    [-1.6, 2.65, depth / 2 + 0.05],
    [1.6, 2.65, depth / 2 + 0.05],
    [-1.6, 4.65, depth / 2 + 0.05],
    [1.6, 4.65, depth / 2 + 0.05],
    [-1.6, 4.65, -depth / 2 - 0.05],
    [1.6, 4.65, -depth / 2 - 0.05],
  ];

  for (const [wx, wy, wz] of winPositions) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.38, 0.08), windowMat);
    win.position.set(wx, wy, wz);
    win.userData = { cert: item.property.certificateNumber };
    group.add(win);

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.16, 0.16), stoneMat);
    lintel.position.set(wx, wy + 0.75, wz);
    group.add(lintel);

    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.12, 0.22), stoneMat);
    sill.position.set(wx, wy - 0.73, wz);
    group.add(sill);
  }

  // Paneled Victorian door + carved stone pediment + doorstep pumpkin
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 2.1, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x24192b, roughness: 0.65 }),
  );
  door.position.set(0, 1.8, depth / 2 + 0.05);
  group.add(door);

  const pediment = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.2, 0.38), stoneMat);
  pediment.position.set(0, 2.95, depth / 2 + 0.15);
  group.add(pediment);

  const pumpkinGourd = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 10, 8),
    new THREE.MeshStandardMaterial({
      color: 0xd9641a,
      emissive: 0x7c2d06,
      emissiveIntensity: 0.75,
      roughness: 0.55,
    }),
  );
  pumpkinGourd.scale.set(1.18, 0.84, 1.1);
  pumpkinGourd.position.set(0.95, 0.58, depth / 2 + 0.72);
  group.add(pumpkinGourd);

  const pumpkinStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.06, 0.18, 6),
    new THREE.MeshStandardMaterial({ color: 0x4a7c59, roughness: 0.8 }),
  );
  pumpkinStem.position.set(0.95, 0.92, depth / 2 + 0.72);
  group.add(pumpkinStem);

  // Soft rising mist plume above cold brick eaves & chimney
  const auraMat = new THREE.SpriteMaterial({
    map: mistTex ?? undefined,
    color: colors.auraColor,
    transparent: true,
    opacity: hauntScore >= 35 ? 0.28 + (hauntScore / 100) * 0.34 : 0.07,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraMesh = new THREE.Sprite(auraMat);
  auraMesh.scale.set(7.8, 4.2 + (hauntScore / 100) * 3.8, 1);
  auraMesh.position.set(0.4, 8.2, 0);
  group.add(auraMesh);

  // Engraved brass selection compass ring on ground
  const selectRingMat = new THREE.MeshBasicMaterial({
    color: 0xe87a2e,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
  });
  const selectRing = new THREE.Mesh(new THREE.RingGeometry(4.8, 5.3, 36), selectRingMat);
  selectRing.rotation.x = -Math.PI / 2;
  selectRing.position.y = 0.06;
  selectRing.visible = false;
  group.add(selectRing);

  return {
    cert: item.property.certificateNumber,
    item,
    x,
    z,
    group,
    windowMat,
    auraMesh,
    auraMat,
    selectRing,
  };
}

export function ThreeHauntedCity({
  postcode,
  properties,
  selectedCert,
  discoveredPostcodesCount = 1,
  streaming = false,
  onSelectProperty,
  onRoamStream,
  onSwitchToGeoMap,
}: ThreeHauntedCityProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const selectRef = useRef(onSelectProperty);
  selectRef.current = onSelectProperty;
  const roamRef = useRef(onRoamStream);
  roamRef.current = onRoamStream;

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const housesMapRef = useRef<Map<string, HouseWorldEntry>>(new Map());
  const housesGroupRef = useRef<THREE.Group | null>(null);
  const brickTexRef = useRef<THREE.CanvasTexture | null>(null);
  const sashTexRef = useRef<THREE.CanvasTexture | null>(null);
  const cobbleTexRef = useRef<THREE.CanvasTexture | null>(null);
  const mistTexRef = useRef<THREE.CanvasTexture | null>(null);
  const desiredTargetRef = useRef<THREE.Vector3 | null>(null);
  const lanternBeaconRef = useRef<THREE.Group | null>(null);
  const roamOffsetRef = useRef(0);

  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [listExpanded, setListExpanded] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<{
    x: number;
    y: number;
    label: string;
    epc: string;
    hauntScore: number;
    badgeText: string;
    badgeHex: string;
  } | null>(null);

  const propertiesKey = useMemo(
    () => properties.map((p) => p.property.certificateNumber).join("|"),
    [properties],
  );

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 960, container.clientHeight || 600);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x140f1e);
    scene.fog = new THREE.FogExp2(0x171124, 0.0085);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      45,
      (container.clientWidth || 960) / (container.clientHeight || 600),
      0.5,
      360,
    );
    camera.position.set(0, 24, 44);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minDistance = 14;
    controls.maxDistance = 120;
    controls.target.set(0, 3.0, 0);
    controls.update();
    controlsRef.current = controls;

    // Warm gothic twilight illumination (antique harvest moonlight + amber lantern bounce)
    const ambient = new THREE.AmbientLight(0x6b5c85, 1.35);
    scene.add(ambient);

    const moonLight = new THREE.DirectionalLight(0xf2e4cc, 2.0);
    moonLight.position.set(-40, 62, 34);
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(1024, 1024);
    scene.add(moonLight);

    const warmBounce = new THREE.HemisphereLight(0x9b86c4, 0x3b261d, 0.95);
    scene.add(warmBounce);

    // Harvest Moon + Soft Engraved Halo
    mistTexRef.current = createSoftGlowTexture();
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(8.2, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xf6ebd8 }),
    );
    moon.position.set(-48, 66, -125);
    scene.add(moon);

    const moonHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mistTexRef.current ?? undefined,
        color: 0xd9c2f0,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    moonHalo.scale.set(42, 42, 1);
    moonHalo.position.copy(moon.position);
    scene.add(moonHalo);

    // Rain-Slick Victorian Cobblestone Lane + Stone Flagstone Pavements (ZERO Tron grid!)
    cobbleTexRef.current = createCobbleTexture();
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 360),
      new THREE.MeshStandardMaterial({
        color: 0x1a1426,
        roughness: 0.72,
        metalness: 0.14,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(10.5, 320),
      new THREE.MeshStandardMaterial({
        color: 0x8b7e8d,
        map: cobbleTexRef.current ?? undefined,
        roughness: 0.34,
        metalness: 0.36,
      }),
    );
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0.02;
    road.receiveShadow = true;
    scene.add(road);

    // Raised granite stone sidewalks flanking the cobbled street
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x524858, roughness: 0.8 });
    for (const sideX of [-6.4, 6.4]) {
      const pavement = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 320), curbMat);
      pavement.position.set(sideX, 0.12, 0);
      pavement.receiveShadow = true;
      scene.add(pavement);
    }

    // Victorian Wrought-Iron Gas Streetlamps casting amber puddles onto wet cobbles
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x1e1829,
      metalness: 0.7,
      roughness: 0.35,
    });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd28c });
    for (let i = -5; i <= 5; i++) {
      const zPos = i * 16;
      const side = i % 2 === 0 ? -5.6 : 5.6;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 5.4, 8), poleMat);
      pole.position.set(side, 2.7, zPos);
      scene.add(pole);

      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), bulbMat);
      lantern.position.set(side, 5.55, zPos);
      scene.add(lantern);

      const lampHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: mistTexRef.current ?? undefined,
          color: 0xe87a2e,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      lampHalo.scale.set(3.8, 3.8, 1);
      lampHalo.position.set(side, 5.55, zPos);
      scene.add(lampHalo);

      if (Math.abs(i) <= 2) {
        const lampLight = new THREE.PointLight(0xe87a2e, 7, 26, 1.5);
        lampLight.position.set(side, 5.2, zPos);
        scene.add(lampLight);
      }
    }

    // Brass Surveyor's Lantern Beacon (replaces cartoonish purple Dewey egg!)
    const beaconGroup = new THREE.Group();
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xc9a36a,
      metalness: 0.72,
      roughness: 0.28,
    });
    const beaconPost = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 2.6, 8), brassMat);
    beaconPost.position.y = 1.3;
    beaconGroup.add(beaconPost);

    const beaconLamp = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd28c }),
    );
    beaconLamp.position.y = 2.85;
    beaconGroup.add(beaconLamp);

    const beaconRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 28),
      new THREE.MeshBasicMaterial({
        color: 0xe87a2e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
      }),
    );
    beaconRing.rotation.x = -Math.PI / 2;
    beaconRing.position.y = 0.08;
    beaconGroup.add(beaconRing);
    beaconGroup.position.set(0, 0, 8);
    scene.add(beaconGroup);
    lanternBeaconRef.current = beaconGroup;

    // GPU-Instanced Outer Victorian Gothic District (320 houses + 64 doorstep pumpkins + 48 cypress trees)
    const dummy = new THREE.Object3D();
    const bgHouseCount = 320;
    const bgWallGeo = new THREE.BoxGeometry(5.8, 5.4, 4.8);
    const bgWallMat = new THREE.MeshStandardMaterial({
      color: 0x332842,
      roughness: 0.88,
    });
    const bgWalls = new THREE.InstancedMesh(bgWallGeo, bgWallMat, bgHouseCount);

    const bgRoofGeo = new THREE.ConeGeometry(4.4, 2.6, 4);
    bgRoofGeo.rotateY(Math.PI / 4);
    const bgRoofMat = new THREE.MeshStandardMaterial({
      color: 0x1d162b,
      roughness: 0.72,
    });
    const bgRoofs = new THREE.InstancedMesh(bgRoofGeo, bgRoofMat, bgHouseCount);

    for (let i = 0; i < bgHouseCount; i++) {
      const ring = 46 + ((i * 19) % 120);
      const theta = ((i * 137.5) % 360) * (Math.PI / 180);
      const bx = Math.cos(theta) * ring;
      const bz = Math.sin(theta) * ring;
      const scaleH = 0.85 + ((i * 7) % 5) * 0.14;
      const yaw = Math.round((theta * 2) / Math.PI) * (Math.PI / 2);

      dummy.position.set(bx, 2.7 * scaleH, bz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, scaleH, 1);
      dummy.updateMatrix();
      bgWalls.setMatrixAt(i, dummy.matrix);

      dummy.position.set(bx, 5.4 * scaleH + 1.25, bz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bgRoofs.setMatrixAt(i, dummy.matrix);
    }
    bgWalls.instanceMatrix.needsUpdate = true;
    bgRoofs.instanceMatrix.needsUpdate = true;
    scene.add(bgWalls);
    scene.add(bgRoofs);

    // 64 Instanced Carved Pumpkins tucked neatly along outer terrace walls
    const pumpkinCount = 64;
    const instPumpkinGeo = new THREE.SphereGeometry(0.4, 8, 8);
    instPumpkinGeo.scale(1.15, 0.82, 1.1);
    const instPumpkinMat = new THREE.MeshStandardMaterial({
      color: 0xd9641a,
      emissive: 0x7c2d06,
      emissiveIntensity: 0.7,
      roughness: 0.52,
    });
    const instPumpkins = new THREE.InstancedMesh(instPumpkinGeo, instPumpkinMat, pumpkinCount);
    for (let i = 0; i < pumpkinCount; i++) {
      const ring = 32 + ((i * 15) % 86);
      const theta = ((i * 103.3) % 360) * (Math.PI / 180);
      dummy.position.set(Math.cos(theta) * ring, 0.34, Math.sin(theta) * ring);
      dummy.rotation.set(0, theta, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      instPumpkins.setMatrixAt(i, dummy.matrix);
    }
    instPumpkins.instanceMatrix.needsUpdate = true;
    scene.add(instPumpkins);

    // 48 Instanced Gothic Cypress Silhouettes
    const treeCount = 48;
    const treeGeo = new THREE.ConeGeometry(1.05, 5.2, 6);
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x1c1729, roughness: 0.94 });
    const instTrees = new THREE.InstancedMesh(treeGeo, treeMat, treeCount);
    for (let i = 0; i < treeCount; i++) {
      const ring = 36 + ((i * 23) % 108);
      const theta = ((i * 71.1) % 360) * (Math.PI / 180);
      dummy.position.set(Math.cos(theta) * ring, 2.6, Math.sin(theta) * ring);
      dummy.rotation.set(0, i * 0.5, 0);
      dummy.scale.set(1, 0.85 + (i % 4) * 0.16, 1);
      dummy.updateMatrix();
      instTrees.setMatrixAt(i, dummy.matrix);
    }
    instTrees.instanceMatrix.needsUpdate = true;
    scene.add(instTrees);

    // Hilltop Gothic Frankenstein Observatory Spire on the northern horizon
    const towerBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 3.6, 16, 8),
      new THREE.MeshStandardMaterial({ color: 0x2b223a, roughness: 0.8 }),
    );
    towerBase.position.set(22, 8, -88);
    scene.add(towerBase);

    const towerSpire = new THREE.Mesh(
      new THREE.ConeGeometry(2.8, 9, 8),
      new THREE.MeshStandardMaterial({ color: 0x1b1428, roughness: 0.65 }),
    );
    towerSpire.position.set(22, 20.5, -88);
    scene.add(towerSpire);

    const condenserOrb = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xbfb0e8 }),
    );
    condenserOrb.position.set(22, 25.8, -88);
    scene.add(condenserOrb);

    // Soft Drifting Twilight Stars / Mist Motes
    const particleCount = 260;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 180;
      positions[i * 3 + 1] = Math.random() * 48 + 1.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 180;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particles = new THREE.Points(
      particleGeo,
      new THREE.PointsMaterial({
        map: mistTexRef.current ?? undefined,
        alphaTest: 0.01,
        color: 0xe8d9c0,
        size: 0.58,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    scene.add(particles);

    brickTexRef.current = createVictorianBrickTexture();
    sashTexRef.current = createSashWindowTexture();

    const housesGroup = new THREE.Group();
    scene.add(housesGroup);
    housesGroupRef.current = housesGroup;

    // Raycasting for smooth house hover & click selection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const findHitCert = (ev: PointerEvent): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(housesGroup.children, true);
      for (const h of hits) {
        let obj: THREE.Object3D | null = h.object;
        while (obj) {
          if (typeof obj.userData?.cert === "string") return obj.userData.cert;
          obj = obj.parent;
        }
      }
      return null;
    };

    const onPointerDown = (ev: PointerEvent) => {
      downPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerMove = (ev: PointerEvent) => {
      const cert = findHitCert(ev);
      if (cert) {
        const entry = housesMapRef.current.get(cert);
        if (entry) {
          const colors = riskColors(entry.item.vtt.hauntScore);
          const rect = container.getBoundingClientRect();
          renderer.domElement.style.cursor = "pointer";
          setHoverInfo({
            x: ev.clientX - rect.left,
            y: ev.clientY - rect.top,
            label: entry.item.property.label,
            epc: `EPC ${entry.item.property.currentBand}`,
            hauntScore: entry.item.vtt.hauntScore,
            badgeText: colors.badgeText,
            badgeHex: colors.badgeHex,
          });
          return;
        }
      }
      renderer.domElement.style.cursor = "grab";
      setHoverInfo(null);
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y) > 8) return;
      const cert = findHitCert(ev);
      if (cert) {
        selectRef.current(cert);
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clock = new THREE.Clock();
    let rafId = 0;
    let markedReady = false;

    const animate = () => {
      const elapsed = clock.getElapsedTime();
      if (!reducedMotion) {
        particles.rotation.y = elapsed * 0.012;
        if (lanternBeaconRef.current) {
          lanternBeaconRef.current.rotation.y = elapsed * 0.4;
        }
        for (const h of housesMapRef.current.values()) {
          if (h.item.vtt.hauntScore >= 35) {
            h.auraMesh.position.y = 8.1 + Math.sin(elapsed * 1.6 + h.x) * 0.4;
          }
        }
      }

      if (desiredTargetRef.current) {
        controls.target.lerp(desiredTargetRef.current, 0.08);
        if (controls.target.distanceTo(desiredTargetRef.current) < 0.15) {
          desiredTargetRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (!markedReady) {
        markedReady = true;
        setSceneReady(true);
      }
      rafId = window.requestAnimationFrame(animate);
    };
    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      controls.dispose();
      renderer.dispose();
      brickTexRef.current?.dispose();
      sashTexRef.current?.dispose();
      cobbleTexRef.current?.dispose();
      mistTexRef.current?.dispose();
    };
  }, []);

  // Rebuild street houses cleanly when postcode or loaded property set changes
  useEffect(() => {
    const group = housesGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
    housesMapRef.current.clear();

    const projected = projectToStreetCoords(properties, postcode.latitude, postcode.longitude);
    for (const entry of projected) {
      const house = buildVictorianHouse(
        entry,
        brickTexRef.current,
        sashTexRef.current,
        mistTexRef.current,
      );
      housesMapRef.current.set(house.cert, house);
      group.add(house.group);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertiesKey, postcode.latitude, postcode.longitude]);

  // Live <5ms updates to sash glow, condensation mist, and brass selection ring
  useEffect(() => {
    for (const item of properties) {
      const house = housesMapRef.current.get(item.property.certificateNumber);
      if (!house) continue;
      house.item = item;
      const colors = riskColors(item.vtt.hauntScore);
      house.windowMat.color.setHex(colors.windowColor);
      house.windowMat.emissive.setHex(colors.windowColor);
      house.auraMat.color.setHex(colors.auraColor);
      house.auraMat.opacity =
        item.vtt.hauntScore >= 35 ? 0.28 + (item.vtt.hauntScore / 100) * 0.34 : 0.07;
      house.auraMesh.scale.set(7.8, 4.2 + (item.vtt.hauntScore / 100) * 3.8, 1);
      house.selectRing.visible = selectedCert === item.property.certificateNumber;
    }

    if (selectedCert) {
      const targetHouse = housesMapRef.current.get(selectedCert);
      if (targetHouse) {
        desiredTargetRef.current = new THREE.Vector3(targetHouse.x, 3, targetHouse.z);
        if (lanternBeaconRef.current) {
          lanternBeaconRef.current.position.x = targetHouse.x < 0 ? -4.5 : 4.5;
          lanternBeaconRef.current.position.z = targetHouse.z;
        }
      }
    }
  }, [properties, selectedCert]);

  function handleResetCamera() {
    desiredTargetRef.current = new THREE.Vector3(0, 3.0, 0);
    cameraRef.current?.position.set(0, 24, 44);
  }

  function handleExploreNextStreet() {
    roamOffsetRef.current += 1;
    const stepLat = postcode.latitude + roamOffsetRef.current * 0.0014;
    const stepLng = postcode.longitude + (roamOffsetRef.current % 2 === 0 ? 0.001 : -0.001);
    onRoamStream?.(stepLat, stepLng);
  }

  return (
    <div
      data-testid="three-haunted-city"
      data-scene-ready={sceneReady ? "true" : "false"}
      className="relative flex h-full w-full flex-col overflow-hidden bg-[#120D1A] sm:block"
    >
      <div
        ref={mountRef}
        className="relative h-72 w-full shrink-0 sm:h-full"
        aria-label="Interactive Three.js 3D Victorian Gothic UK street atlas"
      />

      {webglError && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
          <p className="kiro-glass rounded-xl px-4 py-2 text-xs text-[#C9BEA8]">
            Interactive 3D view paused in this browser — browse homes directly from the index below.
          </p>
        </div>
      )}

      {/* Clean Engraved Hover Tooltip */}
      {hoverInfo && (
        <div
          style={{ left: hoverInfo.x + 14, top: Math.max(12, hoverInfo.y - 16) }}
          className="kiro-glass pointer-events-none absolute z-20 hidden max-w-xs rounded-xl px-3 py-2 text-xs shadow-2xl sm:block"
        >
          <div className="truncate font-bold text-[#F2E9D8]">{hoverInfo.label}</div>
          <div className="mt-0.5 flex items-center gap-2 text-[11px]">
            <span style={{ color: hoverInfo.badgeHex }} className="font-bold">
              {hoverInfo.badgeText}
            </span>
            <span className="font-mono-num text-[#C9BEA8]">
              {hoverInfo.epc} · Damp Risk {hoverInfo.hauntScore}/100
            </span>
          </div>
        </div>
      )}

      {/* Antique Cartographer Compass Rose Watermark */}
      <CompassRoseSvg className="pointer-events-none absolute right-4 bottom-4 z-10 hidden h-14 w-14 opacity-50 sm:block" />

      {/* Clean Top-Right Atlas Controls */}
      <div className="no-print absolute top-3 right-3 z-10 flex flex-wrap items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={handleExploreNextStreet}
          disabled={streaming}
          data-testid="roam-move-north"
          className="kiro-glass inline-flex items-center gap-1.5 rounded-lg border-[#D9641A]/55 px-3 py-1.5 text-[11px] font-bold text-[#F2E9D8] transition hover:border-[#E87A2E] disabled:opacity-50"
        >
          <Compass size={14} weight="duotone" className="text-[#E87A2E]" aria-hidden="true" />
          {streaming ? "Loading street..." : "Explore Next Street"}
        </button>

        <button
          type="button"
          onClick={handleResetCamera}
          className="kiro-glass inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-[#C9BEA8] hover:border-[#E87A2E]/65 hover:text-[#F2E9D8]"
        >
          <ArrowCounterClockwise size={14} weight="duotone" aria-hidden="true" />
          Reset View
        </button>

        <button
          type="button"
          onClick={onSwitchToGeoMap}
          data-testid="switch-to-geo-btn"
          className="kiro-glass inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-[#C9BEA8] hover:border-[#6D4EC2] hover:text-[#F2E9D8]"
        >
          <GlobeHemisphereWest size={14} weight="duotone" className="text-[#BFB0E8]" aria-hidden="true" />
          Compare Geo 3D Map
        </button>
      </div>

      {/* Collapsible Bookish Street Index */}
      {properties.length > 0 && (
        <aside
          aria-label="Scanned homes"
          className="kiro-glass no-print z-10 mx-3 mt-3 rounded-xl shadow-2xl sm:absolute sm:top-3 sm:left-3 sm:mx-0 sm:mt-0 sm:w-72"
        >
          <button
            type="button"
            onClick={() => setListExpanded((prev) => !prev)}
            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
          >
            <div className="flex items-center gap-2">
              <BookOpenText size={15} weight="duotone" className="text-[#E87A2E]" aria-hidden="true" />
              <span className="font-display text-xs font-bold text-[#F2E9D8]">
                {properties.length} Homes · {postcode.normalized}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 font-mono-num text-[10px] text-[#C9BEA8]">
              {discoveredPostcodesCount} {discoveredPostcodesCount === 1 ? "street" : "streets"}
              {listExpanded ? <CaretUp size={13} weight="bold" /> : <CaretDown size={13} weight="bold" />}
            </span>
          </button>

          <div
            className={`${listExpanded ? "max-h-64" : "max-h-36 sm:max-h-44"} space-y-1 overflow-y-auto border-t border-[#F2E9D8]/16 p-2`}
          >
            {properties.map((item) => {
              const active = selectedCert === item.property.certificateNumber;
              const colors = riskColors(item.vtt.hauntScore);
              return (
                <button
                  key={item.property.certificateNumber}
                  type="button"
                  data-testid="property-pin-btn"
                  onClick={() => onSelectProperty(item.property.certificateNumber)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                    active
                      ? "border-[#E87A2E] bg-[#D9641A]/18 text-[#F2E9D8]"
                      : "border-[#F2E9D8]/14 bg-[#120D1A]/65 text-[#C9BEA8] hover:border-[#6D4EC2]/65 hover:text-[#F2E9D8]"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{item.property.label}</div>
                    <div className="font-mono-num text-[10px] text-[#C9BEA8]/80">
                      EPC {item.property.currentBand} · {colors.badgeText}
                    </div>
                  </div>
                  <span
                    style={{ color: colors.badgeHex, borderColor: `${colors.badgeHex}88` }}
                    className="font-mono-num shrink-0 rounded border bg-[#120D1A]/90 px-1.5 py-0.5 text-[11px] font-bold"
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
