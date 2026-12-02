"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

/**
 * Transparent WebGL atmospheric ember & twilight mist overlay layered cleanly
 * over the 1818 copperplate street engraving — zero low-poly cube buildings.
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
      const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
      camera.position.set(0, 3.6, 18);
      camera.lookAt(0, 3.0, 0);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
        alpha: true,
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);

      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      const createSoftGlowTexture = (inner: string, mid: string) => {
        const c = document.createElement("canvas");
        c.width = 128;
        c.height = 128;
        const ctx = c.getContext("2d");
        if (ctx) {
          const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
          grad.addColorStop(0, inner);
          grad.addColorStop(0.45, mid);
          grad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 128, 128);
        }
        return new THREE.CanvasTexture(c);
      };

      const mistTexture = createSoftGlowTexture(
        "rgba(232, 111, 31, 0.16)",
        "rgba(109, 78, 194, 0.1)",
      );
      const emberSpriteTexture = createSoftGlowTexture(
        "rgba(255, 224, 158, 0.92)",
        "rgba(232, 111, 31, 0.34)",
      );

      // Gentle twilight mist drifts across the engraved street
      const mistSprites: Array<{
        sprite: THREE.Sprite;
        baseX: number;
        speed: number;
        phase: number;
      }> = [];
      for (let i = 0; i < 8; i++) {
        const mat = new THREE.SpriteMaterial({
          map: mistTexture,
          transparent: true,
          opacity: 0.24 + (i % 3) * 0.06,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const sprite = new THREE.Sprite(mat);
        const bx = -11 + i * 3.1;
        sprite.position.set(bx, 1.0 + (i % 3) * 0.55, 1.5 + (i % 4) * 0.9);
        const scale = 5.4 + (i % 3) * 1.6;
        sprite.scale.set(scale * 1.7, scale * 0.65, 1);
        scene.add(sprite);
        mistSprites.push({
          sprite,
          baseX: bx,
          speed: 0.14 + (i % 4) * 0.03,
          phase: i * 0.85,
        });
      }

      // Floating warm lantern sparks & muted violet dust motes
      const emberCount = 110;
      const positions = new Float32Array(emberCount * 3);
      const colors = new Float32Array(emberCount * 3);
      const cAmber = new THREE.Color("#FFB562");
      const cViolet = new THREE.Color("#A78BFA");
      const cVellum = new THREE.Color("#F4EBDC");

      for (let i = 0; i < emberCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 28;
        positions[i * 3 + 1] = Math.random() * 11;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 14 + 1;
        const chosen = i % 3 === 0 ? cAmber : i % 4 === 0 ? cViolet : cVellum;
        colors[i * 3] = chosen.r;
        colors[i * 3 + 1] = chosen.g;
        colors[i * 3 + 2] = chosen.b;
      }

      const emberGeo = new THREE.BufferGeometry();
      emberGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      emberGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

      const emberMat = new THREE.PointsMaterial({
        map: emberSpriteTexture,
        alphaTest: 0.01,
        size: 0.22,
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const embers = new THREE.Points(emberGeo, emberMat);
      scene.add(embers);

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
          camera.position.x += (pointerX * 0.9 - camera.position.x) * 0.03;
          camera.position.y += (3.6 - pointerY * 0.35 - camera.position.y) * 0.03;
          camera.lookAt(0, 3.0, 0);

          mistSprites.forEach((m) => {
            m.sprite.position.x = m.baseX + Math.sin(t * m.speed + m.phase) * 1.4;
          });

          const posAttr = emberGeo.getAttribute("position") as THREE.BufferAttribute;
          for (let i = 0; i < emberCount; i++) {
            let y = posAttr.getY(i) + 0.008;
            if (y > 11.5) y = 0.1;
            posAttr.setY(i, y);
          }
          posAttr.needsUpdate = true;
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
        emberSpriteTexture.dispose();
        emberGeo.dispose();
        emberMat.dispose();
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
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
