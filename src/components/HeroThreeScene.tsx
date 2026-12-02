"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

/**
 * Pure Three.js atmospheric Kiroween hero backdrop:
 * - Victorian Gothic terraced silhouette on a wet cobblestone ridge
 * - Luminous violet full moon & volumetric corona
 * - Flickering amber-emerald attic windows & chimney mist
 * - Drifting volumetric ground fog & glowing condensation spores
 * - Smooth mouse parallax + prefers-reduced-motion + WebGL try/catch fallback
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
      scene.background = new THREE.Color("#07040F");
      scene.fog = new THREE.FogExp2("#0B0618", 0.036);

      const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);
      camera.position.set(0, 4.2, 22);
      camera.lookAt(0, 3.4, 0);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
        alpha: false,
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;

      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      // Lighting: moonlight + violet rim + warm window spill
      const ambient = new THREE.AmbientLight("#2B1B4E", 1.4);
      scene.add(ambient);

      const moonLight = new THREE.DirectionalLight("#C7A6FF", 2.4);
      moonLight.position.set(8, 18, -14);
      scene.add(moonLight);

      const tealRim = new THREE.PointLight("#2DE2A0", 5.5, 28);
      tealRim.position.set(-7, 3.2, 6);
      scene.add(tealRim);

      const violetFill = new THREE.PointLight("#9E63FF", 6.5, 34);
      violetFill.position.set(7, 5.5, 8);
      scene.add(violetFill);

      // Radial soft glow / mist texture helper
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
        "rgba(176, 134, 255, 0.28)",
        "rgba(45, 226, 160, 0.09)"
      );
      const moonHaloTexture = createSoftGlowTexture(
        "rgba(220, 195, 255, 0.72)",
        "rgba(158, 99, 255, 0.24)"
      );

      // Violet Haunted Full Moon + Halo
      const moonGeo = new THREE.SphereGeometry(2.7, 32, 32);
      const moonMat = new THREE.MeshBasicMaterial({ color: "#EDE2FF" });
      const moon = new THREE.Mesh(moonGeo, moonMat);
      moon.position.set(6.4, 9.6, -22);
      scene.add(moon);

      const haloMat = new THREE.SpriteMaterial({
        map: moonHaloTexture,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const halo = new THREE.Sprite(haloMat);
      halo.scale.set(14, 14, 1);
      halo.position.copy(moon.position);
      scene.add(halo);

      // Rain-slick cobblestone street / ridge plane
      const groundGeo = new THREE.PlaneGeometry(80, 44, 32, 20);
      const groundMat = new THREE.MeshStandardMaterial({
        color: "#11091F",
        roughness: 0.22,
        metalness: 0.68,
      });
      const ground = new THREE.Mesh(groundGeo, groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(0, -0.1, -2);
      scene.add(ground);

      // Subtle wireframe violet horizon grid for spatial depth
      const grid = new THREE.GridHelper(64, 32, "#4B2680", "#1E1036");
      grid.position.y = -0.05;
      scene.add(grid);

      // Victorian Terraced Row Silhouette (3 joined townhouses with pitched roofs & glowing windows)
      const terraceGroup = new THREE.Group();
      const wallMat = new THREE.MeshStandardMaterial({
        color: "#19102A",
        roughness: 0.85,
        metalness: 0.12,
      });
      const slateMat = new THREE.MeshStandardMaterial({
        color: "#120B21",
        roughness: 0.65,
        metalness: 0.35,
      });
      const flickerWindows: THREE.MeshBasicMaterial[] = [];

      const houses = [
        { x: -6.2, w: 4.4, h: 6.2, z: -3.2, glow: "#FFB454" },
        { x: -1.4, w: 4.8, h: 7.4, z: -2.4, glow: "#2DE2A0" },
        { x: 3.6, w: 4.5, h: 6.6, z: -3.0, glow: "#FF6B8B" },
        { x: 8.3, w: 4.2, h: 5.8, z: -3.8, glow: "#B388FF" },
      ];

      houses.forEach((h, idx) => {
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(h.w, h.h, 4.4),
          wallMat
        );
        body.position.set(h.x, h.h / 2, h.z);
        terraceGroup.add(body);

        // Pitched gable roof prism
        const roofGeo = new THREE.ConeGeometry(h.w * 0.78, 2.5, 4);
        roofGeo.rotateY(Math.PI / 4);
        const roof = new THREE.Mesh(roofGeo, slateMat);
        roof.position.set(h.x, h.h + 1.15, h.z);
        terraceGroup.add(roof);

        // Chimney + twin pots
        const chimney = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 1.5, 0.65),
          wallMat
        );
        chimney.position.set(h.x + h.w * 0.25, h.h + 1.65, h.z - 0.3);
        terraceGroup.add(chimney);

        // Illuminated sash windows (front face)
        const rows = idx === 1 ? 3 : 2;
        for (let r = 0; r < rows; r++) {
          for (let col = -1; col <= 1; col += 2) {
            const winMat = new THREE.MeshBasicMaterial({
              color: r === rows - 1 && idx === 1 ? "#FFB454" : h.glow,
              transparent: true,
              opacity: 0.86,
            });
            flickerWindows.push(winMat);
            const win = new THREE.Mesh(
              new THREE.PlaneGeometry(0.76, 1.18),
              winMat
            );
            win.position.set(
              h.x + col * (h.w * 0.24),
              1.6 + r * 1.9,
              h.z + 2.22
            );
            terraceGroup.add(win);
          }
        }
      });

      scene.add(terraceGroup);

      // Drifting volumetric ground mist sprites
      const mistSprites: Array<{
        sprite: THREE.Sprite;
        baseX: number;
        speed: number;
        phase: number;
      }> = [];
      for (let i = 0; i < 14; i++) {
        const mat = new THREE.SpriteMaterial({
          map: mistTexture,
          transparent: true,
          opacity: 0.35 + (i % 3) * 0.1,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const sprite = new THREE.Sprite(mat);
        const bx = -14 + i * 2.2;
        sprite.position.set(bx, 0.9 + (i % 4) * 0.55, 2 + (i % 5) * 1.1);
        const scale = 6.5 + (i % 4) * 1.9;
        sprite.scale.set(scale * 1.6, scale * 0.72, 1);
        scene.add(sprite);
        mistSprites.push({
          sprite,
          baseX: bx,
          speed: 0.18 + (i % 5) * 0.05,
          phase: i * 0.7,
        });
      }

      // Glowing condensation spores rising across the hero
      const sporeCount = 160;
      const sporePositions = new Float32Array(sporeCount * 3);
      const sporeColors = new Float32Array(sporeCount * 3);
      const cPurple = new THREE.Color("#A875FF");
      const cMint = new THREE.Color("#2DE2A0");
      const cAmber = new THREE.Color("#FFB454");

      for (let i = 0; i < sporeCount; i++) {
        sporePositions[i * 3] = (Math.random() - 0.5) * 32;
        sporePositions[i * 3 + 1] = Math.random() * 12;
        sporePositions[i * 3 + 2] = (Math.random() - 0.5) * 18 + 2;

        const chosen = i % 5 === 0 ? cMint : i % 7 === 0 ? cAmber : cPurple;
        sporeColors[i * 3] = chosen.r;
        sporeColors[i * 3 + 1] = chosen.g;
        sporeColors[i * 3 + 2] = chosen.b;
      }

      const sporeGeo = new THREE.BufferGeometry();
      sporeGeo.setAttribute(
        "position",
        new THREE.BufferAttribute(sporePositions, 3)
      );
      sporeGeo.setAttribute(
        "color",
        new THREE.BufferAttribute(sporeColors, 3)
      );

      const sporeMat = new THREE.PointsMaterial({
        size: 0.16,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const spores = new THREE.Points(sporeGeo, sporeMat);
      scene.add(spores);

      // Subtle pointer parallax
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
          camera.position.x += (pointerX * 1.45 + Math.sin(t * 0.22) * 0.65 - camera.position.x) * 0.04;
          camera.position.y += (4.3 - pointerY * 0.55 - camera.position.y) * 0.04;
          camera.lookAt(0, 3.4, -1.5);

          mistSprites.forEach((m) => {
            m.sprite.position.x = m.baseX + Math.sin(t * m.speed + m.phase) * 1.6;
          });

          const posAttr = sporeGeo.getAttribute("position") as THREE.BufferAttribute;
          for (let i = 0; i < sporeCount; i++) {
            let y = posAttr.getY(i) + 0.012;
            if (y > 12.5) y = 0.1;
            posAttr.setY(i, y);
          }
          posAttr.needsUpdate = true;

          flickerWindows.forEach((mat, idx) => {
            mat.opacity = 0.72 + Math.sin(t * 2.4 + idx * 1.9) * 0.16;
          });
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
      {/* Fallback radial atmospheric gradient visible cleanly even if WebGL is disabled */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 68% 22%, rgba(158, 99, 255, 0.28), transparent 46%), radial-gradient(circle at 22% 76%, rgba(45, 226, 160, 0.16), transparent 48%), linear-gradient(180deg, #07040F 0%, #100822 55%, #07040F 100%)",
        }}
      />
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(7,4,15,0.45) 0%, rgba(7,4,15,0.18) 45%, rgba(7,4,15,0.92) 100%)",
        }}
      />
    </div>
  );
}
