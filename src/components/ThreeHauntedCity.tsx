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
    let x = Math.max(-75, Math.min(75, (item.longitude - anchorLng) * lngM * 0.28));
    let z = Math.max(-75, Math.min(75, -(item.latitude - anchorLat) * latM * 0.28));

    // Gentle terrace spacing pass so real neighbours form clean readable blocks
    for (let pass = 0; pass < 3; pass++) {
      for (const other of placed) {
        const dx = x - other.x;
        const dz = z - other.z;
        const dist = Math.hypot(dx, dz) || 0.1;
        if (dist < 11.5) {
          const push = (11.5 - dist) * 0.65;
          const angle = dist > 0.2 ? Math.atan2(dz, dx) : (idx * 2.39996);
          x += Math.cos(angle) * push;
          z += Math.sin(angle) * push;
        }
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
      windowColor: 0xff4d84,
      auraColor: 0xff3b7f,
      badgeText: "High Damp Risk",
      badgeHex: "#FF8CB4",
    };
  }
  if (hauntScore >= 35) {
    return {
      windowColor: 0xc9b8ff,
      auraColor: 0xff7a1a,
      badgeText: "Condensation Watch",
      badgeHex: "#FFB273",
    };
  }
  return {
    windowColor: 0xffb26b,
    auraColor: 0x7b4dff,
    badgeText: "Warm & Dry",
    badgeHex: "#B7E38C",
  };
}

function createBrickTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#261938";
  ctx.fillRect(0, 0, 128, 128);

  const brickH = 16;
  const brickW = 32;
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * (brickW / 2);
    for (let col = -1; col < 5; col++) {
      const shade = 28 + ((row * 7 + col * 13) & 15);
      ctx.fillStyle = `rgb(${shade + 18}, ${shade + 4}, ${shade + 34})`;
      ctx.fillRect(col * brickW + offset + 1, row * brickH + 1, brickW - 2, brickH - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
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
  mistTex: THREE.CanvasTexture | null,
): HouseWorldEntry {
  const { item, x, z } = entry;
  const { hauntScore } = item.vtt;
  const colors = riskColors(hauntScore);

  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.userData = { cert: item.property.certificateNumber };

  const width = 6.2;
  const depth = 5.4;
  const bodyHeight = 5.2 + (item.property.currentScore < 65 ? 0.8 : 0);

  // Stone foundation plinth
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x160f24,
    roughness: 0.78,
    metalness: 0.12,
  });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.7, depth + 0.4), plinthMat);
  plinth.position.y = 0.35;
  plinth.receiveShadow = true;
  plinth.userData = { cert: item.property.certificateNumber };
  group.add(plinth);

  // Masonry brick walls
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x3b2957,
    map: brickTex ?? undefined,
    roughness: 0.82,
    metalness: 0.08,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, bodyHeight, depth), wallMat);
  body.position.y = 0.7 + bodyHeight / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  body.userData = { cert: item.property.certificateNumber };
  group.add(body);

  // Pitched dark slate gable roof
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x1a122e,
    roughness: 0.65,
    metalness: 0.2,
  });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.9, 3.1, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1, 1, depth / width);
  roof.position.y = 0.7 + bodyHeight + 1.5;
  roof.castShadow = true;
  roof.userData = { cert: item.property.certificateNumber };
  group.add(roof);

  // Brick chimney stack + twin clay pots
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.2, 0.9), wallMat);
  chimney.position.set(1.5, 0.7 + bodyHeight + 1.8, -0.6);
  chimney.castShadow = true;
  group.add(chimney);
  for (const offset of [-0.2, 0.2]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.45, 8), plinthMat);
    pot.position.set(1.5 + offset, 0.7 + bodyHeight + 3.05, -0.6);
    group.add(pot);
  }

  // Glowing multi-pane front & back windows
  const windowMat = new THREE.MeshStandardMaterial({
    color: colors.windowColor,
    emissive: colors.windowColor,
    emissiveIntensity: 1.55,
    roughness: 0.25,
  });
  const winPositions: Array<[number, number, number]> = [
    [-1.55, 2.5, depth / 2 + 0.05],
    [1.55, 2.5, depth / 2 + 0.05],
    [-1.55, 4.4, depth / 2 + 0.05],
    [1.55, 4.4, depth / 2 + 0.05],
    [-1.55, 4.4, -depth / 2 - 0.05],
    [1.55, 4.4, -depth / 2 - 0.05],
  ];
  for (const [wx, wy, wz] of winPositions) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.15, 0.08), windowMat);
    win.position.set(wx, wy, wz);
    win.userData = { cert: item.property.certificateNumber };
    group.add(win);
  }

  // Doorway + warm porch sconce + carved Halloween doorstep pumpkin
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 1.95, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x120a1f, roughness: 0.6 }),
  );
  door.position.set(0, 1.65, depth / 2 + 0.05);
  group.add(door);

  const pumpkinGourd = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 10, 8),
    new THREE.MeshStandardMaterial({
      color: 0xe86f1f,
      emissive: 0x7a2d08,
      emissiveIntensity: 0.65,
      roughness: 0.55,
    }),
  );
  pumpkinGourd.scale.set(1.15, 0.85, 1.1);
  pumpkinGourd.position.set(1.25, 0.42, depth / 2 + 0.55);
  group.add(pumpkinGourd);

  const pumpkinStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.07, 0.22, 6),
    new THREE.MeshStandardMaterial({ color: 0x5c8c4d, roughness: 0.8 }),
  );
  pumpkinStem.position.set(1.25, 0.82, depth / 2 + 0.55);
  group.add(pumpkinStem);

  // Volumetric damp/condensation mist plume rising cleanly above chimney & eaves
  const auraMat = new THREE.SpriteMaterial({
    map: mistTex ?? undefined,
    color: colors.auraColor,
    transparent: true,
    opacity: hauntScore >= 35 ? 0.34 + (hauntScore / 100) * 0.42 : 0.1,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraMesh = new THREE.Sprite(auraMat);
  auraMesh.scale.set(8.5, 4.6 + (hauntScore / 100) * 4.5, 1);
  auraMesh.position.set(0.6, 7.6, 0);
  group.add(auraMesh);

  // Selection beacon ground ring
  const selectRingMat = new THREE.MeshBasicMaterial({
    color: 0xff7a1a,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
  });
  const selectRing = new THREE.Mesh(new THREE.RingGeometry(4.6, 5.25, 32), selectRingMat);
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
  const mistTexRef = useRef<THREE.CanvasTexture | null>(null);
  const desiredTargetRef = useRef<THREE.Vector3 | null>(null);
  const deweyMeshRef = useRef<THREE.Group | null>(null);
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

  // Initialize Three.js WebGL scene once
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
      setSceneReady(true);
      return;
    }

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 640;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090612);
    scene.fog = new THREE.FogExp2(0x0b0716, 0.0082);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 420);
    camera.position.set(0, 26, 46);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.maxPolarAngle = Math.PI * 0.45;
    controls.minPolarAngle = 0.2;
    controls.minDistance = 16;
    controls.maxDistance = 135;
    controls.target.set(0, 2.5, 0);
    controlsRef.current = controls;

    // 3-Point Moonlit Lighting Rig
    scene.add(new THREE.AmbientLight(0x6d4aff, 0.55));
    const moonLight = new THREE.DirectionalLight(0xd9ccff, 1.4);
    moonLight.position.set(-28, 52, -36);
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(1024, 1024);
    scene.add(moonLight);

    const warmBounce = new THREE.HemisphereLight(0x8b6dff, 0x1b102d, 0.65);
    scene.add(warmBounce);

    // Glowing Kiroween Moon + Halo
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(9, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xede6ff }),
    );
    moon.position.set(-55, 68, -120);
    scene.add(moon);

    const moonHalo = new THREE.Mesh(
      new THREE.CircleGeometry(18, 32),
      new THREE.MeshBasicMaterial({
        color: 0x7b4dff,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      }),
    );
    moonHalo.position.copy(moon.position);
    moonHalo.lookAt(0, 0, 0);
    scene.add(moonHalo);

    // Rain-Slick Street Ground Plane + Subtle Kiro-Purple Spectral Grid
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(340, 340),
      new THREE.MeshStandardMaterial({
        color: 0x100b1c,
        roughness: 0.26,
        metalness: 0.32,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 300),
      new THREE.MeshStandardMaterial({
        color: 0x17112b,
        roughness: 0.2,
        metalness: 0.45,
      }),
    );
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0.02;
    road.receiveShadow = true;
    scene.add(road);

    const grid = new THREE.GridHelper(240, 32, 0x5b36ad, 0x22153f);
    grid.position.y = 0.03;
    scene.add(grid);

    // GPU-Instanced Outer Victorian Street District (320 houses + 80 doorstep pumpkins + 50 autumn trees in 5 draw calls)
    const dummy = new THREE.Object3D();
    const bgHouseCount = 320;
    const bgWallGeo = new THREE.BoxGeometry(5.6, 5.2, 4.6);
    const bgWallMat = new THREE.MeshStandardMaterial({
      color: 0x1a1328,
      roughness: 0.9,
      metalness: 0.08,
    });
    const bgWalls = new THREE.InstancedMesh(bgWallGeo, bgWallMat, bgHouseCount);

    const bgRoofGeo = new THREE.ConeGeometry(4.3, 2.4, 4);
    bgRoofGeo.rotateY(Math.PI / 4);
    const bgRoofMat = new THREE.MeshStandardMaterial({
      color: 0x110c1c,
      roughness: 0.72,
    });
    const bgRoofs = new THREE.InstancedMesh(bgRoofGeo, bgRoofMat, bgHouseCount);

    for (let i = 0; i < bgHouseCount; i++) {
      const ring = 44 + ((i * 19) % 120);
      const theta = ((i * 137.5) % 360) * (Math.PI / 180);
      const bx = Math.cos(theta) * ring;
      const bz = Math.sin(theta) * ring;
      const scaleH = 0.8 + ((i * 7) % 5) * 0.14;
      const yaw = Math.round((theta * 2) / Math.PI) * (Math.PI / 2);

      dummy.position.set(bx, 2.6 * scaleH, bz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, scaleH, 1);
      dummy.updateMatrix();
      bgWalls.setMatrixAt(i, dummy.matrix);

      dummy.position.set(bx, 5.2 * scaleH + 1.15, bz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bgRoofs.setMatrixAt(i, dummy.matrix);
    }
    bgWalls.instanceMatrix.needsUpdate = true;
    bgRoofs.instanceMatrix.needsUpdate = true;
    scene.add(bgWalls);
    scene.add(bgRoofs);

    // 80 Instanced Glowing Halloween Doorstep Pumpkins across the outer streets
    const pumpkinCount = 80;
    const instPumpkinGeo = new THREE.SphereGeometry(0.45, 8, 8);
    instPumpkinGeo.scale(1.15, 0.82, 1.1);
    const instPumpkinMat = new THREE.MeshStandardMaterial({
      color: 0xe86f1f,
      emissive: 0x8a3408,
      emissiveIntensity: 0.75,
      roughness: 0.5,
    });
    const instPumpkins = new THREE.InstancedMesh(instPumpkinGeo, instPumpkinMat, pumpkinCount);
    for (let i = 0; i < pumpkinCount; i++) {
      const ring = 26 + ((i * 13) % 92);
      const theta = ((i * 97.3) % 360) * (Math.PI / 180);
      dummy.position.set(Math.cos(theta) * ring, 0.38, Math.sin(theta) * ring);
      dummy.rotation.set(0, theta, 0);
      dummy.scale.set(0.9 + (i % 3) * 0.2, 0.9 + (i % 3) * 0.2, 0.9 + (i % 3) * 0.2);
      dummy.updateMatrix();
      instPumpkins.setMatrixAt(i, dummy.matrix);
    }
    instPumpkins.instanceMatrix.needsUpdate = true;
    scene.add(instPumpkins);

    // 50 Instanced Gnarled Autumn Silhouettes & Frankenstein Hilltop Spire
    const treeCount = 50;
    const treeGeo = new THREE.ConeGeometry(1.1, 4.6, 5);
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x161224, roughness: 0.95 });
    const instTrees = new THREE.InstancedMesh(treeGeo, treeMat, treeCount);
    for (let i = 0; i < treeCount; i++) {
      const ring = 34 + ((i * 23) % 110);
      const theta = ((i * 71.1) % 360) * (Math.PI / 180);
      dummy.position.set(Math.cos(theta) * ring, 2.3, Math.sin(theta) * ring);
      dummy.rotation.set(0, i * 0.5, 0);
      dummy.scale.set(1, 0.85 + (i % 4) * 0.18, 1);
      dummy.updateMatrix();
      instTrees.setMatrixAt(i, dummy.matrix);
    }
    instTrees.instanceMatrix.needsUpdate = true;
    scene.add(instTrees);

    // Distant Frankenstein Condenser Tower silhouette on northern hill
    const labTower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 1.3, 18, 6),
      new THREE.MeshStandardMaterial({ color: 0x221736, roughness: 0.65 }),
    );
    labTower.position.set(28, 9, -82);
    scene.add(labTower);
    const labOrb = new THREE.Mesh(
      new THREE.SphereGeometry(1.4, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xa78bfa }),
    );
    labOrb.position.set(28, 18.8, -82);
    scene.add(labOrb);

    // Victorian Streetlamps casting warm amber pools along the road
    const postMat = new THREE.MeshStandardMaterial({ color: 0x1f1733, metalness: 0.5, roughness: 0.4 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffb273 });
    for (let zPos = -60; zPos <= 60; zPos += 30) {
      const side = zPos % 60 === 0 ? -6.2 : 6.2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 5.2, 8), postMat);
      post.position.set(side, 2.6, zPos);
      scene.add(post);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), bulbMat);
      bulb.position.set(side, 5.3, zPos);
      scene.add(bulb);
      const lampLight = new THREE.PointLight(0xff9a3d, 6, 22, 1.6);
      lampLight.position.set(side, 5.1, zPos);
      scene.add(lampLight);
    }

    // Floating 3D Dewey Spirit Mascot along the wet street
    const deweyGroup = new THREE.Group();
    const deweyBody = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 20, 20),
      new THREE.MeshStandardMaterial({
        color: 0x8d63ff,
        emissive: 0x5c2ee0,
        emissiveIntensity: 0.85,
        roughness: 0.3,
      }),
    );
    deweyBody.scale.set(1, 1.25, 1);
    deweyBody.position.y = 2.0;
    deweyGroup.add(deweyBody);

    const deweyRing = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 1.85, 24),
      new THREE.MeshBasicMaterial({
        color: 0xa8eb42,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      }),
    );
    deweyRing.rotation.x = -Math.PI / 2;
    deweyRing.position.y = 0.08;
    deweyGroup.add(deweyRing);
    deweyGroup.position.set(0, 0, 8);
    scene.add(deweyGroup);
    deweyMeshRef.current = deweyGroup;

    // Drifting Spore & Star Particle Cloud
    const particleCount = 360;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 180;
      positions[i * 3 + 1] = Math.random() * 48 + 0.6;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 180;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    mistTexRef.current = createSoftGlowTexture();

    const particles = new THREE.Points(
      particleGeo,
      new THREE.PointsMaterial({
        map: mistTexRef.current ?? undefined,
        alphaTest: 0.01,
        color: 0xc9b8ff,
        size: 0.72,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    scene.add(particles);

    brickTexRef.current = createBrickTexture();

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
      const dist = Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y);
      if (dist > 6) return;
      const cert = findHitCert(ev);
      if (cert) {
        selectRef.current(cert);
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 640;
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
        particles.rotation.y = elapsed * 0.015;
        if (deweyMeshRef.current) {
          deweyMeshRef.current.position.y = Math.sin(elapsed * 2.2) * 0.35;
          deweyMeshRef.current.rotation.y = elapsed * 0.65;
        }
        for (const h of housesMapRef.current.values()) {
          if (h.item.vtt.hauntScore >= 35) {
            h.auraMesh.position.y = 7.4 + Math.sin(elapsed * 1.8 + h.x) * 0.45;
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
      const house = buildVictorianHouse(entry, brickTexRef.current, mistTexRef.current);
      housesMapRef.current.set(house.cert, house);
      group.add(house.group);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertiesKey, postcode.latitude, postcode.longitude]);

  // Live <5ms updates to glow, mist intensity, and selection highlight when sliders or selection change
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
        item.vtt.hauntScore >= 35 ? 0.34 + (item.vtt.hauntScore / 100) * 0.42 : 0.1;
      house.auraMesh.scale.set(8.5, 4.6 + (item.vtt.hauntScore / 100) * 4.5, 1);
      house.selectRing.visible = selectedCert === item.property.certificateNumber;
    }

    if (selectedCert) {
      const targetHouse = housesMapRef.current.get(selectedCert);
      if (targetHouse) {
        desiredTargetRef.current = new THREE.Vector3(targetHouse.x, 3, targetHouse.z);
        if (deweyMeshRef.current) {
          deweyMeshRef.current.position.x = targetHouse.x * 0.45;
          deweyMeshRef.current.position.z = targetHouse.z + 6;
        }
      }
    }
  }, [properties, selectedCert]);

  function handleResetCamera() {
    desiredTargetRef.current = new THREE.Vector3(0, 2.5, 0);
    cameraRef.current?.position.set(0, 26, 46);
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
      className="relative flex h-full w-full flex-col overflow-hidden bg-[#090612] sm:block"
    >
      <div
        ref={mountRef}
        className="relative h-72 w-full shrink-0 sm:h-full"
        aria-label="Interactive Three.js 3D UK street scene"
      />

      {webglError && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
          <p className="kiro-glass rounded-xl px-4 py-2 text-xs text-[#C9B8FF]">
            Interactive 3D view paused in this browser — browse homes directly from the list below.
          </p>
        </div>
      )}

      {/* Plain-English Floating House Hover Tooltip */}
      {hoverInfo && (
        <div
          style={{ left: hoverInfo.x + 14, top: Math.max(12, hoverInfo.y - 16) }}
          className="kiro-glass pointer-events-none absolute z-20 hidden max-w-xs rounded-xl px-3 py-2 text-xs shadow-2xl sm:block"
        >
          <div className="truncate font-bold text-[#F4EFE6]">{hoverInfo.label}</div>
          <div className="mt-0.5 flex items-center gap-2 text-[11px]">
            <span style={{ color: hoverInfo.badgeHex }} className="font-bold">
              {hoverInfo.badgeText}
            </span>
            <span className="font-mono-num text-[#C9B8FF]">
              {hoverInfo.epc} · Risk {hoverInfo.hauntScore}/100
            </span>
          </div>
        </div>
      )}

      {/* Subtle Antique Compass Rose Watermark */}
      <CompassRoseSvg className="pointer-events-none absolute right-4 bottom-4 z-10 hidden h-14 w-14 opacity-50 sm:block" />

      {/* Clean Top-Right Scene Controls */}
      <div className="no-print absolute top-3 right-3 z-10 flex flex-wrap items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={handleExploreNextStreet}
          disabled={streaming}
          data-testid="roam-move-north"
          className="kiro-glass inline-flex items-center gap-1.5 rounded-lg border-[#E86F1F]/55 px-3 py-1.5 text-[11px] font-bold text-[#F4EBDC] transition hover:border-[#E86F1F] disabled:opacity-50"
        >
          <Compass size={14} weight="duotone" className="text-[#E86F1F]" aria-hidden="true" />
          {streaming ? "Loading street..." : "Explore Next Street"}
        </button>

        <button
          type="button"
          onClick={handleResetCamera}
          className="kiro-glass inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-[#C9BEA8] hover:border-[#E86F1F]/65 hover:text-[#F4EBDC]"
        >
          <ArrowCounterClockwise size={14} weight="duotone" aria-hidden="true" />
          Reset Camera
        </button>

        <button
          type="button"
          onClick={onSwitchToGeoMap}
          data-testid="switch-to-geo-btn"
          className="kiro-glass inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-[#C9BEA8] hover:border-[#7E5BEF] hover:text-[#F4EBDC]"
        >
          <GlobeHemisphereWest size={14} weight="duotone" className="text-[#9E7BFF]" aria-hidden="true" />
          Compare Geo 3D Map
        </button>
      </div>

      {/* Collapsible Bookish Homes Ledger */}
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
              <BookOpenText size={15} weight="duotone" className="text-[#E86F1F]" aria-hidden="true" />
              <span className="text-xs font-bold text-[#F4EBDC]">
                {properties.length} Homes · {postcode.normalized}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 font-mono-num text-[10px] text-[#C9BEA8]">
              {discoveredPostcodesCount} {discoveredPostcodesCount === 1 ? "street" : "streets"}
              {listExpanded ? <CaretUp size={13} weight="bold" /> : <CaretDown size={13} weight="bold" />}
            </span>
          </button>

          <div className={`${listExpanded ? "max-h-64" : "max-h-36 sm:max-h-44"} space-y-1 overflow-y-auto border-t border-[#7B4DFF]/25 p-2`}>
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
                      ? "border-[#FF7A1A] bg-[#7B4DFF]/20 text-[#F4EFE6]"
                      : "border-[#7B4DFF]/25 bg-[#0D0A14]/55 text-[#C9B8FF] hover:border-[#7B4DFF]/70 hover:text-[#F4EFE6]"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{item.property.label}</div>
                    <div className="font-mono-num text-[10px] text-[#C9B8FF]/80">
                      EPC {item.property.currentBand} · {colors.badgeText}
                    </div>
                  </div>
                  <span
                    style={{ color: colors.badgeHex, borderColor: `${colors.badgeHex}88` }}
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
    </div>
  );
}
