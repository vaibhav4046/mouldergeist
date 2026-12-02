"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

/**
 * Atmospheric 3D Mary Shelley Gothic Hero Scene:
 * - Deep ink-plum twilight + warm harvest amber mist + subtle purple accents
 * - Carved glowing 3D Halloween Jack-o'-lantern pumpkins along the stone lane
 * - Victorian Gothic terraced silhouette + Frankenstein's hilltop condenser spire
 * - Soft radial glow wisps & autumn candle sparks + prefers-reduced-motion safe
 */
export function HeroThreeScene() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglReady, setWebglReady] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;

    try {
      const width = container.clientWidth || 1280;
      const height = container.clientHeight || 720;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color("#0F0B16");
      scene.fog = new THREE.FogExp2("#140E21", 0.032);

      const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);
      camera.position.set(0, 4.1, 22);
      camera.lookAt(0, 3.2, 0);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
        alpha: false,
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;

      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      // Balanced bookish gothic lighting: antique moonlight + warm lantern orange + subtle violet shadow
      const ambient = new THREE.AmbientLight("#36264E", 1.35);
      scene.add(ambient);

      const moonLight = new THREE.DirectionalLight("#E8D9C5", 1.9);
      moonLight.position.set(8, 18, -14);
      scene.add(moonLight);

      const emberFill = new THREE.PointLight("#E86F1F", 7.5, 28);
      emberFill.position.set(-5.5, 2.2, 7.5);
      scene.add(emberFill);

      const violetRim = new THREE.PointLight("#7E5BEF", 5.2, 32);
      violetRim.position.set(8, 6.2, 5);
      scene.add(violetRim);

      const createSoftGlowTexture = (inner: string, mid: string) => {
        const c = document.createElement("canvas");
        c.width = 128;
        c.height = 128;
        const ctx = c.getContext("2d");
        if (ctx) {
          const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
          grad.addColorStop(0, inner);
          grad.addColorStop(0.42, mid);
          grad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 128, 128);
        }
        return new THREE.CanvasTexture(c);
      };

      const mistTexture = createSoftGlowTexture(
        "rgba(232, 111, 31, 0.22)",
        "rgba(126, 91, 239, 0.12)",
      );
      const moonHaloTexture = createSoftGlowTexture(
        "rgba(244, 235, 220, 0.68)",
        "rgba(126, 91, 239, 0.2)",
      );
      const emberSpriteTexture = createSoftGlowTexture(
        "rgba(255, 220, 150, 0.9)",
        "rgba(232, 111, 31, 0.3)",
      );

      // Antique Full Harvest Moon
      const moonGeo = new THREE.SphereGeometry(2.6, 32, 32);
      const moonMat = new THREE.MeshBasicMaterial({ color: "#F6EBD8" });
      const moon = new THREE.Mesh(moonGeo, moonMat);
      moon.position.set(6.8, 9.6, -22);
      scene.add(moon);

      const haloMat = new THREE.SpriteMaterial({
        map: moonHaloTexture,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const halo = new THREE.Sprite(haloMat);
      halo.scale.set(13, 13, 1);
      halo.position.copy(moon.position);
      scene.add(halo);

      // Cobblestone road ground plane (no wireframe synthwave grid)
      const groundGeo = new THREE.PlaneGeometry(80, 44, 24, 16);
      const groundMat = new THREE.MeshStandardMaterial({
        color: "#120C1E",
        roughness: 0.32,
        metalness: 0.45,
      });
      const ground = new THREE.Mesh(groundGeo, groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(0, -0.1, -2);
      scene.add(ground);

      // Victorian Terraced Row + Frankenstein Hilltop Condenser Spire
      const terraceGroup = new THREE.Group();
      const wallMat = new THREE.MeshStandardMaterial({
        color: "#1B132B",
        roughness: 0.88,
        metalness: 0.08,
      });
      const slateMat = new THREE.MeshStandardMaterial({
        color: "#120C1E",
        roughness: 0.68,
        metalness: 0.25,
      });
      const candleWindows: THREE.MeshBasicMaterial[] = [];

      const houses = [
        { x: -6.4, w: 4.4, h: 6.2, z: -3.4, glow: "#FFB562" },
        { x: -1.5, w: 4.8, h: 7.4, z: -2.6, glow: "#E86F1F" },
        { x: 3.6, w: 4.5, h: 6.6, z: -3.2, glow: "#F2D29B" },
        { x: 8.4, w: 4.2, h: 5.8, z: -4.0, glow: "#9E7BFF" },
      ];

      houses.forEach((h, idx) => {
        const body = new THREE.Mesh(new THREE.BoxGeometry(h.w, h.h, 4.4), wallMat);
        body.position.set(h.x, h.h / 2, h.z);
        terraceGroup.add(body);

        const roofGeo = new THREE.ConeGeometry(h.w * 0.78, 2.5, 4);
        roofGeo.rotateY(Math.PI / 4);
        const roof = new THREE.Mesh(roofGeo, slateMat);
        roof.position.set(h.x, h.h + 1.15, h.z);
        terraceGroup.add(roof);

        const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.5, 0.65), wallMat);
        chimney.position.set(h.x + h.w * 0.25, h.h + 1.65, h.z - 0.3);
        terraceGroup.add(chimney);

        const rows = idx === 1 ? 3 : 2;
        for (let r = 0; r < rows; r++) {
          for (let col = -1; col <= 1; col += 2) {
            const winMat = new THREE.MeshBasicMaterial({
              color: r === rows - 1 && idx === 1 ? "#FFB562" : h.glow,
              transparent: true,
              opacity: 0.85,
            });
            candleWindows.push(winMat);
            const win = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.18), winMat);
            win.position.set(h.x + col * (h.w * 0.24), 1.6 + r * 1.9, h.z + 2.22);
            terraceGroup.add(win);
          }
        }
      });

      // Frankenstein hilltop brass/copper lightning rod + condenser orb on taller roof
      const spireRod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.14, 2.6, 8),
        new THREE.MeshStandardMaterial({ color: "#C9BEA8", metalness: 0.75, roughness: 0.3 }),
      );
      spireRod.position.set(-1.5, 9.6, -2.6);
      terraceGroup.add(spireRod);

      const condenserOrbMat = new THREE.MeshBasicMaterial({
        color: "#A78BFA",
        transparent: true,
        opacity: 0.88,
      });
      const condenserOrb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 14), condenserOrbMat);
      condenserOrb.position.set(-1.5, 10.95, -2.6);
      terraceGroup.add(condenserOrb);

      scene.add(terraceGroup);

      // Procedural 3D Carved Halloween Jack-o'-lantern Pumpkins on the foreground terrace
      const pumpkinBodyMat = new THREE.MeshStandardMaterial({
        color: "#E86F1F",
        roughness: 0.55,
        metalness: 0.08,
        emissive: "#5E2204",
        emissiveIntensity: 0.5,
      });
      const pumpkinStemMat = new THREE.MeshStandardMaterial({
        color: "#4E7842",
        roughness: 0.8,
      });
      const carvedGlowMat = new THREE.MeshBasicMaterial({ color: "#FFE6A8" });
      const pumpkinHalos: THREE.SpriteMaterial[] = [];

      const pumpkinSpots = [
        { x: -7.8, z: 4.5, s: 1.0 },
        { x: -4.2, z: 5.8, s: 1.25 },
        { x: 1.8, z: 6.2, s: 0.92 },
        { x: 5.8, z: 4.9, s: 1.15 },
        { x: 8.6, z: 5.5, s: 0.85 },
      ];

      pumpkinSpots.forEach((p) => {
        const pGroup = new THREE.Group();
        // Ribbed squash sphere silhouette
        const lobeGeo = new THREE.SphereGeometry(0.55 * p.s, 14, 12);
        lobeGeo.scale(1.18, 0.84, 1.08);
        const gourd = new THREE.Mesh(lobeGeo, pumpkinBodyMat);
        gourd.position.y = 0.44 * p.s;
        pGroup.add(gourd);

        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05 * p.s, 0.09 * p.s, 0.28 * p.s, 6),
          pumpkinStemMat,
        );
        stem.rotation.z = -0.25;
        stem.position.set(0.03 * p.s, 0.94 * p.s, 0);
        pGroup.add(stem);

        // Glowing triangular carved eyes + mouth strip facing camera
        for (const ex of [-0.19, 0.19]) {
          const eye = new THREE.Mesh(
            new THREE.ConeGeometry(0.09 * p.s, 0.14 * p.s, 3),
            carvedGlowMat,
          );
          eye.position.set(ex * p.s, 0.52 * p.s, 0.56 * p.s);
          pGroup.add(eye);
        }
        const smile = new THREE.Mesh(
          new THREE.BoxGeometry(0.32 * p.s, 0.07 * p.s, 0.06 * p.s),
          carvedGlowMat,
        );
        smile.position.set(0, 0.31 * p.s, 0.56 * p.s);
        pGroup.add(smile);

        const haloPMat = new THREE.SpriteMaterial({
          map: emberSpriteTexture,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        pumpkinHalos.push(haloPMat);
        const pHalo = new THREE.Sprite(haloPMat);
        pHalo.scale.set(2.4 * p.s, 2.4 * p.s, 1);
        pHalo.position.set(0, 0.48 * p.s, 0.65 * p.s);
        pGroup.add(pHalo);

        pGroup.position.set(p.x, 0, p.z);
        scene.add(pGroup);
      });

      // Soft drifting mist sprites along street gutter
      const mistSprites: Array<{
        sprite: THREE.Sprite;
        baseX: number;
        speed: number;
        phase: number;
      }> = [];
      for (let i = 0; i < 12; i++) {
        const mat = new THREE.SpriteMaterial({
          map: mistTexture,
          transparent: true,
          opacity: 0.26 + (i % 3) * 0.08,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const sprite = new THREE.Sprite(mat);
        const bx = -13 + i * 2.3;
        sprite.position.set(bx, 0.8 + (i % 4) * 0.45, 2 + (i % 4) * 1.1);
        const scale = 6 + (i % 4) * 1.7;
        sprite.scale.set(scale * 1.6, scale * 0.68, 1);
        scene.add(sprite);
        mistSprites.push({
          sprite,
          baseX: bx,
          speed: 0.16 + (i % 5) * 0.04,
          phase: i * 0.7,
        });
      }

      // Warm candle embers & subtle violet twilight stars
      const sporeCount = 140;
      const sporePositions = new Float32Array(sporeCount * 3);
      const sporeColors = new Float32Array(sporeCount * 3);
      const cAmber = new THREE.Color("#FFB562");
      const cViolet = new THREE.Color("#A78BFA");
      const cBone = new THREE.Color("#F4EBDC");

      for (let i = 0; i < sporeCount; i++) {
        sporePositions[i * 3] = (Math.random() - 0.5) * 32;
        sporePositions[i * 3 + 1] = Math.random() * 12;
        sporePositions[i * 3 + 2] = (Math.random() - 0.5) * 18 + 2;

        const chosen = i % 4 === 0 ? cAmber : i % 3 === 0 ? cViolet : cBone;
        sporeColors[i * 3] = chosen.r;
        sporeColors[i * 3 + 1] = chosen.g;
        sporeColors[i * 3 + 2] = chosen.b;
      }

      const sporeGeo = new THREE.BufferGeometry();
      sporeGeo.setAttribute("position", new THREE.BufferAttribute(sporePositions, 3));
      sporeGeo.setAttribute("color", new THREE.BufferAttribute(sporeColors, 3));

      const sporeMat = new THREE.PointsMaterial({
        map: emberSpriteTexture,
        alphaTest: 0.01,
        size: 0.24,
        vertexColors: true,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const spores = new THREE.Points(sporeGeo, sporeMat);
      scene.add(spores);

      let pointerX = 0;
      let pointerY = 0;
      const handlePointer = (e: PointerEvent) => {
        pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
        pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
      };
      window.addEventListener("pointermove", handlePointer, { passive: true });

      const resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry || !renderer) return;
        const w = Math.max(entry.contentRect.width, 1);
        const h = Math.max(entry.contentRect.height, 1);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
      resizeObserver.observe(container);

      const clock = new THREE.Clock();
      setWebglReady(true);

      const renderFrame = () => {
        const t = clock.getElapsedTime();

        if (!reducedMotion) {
          camera.position.x +=
            (pointerX * 1.3 + Math.sin(t * 0.2) * 0.55 - camera.position.x) * 0.04;
          camera.position.y += (4.1 - pointerY * 0.45 - camera.position.y) * 0.04;
          camera.lookAt(0, 3.2, -1.5);

          mistSprites.forEach((m) => {
            m.sprite.position.x = m.baseX + Math.sin(t * m.speed + m.phase) * 1.5;
          });

          const posAttr = sporeGeo.getAttribute("position") as THREE.BufferAttribute;
          for (let i = 0; i < sporeCount; i++) {
            let y = posAttr.getY(i) + 0.01;
            if (y > 12.5) y = 0.1;
            posAttr.setY(i, y);
          }
          posAttr.needsUpdate = true;

          candleWindows.forEach((mat, idx) => {
            mat.opacity = 0.72 + Math.sin(t * 2.2 + idx * 1.7) * 0.16;
          });
          pumpkinHalos.forEach((mat, idx) => {
            mat.opacity = 0.36 + Math.sin(t * 3.8 + idx * 1.3) * 0.14;
          });
          condenserOrbMat.opacity = 0.55 + Math.abs(Math.sin(t * 2.6)) * 0.45;
        }

        renderer?.render(scene, camera);
        if (!reducedMotion) {
          rafId = requestAnimationFrame(renderFrame);
        }
      };

      renderFrame();

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener("pointermove", handlePointer);
        resizeObserver.disconnect();
        mistTexture.dispose();
        moonHaloTexture.dispose();
        emberSpriteTexture.dispose();
        moonGeo.dispose();
        moonMat.dispose();
        haloMat.dispose();
        groundGeo.dispose();
        groundMat.dispose();
        sporeGeo.dispose();
        sporeMat.dispose();
        renderer?.dispose();
      };
    } catch {
      setWebglReady(false);
    }
  }, []);

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
      data-testid="hero-three-backdrop"
      data-webgl-ready={webglReady ? "true" : "false"}
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 72% 20%, rgba(126, 91, 239, 0.2), transparent 44%), radial-gradient(circle at 24% 82%, rgba(232, 111, 31, 0.18), transparent 46%), linear-gradient(180deg, #0F0B16 0%, #171024 58%, #0F0B16 100%)",
        }}
      />
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(15,11,22,0.52) 0%, rgba(15,11,22,0.18) 46%, rgba(15,11,22,0.95) 100%)",
        }}
      />
    </div>
  );
}
