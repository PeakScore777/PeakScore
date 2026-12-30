"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { QualityProfile } from "@/lib/nemesis/quality";

const BASE = "/nemesis/room/";
/** What the stage can turn up or down, every frame, without re-rendering React. */
export type RoomMood = { power: number; hot: number; tint: THREE.Color };

/** Brushed plate: one small tile gives the metal its grain, scratches and uneven shine. */
function grain(size: number): { rough: THREE.CanvasTexture; tone: THREE.CanvasTexture } {
  const make = (fill: string, draw: (c: CanvasRenderingContext2D) => void) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const c = canvas.getContext("2d") as CanvasRenderingContext2D;
    c.fillStyle = fill;
    c.fillRect(0, 0, size, size);
    draw(c);
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  };
  let s = 11;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const clouds = (c: CanvasRenderingContext2D, dark: string, light: string, n: number) => {
    for (let i = 0; i < n; i += 1) {
      const x = r() * size;
      const y = r() * size;
      const rad = (0.04 + r() * 0.2) * size;
      for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
        if (x + ox + rad < 0 || x + ox - rad > size || y + oy + rad < 0 || y + oy - rad > size) continue;
        const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
        g.addColorStop(0, i % 2 ? dark : light);
        g.addColorStop(1, "rgba(128,128,128,0)");
        c.fillStyle = g;
        c.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
      }
    }
  };
  const scratches = (c: CanvasRenderingContext2D, n: number, a: number) => {
    for (let i = 0; i < n; i += 1) {
      const x = r() * size;
      const y = r() * size;
      const l = (0.01 + r() * 0.07) * size;
      const t = (r() - 0.5) * 0.7;
      c.strokeStyle = r() > 0.5 ? `rgba(255,255,255,${a * r()})` : `rgba(0,0,0,${a * r()})`;
      c.lineWidth = 0.6 + r();
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l);
      c.stroke();
    }
  };
  const tone = make("#d2d2d2", (c) => {
    clouds(c, "rgba(120,120,120,.30)", "rgba(255,255,255,.22)", 46);
    scratches(c, 240, 0.25);
  });
  tone.colorSpace = THREE.SRGBColorSpace;
  const rough = make("#b4b4b4", (c) => {
    clouds(c, "rgba(70,70,70,.5)", "rgba(255,255,255,.4)", 60);
    scratches(c, 420, 0.4);
  });
  return { rough, tone };
}

type RoomMaterials = { lit: Array<{ m: THREE.MeshStandardMaterial; base: THREE.Color }>; lamps: Array<{ m: THREE.MeshBasicMaterial; base: THREE.Color; cyan: boolean }>; env: THREE.Texture | null };

function applyMood(mats: RoomMaterials, { power, hot, tint }: RoomMood) {
  for (const { m, base } of mats.lit) {
    m.lightMapIntensity = LIGHT * (0.05 + power * 0.95);
    m.envMapIntensity = 0.12 + power * 0.95;
    // the whole room leans toward her anger: subtle, but the walls feel it
    m.color.setRGB(base.r * (1 + hot * 0.25), base.g * (1 - hot * 0.35), base.b * (1 - hot * 0.42));
  }
  for (const { m, base, cyan } of mats.lamps) {
    m.color.copy(base).multiplyScalar(Math.max(0.02, power));
    if (cyan) m.color.lerp(tint, Math.min(1, hot * 1.1)).multiplyScalar(1);
  }
}

export function RoomModel({ moodRef, quality, onReady, onFail }: { moodRef: React.RefObject<RoomMood>; quality: QualityProfile; onReady: () => void; onFail: () => void }) {
  const { gl } = useThree();
  const [scene, setScene] = useState<THREE.Group | null>(null);
  // the textures are chosen when the room opens: a change of quality while playing never reloads it
  const [{ tier, anisotropy }] = useState(quality);
  const matsRef = useRef<RoomMaterials>({ lit: [], lamps: [], env: null });

  useEffect(() => {
    let alive = true;
    const trash: Array<{ dispose: () => void }> = [];
    const texture = async (url: string) => {
      try {
        return await new THREE.TextureLoader().loadAsync(url);
      } catch {
        console.warn(`[nemesis] textura no disponible: ${url}`);
        return null;
      }
    };
    void (async () => {
      const [gltf, light, env] = await Promise.all([
        new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${BASE}room.glb`),
        texture(`${BASE}light-${tier === "low" ? "1k" : "2k"}.webp`),
        texture(`${BASE}env.webp`),
      ]);
      if (!alive) return;
      if (light) {
        light.flipY = false;
        light.channel = 1;
        light.colorSpace = THREE.SRGBColorSpace;
        light.generateMipmaps = false;
        light.minFilter = THREE.LinearFilter;
        trash.push(light);
      }
      let pm: THREE.Texture | null = null;
      if (env) {
        env.mapping = THREE.EquirectangularReflectionMapping;
        env.colorSpace = THREE.SRGBColorSpace;
        const gen = new THREE.PMREMGenerator(gl);
        const target = gen.fromEquirectangular(env);
        pm = target.texture;
        gen.dispose();
        env.dispose();
        trash.push(target);
      }
      const g = grain(tier === "low" ? 256 : 512);
      g.rough.anisotropy = g.tone.anisotropy = anisotropy;
      trash.push(g.rough, g.tone);
      const lit: RoomMaterials["lit"] = [];
      const lamps: RoomMaterials["lamps"] = [];
      gltf.scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        trash.push(mesh.geometry);
        const src = mesh.material as THREE.MeshStandardMaterial;
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        if (src.name.startsWith("lamp")) {
          const cyan = src.name === "lampc";
          const m = new THREE.MeshBasicMaterial({ color: src.name === "lampw" ? "#dff2ff" : cyan ? "#46d2ee" : "#ff9330" });
          mesh.material = m;
          lamps.push({ m, base: m.color.clone().multiplyScalar(src.name === "lampw" ? 1.15 : 1.35), cyan });
          trash.push(m);
          return;
        }
        const plain = src.name === "glass" || src.name === "board";
        const m = new THREE.MeshStandardMaterial({
          name: src.name,
          side: THREE.DoubleSide,
          color: src.color,
          metalness: src.metalness * 0.8,
          roughness: src.name === "board" ? 0.62 : plain ? src.roughness : Math.min(1, src.roughness * 1.35),
          lightMap: light,
          map: plain ? null : g.tone,
          roughnessMap: plain ? null : g.rough,
          envMap: pm,
        });
        // no lightmap: a soft fill keeps the room readable instead of black
        if (!light) m.emissive.copy(src.color).multiplyScalar(0.35);
        mesh.material = m;
        lit.push({ m, base: src.color.clone() });
        trash.push(m);
      });
      matsRef.current = { lit, lamps, env: pm };
      setScene(gltf.scene);
      onReady();
    })().catch((error: unknown) => {
      console.error("[nemesis] no se pudo cargar la sala", error);
      if (alive) onFail();
    });
    return () => {
      alive = false;
      trash.forEach((t) => t.dispose());
    };
  }, [gl, tier, anisotropy, onReady, onFail]);

  useFrame(() => applyMood(matsRef.current, moodRef.current));
  return scene ? <primitive object={scene} /> : null;
}

/** The bake stores radiance / 2.4 (see scripts/nemesis/pack-room.py): pi x 2.4 is physical, the rest is exposure. */
const LIGHT = 13;

/** Activity lights of the racks: one draw call, each with its own rhythm. */
export function RackLights({ moodRef }: { moodRef: React.RefObject<RoomMood> }) {
  const [leds, setLeds] = useState<number[][] | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`${BASE}leds.json`).then((r) => r.json()).then((d: number[][]) => alive && setLeds(d)).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  const mesh = useMemo(() => {
    if (!leds) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(leds.flatMap((l) => l.slice(0, 3)), 3));
    g.setAttribute("seed", new THREE.Float32BufferAttribute(leds.map((l) => l[3]), 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPower: { value: 0 }, uHot: { value: 0 }, uPx: { value: 1 } },
      vertexShader: `attribute float seed; uniform float uTime, uPx, uPower, uHot; varying vec3 vC;
        void main(){ float t = uTime * (1.5 + seed * 5.0) + seed * 70.0; float on = step(0.45, fract(sin(floor(t) * 12.9 + seed * 78.2) * 43758.5));
          vec3 c = seed > 0.88 ? vec3(1.0, 0.55, 0.12) : vec3(0.25, 0.85, 1.0); c = mix(c, vec3(1.0, 0.14, 0.08), uHot);
          vC = c * (0.15 + on * 1.5) * uPower; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = max(1.5, uPx * 9.0 / -mv.z); }`,
      fragmentShader: "varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }",
    });
    return new THREE.Points(g, m);
  }, [leds]);
  useEffect(() => () => {
    mesh?.geometry.dispose();
    (mesh?.material as THREE.Material | undefined)?.dispose();
  }, [mesh]);
  const ref = useRef<THREE.Points>(null);
  useFrame((s) => {
    const u = (ref.current?.material as THREE.ShaderMaterial | undefined)?.uniforms;
    if (!u) return;
    u.uTime.value = s.clock.elapsedTime;
    u.uPower.value = moodRef.current.power;
    u.uHot.value = moodRef.current.hot;
    u.uPx.value = s.viewport.dpr;
  });
  return mesh ? <primitive ref={ref} object={mesh} /> : null;
}
