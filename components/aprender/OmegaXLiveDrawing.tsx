"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { HEAVY, bake } from "@/lib/ai/drawing/bake";
import { DrawingClock, type Act } from "@/lib/ai/drawing/clock";
import { boxOf, clamp, ellipse, lerp, pathPoints, smooth, tween, within, type Box } from "@/lib/ai/drawing/kit";
import { liveMeta, liveScene, liveTime, type LiveKey, type LiveRequest } from "@/lib/ai/drawing/library";
import { phaseSteps } from "@/lib/ai/omegax-phase";
import { cameraFor, objectsOf, schedule, type DrawScene, type DrawStroke } from "@/lib/ai/drawing/scene";

/**
 * The tutor's hand on the board. A drawing is laid down once as SVG objects that keep their identity for the whole class; this
 * component only moves TIME over them: the strokes of the layer being explained are drawn along their length, a cell that divides
 * is recomputed frame by frame, the camera travels to a part and back, a ring marks what is being named. One clock drives it all,
 * so freezing (the student talks) and going on from the same stroke is stopping and starting that clock.
 */
type Props = {
  uid: string; art: LiveKey; request: LiveRequest;
  /** Where it goes in the parent drawing, in its pixels. */
  x: number; y: number; scale: number;
  /** The part of the scene that is framed when nothing is enlarged. */
  view?: Box;
  /** Layers that are on the board; `ghost`: the others are hinted instead of absent. */
  layers: number; ghost?: boolean;
  pointed?: string; zoom?: string; still?: boolean; paused?: boolean; compare?: boolean;
  /** How long the hand should take, in ms (the sentence that goes with it). */
  pace?: number;
  /** It was already on the board (another page, a class that was reopened): shown finished, not drawn again. */
  settled?: boolean;
  /** Bumped to see it being built again, from a layer. */
  replay?: { from: number; at: number };
  /** Layers whose strokes are finished, and whether something is still changing: labels wait for their structure. */
  onInk?: (layers: number, changing: boolean, moment: number) => void;
  /** The student touched a part (the switch of the circuit). */
  onTouch?: (part: string) => void;
};
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const RING = "#d63f31";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const flowClass = (s: DrawStroke) => (s.flow ? ` class="omx-live-flow-${s.flow}"` : "");

function strokeMarkup(s: DrawStroke, pre: string): string {
  const clip = s.clip ? ` clip-path="url(#${pre}${s.clip})"` : "", opacity = s.o === undefined ? "" : ` opacity="${s.o}"`;
  if (s.k === "text") { const [x, y] = pathPoints(s.d)[0]; return `<text x="${x}" y="${y}" dy="0.35em" text-anchor="middle" font-size="${s.size}" font-weight="700" fill="${s.c}" class="omx-sci-symbol">${esc(s.text ?? "")}</text>`; }
  if (s.k === "plate") { const id = pre + "m" + (s.text ? "seq-" + s.text : s.src!.replace(/\W+/g, "")), [x, y, w, h] = s.box!, at = `x="${x}" y="${y}" width="${w}" height="${h}"`; return `<g data-plate-of="${id}"${opacity}><mask id="${id}" maskUnits="userSpaceOnUse" ${at}><path d="${s.d}" fill="none" stroke="#777" stroke-width="${s.w! * 1.12}" stroke-linejoin="round" stroke-linecap="round"/><path d="${s.d}" fill="none" stroke="#fff" stroke-width="${s.w}" stroke-linejoin="round" stroke-linecap="round"/></mask><image href="${s.src}" ${at} preserveAspectRatio="none"/></g>`; }
  if (s.k === "fill") return `<path d="${s.d}" fill="${s.g ? `url(#${pre}${s.g})` : s.c}"${flowClass(s)}${opacity}${clip}/>`;
  return `<path d="${s.d}" fill="none" stroke="${s.c}" stroke-width="${s.w ?? 2}" stroke-linecap="round" stroke-linejoin="round"${s.dash ? ` stroke-dasharray="${s.dash}"` : ""}${flowClass(s)}${opacity}${clip}/>`;
}
function defsMarkup(scene: DrawScene, pre: string, only?: Set<string>): string {
  const grads = scene.gradients.map((g) => { const a = g.at!, stops = g.stops.map(([o, c, q]) => `<stop offset="${o}" stop-color="${c}"${q === undefined ? "" : ` stop-opacity="${q}"`}/>`).join(""); return g.kind === "radial" ? `<radialGradient id="${pre}${g.id}" cx="${a[0]}" cy="${a[1]}" r="${a[2]}">${stops}</radialGradient>` : `<linearGradient id="${pre}${g.id}" x1="${a[0]}" y1="${a[1]}" x2="${a[2]}" y2="${a[3]}">${stops}</linearGradient>`; }).join("");
  const clips = Object.entries(scene.clips).filter(([id]) => !only || only.has(id)).map(([id, d]) => `<clipPath id="${pre}${id}"><path d="${d}"/></clipPath>`).join("");
  return `<defs>${grads}${clips}</defs>`;
}
export function liveMarkup(scene: DrawScene, pre: string, layers = Infinity, ghost = false): string {
  return defsMarkup(scene, pre) + scene.objects.map((o) => `<g data-object="${o.id}" data-part="${o.part}" data-layer="${o.layer}"${o.layer < layers ? "" : ` style="opacity:${ghost ? 0.13 : 0}"`}>${o.strokes.map((s) => strokeMarkup(s, pre)).join("")}</g>`).join("");
}
/** Does the scene keep exactly the same strokes (only moved)? Then it can change in place. */
const sameBones = (a: DrawScene, b: DrawScene) => a.objects.length === b.objects.length && a.objects.every((o, i) => o.id === b.objects[i].id && o.strokes.length === b.objects[i].strokes.length);

export function OmegaXLiveDrawing({ uid, art, request, x, y, scale, view, layers, ghost, pointed, zoom, still, paused, compare, pace, settled, replay, onInk, onTouch }: Props) {
  const host = useRef<SVGSVGElement>(null), body = useRef<SVGGElement>(null), marks = useRef<SVGGElement>(null);
  const scene = useMemo(() => liveScene(art, request), [art, request]), meta = liveMeta(art, request), time = liveTime(art), at = time?.at(request) ?? 0;
  // The markup is written once per drawing; only a drawing with other objects (the tutor added strokes) writes it again.
  const shape = useMemo(() => art + ":" + (request.variant ?? "") + ":" + (request.ops?.length ? JSON.stringify(request.ops) : ""), [art, request.variant, request.ops]);
  const pre = "omx-" + uid.replace(/[^\w-]/g, "") + "-" + art + "-";
  const html = useMemo(() => ({ __html: liveMarkup(scene, pre, layers, ghost) }), [shape, pre]); // eslint-disable-line react-hooks/exhaustive-deps -- layers and time move imperatively afterwards
  const frame: Box = useMemo(() => view ?? [0, 0, meta.w, meta.h], [view, meta.w, meta.h]);
  const state = useRef({ waiting: false, clock: new DrawingClock(), nodes: [] as Array<{ g: SVGGElement; strokes: SVGElement[] }>, scene, inked: settled || still ? layers : 0, now: at, shape: "", raf: 0, last: 0, camera: frame, goal: frame, replayed: settled ? replay?.at ?? 0 : 0, known: new Set<string>(), moved: [] as Array<{ i: number; from: string[] }>, plates: null as null | { stop: () => void; show: (on: boolean) => void; key: string; placed: boolean }, close: null as null | { stop: () => void }, extras: [] as Array<() => void>, plated: new Set<number>(), left: new Map<number, number>(), baking: false });
  const live = useRef({ paused, onInk, request, time, layers, still, frame });
  useBrowserLayoutEffect(() => { live.current = { paused, onInk, request, time, layers, still, frame }; });

  // How much is really on the board: nothing is ringed, dimmed or approached before the hand has drawn it.
  const [inked, setInked] = useState(settled || still ? 99 : 0);
  // ── drawing with time ──
  const engine = useRef<{ flatten: () => void; lift: () => void; wake: () => void; finish: () => void; paint: (next: DrawScene) => void; hide: (from: number) => void; draw: (from: number, to: number, ms: number, id: string, only?: Set<string>) => void } | null>(null);
  useBrowserLayoutEffect(() => {
    const s = state.current, node = (i: number, k: number) => s.nodes[i]?.strokes[k];
    const settle = (el: SVGElement, st: DrawStroke) => { if (st.k === "plate") { el.style.visibility = ""; el.querySelector("image")?.removeAttribute("mask"); return; } if (st.k === "fill" || st.k === "text") el.setAttribute("opacity", String(st.o ?? 1)); else { el.style.strokeDashoffset = ""; el.style.strokeDasharray = ""; el.style.animationPlayState = ""; el.style.visibility = ""; } };
    const veil = (el: SVGElement, st: DrawStroke) => { if (st.k === "plate") { el.style.visibility = "hidden"; el.querySelector("image")?.setAttribute("mask", `url(#${el.dataset.plateOf})`); el.querySelectorAll<SVGPathElement>("mask path").forEach((m) => { m.style.strokeDasharray = "0 99999"; }); return; } if (st.k === "fill" || st.k === "text") el.setAttribute("opacity", "0"); else { el.style.visibility = "hidden"; } };
    const paint = (next: DrawScene) => {
      next.objects.forEach((o, i) => o.strokes.forEach((st, k) => { const old = s.scene.objects[i]?.strokes[k], el = node(i, k); if (!el || st.k === "text") return; if (st.k === "plate") { if (old?.src !== st.src) el.querySelector("image")?.setAttribute("href", st.src!); if (old?.o !== st.o) { if (st.o === undefined) el.removeAttribute("opacity"); else el.setAttribute("opacity", String(st.o)); } return; } if (!old || old.d !== st.d) el.setAttribute("d", st.d); if (old?.o !== st.o) { if (st.o === undefined) el.removeAttribute("opacity"); else el.setAttribute("opacity", String(st.o)); } if (st.k !== "fill" && old?.w !== st.w) el.setAttribute("stroke-width", String(st.w)); if (st.k !== "fill" && old?.c !== st.c) el.setAttribute("stroke", st.c); }));
      for (const [id, d] of Object.entries(next.clips)) if (s.scene.clips[id] !== d) host.current?.querySelector(`#${CSS.escape(pre + id)} path`)?.setAttribute("d", d);
      s.scene = next; if (live.current.time) host.current?.setAttribute("data-moment", String(Math.round(s.now * 1000) / 1000));
    };
    // ── flattening: only for the scenes that are too heavy to repaint, and only what is finished ──
    const heavy = () => !live.current.time && s.scene.objects.reduce((n, o) => n + o.strokes.length, 0) > HEAVY;
    const paper = (view: Box, opt: Parameters<typeof bake>[7], only?: (i: number) => boolean) => { const px = (host.current?.getBoundingClientRect().width ?? 0) * Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)), limit = Math.min(s.inked, live.current.layers); return bake(s.scene, s.nodes, only ?? ((i) => s.scene.objects[i].layer < limit), view, px, (st) => strokeMarkup(st, pre), (only) => defsMarkup(s.scene, pre, only), opt); };
    const away = () => { s.close?.stop(); s.close = null; s.plates?.show(true); };
    const loose = () => { for (const f of s.extras.splice(0)) f(); s.plated.clear(); s.baking = false; };
    const lift = () => { s.close?.stop(); s.close = null; s.plates?.stop(); s.plates = null; loose(); };
    /** While the hand is still drawing: each object that is finished is flattened on its own, without touching what already is. */
    const settleDown = () => {
      if (s.baking || !heavy()) return; const limit = s.plates?.placed ? Number(s.plates.key.split(",")[0]) : 0, fresh = s.scene.objects.map((o, i) => (o.layer >= limit && !s.plated.has(i) && (o.layer < s.inked || s.left.get(i) === 0) ? i : -1)).filter((i) => i >= 0);
      if (fresh.reduce((n, i) => n + s.scene.objects[i].strokes.length, 0) < 260) return;
      const now = new Set(fresh); s.baking = true; const done = () => { s.baking = false; for (const i of fresh) s.plated.add(i); }; s.extras.push(paper(live.current.frame, { placed: done }, (i) => now.has(i)));
    };
    const flatten = () => {
      if (!heavy() || !host.current || !s.inked || /^(suma|mueve|repite|nace|capa)/.test(s.clock.current?.id ?? "")) return;
      const wide = Math.round(host.current.getBoundingClientRect().width), key = [Math.min(s.inked, live.current.layers), wide].join(), old = s.plates; if (wide < 40 || old?.key === key) return;
      away(); const next = { key, placed: false, stop: () => undefined as void, show: (on: boolean) => host.current?.querySelectorAll<SVGImageElement>("image[data-plate]").forEach((im) => { im.style.visibility = on ? "" : "hidden"; }) }; s.plates = next;
      const stop = paper(live.current.frame, { before: () => { old?.stop(); loose(); }, placed: () => { next.placed = true; arrive(); } }); next.stop = () => { stop(); if (!next.placed) old?.stop(); };
    };
    /** The camera has stopped close to something: that part is flattened again at its new size. */
    const arrive = () => { const v = s.goal, f = live.current.frame; if (!s.plates?.placed || s.close || v === f || v[2] > f[2] * 0.92) return; const close = { stop: () => undefined as void }; s.close = close; close.stop = paper(v, { cover: false, before: () => s.plates?.show(false) }); };
    const lengths = new WeakMap<SVGElement, number>();
    const step = (stamp: number) => {
      s.raf = 0; const dt = s.last ? Math.min(64, stamp - s.last) : 16; s.last = stamp;
      // The camera obeys the student even while the drawing is frozen.
      const near = s.camera.every((v, i) => Math.abs(v - s.goal[i]) < 0.4);
      if (!near && s.close) away();
      s.camera = near ? s.goal : (s.camera.map((v, i) => lerp(v, s.goal[i], 1 - Math.exp(-dt / 190))) as Box);
      host.current?.setAttribute("viewBox", s.camera.map((v) => Math.round(v * 10) / 10).join(" "));
      if (!live.current.paused && !s.waiting) for (const tick of s.clock.advance(dt)) {
        const act = tick.act;
        if (act.kind === "draw") {
          if (tick.started) live.current.onInk?.(s.inked, true, s.now);
          for (const { beat, p } of tick.beats) {
            const b = act.beats[beat], st = s.scene.objects[b.object]?.strokes[b.stroke], el = node(b.object, b.stroke); if (!st || !el) continue;
            if (p >= 1) { settle(el, st); s.left.set(b.object, (s.left.get(b.object) ?? 1) - 1); continue; }
            if (st.k === "fill" || st.k === "text") { el.setAttribute("opacity", String((st.o ?? 1) * p)); continue; }
            if (st.k === "plate") { el.style.visibility = ""; const tips = el.querySelectorAll<SVGPathElement>("mask path"); let long = lengths.get(el); if (long === undefined) { long = tips[0]?.getTotalLength() ?? 1; lengths.set(el, long); } tips.forEach((m, n) => { m.style.strokeDasharray = `${long! * Math.min(1, p * (n ? 1 : 1.03))} 99999`; }); continue; }
            let len = lengths.get(el); if (len === undefined) { len = Math.max(1, (el as unknown as SVGPathElement).getTotalLength?.() ?? 1); lengths.set(el, len); }
            const ease = p * (2 - p); el.style.visibility = ""; el.style.animationPlayState = "paused"; el.style.strokeDasharray = `${len} ${len}`; el.style.strokeDashoffset = String(len * (1 - ease));
          }
          if (tick.ended) { const upTo = Number(act.id.split(":")[1]); s.inked = Math.max(s.inked, upTo); setInked(s.inked); live.current.onInk?.(s.inked, !s.clock.idle, s.now); if (s.clock.idle) flatten(); }
          if (tick.beats.some((q) => q.p >= 1)) settleDown();
        } else if (act.id.startsWith("mueve")) {
          // An object the tutor moved, turned or resized: the same object travels to its new place.
          const eased = tick.p * tick.p * (3 - 2 * tick.p);
          for (const m of s.moved) s.scene.objects[m.i]?.strokes.forEach((st, k) => { const el = node(m.i, k), d = tween(m.from[k], st.d, eased); if (el && st.k !== "text") el.setAttribute("d", d); });
          if (tick.ended) s.moved = [];
        } else if (live.current.time) {
          if (tick.started) live.current.onInk?.(s.inked, true, s.now);
          const k = tick.p, eased = k * k * (3 - 2 * k), t = lerp(act.from, act.to, eased); s.now = t; paint(live.current.time.scene(t, live.current.request));
          if (tick.ended) { s.now = act.to; paint(live.current.time.scene(act.to, live.current.request)); live.current.onInk?.(s.inked, !s.clock.idle, s.now); }
        }
      }
      if (near) arrive();
      if (!near || (!s.clock.idle && !live.current.paused)) s.raf = requestAnimationFrame(step); else s.last = 0;
    };
    const wake = () => { if (!s.raf) s.raf = requestAnimationFrame(step); };
    const finish = () => { s.clock.cancel(); s.scene.objects.forEach((o, i) => o.strokes.forEach((st, k) => { const el = node(i, k); if (el) settle(el, st); })); };
    const hide = (from: number) => { lift(); s.inked = from; setInked(from); s.scene.objects.forEach((o, i) => { if (o.layer >= from) o.strokes.forEach((st, k) => { const el = node(i, k); if (el) veil(el, st); }); }); };
    const draw = (from: number, to: number, ms: number, id: string, only?: Set<string>) => {
      // Layer after layer, each with a share of the time that matches its ink, so a label can enter when its layer is done.
      const rows = Array.from({ length: to - from }, (_, q) => s.scene.objects.map((o, i) => (o.layer === from + q && (!only || only.has(o.id)) ? i : -1)).filter((i) => i >= 0)), cost = rows.map((r) => 3 + Math.sqrt(r.reduce((n, i) => n + (s.scene.objects[i].weight ?? s.scene.objects[i].strokes.length * 5), 0))), sum = cost.reduce((a, b) => a + b, 0) || 1;
      rows.forEach((row, q) => { const total = Math.max(500, ms * cost[q] / sum); for (const i of row) { s.left.set(i, s.scene.objects[i].strokes.length); s.nodes[i].g.style.opacity = ""; s.scene.objects[i].strokes.forEach((st, k) => { const el = node(i, k); if (el) veil(el, st); }); } s.clock.enqueue({ kind: "draw", id: `${id}:${from + q + 1}`, beats: schedule(s.scene, row, total), total } satisfies Act); });
      wake();
    };
    engine.current = { flatten, lift, wake, finish, paint, hide, draw };
    return () => { if (s.raf) cancelAnimationFrame(s.raf); s.raf = 0; s.last = 0; };
  }, [pre]);

  // Nodes of this markup. A drawing the tutor keeps adding to is written again, but what was already there appears finished.
  useBrowserLayoutEffect(() => {
    const s = state.current, root = body.current; if (!root) return;
    const groups = Array.from(root.querySelectorAll<SVGGElement>(":scope > g[data-object]")); s.nodes = groups.map((g) => ({ g, strokes: Array.from(g.children) as SVGElement[] }));
    // Mounted again with the same drawing (React may do it): it goes on where it was.
    if (s.shape === shape) { engine.current?.wake(); engine.current?.flatten(); return; }
    engine.current?.lift();
    const first = s.shape === "", before = s.known, old = new Map(s.scene.objects.map((o) => [o.id, o])); s.known = new Set(scene.objects.map((o) => o.id));
    s.clock.cancel(); s.scene = scene; s.shape = shape; if (time) s.now = at;
    if (still || (first && settled)) { s.inked = layers; setInked(layers); onInk?.(layers, false, s.now); return; }
    if (first) { engine.current?.draw(0, layers, pace ?? (art === "mitosis" ? 3_400 : clamp(1_800 + layers * 850, 2_400, 9_000)), "nace"); return; }
    const fresh = new Set(scene.objects.filter((o) => !before.has(o.id)).map((o) => o.id));
    s.moved = scene.objects.flatMap((o, i) => { const was = old.get(o.id); return was && was.strokes.length === o.strokes.length && was.strokes.some((st, k) => st.d !== o.strokes[k].d) ? [{ i, from: was.strokes.map((st) => st.d) }] : []; });
    if (s.moved.length) { for (const m of s.moved) m.from.forEach((d, k) => { const el = s.nodes[m.i]?.strokes[k]; if (el && scene.objects[m.i].strokes[k].k !== "text") el.setAttribute("d", d); }); s.clock.enqueue({ kind: "change", id: "mueve" + Date.now(), from: 0, to: 1, total: 1_100 }); engine.current?.wake(); if (!fresh.size) { s.inked = layers; setInked(layers); } }
    if (fresh.size) engine.current?.draw(0, layers, pace ?? clamp(700 + fresh.size * 420, 1_000, 6_000), "suma" + Date.now(), fresh); else if (!s.moved.length) { s.inked = layers; setInked(layers); onInk?.(layers, false, s.now); }
  }, [shape]);  

  // A painted picture has to be here before the brush starts: the class waits for the first one (at most four seconds) and the rest come behind.
  useEffect(() => {
    const files = scene.frames ?? scene.objects.flatMap((o) => o.strokes.flatMap((st) => (st.src ? [st.src] : []))), s = state.current; if (!files.length || still) return; let gone = false;
    const get = (src: string) => { const im = new Image(); im.src = src; return im.decode().catch(() => undefined); }; s.waiting = true; const go = () => { if (gone || !s.waiting) return; s.waiting = false; engine.current?.wake(); };
    const late = window.setTimeout(go, 4_000); const now = scene.frames ? scene.objects[0].strokes[0].src! : files[0]; void get(now).then(async () => { go(); for (const f of files.slice(1)) await get(f); }); return () => { gone = true; s.waiting = false; window.clearTimeout(late); };
  }, [shape, still]); // eslint-disable-line react-hooks/exhaustive-deps -- once per drawing, not per moment

  // The next layers of the build, each drawn when its explanation arrives.
  const shown = useRef(layers), born = useRef(shape);
  useBrowserLayoutEffect(() => {
    const s = state.current, had = shown.current; shown.current = layers;
    if (born.current !== shape) { born.current = shape; return; }
    if (had === layers) return;
    if (layers > had && !still) engine.current?.draw(had, layers, pace ?? clamp(900 + (layers - had) * 900, 1_200, 6_000), "capa" + Date.now());
    else { s.nodes.forEach(({ g }) => { g.style.opacity = Number(g.dataset.layer) < layers ? "" : ghost ? "0.13" : "0"; }); s.inked = layers; setInked(layers); onInk?.(layers, false, s.now); }
  }, [layers, shape]);  

  // The same drawing at another moment of its own time: it changes, it is not replaced.
  useBrowserLayoutEffect(() => {
    const s = state.current; if (!time || !s.nodes.length || s.scene === scene) return;
    if (!sameBones(s.scene, scene)) return;
    const from = s.clock.current?.kind === "change" ? s.now : s.now; if (Math.abs(from - at) < 0.001) { engine.current?.paint(scene); return; }
    if (still) { s.now = at; engine.current?.paint(scene); onInk?.(layers, false, at); return; }
    const pending = s.clock.cancel(); if (pending.some((a) => a.kind === "draw")) { engine.current?.finish(); s.inked = live.current.layers; setInked(s.inked); }
    // A cell goes through every phase between the two; anything else changes in one movement.
    const stamp = Date.now(), acts = art === "mitosis" ? phaseSteps(from, at, time.ms) : [{ from, to: at, total: clamp(time.ms * Math.max(0.6, Math.abs(at - from)), 700, 9_000) }];
    acts.forEach((a, i) => s.clock.enqueue({ kind: "change", id: `cambia:${from}>${at}:${stamp}:${i}`, ...a })); engine.current?.wake();
  }, [at, scene]);  

  // "Show me again how it is formed".
  useEffect(() => {
    const s = state.current; if (!replay || replay.at === s.replayed || still) return; s.replayed = replay.at;
    s.clock.cancel(); engine.current?.finish(); s.goal = frame;
    if (time && art === "mitosis") { s.now = 0; phaseSteps(0, at, 2_100, 600).forEach((a, i) => s.clock.enqueue({ kind: "change", id: `repite:${replay.at}:${i}`, ...a })); onInk?.(s.inked, true, 0); engine.current?.paint(time.scene(0, request)); }
    else { onInk?.(replay.from, true, s.now); engine.current?.hide(replay.from); engine.current?.flatten(); engine.current?.draw(replay.from, layers, clamp((layers - replay.from) * 1_700, 2_500, 12_000), "repite" + replay.at); }
    engine.current?.wake();
  }, [replay]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (!paused) engine.current?.wake(); }, [paused]);
  // A size that changed, layers that were taken away, a drawing that arrived finished: flattened again (or for the first time).
  const depth = useRef(layers);
  useEffect(() => { if (layers < depth.current) engine.current?.lift(); depth.current = layers; const t = window.setTimeout(() => engine.current?.flatten(), 180); return () => window.clearTimeout(t); }, [scale, layers, shape, frame]);
  useEffect(() => () => engine.current?.lift(), []);

  // ── attention: camera, dimming and the ring ──
  useEffect(() => { const s = state.current; const ready = !zoom || objectsOf(scene, zoom).some((o) => o.layer < inked); s.goal = cameraFor(scene, ready ? zoom : undefined, 1.7, frame); if (still) { s.camera = s.goal; host.current?.setAttribute("viewBox", s.goal.join(" ")); } else engine.current?.wake(); }, [zoom, scene, still, inked, frame]);
  useEffect(() => {
    const s = state.current, hit = (pointed ? objectsOf(scene, pointed) : []).filter((o) => o.layer < inked && (!o.strokes.length || o.strokes.some((st) => (st.o ?? 1) > 0.02))), ids = new Set(hit.map((o) => o.id)), up = new Map(scene.objects.map((o) => [o.id, o]));
    const holds = new Set<string>(); for (const o of hit) { const b = boxOf(o.hull), mid = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2] as const; for (const q of scene.objects) { if (q === o) break; const c = boxOf(q.hull); if (c[2] - c[0] > (b[2] - b[0]) * 1.6 && within(mid, q.hull)) holds.add(q.id); } }
    // What contains it stays as it is: only its neighbours step back.
    const lit = (id: string) => { if (holds.has(id)) return true; for (let o = up.get(id), n = 0; o && n < 8; o = o.inside ? up.get(o.inside) : undefined, n += 1) if (ids.has(o.id)) return true; return false; };
    // A picture with depth is never faded: what is behind would show through. The ring and the name are enough there.
    const soft = scene.family === "historica" || scene.painted ? "" : compare || scene.family === "fisica" ? "0.62" : "0.45";
    s.nodes.forEach(({ g }) => { const own = g.dataset.object ?? "", here = Number(g.dataset.layer) < layers; g.style.transition = "opacity 380ms ease"; g.style.opacity = !here ? (ghost ? "0.13" : "0") : !hit.length || lit(own) ? "" : soft; });
    if (!marks.current) return; marks.current.innerHTML = "";
    if (!hit.length || still) return;
    // One ring, round the copy the label names; a structure as big as the drawing itself (a membrane, a wall) is gone over along its own edge.
    const anchor = meta.labels.find((l) => l.part === pointed)?.anchor, pts = (o: (typeof hit)[number]) => { const b = o.hull; return [Math.min(...b.map((p) => p[0])), Math.min(...b.map((p) => p[1])), Math.max(...b.map((p) => p[0])), Math.max(...b.map((p) => p[1]))] as Box; };
    const boxes = hit.map(pts), box = (anchor && boxes.find((b) => anchor[0] >= b[0] && anchor[0] <= b[2] && anchor[1] >= b[1] && anchor[1] <= b[3])) ?? boxes[0]; if (!box) return;
    const wide = (box[2] - box[0]) * (box[3] - box[1]) > meta.w * meta.h * (scene.family === "historica" ? 0.2 : 0.34); if (wide && scene.family === "historica") return;
    const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2, rx = (box[2] - box[0]) / 2 * 1.16 + 12, ry = (box[3] - box[1]) / 2 * 1.16 + 12, turn = ellipse(cx, cy, rx, ry, -3, 22, -100, 285).map(([px, py], i) => [px + Math.sin(i) * 2.4 + i * 0.25, py + Math.cos(i * 1.7) * 2.2] as const);
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path"); const edge = hit[boxes.indexOf(box)]?.hull ?? hit[0].hull; path.setAttribute("d", wide ? smooth(edge.filter((_, i) => i % Math.max(1, Math.floor(edge.length / 48)) === 0), true) : smooth(turn, false)); path.setAttribute("pathLength", "1"); path.setAttribute("class", "omx-live-ring"); path.setAttribute("stroke", RING); path.setAttribute("stroke-width", String(clamp(3.4 / scale, 3, 9) * Math.min(1, s.goal[2] / frame[2]))); marks.current.appendChild(path);
  }, [pointed, zoom, scene, layers, ghost, compare, still, scale, inked]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <svg ref={host} x={x} y={y} width={frame[2] * scale} height={frame[3] * scale} viewBox={frame.join(" ")} overflow="hidden" className="omx-live" data-art={art} data-live-paused={paused ? "true" : undefined}
      onClick={onTouch ? (event) => { const part = (event.target as Element).closest?.("[data-part]")?.getAttribute("data-part"); if (part) onTouch(part); } : undefined}>
      <g ref={body} dangerouslySetInnerHTML={html} />
      <g ref={marks} />
    </svg>
  );
}
