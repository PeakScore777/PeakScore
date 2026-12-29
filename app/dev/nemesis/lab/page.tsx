"use client";

/**
 * /dev/nemesis/lab?at=<beat|lobby|debate>&tier=low — the experience with its
 * instruments on. Frame figures come from the clock between frames; "GPU" only
 * appears when the browser offers a real timer (EXT_disjoint_timer_query_webgl2).
 * Texture memory is an estimate from their sizes: no browser reports the VRAM.
 */
import { addAfterEffect, addEffect } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import type * as THREE from "three";
import PlayBench from "../play/page";

type Row = [string, string];
type Room = { gl?: THREE.WebGLRenderer; board?: { uploaded: number; prepMs: number } };
type Engine = { current: { dr: { scale: number; economy: boolean; changes: number }; base: number } | null };

export default function PerformanceLab() {
  const [rows, setRows] = useState<Row[]>([]);
  const log = useRef<string[]>([]);
  useEffect(() => {
    const w = window as unknown as { __room?: { current: { debug: () => Room } | null }; __resolution?: Engine };
    const opened = performance.now();
    let readyAt = 0;
    const dt: number[] = [];
    let last = 0;
    let js = 0;
    let begin = 0;
    let gpu: number | null = null;
    let timer: { ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }; q: WebGLQuery | null; waiting: boolean } | null = null;
    let known: THREE.WebGLRenderer | undefined;
    const errors: string[] = [];
    const lost = () => errors.push(`contexto perdido a los ${Math.round((performance.now() - opened) / 1000)} s`);
    const start = addEffect(() => {
      begin = performance.now();
      const gl = w.__room?.current?.debug().gl;
      if (gl && gl !== known) {
        known = gl;
        gl.info.autoReset = false; // several passes per frame: count them all
        gl.domElement.addEventListener("webglcontextlost", lost);
        const ext = gl.getContext().getExtension("EXT_disjoint_timer_query_webgl2") as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
        timer = ext ? { ext, q: null, waiting: false } : null;
      }
      gl?.info.reset();
      if (gl && timer && !timer.waiting) {
        const c = gl.getContext() as WebGL2RenderingContext;
        timer.q = c.createQuery();
        if (timer.q) c.beginQuery(timer.ext.TIME_ELAPSED_EXT, timer.q);
      }
    });
    const end = addAfterEffect((now) => {
      js = js * 0.9 + (performance.now() - begin) * 0.1;
      if (last) dt.push(now - last);
      last = now;
      if (dt.length > 600) dt.shift();
      if (known && timer?.q) {
        const c = known.getContext() as WebGL2RenderingContext;
        if (!timer.waiting) {
          c.endQuery(timer.ext.TIME_ELAPSED_EXT);
          timer.waiting = true;
        } else if (c.getQueryParameter(timer.q, c.QUERY_RESULT_AVAILABLE)) {
          if (!c.getParameter(timer.ext.GPU_DISJOINT_EXT)) gpu = (c.getQueryParameter(timer.q, c.QUERY_RESULT) as number) / 1e6;
          c.deleteQuery(timer.q);
          timer.q = null;
          timer.waiting = false;
        }
      }
    });
    const id = window.setInterval(() => {
      if (!readyAt && document.querySelector('main[data-ready="true"]')) readyAt = performance.now();
      const sorted = [...dt].sort((a, b) => a - b);
      const mean = dt.reduce((a, b) => a + b, 0) / (dt.length || 1);
      const p99 = sorted[Math.floor(sorted.length * 0.99)] ?? 0;
      const worst = sorted.slice(Math.floor(sorted.length * 0.99));
      const low = worst.reduce((a, b) => a + b, 0) / (worst.length || 1);
      const info = known?.info;
      const room = w.__room?.current?.debug();
      const e = w.__resolution?.current;
      let bytes = 0;
      const seen = new Set<string>();
      const count = (o: THREE.Object3D) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (!m) return;
        const values = [...Object.values(m), ...Object.values((m as THREE.ShaderMaterial).uniforms ?? {}).map((u) => (u as { value: unknown }).value)];
        for (const v of values) {
          const t = v as THREE.Texture | null;
          const image = t?.isTexture ? (t.image as { width?: number; height?: number } | null) : null;
          if (!t || !image?.width || seen.has(t.uuid)) continue;
          seen.add(t.uuid);
          bytes += image.width * (image.height ?? 1) * 4 * (t.generateMipmaps ? 1.33 : 1);
        }
      };
      (room as { scene?: THREE.Scene } | undefined)?.scene?.traverse(count);
      const heap = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize;
      const next: Row[] = [
        ["FPS (media)", dt.length ? (1000 / mean).toFixed(1) : "–"],
        ["Fotograma (media)", `${mean.toFixed(1)} ms`],
        ["Fotograma p99", `${p99.toFixed(1)} ms`],
        ["1 % más lento", dt.length >= 100 ? `${(1000 / low).toFixed(1)} FPS` : `faltan ${100 - dt.length} fotogramas`],
        ["JavaScript por fotograma", `${js.toFixed(1)} ms`],
        ["GPU", gpu === null ? "este navegador no la mide" : `${gpu.toFixed(1)} ms`],
        ["Llamadas de dibujo", String(info?.render.calls ?? "–")],
        ["Triángulos", (info?.render.triangles ?? 0).toLocaleString("es-CO")],
        ["Texturas / geometrías", `${info?.memory.textures ?? "–"} / ${info?.memory.geometries ?? "–"}`],
        ["Memoria de texturas (estimada)", bytes ? `${(bytes / 1e6).toFixed(0)} MB` : "–"],
        ["Memoria de JavaScript", heap ? `${(heap / 1e6).toFixed(0)} MB` : "este navegador no la da"],
        ["Tiempo de carga", readyAt ? `${((readyAt - opened) / 1000).toFixed(1)} s` : "cargando"],
        ["Tablero: último trazo", room?.board ? `${room.board.prepMs.toFixed(1)} ms, ${room.board.uploaded.toFixed(0)} MB enviados` : "–"],
        ["Resolución", e ? `${(e.base * e.dr.scale).toFixed(2)} (${Math.round(e.dr.scale * 100)} %)${e.dr.economy ? ", sin brillo" : ""}` : "–"],
        ["Cambios de calidad", String(e?.dr.changes ?? 0)],
        ["Errores de WebGL", errors.length ? errors.join("; ") : "ninguno"],
      ];
      log.current = next.map((r) => r.join("\t"));
      setRows(next);
      Object.assign(window, { __lab: Object.fromEntries(next) });
    }, 1000);
    return () => {
      start();
      end();
      window.clearInterval(id);
      known?.domElement.removeEventListener("webglcontextlost", lost);
    };
  }, []);
  return (
    <>
      <PlayBench />
      <aside style={{ position: "fixed", top: 64, left: 12, zIndex: 2147483600, padding: "10px 14px", background: "rgb(4 8 10 / .86)", color: "#e9eef0", font: "13px/1.5 ui-monospace, monospace" }}>
        <table><tbody>{rows.map(([k, v]) => <tr key={k}><th style={{ paddingRight: 18, color: "#9fb0b6", fontWeight: 400, textAlign: "left" }}>{k}</th><td>{v}</td></tr>)}</tbody></table>
        <button type="button" onClick={() => void navigator.clipboard.writeText(log.current.join("\n"))} style={{ marginTop: 8, padding: "6px 12px", border: "1px solid #56646b", background: "none", color: "inherit", cursor: "pointer" }}>Copiar medidas</button>
      </aside>
    </>
  );
}
