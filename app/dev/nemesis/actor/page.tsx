"use client";

/** /dev/nemesis/actor — Nemesis alone, driven from the console (window.__nemesis). */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RecordedVoice, sampleRecorded, type VoiceIndex } from "@/lib/nemesis/recorded";
import { voiceKey } from "@/lib/nemesis/voice-key";
import type { NemesisEmotion } from "@/lib/nemesis/types";
import { NemesisActor, loadNemesis } from "@/lib/nemesis/three/actor";

/**
 * A recorded line ready to be filmed frame by frame: the sound comes out of the
 * same RecordedVoice the campaign uses, rendered offline, and the mouth reads
 * the same timings. Used by scripts/nemesis/film.py.
 */
async function line(text: string, emotion: NemesisEmotion) {
  const index = (await (await fetch("/nemesis/voice/index.json")).json()) as VoiceIndex;
  const track = index[voiceKey(text)];
  const rate = 48000;
  const ctx = new OfflineAudioContext(1, Math.ceil((track[0] / 0.9 + 0.3) * rate), rate);
  const voice = new RecordedVoice(() => ({ ctx: ctx as unknown as AudioContext, node: ctx.destination }));
  while (!voice.ready) await new Promise((r) => setTimeout(r, 30));
  await voice.play(text, 1, emotion, () => true);
  const speed = voice.rate;
  const pcm = (await ctx.startRendering()).getChannelData(0);
  const level = (t: number) => {
    let peak = 0;
    for (let i = Math.floor(t * rate); i < t * rate + 512; i += 1) peak = Math.max(peak, Math.abs(pcm[i] ?? 0));
    return Math.min(1, peak * 2.4);
  };
  return { seconds: track[0] / speed, pcm, mouth: (t: number, out: NemesisActor["visemes"]) => { const l = level(t); sampleRecorded(track, t * speed, l, out); return l; } };
}

/** Neutral opaque clay: the anatomy without any effect to hide behind. */
function clay(scene: THREE.Scene, actor: NemesisActor) {
  const grey = new THREE.MeshStandardMaterial({ color: "#a9a9ab", roughness: 0.62 });
  actor.root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = grey;
  });
  const key = new THREE.DirectionalLight("#ffffff", 2.6);
  key.position.set(-2, 3, 2.4);
  const back = new THREE.DirectionalLight("#cfe0ff", 1.5);
  back.position.set(2.5, 2.2, -2.5);
  scene.add(key, back, new THREE.HemisphereLight("#dfe6ee", "#55585c", 0.9));
}

export default function ActorBench() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let alive = true;
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#04070b");
    const camera = new THREE.PerspectiveCamera(28, el.clientWidth / el.clientHeight, 0.05, 50);
    camera.position.set(0, 1.5, 1.6);
    const floor = new THREE.GridHelper(8, 32, 0x1d3a46, 0x0c1a21);
    scene.add(floor);
    let actor: NemesisActor | null = null;
    void loadNemesis().then((assets) => {
      if (!alive) return;
      actor = new NemesisActor(assets);
      actor.lookAt = camera.position;
      scene.add(actor.root);
      const step = (seconds: number, dt = 1 / 30) => {
        for (let t = 0; t < seconds; t += dt) actor?.update(dt);
        renderer.render(scene, camera);
      };
      step(0.5);
      Object.assign(window, { __nemesis: { actor, scene, camera, renderer, step, line, clay: () => actor && clay(scene, actor), THREE } });
    });
    return () => {
      alive = false;
      actor?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);
  return <div ref={host} style={{ position: "fixed", inset: 0, background: "#04070b", zIndex: 99999 }} />;
}
