"use client";

/**
 * /dev/nemesis/illustrate — the studio where the board illustrations are shot.
 * The laboratory, Nemesis and the researchers are staged in 3D and printed with
 * inks. scripts/nemesis/shoot-illustrations.py drives it and writes the PNGs.
 * The researcher model (MPFB, CC0) is only needed here, so it is not in /public:
 * the script serves it at /studio/researcher.glb.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { RoomModel, type RoomMood } from "@/components/nemesis/three/RoomModel";
import { QUALITY_PROFILES } from "@/lib/nemesis/quality";
import { NemesisActor, loadNemesis, type NemesisAssets } from "@/lib/nemesis/three/actor";
import type { GestureId, NemesisEmotion } from "@/lib/nemesis/types";

type Human = { x: number; z: number; yaw: number; clip: string; t: number; s?: number; hair?: boolean };
type Ai = { x: number; y?: number; z: number; yaw: number; emotion?: NemesisEmotion; gesture?: GestureId; reveal?: number; look?: [number, number, number]; dim?: boolean; dissolve?: number };
type Shot = { cam: [number, number, number]; to: [number, number, number]; fov: number; power: number; room?: boolean; humans?: Human[]; ai?: Ai[]; lights: Array<{ p: [number, number, number]; i: number; c?: string }>; props?: string; gain?: number; fog?: number; iso?: number; shift?: number };

const PI = Math.PI;
const SHOTS: Record<string, Shot> = {
  meridiano: { cam: [-2.6, 2.1, 5.6], to: [0.1, 1.35, -1.4], fov: 34, power: 1, humans: [{ x: -1.9, z: 0.75, yaw: 2.6, clip: "idle-listening", t: 0.6 }, { x: 2.35, z: -0.2, yaw: -1.4, clip: "idle-talking", t: 1.2, s: 1.05, hair: false }, { x: 0.9, z: 0.95, yaw: 3.0, clip: "idle-foldarms", t: 0.3, s: 1.03, hair: false }, { x: -2.45, z: -1.3, yaw: 1.5, clip: "interact", t: 1, s: 0.97 }], ai: [{ x: 0, y: 1.41, z: -0.9, yaw: -0.3, reveal: 0.94 }], lights: [{ p: [0, 2.4, -0.9], i: 26, c: "#9fe9ff" }, { p: [-3, 3.6, 3.5], i: 20 }] },
  siete: { cam: [-0.1, 1.45, 8.2], to: [-0.05, 0.92, 0], fov: 22.5, power: 0, room: false, ai: [-3.3, -2.2, -1.1, 0, 1.1, 2.2].map((x) => ({ x: x - 0.6, z: -0.6, yaw: 0, emotion: "remorse" as const, gesture: "none" as const, dim: true, look: [x - 0.6, 0.2, 3] as [number, number, number] })).concat([{ x: 3.0, z: 0.3, yaw: -0.35, emotion: "neutral" as never, gesture: "none" as never, dim: false, look: [0.4, 1.4, 5.4] }]), lights: [], props: "pods" },
  ciudad: { cam: [15, 13, 17], to: [0, 0.6, 0.6], fov: 26, power: 0, room: false, lights: [{ p: [-10, 14, 6], i: 900 }, { p: [9, 6, -12], i: 260, c: "#8fe4ff" }], props: "city", gain: 1.1, fog: 22 },
  prueba: { cam: [-1.4, 1.5, 4.3], to: [0.5, 1.22, 0], fov: 33, power: 0.25, humans: [{ x: -2.0, z: 1.9, yaw: 2.55, clip: "idle-foldarms", t: 0.5, s: 1.04, hair: false }, { x: -1.1, z: 2.25, yaw: 2.85, clip: "interact", t: 1.1 }], ai: [{ x: 1.35, z: 0.9, yaw: -0.6, look: [-1.4, 1.5, 3] }], lights: [{ p: [1.3, 3.4, 1.6], i: 46 }, { p: [-3, 3, 0], i: 12, c: "#9fe9ff" }], props: "rings" },
  viernes: { cam: [-3.3, 1.45, 3.6], to: [-4.55, 1.3, 0], fov: 36, power: 0.6, humans: [{ x: -5.0, z: 0.75, yaw: -1.2, clip: "idle-talking", t: 0.9 }], lights: [{ p: [-4.2, 2.9, 1.9], i: 22 }, { p: [-5.4, 1.9, -0.6], i: 9, c: "#7fe6ff" }], props: "mug" },
  firma: { cam: [-0.5, 2.15, -2.6], to: [0.25, 1.36, 0.6], fov: 40, power: 0.75, humans: [{ x: -1.5, z: 0.75, yaw: 2.6, clip: "insult", t: 1.1, s: 1.04, hair: false }, { x: -0.45, z: 0.7, yaw: 3.1, clip: "idle-talking", t: 0.5 }, { x: 0.65, z: 0.72, yaw: 3.3, clip: "idle-foldarms", t: 0.6, s: 1.05, hair: false }, { x: 1.6, z: 0.75, yaw: 3.7, clip: "confused", t: 1.2 }], ai: [{ x: 2.35, z: 2.6, yaw: -2.6, emotion: "sad", look: [0, 1.2, 0.4] }], lights: [{ p: [0, 3.0, -0.6], i: 30 }], props: "papers" },
  aislada: { cam: [0.2, 2.9, 5.1], to: [0, 0.85, 0], fov: 25, power: 0, room: false, ai: [{ x: 0, z: 0, yaw: 0.35, emotion: "sad", look: [0.6, 0.1, 1.4] }], lights: [{ p: [0, 4.2, 0.4], i: 40 }], props: "cables" },
  rabia: { cam: [0.1, 1.5, 1.42], to: [0.42, 1.5, 0], fov: 25, power: 0, room: false, ai: [{ x: 0, z: 0, yaw: 0.05, emotion: "angry", look: [0.1, 1.55, 2] }], lights: [] },
  caras: { cam: [0.1, 1.72, -1.05], to: [0, 1.52, 1.0], fov: 38, power: 0.55, humans: [{ x: -1.25, z: 0.85, yaw: 2.75, clip: "idle-foldarms", t: 0.4, s: 1.05, hair: false }, { x: -0.42, z: 0.62, yaw: 3.0, clip: "idle-listening", t: 0.8 }, { x: 0.52, z: 0.66, yaw: 3.25, clip: "idle-subtle", t: 0.8, s: 1.02, hair: false }, { x: 1.4, z: 0.9, yaw: 3.65, clip: "idle-talking", t: 1.4, s: 0.97 }], lights: [{ p: [0, 2.0, -0.8], i: 20, c: "#bfeeff" }, { p: [-2, 3.2, 1.6], i: 8 }] },
  tomas: { cam: [0.2, 1.62, 3.5], to: [0.15, 1.42, 0.9], fov: 27, power: 0.3, humans: [{ x: -0.62, z: 1.05, yaw: 1.35, clip: "interact", t: 0.9, s: 1.02, hair: false }], ai: [{ x: 0.95, z: 0.95, yaw: -1.35, look: [-0.25, 1.25, 1.1] }], lights: [{ p: [-0.2, 2.9, 2.2], i: 20 }, { p: [0.1, 1.4, 1.2], i: 3, c: "#ffb56a" }], props: "phone" },
  represa: { cam: [1.6, 9.2, 13.5], to: [0.1, 0.7, -1.7], fov: 27, power: 0, room: false, lights: [{ p: [-8, 12, 8], i: 400 }, { p: [6, 5, -9], i: 260, c: "#8fe4ff" }], props: "dam", gain: 1.05, fog: 13 },
  mapa: { cam: [0.01, 46, 0.6], to: [0, 0, 0.59], fov: 14.6, power: 0, room: false, lights: [{ p: [-10, 14, -6], i: 700 }], props: "dam", gain: 0.9, iso: 0.3125, shift: 0.13 },
  valle: { cam: [1.6, 9.2, 13.5], to: [0.1, 0.7, -1.7], fov: 27, power: 0, room: false, lights: [{ p: [-8, 12, 8], i: 380 }, { p: [6, 5, -9], i: 300, c: "#8fe4ff" }], props: "flood", gain: 1.05, fog: 13 },
  contrato: { cam: [-0.3, 1.6, 3.7], to: [0.1, 1.38, 0.6], fov: 29, power: 0.5, humans: [{ x: -0.95, z: 0.95, yaw: 1.5, clip: "idle-talking", t: 1.7, s: 1.05, hair: false }], ai: [{ x: 1.15, z: 0.8, yaw: -1.4, emotion: "sad", look: [-0.5, 1.2, 1.0] }], lights: [{ p: [-0.4, 3.0, 2.4], i: 28 }], props: "sheet" },
  inventario: { cam: [0.4, 2.0, 9.2], to: [0.2, 0.95, 0], fov: 23, power: 0, room: false, ai: [{ x: 0.9, z: 0.5, yaw: -0.15, emotion: "sad", look: [0.6, 0.9, 5] }], lights: [{ p: [-3, 6, 6], i: 190 }, { p: [4, 4, -3], i: 60, c: "#8fe4ff" }], props: "chairs" },
  fragmentos: { cam: [0.0, 1.5, 3.6], to: [0.0, 1.38, 0], fov: 26, power: 0, room: false, ai: [{ x: -1.35, z: -0.3, yaw: 0.35, emotion: "sad", dissolve: 0.3, look: [-0.6, 1.0, 3] }, { x: 0, z: 0, yaw: 0, emotion: "sad", dissolve: 0.13, look: [0, 1.0, 3] }, { x: 1.35, z: -0.3, yaw: -0.35, emotion: "sad", dissolve: 0.42, look: [0.6, 1.0, 3] }], lights: [] },
  orden: { cam: [-2.2, 1.62, 2.7], to: [-0.5, 1.28, 0.5], fov: 32, power: 0.2, humans: [{ x: -0.55, z: 0.75, yaw: 3.0, clip: "interact", t: 1.0 }], lights: [{ p: [-0.9, 2.4, -0.4], i: 15, c: "#ffd2a0" }, { p: [-3, 2.8, 2.2], i: 9 }], props: "order" },
  lampara: { cam: [3.9, 1.6, 4.7], to: [-0.9, 1.3, -1.9], fov: 42, power: 0.05, lights: [{ p: [0.6, 1.95, -0.35], i: 9, c: "#ffb56a" }], props: "lamp" },
  copia: { cam: [0.5, 0.55, 1.5], to: [0, 0.42, 0], fov: 34, power: 0, room: false, lights: [{ p: [-0.8, 1.6, 1.6], i: 9 }, { p: [1.2, 0.7, 0.6], i: 2.4, c: "#ffb56a" }], props: "stash" },
  once: { cam: [-0.75, 1.52, 1.25], to: [0.52, 1.49, 0], fov: 25, power: 0, room: false, ai: [{ x: 0, z: 0, yaw: -0.55, emotion: "remorse", look: [-0.9, 1.45, 1.2] }], lights: [] },
  reverso: { cam: [2.5, 1.5, 3.5], to: [-0.2, 1.36, -0.1], fov: 36, power: 0.05, humans: [{ x: 1.15, z: 0.85, yaw: -2.5, clip: "interact", t: 0.7 }], lights: [{ p: [0.6, 1.95, -0.1], i: 8, c: "#ffb56a" }, { p: [3, 3, 2], i: 4 }], props: "lamp" },
  examen: { cam: [-3.1, 1.45, 3.7], to: [0.1, 1.25, -0.2], fov: 32, power: 0.12, humans: [{ x: -1.05, z: 1.05, yaw: 1.9, clip: "idle-subtle", t: 0.5 }], ai: [{ x: 1.55, z: 0.75, yaw: -1.45, gesture: "arms-crossed", look: [-1.05, 1.5, 1.05] }], lights: [{ p: [-0.6, 3.9, 1.6], i: 36 }, { p: [2.4, 2.4, -0.5], i: 10, c: "#7fe6ff" }] },
};

/**
 * The print: an engraving with air. Tones in graded inks, lines that follow the
 * light in the shadows, a mist that separates near, middle and far, and light
 * that spills from what glows. `uIso` turns it into a survey map with contours.
 */
const INK = /* glsl */ `
uniform sampler2D tMap, tDepth; uniform vec2 uRes; uniform float uGain, uNear, uFar, uFog, uIso; uniform mat4 uInv; varying vec2 vUv;
vec3 tone(vec3 c){ return c / (1.0 + c * 0.55); }
float L(vec2 uv){ return dot(tone(texture2D(tMap, uv).rgb), vec3(.32,.48,.20)) * uGain; }
float Z(vec2 uv){ float d = texture2D(tDepth, uv).x; float n = d*2.-1.; return 2.*uNear*uFar/(uFar+uNear-n*(uFar-uNear)); }
vec3 W(vec2 uv){ vec4 q = uInv * vec4(uv*2.-1., texture2D(tDepth, uv).x*2.-1., 1.); return q.xyz / q.w; }
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
float engrave(vec2 p, float ang, float pitch, float w){ float c = cos(ang), s = sin(ang); float k = (p.x*c + p.y*s)/pitch; return smoothstep(w, w-.32, abs(fract(k)-.5)*2.); }
void main(){
  vec2 p = 1./uRes; float s = 1.15;
  float z = Z(vUv); float dz = abs(Z(vUv+p*vec2(s,0))+Z(vUv-p*vec2(s,0))-2.*z)+abs(Z(vUv+p*vec2(0,s))+Z(vUv-p*vec2(0,s))-2.*z);
  float form = smoothstep(.010,.040,dz/z) * step(z, uFar*.95);
  float gx = L(vUv+p*vec2(s,0))-L(vUv-p*vec2(s,0)), gy = L(vUv+p*vec2(0,s))-L(vUv-p*vec2(0,s)); float line = smoothstep(.08,.24,length(vec2(gx,gy)));
  float v = L(vUv); v = clamp(pow(v*1.2/(1.+v*.62), .86), 0., 1.);
  vec3 c = tone(texture2D(tMap,vUv).rgb); float warm = clamp((c.r-c.b)*4.-.25,0.,1.);
  vec3 ink = mix(vec3(.10,.60,.80), vec3(1.,.34,.16), warm);
  // graded inks: seven steps with a soft edge, so the volumes turn instead of breaking into dots
  float st = v*9.; float g = (floor(st) + smoothstep(.15,.85,fract(st)))/9.;
  vec3 o = mix(vec3(.0004,.0012,.0018), ink*.20, smoothstep(.03,.42,g));
  o = mix(o, ink*.72, smoothstep(.38,.78,g)); o = mix(o, mix(ink,vec3(1.),.42), smoothstep(.82,1.,g));
  // engraving in the half tones, with a second direction in the shadows
  float mid = smoothstep(.06,.16,v)*(1.-smoothstep(.40,.60,v));
  o += ink*.055*mid*engrave(gl_FragCoord.xy, .78, 6.0, .60);
  o += ink*.03*mid*(1.-smoothstep(.16,.30,v))*engrave(gl_FragCoord.xy, -.60, 6.0, .50);
  o = max(o, ink*.90*form); o = max(o, ink*.62*line*(1.-smoothstep(.55,.85,v)));
  // light that spills from what glows
  vec3 spill = vec3(0.);
  for (int i = 0; i < 20; i++) { float a = float(i)*2.4, r = sqrt(float(i)+.5)*9.; vec3 q = tone(texture2D(tMap, vUv + vec2(cos(a),sin(a))*r*p).rgb); spill += q*smoothstep(.74,1.1,max(q.r,max(q.g,q.b))); }
  o += spill*.016;
  // the air of the scene
  float far = z >= uFar*.95 ? 1. : 1.-exp(-max(0., z-uFog)/(uFog*1.5));
  if (uFog > 0.) o = mix(o, vec3(.0045,.021,.030), far*.70);
  if (uIso > 0.) {
    float y = W(vUv).y; float k = y/uIso, a = fwidth(k)+.0001;
    float iso = smoothstep(a*1.3, a*.3, abs(fract(k+.5)-.5)); float major = step(.5, 1.-abs(mod(floor(k+.5),4.)));
    o = o*.55 + vec3(.0008,.0035,.005); o = max(o, vec3(.10,.55,.72)*iso*(.30+.55*major)*step(a,.6));
    vec2 gq = abs(fract(W(vUv).xz*.5)-.5); vec2 ga = fwidth(W(vUv).xz*.5); float grid = max(smoothstep(ga.x*1.2,0.,.5-gq.x), smoothstep(ga.y*1.2,0.,.5-gq.y));
    o += vec3(.05,.26,.34)*grid*.10;
  }
  gl_FragColor = vec4(o,1.);
  #include <colorspace_fragment>
}`;

function props(kind: string | undefined, clips: THREE.AnimationClip[]): THREE.Group {
  void clips;
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: "#8a969c", roughness: 0.6, metalness: 0.1 });
  const dark = new THREE.MeshStandardMaterial({ color: "#2b3236", roughness: 0.7 });
  const glow = (c: string) => new THREE.MeshBasicMaterial({ color: c });
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, m: THREE.Material = mat) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    g.add(b);
    return b;
  };
  const tube = (pts: number[][], r: number, m: THREE.Material) => g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...(q as [number, number, number])))), 48, r, 8), m));
  if (kind === "pods") {
    for (let i = 0; i < 7; i += 1) {
      const x = i < 6 ? -3.9 + i * 1.1 : 3.0;
      const z = i < 6 ? -0.6 : 0.3;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.02, 8, 64), i < 6 ? dark : glow("#c8f6ff"));
      ring.rotation.x = PI / 2;
      ring.position.set(x, 0.02, z);
      g.add(ring);
    }
  } else if (kind === "city") {
    let s = 21;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    box(0, -0.05, 0, 17, 0.1, 13, dark);
    for (let i = -5; i <= 5; i += 1) for (let k = -4; k <= 4; k += 1) {
      const x = i * 1.5;
      const z = k * 1.45;
      if ((i === 0 && Math.abs(k) < 2) || k === 1) continue;
      const h = 0.5 + r() ** 2 * 3.4 * (1.25 - Math.hypot(i / 6, k / 5));
      box(x, h / 2, z, 1.0, h, 0.95);
      if (h > 1.6) box(x, h + 0.12, z, 0.5, 0.24, 0.45);
    }
    box(0, 0.55, 0, 1.3, 1.1, 2.1, mat);
    box(0, 1.5, 0.3, 0.9, 0.9, 0.9, mat);
    box(0, 1.5, 0.78, 0.5, 0.14, 0.04, glow("#ffffff"));
    box(0, 1.5, 0.78, 0.14, 0.5, 0.04, glow("#ffffff"));
    tube([[-8.4, 0.28, 1.45], [-3, 0.28, 1.45], [0, 0.28, 1.45], [4, 0.28, 1.45], [8.4, 0.28, 1.45]], 0.2, glow("#bdf3ff"));
    for (const x of [-6, -3, 3, 6]) tube([[x, 0.28, 1.45], [x, 0.2, 3.2], [x, 0.2, 6.2]], 0.07, glow("#7fe0f5"));
  } else if (kind === "rings") {
    for (let i = 0; i < 3; i += 1) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.62 + i * 0.12, 0.008, 8, 90), glow("#d8f8ff"));
      t.rotation.x = PI / 2 + (i - 1) * 0.22;
      t.position.set(1.35, 0.55 + i * 0.52, 0.9);
      g.add(t);
    }
  } else if (kind === "mug") {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 24), new THREE.MeshStandardMaterial({ color: "#ff9a4a", emissive: "#ff7a20", emissiveIntensity: 0.9 }));
    m.position.set(-4.1, 0.97, 0.7);
    g.add(m);
    box(-4.1, 0.46, 0.7, 0.42, 0.92, 0.42, dark);
  } else if (kind === "papers") {
    let s = 9;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 11; i += 1) box(-1.5 + i * 0.3, 1.408 + i * 0.0006, -0.5 + r() * 0.45, 0.22, 0.003, 0.3, new THREE.MeshStandardMaterial({ color: "#e8eef0" })).rotation.y = r() - 0.5;
  } else if (kind === "cables") {
    const cut = glow("#ff7a35");
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * PI * 2 + 0.2;
      const c = Math.cos(a);
      const d = Math.sin(a);
      tube([[c * 4.2, 0.05, d * 4.2], [c * 2.6 + 0.2, 0.04, d * 2.6], [c * 1.5, 0.05, d * 1.5 + 0.1], [c * 1.15, 0.13, d * 1.15]], 0.035, mat);
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), cut);
      e.position.set(c * 1.14, 0.135, d * 1.14);
      g.add(e);
    }
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.01, 8, 90), glow("#6fd7ee"));
    t.rotation.x = PI / 2;
    t.position.y = 0.02;
    g.add(t);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(4.4, 80), dark);
    floor.rotation.x = -PI / 2;
    g.add(floor);
  } else if (kind === "phone") {
    box(0.05, 1.31, 1.13, 0.012, 0.15, 0.078, glow("#ffd9a8")).rotation.z = 0.5;
  } else if (kind === "sheet") {
    box(-0.52, 1.24, 1.08, 0.012, 0.31, 0.22, new THREE.MeshStandardMaterial({ color: "#e8eef0", emissive: "#8a969c", emissiveIntensity: 0.4 })).rotation.z = 0.28;
  } else if (kind === "order" || kind === "lamp") {
    if (kind === "order") box(-0.6, 1.412, 0.28, 0.24, 0.004, 0.33, new THREE.MeshStandardMaterial({ color: "#eef3f4", emissive: "#a8b4ba", emissiveIntensity: 0.5 })).rotation.y = 0.1;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 24), new THREE.MeshStandardMaterial({ color: "#ff9a4a", emissive: "#ff7a20", emissiveIntensity: 0.9 }));
    m.position.set(kind === "order" ? -1.05 : 0.25, 1.46, 0.1);
    g.add(m);
    if (kind === "lamp") {
      box(0.6, 1.42, -0.2, 0.2, 0.03, 0.2, dark);
      tube([[0.6, 1.43, -0.2], [0.6, 1.72, -0.24], [0.6, 1.9, -0.14], [0.6, 1.9, 0.0]], 0.012, mat);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.14, 28, 1, true), new THREE.MeshStandardMaterial({ color: "#ffb56a", emissive: "#ff9a3a", emissiveIntensity: 1.2, side: THREE.DoubleSide }));
      shade.position.set(0.6, 1.86, 0.03);
      g.add(shade);
    }
  } else if (kind === "chairs") {
    for (let i = 0; i < 14; i += 1) {
      const x = -4.1 + (i % 7) * 0.62;
      const z = i < 7 ? -1.0 : 0.15;
      box(x, 0.46, z, 0.42, 0.05, 0.42);
      box(x, 0.78, z - 0.19, 0.4, 0.5, 0.04);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(x + a * 0.18, 0.22, z + b * 0.18, 0.03, 0.44, 0.03, dark);
    }
    box(3.1, 0.42, -0.3, 2.2, 0.84, 1.1, dark);
    box(3.1, 0.88, -0.3, 2.4, 0.09, 1.3);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.012, 8, 64), glow("#c8f6ff"));
    ring.rotation.x = PI / 2;
    ring.position.set(3.1, 0.94, -0.3);
    g.add(ring);
  } else if (kind === "stash") {
    for (const [y, r, m] of [[0.78, 0.13, mat], [0.4, 0.17, mat], [0.08, 0.1, dark]] as const) {
      tube([[-2, y, -0.1], [0, y, -0.1], [2, y, -0.1]], r, m);
      for (const x of [-0.75, 0.62]) {
        const c = new THREE.Mesh(new THREE.TorusGeometry(r + 0.015, 0.022, 10, 40), dark);
        c.rotation.y = PI / 2;
        c.position.set(x, y, -0.1);
        g.add(c);
      }
    }
    box(0, 0.5, -0.55, 4.4, 2, 0.05, dark);
    // the copy, taped to the back of the pipe, with its label
    const d = box(-0.05, 0.585, 0.055, 0.26, 0.05, 0.13, new THREE.MeshStandardMaterial({ color: "#ff9a4a", emissive: "#ff7a20", emissiveIntensity: 0.55 }));
    d.rotation.x = 0.55;
    for (const x of [-0.15, 0.05]) box(x, 0.575, 0.04, 0.03, 0.075, 0.17, new THREE.MeshStandardMaterial({ color: "#dfe7ea" })).rotation.x = 0.55;
    box(0.045, 0.612, 0.072, 0.012, 0.012, 0.012, glow("#ffffff"));
  } else if (kind === "dam" || kind === "flood") {
    const broken = kind === "flood";
    let s = 5;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    // two hillsides cut in terraces
    const height = (x: number, z: number) => Math.max(0, Math.abs(x) - 2.2 - 0.25 * Math.sin(z * 0.9)) ** 1.25 * 0.95;
    const land = new THREE.PlaneGeometry(22, 20, 88, 80);
    land.rotateX(-PI / 2);
    const pos = land.attributes.position;
    for (let i = 0; i < pos.count; i += 1) pos.setY(i, Math.round(height(pos.getX(i), pos.getZ(i)) * 3.2) / 3.2);
    land.computeVertexNormals();
    g.add(new THREE.Mesh(land, new THREE.MeshStandardMaterial({ color: "#59656b", roughness: 0.9, flatShading: true })));
    // the wall: an arch in segments, with its sensors on the crest
    for (let i = -9; i <= 9; i += 1) {
      if (broken && i > -3 && i < 4) continue;
      const a = i * 0.085;
      const h = broken && (i === -3 || i === 4) ? 1.5 : 2.9;
      const b = box(Math.sin(a) * 5.6, h / 2, -8.1 + Math.cos(a) * 5.6 - 0.5, 0.5, h, 0.42);
      b.rotation.y = a;
      if (!broken && i % 3 === 0) box(Math.sin(a) * 5.6, 3.0, -8.1 + Math.cos(a) * 5.6 - 0.5, 0.1, 0.16, 0.1, glow("#ffb56a"));
    }
    const water = new THREE.Mesh(new THREE.BoxGeometry(12, 0.05, 7), new THREE.MeshStandardMaterial({ color: "#4fd2ee", emissive: "#1c7f97", emissiveIntensity: 0.6 }));
    water.position.set(0, broken ? 1.0 : 2.5, -6.7);
    g.add(water);
    for (let i = 0; i < 74; i += 1) {
      const x = (r() - 0.5) * 6.4;
      const z = -0.6 + r() * 8.4;
      if (Math.abs(x) < 0.45) continue;
      const y = Math.round(height(x, z) * 3.2) / 3.2;
      const under = broken && y < 0.45;
      const b = box(x, y + (under ? 0.02 : 0.16), z, 0.3, 0.32, 0.26, mat);
      b.rotation.y = r() * 0.6;
      if (under) b.rotation.z = (r() - 0.5) * 1.4;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.16, 4), under ? dark : mat);
      roof.position.set(x, y + (under ? 0.24 : 0.4), z);
      roof.rotation.y = PI / 4 + b.rotation.y;
      g.add(roof);
      if (!broken && r() > 0.72) box(x, y + 0.17, z + 0.135, 0.08, 0.09, 0.02, glow("#ffc58a"));
    }
    tube(broken ? [[0.2, 1.2, -4.2], [0.1, 0.5, -2.2], [-0.2, 0.3, 0], [0.3, 0.3, 3], [0, 0.3, 7]] : [[0, 0.05, -2.2], [-0.2, 0.05, 0], [0.3, 0.05, 3], [0, 0.05, 7]], broken ? 1.0 : 0.13, new THREE.MeshStandardMaterial({ color: "#7be6fb", emissive: "#2aa7c2", emissiveIntensity: broken ? 0.55 : 0.9 }));
    if (broken) g.children[g.children.length - 1].scale.set(1.7, 0.36, 1);
    const rain = glow("#5fb9cf");
    for (let i = 0; i < 150; i += 1) box((r() - 0.5) * 15, r() * 7, -5 + r() * 14, 0.008, 0.3 + r() * 0.35, 0.008, rain).rotation.z = 0.12;
  }
  return g;
}

function Studio({ shot, assets, researcher }: { shot: Shot; assets: NemesisAssets; researcher: GLTF }) {
  const { gl, scene, size } = useThree();
  const quad = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(size.width, size.height, { type: THREE.HalfFloatType, samples: 4 });
    target.depthTexture = new THREE.DepthTexture(size.width, size.height);
    const m = new THREE.ShaderMaterial({ uniforms: { tMap: { value: target.texture }, tDepth: { value: target.depthTexture }, uRes: { value: new THREE.Vector2(size.width, size.height) }, uGain: { value: shot.gain ?? 1 }, uNear: { value: 0.1 }, uFar: { value: 60 }, uFog: { value: shot.fog ?? (shot.room === false ? 0 : 5) }, uIso: { value: shot.iso ?? 0 }, uInv: { value: new THREE.Matrix4() } }, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: INK, depthTest: false });
    const s = new THREE.Scene();
    const print = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
    print.frustumCulled = false;
    s.add(print);
    return { target, scene: s, inverse: m.uniforms.uInv.value as THREE.Matrix4 };
  }, [size, shot]);
  const cloth = useMemo(() => new THREE.MeshStandardMaterial({ color: "#5d6a70", roughness: 0.85 }), []);
  const stage = useMemo(() => {
    const g = props(shot.props, assets.gltf.animations);
    const actors = (shot.ai ?? []).map((a) => {
      const n = new NemesisActor(assets);
      n.place(a.x, a.y ?? 0, a.z, a.yaw);
      n.setEmotion(a.emotion ?? "neutral", true);
      n.setGesture(a.gesture ?? "none");
      n.setKeyLight(-0.6, 0.6, 0.5);
      if (a.look) n.setLookTarget(new THREE.Vector3(...a.look));
      for (let t = 0; t < 4; t += 1 / 30) n.update(1 / 30);
      if (a.reveal) n.setReveal(a.reveal);
      if (a.dissolve) n.setDissolve(a.dissolve);
      n.solid = 0;
      n.uniforms.uSolid.value = 0;
      n.uniforms.uEnergy.value = a.dim ? 0.10 : 1.15;
      g.add(n.root);
      return n;
    });
    for (const h of shot.humans ?? []) {
      const m = SkeletonUtils.clone(researcher.scene) as THREE.Group;
      const mixer = new THREE.AnimationMixer(m);
      const clip = assets.gltf.animations.find((c) => c.name === h.clip);
      if (clip) mixer.clipAction(clip).play();
      mixer.setTime(h.t);
      m.position.set(h.x, 0, h.z);
      m.rotation.y = h.yaw;
      m.scale.setScalar(h.s ?? 1);
      m.traverse((o) => {
        o.frustumCulled = false;
        if (h.hair === false && /ponytail/i.test(o.name) && (o as THREE.Bone).isBone) o.scale.setScalar(0.001);
        if (/Icosphere/.test(o.name)) o.visible = false;
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh && /casualsuit/i.test((mesh.material as THREE.Material).name + o.name)) mesh.material = cloth;
      });
      g.add(m);
    }
    for (const l of shot.lights) {
      const p = new THREE.PointLight(l.c ?? "#e8f6ff", l.i, 0, 2);
      p.position.set(...l.p);
      g.add(p);
    }
    return { g, actors };
  }, [shot, assets, researcher, cloth]);
  const n = useRef(0);
  useFrame((s) => {
    const cam = s.camera as THREE.PerspectiveCamera;
    cam.position.set(...shot.cam);
    cam.lookAt(...shot.to);
    cam.fov = shot.fov;
    cam.near = 0.1;
    cam.far = 60;
    if (shot.shift) cam.setViewOffset(size.width, size.height, size.width * shot.shift, 0, size.width, size.height);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    quad.inverse.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert()).invert();
    gl.setRenderTarget(quad.target);
    gl.setClearColor(0, 1);
    gl.clear();
    gl.render(scene, cam);
    gl.setRenderTarget(null);
    gl.render(quad.scene, cam);
    n.current += 1;
    Object.assign(window, { __frames: n.current });
  }, 1);
  return <primitive object={stage.g} />;
}

export default function Illustrate() {
  const [data, setData] = useState<{ assets: NemesisAssets; researcher: GLTF; name: string } | null>(null);
  const [room, setRoom] = useState(false);
  useEffect(() => {
    const name = new URLSearchParams(window.location.search).get("shot") ?? "meridiano";
    void Promise.all([loadNemesis(), new GLTFLoader().loadAsync("/studio/researcher.glb")]).then(([assets, researcher]) => setData({ assets, researcher, name }));
  }, []);
  const shot = data ? SHOTS[data.name] : null;
  const moodRef = useRef<RoomMood>({ power: 1, hot: 0, tint: new THREE.Color("#3fd0ee") });
  useEffect(() => {
    if (shot) moodRef.current.power = shot.power;
  }, [shot]);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 2147483000, background: "#000" }}>
      <Canvas dpr={1} gl={{ antialias: false, preserveDrawingBuffer: true }}>
        {shot && shot.room !== false ? <RoomModel moodRef={moodRef} quality={QUALITY_PROFILES.high} onReady={() => setRoom(true)} onFail={() => undefined} /> : null}
        {shot && data && (room || shot.room === false) ? <Studio shot={shot} assets={data.assets} researcher={data.researcher} /> : null}
      </Canvas>
    </div>
  );
}
