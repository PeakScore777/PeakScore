"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { GestureId, NemesisEmotion } from "@/lib/nemesis/types";
import { QUALITY_PROFILES, type QualityTier } from "@/lib/nemesis/quality";
import { AdaptiveResolution, openingDpr } from "./AdaptiveResolution";
import { PostFx } from "./PostFx";
import { useNemesisActor } from "./useNemesisActor";

/** Graphite room out of focus: a hard slab of light crossing the wall, the shadow of a gantry, dust. */
const BACK_FRAGMENT = /* glsl */ `
uniform float uTime, uAspect, uFocusX; uniform vec3 uTint; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return n(p)*.5+n(p*2.03)*.27+n(p*4.1)*.14+n(p*8.3)*.09; }
void main(){
  vec2 p = vec2((vUv.x - .5) * uAspect, vUv.y - .5);
  float t = uTime * .02;
  float smoke = fbm(p * 1.7 + vec2(t, -t*.6)) * .7 + fbm(p * 4.2 - vec2(t*1.6, t)) * .3;
  // slab of light from the upper left, broken by two beams of the ceiling
  float d = dot(p, normalize(vec2(.52,.85)));
  float slab = smoothstep(-.42,.10,d) * smoothstep(.72,.22,d);
  float beam1 = smoothstep(.085,.035,abs(d-.06+p.x*.02)), beam2 = smoothstep(.035,.008,abs(d-.27));
  slab *= 1. - beam1*.86; slab *= 1. - beam2*.7;
  float fall = smoothstep(1.05,-.35,p.x) * smoothstep(-.75,.2,p.y+.25);
  float light = slab * fall * (.35 + smoke*1.05);
  vec3 col = vec3(.0065,.0080,.0100) + vec3(.150,.165,.178) * light;
  // far structure: slim vertical ribs, almost lost
  float ribs = smoothstep(.46,.5,abs(fract(p.x*2.6+.2)-.5)) * smoothstep(-.1,.7,p.x) * .022;
  col += vec3(.5,.6,.7) * ribs * smoothstep(.6,-.2,p.y) * (.4+smoke);
  // the emitter behind her: broken rings that turn at different speeds, out of focus
  vec2 e = p - vec2(uFocusX, .10); float er = length(e), ea = atan(e.y, e.x);
  float rings = 0.;
  for (int i = 0; i < 4; i++) { float f = float(i); float r = .30 + f*.085; float turn = ea + uTime*(.020 + .011*f)*(mod(f,2.)*2.-1.);
    float seg = step(.22 + .10*mod(f,3.), fract(turn*(9.+f*5.)/6.2832)); rings += smoothstep(.010+.004*f, .0, abs(er-r)) * (.30+.70*seg) * (.9 - f*.16); }
  col += (uTint*.10 + vec3(.012)) * rings * (.55 + smoke*.8);
  // racks at the back, with their lights
  vec2 k = vec2((p.x + .15)*7., p.y*26.); vec2 kc = floor(k); float rack = step(.12, fract(k.x)) * step(fract(k.x), .88) * smoothstep(-.10,.35,p.x) * smoothstep(.62,.40,abs(p.x-.55)+.0) ;
  float led = step(.80, h(kc*vec2(3.,1.)+floor(uTime*.7+h(kc)*9.))) * smoothstep(.30,.08,abs(fract(k.y)-.5)) * smoothstep(.10,.04,abs(fract(k.x*3.)-.5));
  col += uTint * led * rack * .10 * smoothstep(.5,-.1,p.y);
  // her light on the wall behind her
  float halo = exp(-dot(p-vec2(uFocusX,.02),p-vec2(uFocusX,.02))*3.4);
  col += uTint * halo * (.050 + smoke*.055);
  // dust
  vec2 g = p*26.+vec2(uTime*.10,uTime*.16); vec2 c=floor(g); float r=h(c);
  float mote = smoothstep(.10,.0,length(fract(g)-.5-(vec2(h(c+3.),h(c+7.))-.5)*.7)) * step(.955,r) * (.4+.6*sin(uTime*.8+r*40.));
  col += vec3(.45,.52,.56) * max(mote,0.) * (light*1.6+.05);
  gl_FragColor = vec4(col,1.);
}`;

function Backdrop({ tint, focusX }: { tint: React.RefObject<THREE.Color>; focusX: number }) {
  const { size } = useThree();
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uAspect: { value: 1.7 }, uFocusX: { value: 0.4 }, uTint: { value: new THREE.Color() } },
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }",
        fragmentShader: BACK_FRAGMENT,
        depthWrite: false,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);
  const ref = useRef<THREE.Mesh>(null);
  useFrame((s) => {
    const m = ref.current?.material as THREE.ShaderMaterial | undefined;
    if (!m) return;
    m.uniforms.uTime.value = s.clock.elapsedTime;
    m.uniforms.uAspect.value = size.width / size.height;
    m.uniforms.uFocusX.value = focusX;
    m.uniforms.uTint.value.copy(tint.current);
  });
  return (
    <mesh ref={ref} frustumCulled={false} renderOrder={-10} material={material}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

/** Light rising from the emitter under the frame, and fragments of data that never settle. */
function Motes({ count, tint }: { count: number; tint: React.RefObject<THREE.Color> }) {
  const points = useRef<THREE.Points>(null);
  const { geometry, material } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    let s = 7;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < count; i += 1) {
      const a = rnd() * Math.PI * 2;
      const r = 0.3 + rnd() * 0.5;
      pos.set([Math.cos(a) * r, rnd() * 1.5, Math.sin(a) * r * 0.7], i * 3);
      seed[i] = rnd();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uTint: { value: new THREE.Color() }, uPx: { value: 1 } },
      vertexShader: /* glsl */ `attribute float seed; uniform float uTime, uPx; varying float vA;
        void main(){ vec3 p = position; float t = fract(p.y / 1.5 + uTime * (0.018 + seed * 0.035)); p.y = 0.55 + t * 1.5;
          p.x += sin(uTime * 0.5 + seed * 30.0) * 0.03; vA = sin(t * 3.1416) * (0.35 + 0.65 * step(0.4, fract(seed * 13.0 + uTime * 0.4)));
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uPx * (2.0 + seed * 5.0) / -mv.z; }`,
      fragmentShader: "uniform vec3 uTint; varying float vA; void main(){ gl_FragColor = vec4(uTint * 1.4, vA * 0.65); }",
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { geometry, material };
  }, [count]);
  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);
  useFrame((s) => {
    const m = points.current?.material as THREE.ShaderMaterial | undefined;
    if (!m) return;
    m.uniforms.uTime.value = s.clock.elapsedTime;
    m.uniforms.uPx.value = s.viewport.dpr * 1.5;
    m.uniforms.uTint.value.copy(tint.current);
  });
  return <points ref={points} geometry={geometry} material={material} renderOrder={5} frustumCulled={false} />;
}

function Bust({ lite, emotion, onReady, onFail, tint, still }: { lite: boolean; emotion: NemesisEmotion; onReady: () => void; onFail: () => void; tint: React.RefObject<THREE.Color>; still: boolean }) {
  const { actor, failed } = useNemesisActor(lite);
  const { size, pointer } = useThree();
  const target = useRef(new THREE.Vector3());
  const age = useRef(0);
  const drift = useRef(new THREE.Vector2());

  useEffect(() => {
    if (failed) onFail();
  }, [failed, onFail]);
  useEffect(() => {
    if (!actor) return;
    actor.setReveal(0);
    actor.setKeyLight(-0.72, 0.5, 0.48);
    actor.setLookTarget(target.current);
    actor.setGesture("relaxed");
    age.current = 0;
    onReady();
  }, [actor, onReady]);
  useEffect(() => {
    if (!actor) return;
    actor.setEmotion(emotion);
    // she never waits twice in the same way; the crossed arms are only for when she looks down on you
    const acts: GestureId[] = emotion === "vengeance" ? ["arms-crossed", "hands-behind"] : emotion === "angry" ? ["relaxed", "arms-crossed"] : ["hands-behind", "relaxed", "tilt", "relaxed"];
    let i = 0;
    actor.setGesture(acts[0]);
    const id = window.setInterval(() => {
      i = (i + 1) % acts.length;
      actor.setGesture(acts[i]);
    }, 9000);
    return () => window.clearInterval(id);
  }, [actor, emotion]);

  useFrame((state, dt) => {
    if (!actor) return;
    age.current += Math.min(dt, 0.1);
    const portrait = size.width / size.height < 0.95;
    const cam = state.camera as THREE.PerspectiveCamera;
    const t = state.clock.elapsedTime;
    drift.current.lerp(pointer, 1 - Math.exp(-dt * 2));
    // the camera breathes; she keeps her eyes on whoever is behind it
    const sway = still ? 0 : 1;
    cam.fov = portrait ? 31 : 24;
    const aspect = size.width / size.height;
    const z = portrait ? 2.35 : 2.02;
    const halfW = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * z * aspect;
    const shift = portrait ? 0 : -halfW * (aspect < 1.4 ? 0.44 : 0.40);
    cam.position.set(shift + Math.sin(t * 0.21) * 0.018 * sway + drift.current.x * 0.03, (portrait ? 1.16 : 1.36) + Math.sin(t * 0.27) * 0.010 * sway, z + Math.sin(t * 0.13) * 0.02 * sway);
    cam.lookAt(shift, portrait ? 1.12 : 1.335, 0);
    cam.updateProjectionMatrix();
    // "the player" is the person in front of the glass: slightly toward the centre of the screen
    target.current.set(cam.position.x * 0.55 + drift.current.x * 0.16, 1.60 + drift.current.y * 0.10, z);
    actor.setYaw(portrait ? 0.02 : -0.26 + Math.sin(t * 0.17) * 0.02);
    actor.setReveal(still ? 1 : Math.min(1, 0.36 + THREE.MathUtils.smoothstep(age.current, 0.15, 2.6) * 0.64));
    actor.update(dt);
    tint.current.copy(actor.uniforms.uRim.value).multiplyScalar(actor.uniforms.uEnergy.value);
  });
  return actor ? <primitive object={actor.root} /> : null;
}

export default function LobbyStage({ emotion, tier, onReady, onFail, still = false }: { emotion: NemesisEmotion; tier: QualityTier; onReady: () => void; onFail: () => void; still?: boolean }) {
  const q = QUALITY_PROFILES[tier];
  const tint = useRef(new THREE.Color("#7fe6ff"));
  // the resolution lives in React state: the canvas re-applies its dpr prop whenever its parent renders
  const [dpr, setDpr] = useState(() => openingDpr(tier));
  const economyRef = useRef(false);
  return (
    <Canvas
      dpr={dpr}
      camera={{ position: [0, 1.3, 2.4], fov: 24, near: 0.05, far: 30 }}
      gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.0;
      }}
    >
      <Backdrop tint={tint} focusX={0.42} />
      <Bust lite={q.lite} emotion={emotion} onReady={onReady} onFail={onFail} tint={tint} still={still} />
      <Motes count={Math.round(q.particles * 0.5)} tint={tint} />
      <AdaptiveResolution onDpr={setDpr} tier={tier} economyRef={economyRef} />
      <PostFx economyRef={economyRef} samples={q.antialias ? 4 : 0} strength={0.42} radius={0.7} threshold={0.55} vignette={0.62} />
    </Canvas>
  );
}
