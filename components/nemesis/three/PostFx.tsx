"use client";

import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

/** Film finish in the same pass that converts to the screen: tone mapping, vignette, a breath of lens fringe, grain. */
const GRADE = {
  name: "NemesisFinish",
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVignette: { value: 0.55 }, toneMappingExposure: { value: 1 } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: /* glsl */ `
    #include <tonemapping_pars_fragment>
    uniform sampler2D tDiffuse; uniform float uTime, uVignette; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5; float r2 = dot(d, d);
      vec2 off = d * r2 * 0.010;
      vec3 c = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      c = sRGBTransferOETF(vec4(ACESFilmicToneMapping(c), 1.0)).rgb;
      c *= 1.0 - uVignette * smoothstep(0.12, 0.62, r2 * 1.35);
      c += (h(gl_FragCoord.xy) - 0.5) * 0.022;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

class FilmChain {
  private readonly composer: EffectComposer;
  private readonly bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.5, 0.6, 0.6);
  private readonly grade = new ShaderPass(GRADE);
  constructor(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, samples: number) {
    this.composer = new EffectComposer(gl, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples }));
    this.composer.addPass(new RenderPass(scene, camera));
    this.composer.addPass(this.bloom);
    this.grade.material.toneMapped = false; // it does its own
    this.grade.uniforms.toneMappingExposure.value = gl.toneMappingExposure;
    this.composer.addPass(this.grade);
  }
  resize(width: number, height: number, dpr: number) {
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);
    // the glow does not need full resolution
    this.bloom.setSize((width * dpr) / 2, (height * dpr) / 2);
  }
  tune(strength: number, radius: number, threshold: number, vignette: number) {
    this.bloom.strength = strength;
    this.bloom.radius = radius;
    this.bloom.threshold = threshold;
    this.grade.uniforms.uVignette.value = vignette;
  }
  render(time: number, dt: number, economy: boolean) {
    this.bloom.enabled = !economy;
    this.grade.uniforms.uTime.value = time % 10;
    this.composer.render(dt);
  }
  dispose() {
    this.bloom.dispose();
    this.composer.dispose();
  }
}

export function PostFx({ strength = 0.55, radius = 0.6, threshold = 0.62, samples = 4, vignette = 0.55, economyRef }: { economyRef?: React.RefObject<boolean>; strength?: number; radius?: number; threshold?: number; samples?: number; vignette?: number }) {
  const { gl, scene, camera, size } = useThree();
  const dpr = useThree((s) => s.viewport.dpr);
  const fx = useMemo(() => new FilmChain(gl, scene, camera, samples), [gl, scene, camera, samples]);
  useEffect(() => fx.resize(size.width, size.height, dpr), [fx, size, dpr]);
  useEffect(() => fx.tune(strength, radius, threshold, vignette), [fx, strength, radius, threshold, vignette]);
  useEffect(() => () => fx.dispose(), [fx]);
  useFrame((state, dt) => fx.render(state.clock.elapsedTime, dt, economyRef?.current ?? false), 1);
  return null;
}
