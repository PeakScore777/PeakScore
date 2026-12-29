"use client";

import { useEffect, useMemo, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { GestureId, NemesisEmotion } from "@/lib/nemesis/types";
import { QUALITY_PROFILES, type QualityTier } from "@/lib/nemesis/quality";
import type { SpeechEngine } from "@/lib/nemesis/speech";
import type { NemesisActor } from "@/lib/nemesis/three/actor";
import type { NemesisLive } from "@/lib/nemesis/live";
import { AdaptiveResolution, openingDpr } from "./AdaptiveResolution";
import { useNemesisActor } from "./useNemesisActor";

/**
 * Nemesis in two dimensions: the same face and the same expressions, printed.
 * The frame is reduced to flat inks, a halftone and a drawn contour, so in the
 * debates she is an illustration that thinks, listens and answers.
 */
const INK = /* glsl */ `
uniform sampler2D tMap; uniform vec2 uRes; uniform float uGain; uniform vec3 uInk; varying vec2 vUv;
float lum(vec2 uv){ vec4 c = texture2D(tMap, uv); return max(dot(c.rgb, vec3(.3,.5,.2)), c.r*.72)*uGain; }
float al(vec2 uv){ return texture2D(tMap, uv).a; }
void main(){
  vec2 px = 1. / uRes; float s = max(1., uRes.y / 900.) * 1.25;
  // contour from light and from silhouette
  float tl=lum(vUv+px*vec2(-s,s)), t=lum(vUv+px*vec2(0,s)), tr=lum(vUv+px*vec2(s,s)), l=lum(vUv+px*vec2(-s,0)), r=lum(vUv+px*vec2(s,0)), bl=lum(vUv+px*vec2(-s,-s)), b=lum(vUv+px*vec2(0,-s)), br=lum(vUv+px*vec2(s,-s));
  float edge = length(vec2(-tl-2.*l-bl+tr+2.*r+br, -bl-2.*b-br+tl+2.*t+tr));
  float a = al(vUv); float o = s*2.2; float sil = max(max(al(vUv+px*vec2(o,0)),al(vUv-px*vec2(o,0))), max(al(vUv+px*vec2(0,o)),al(vUv-px*vec2(0,o))));
  float outline = clamp(sil - a, 0., 1.);
  float v = pow(clamp(lum(vUv)*1.12,0.,1.), .80);
  // halftone between flat inks
  vec2 g = mat2(.86,.5,-.5,.86) * gl_FragCoord.xy / (s * 5.2); float dotp = length(fract(g)-.5);
  float h1 = smoothstep(.02,-.02, dotp - .62*smoothstep(.10,.34,v)); float h2 = smoothstep(.02,-.02, dotp - .60*smoothstep(.44,.70,v));
  vec3 deep = uInk*.07 + vec3(.006,.009,.012), mid = uInk*.52, hi = mix(uInk, vec3(1.), .30), paper = mix(uInk, vec3(1.), .86);
  vec3 c = mix(deep, mid, step(.30,v)); c = mix(c, mid, h1*(1.-step(.30,v))); c = mix(c, hi, h2*step(.30,v)); c = mix(c, paper, smoothstep(.80,.84,v));
  float ink = smoothstep(.34,.62,edge) * smoothstep(.72,.5,v); c = mix(c, deep*.6, ink*.85);
  c = mix(c, hi, outline);
  gl_FragColor = vec4(c, max(a, outline)); 
  #include <colorspace_fragment>
}`;

/** Owns the off-screen scene and the printed quad. */
class InkStage {
  readonly quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly target: THREE.WebGLRenderTarget;
  private readonly world = new THREE.Scene();
  private readonly look = new THREE.Vector3(-0.3, 1.6, 2);
  private actor: NemesisActor | null = null;
  private age = 0;
  constructor(samples: number) {
    this.target = new THREE.WebGLRenderTarget(4, 4, { samples, type: THREE.HalfFloatType });
    const material = new THREE.ShaderMaterial({
      uniforms: { tMap: { value: this.target.texture }, uRes: { value: new THREE.Vector2() }, uGain: { value: 1 }, uInk: { value: new THREE.Color("#53d4ee") } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: INK,
      transparent: true,
      depthTest: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    this.quad.frustumCulled = false;
  }
  setActor(actor: NemesisActor | null) {
    if (this.actor) this.world.remove(this.actor.root);
    this.actor = actor;
    if (!actor) return;
    this.world.add(actor.root);
    actor.setLookTarget(this.look);
    actor.setKeyLight(-0.66, 0.56, 0.5);
    this.age = 0;
  }
  frame(gl: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, raw: number, width: number, height: number, dpr: number, pointer: THREE.Vector2, speech: SpeechEngine, live: NemesisLive | null) {
    const actor = this.actor;
    if (!actor) return;
    const dt = Math.min(raw, 0.1);
    this.age += dt;
    const wide = width / height > 1.1;
    const z = wide ? 1.35 : 1.62;
    cam.position.set(0, 1.47, z);
    cam.lookAt(0, wide ? 1.49 : 1.41, 0);
    this.look.set(-0.42 + pointer.x * 0.2, 1.58 + pointer.y * 0.1, z);
    actor.setYaw(-0.2);
    actor.setSpeaking(speech.speaking || live?.state === "speaking");
    speech.update(dt, actor.visemes);
    live?.mouth(actor.visemes);
    // while the student talks or writes she leans in to listen
    actor.setInterest(live?.state === "listening" ? 0.8 : 0);
    actor.setReveal(Math.min(1, 0.3 + this.age * 0.55));
    actor.update(dt);
    const u = this.quad.material.uniforms;
    (u.uInk.value as THREE.Color).copy(actor.uniforms.uRim.value).lerp(actor.uniforms.uBody.value, 0.45);
    // the print keeps its exposure: the emotion is in the ink and in the face, not in a darker page
    u.uGain.value = 1 / Math.max(0.35, actor.uniforms.uEnergy.value) ** 0.9;
    const w = Math.round(width * dpr);
    const h = Math.round(height * dpr);
    if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);
    (u.uRes.value as THREE.Vector2).set(w, h);
    gl.setRenderTarget(this.target);
    gl.setClearColor(0x000000, 0);
    gl.clear();
    gl.render(this.world, cam);
    gl.setRenderTarget(null);
  }
  dispose() {
    this.target.dispose();
    this.quad.material.dispose();
    this.quad.geometry.dispose();
  }
}

function Portrait({ emotion, speech, live, act, tier }: { emotion: NemesisEmotion; speech: SpeechEngine; live: React.RefObject<NemesisLive | null>; act: GestureId; tier: QualityTier }) {
  const { actor } = useNemesisActor(QUALITY_PROFILES[tier].lite);
  const stage = useMemo(() => new InkStage(QUALITY_PROFILES[tier].antialias ? 4 : 0), [tier]);
  useEffect(() => () => stage.dispose(), [stage]);
  useEffect(() => {
    stage.setActor(actor);
    return () => stage.setActor(null);
  }, [actor, stage]);
  useEffect(() => {
    actor?.setEmotion(emotion);
  }, [actor, emotion]);
  useEffect(() => {
    actor?.setGesture(act);
    actor?.setListening(act === "hands-behind" || act === "tilt");
  }, [actor, act]);
  useFrame((s, dt) => stage.frame(s.gl, s.camera as THREE.PerspectiveCamera, dt, s.size.width, s.size.height, s.viewport.dpr, s.pointer, speech, live.current));
  return <primitive object={stage.quad} />;
}

export default function InkPortrait({ emotion, speech, live, act, tier }: { emotion: NemesisEmotion; speech: SpeechEngine; live: React.RefObject<NemesisLive | null>; act: GestureId; tier: QualityTier }) {
  // the resolution lives in React state: the canvas re-applies its dpr prop whenever its parent renders
  const [dpr, setDpr] = useState(() => openingDpr(tier));
  return (
    <Canvas dpr={dpr} camera={{ fov: 24, near: 0.05, far: 10, position: [0, 1.5, 1.4] }} gl={{ alpha: true, antialias: false, powerPreference: "high-performance" }}>
      <AdaptiveResolution onDpr={setDpr} tier={tier} />
      <Portrait emotion={emotion} speech={speech} live={live} act={act} tier={tier} />
    </Canvas>
  );
}
