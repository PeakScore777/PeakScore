"use client";

/** /dev/nemesis/actor — Nemesis alone, driven from the console (window.__nemesis). */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { NemesisActor, loadNemesis } from "@/lib/nemesis/three/actor";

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
      Object.assign(window, { __nemesis: { actor, scene, camera, renderer, step, THREE } });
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
