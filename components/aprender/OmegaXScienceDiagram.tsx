"use client";

import { isPainted } from "@/lib/ai/drawing/painted";
import { GRAIN, washEdge } from "@/lib/ai/drawing/paper";
import { readPhase, type PhaseState } from "@/lib/ai/omegax-phase";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import {
  LABEL_FONT, TAG_FONT, MARKER_RADIUS, TITLE_FONT, buildScienceScene, compactLegend, placeLabels, shapePxBox,
  type ScienceRequest, type SciPose, type SciRole, type SciScene, type SciShape,
  ART_LEGEND_TWO_COLUMNS_FROM, cycleHeight, MITOSIS_CHANGE, MITOSIS_STAGES, sceneArt,
} from "@/lib/ai/omegax-science-diagrams";
import { artLayerOf, artLayersFor } from "@/lib/ai/omegax-art";
import { OmegaXLiveDrawing } from "@/components/aprender/OmegaXLiveDrawing";
import { OMEGAX_ILLUSTRATION as I, OMEGAX_PALETTE } from "@/lib/ai/omegax-palette";

/**
 * Renders a scientific scene (lib/ai/omegax-science-diagrams.ts) at the width
 * of its container. Everything here is mechanical: the colour of a structure
 * comes from its ROLE and never changes during the class; labels are tied to
 * their structure by a leader line (or by a number and a legend on a narrow
 * column); a pointed part is shown in the attention colour while the rest
 * dims; and parts keep their id as React key, so a later stage only draws what
 * is new and what persists glides to its new pose instead of being redrawn.
 *
 * Motion has one rule: it explains the process. A shape moves only when the
 * engine says where it comes from (a chromosome condenses, a centrosome
 * migrates, chromosomes align, chromatids separate), grows along its length
 * (spindle fibres, the cell plate) or morphs (the membrane that pinches).
 */
const P = OMEGAX_PALETTE;
const STYLE: Record<SciRole, { stroke: string; fill: string; width: number }> = {
  membrane: { stroke: I.cytoplasm.stroke, fill: I.cytoplasm.fill, width: 3.4 },
  cytoplasm: { stroke: I.cytoplasm.stroke, fill: I.cytoplasm.fill, width: 2 },
  nucleus: { stroke: I.nucleus.stroke, fill: I.nucleus.fill, width: 2.6 },
  envelope: { stroke: I.nucleus.stroke, fill: "none", width: 1.6 },
  nucleolus: { stroke: I.nucleolus.stroke, fill: I.nucleolus.fill, width: 2 },
  dna: { stroke: P.concept.stroke, fill: "none", width: 2.6 },
  kinetochore: { stroke: P.ink, fill: P.ink, width: 0 },
  spindle: { stroke: P.explain.stroke, fill: "none", width: 1.7 },
  centrosome: { stroke: P.ink, fill: "none", width: 4.2 },
  plate: { stroke: P.explain.stroke, fill: "none", width: 2.6 },
  wall: { stroke: P.neutral.stroke, fill: "none", width: 5 },
  chromatid: { stroke: P.concept.stroke, fill: P.concept.fill, width: 2.2 },
  centriole: { stroke: P.ink, fill: I.lysosome.fill, width: 1.8 },
  mitochondria: { stroke: I.mitochondria.stroke, fill: I.mitochondria.fill, width: 2 },
  er: { stroke: I.er.stroke, fill: "none", width: 3 },
  golgi: { stroke: I.golgi.stroke, fill: "none", width: 5 },
  lysosome: { stroke: I.lysosome.stroke, fill: I.lysosome.fill, width: 2 },
  vacuole: { stroke: I.vacuole.stroke, fill: I.vacuole.fill, width: 2.6 },
  chloroplast: { stroke: I.chloroplast.stroke, fill: I.chloroplast.fill, width: 2 },
  ribosome: { stroke: I.ribosome, fill: I.ribosome, width: 0 },
  gloss: { stroke: "none", fill: I.gloss, width: 0 },
  base: { stroke: P.explain.stroke, fill: "none", width: 4.6 },
  basepair: { stroke: I.lysosome.stroke, fill: "none", width: 4.6 },
  lipid: { stroke: I.golgi.stroke, fill: I.golgi.fill, width: 2 },
  protein: { stroke: I.er.stroke, fill: I.er.fill, width: 2.4 },
  neuron: { stroke: I.neuron.stroke, fill: I.neuron.fill, width: 3 },
  myelin: { stroke: I.myelin.stroke, fill: I.myelin.fill, width: 2.2 },
};
/** A chromatid is a hollow tube: a wide gold stroke with a light one inside. */
const TUBE = { outer: 8.2, inner: 3.4, core: P.concept.fill };
const MIN_PX = 1.2;
const VOLUME = new Set<SciRole>(["membrane", "cytoplasm", "nucleus", "nucleolus", "mitochondria", "lysosome", "vacuole", "chloroplast", "chromatid", "centriole", "protein", "neuron", "myelin"]);

const css = (pose: SciPose) => `translate(${pose.x}px, ${pose.y}px) rotate(${pose.rot ?? 0}deg) scale(${pose.sx ?? 1}, ${pose.sy ?? 1})`;

/** The crop of the canvas around one part (or one stage of the overview), keeping the canvas proportions. */
export function sceneViewBox(scene: SciScene, zoom?: string): string {
  if (zoom) {
    let boxes = scene.shapes.filter((item) => item.part === zoom || item.part.startsWith(zoom + "-")).map((item) => shapePxBox(scene, item));
    // Many small copies all over the cell (kinetochores): framing them all enlarges nothing, so the two nearest the middle are shown close.
    const tall = boxes.length ? Math.max(...boxes.map((b) => b[3])) - Math.min(...boxes.map((b) => b[1])) : 0;
    if (boxes.length >= 6 && tall > scene.h * 0.45 && boxes.every((b) => b[3] - b[1] < scene.h * 0.08)) {
      const far = (b: readonly number[]) => Math.hypot((b[0] + b[2]) / 2 - scene.w / 2, (b[1] + b[3]) / 2 - scene.h / 2);
      boxes = [...boxes].sort((p, q) => far(p) - far(q)).slice(0, 2).map((b): [number, number, number, number] => [b[0] - scene.h * 0.12, b[1] - scene.h * 0.12, b[2] + scene.h * 0.12, b[3] + scene.h * 0.12]);
    }
    if (boxes.length) {
      const l = Math.min(...boxes.map((b) => b[0])) - 24;
      const t = Math.min(...boxes.map((b) => b[1])) - 24;
      const r = Math.max(...boxes.map((b) => b[2])) + 24;
      const b = Math.max(...boxes.map((box) => box[3])) + 40;
      const w = Math.max(r - l, (b - t) * (scene.w / scene.h));
      const h = w * (scene.h / scene.w);
      return `${(l + r) / 2 - w / 2} ${(t + b) / 2 - h / 2} ${w} ${h}`;
    }
  }
  return `0 0 ${scene.w} ${scene.h}`;
}

/**
 * One change of outline. It is a NEW element for every shape (keyed by the outline) and starts when it is mounted: a reused
 * <animate> had already finished on the page clock and kept painting the outline of an earlier stage over the current one,
 * which is why the animal cytokinesis was seen as an uncut oval.
 */
function Morph({ from, to }: { from: string; to: string }) {
  const node = useRef<SVGAnimateElement>(null);
  useEffect(() => { node.current?.beginElement?.(); }, []);
  return <animate ref={node} attributeName="d" from={from} to={to} begin="indefinite" dur="1.3s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.4 0 0.2 1" />;
}

function Shape({ item, scale, pointed, dim, still }: { item: SciShape; scale: number; pointed: boolean; dim: boolean; still: boolean }) {
  const style = STYLE[item.role];
  const base = item.width ?? style.width;
  const hot = pointed ? P.attention.stroke : style.stroke;
  const bare = base === 0 || style.stroke === "none";
  const common = {
    stroke: bare ? "none" : hot,
    strokeWidth: bare ? 0 : Math.max(pointed ? base + 1 : base, MIN_PX / scale),
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeDasharray: item.flow ? (item.flow === "rev" || item.flow === "electrons" ? "0.1 16" : "12 14") : item.dashed ? "7 6" : undefined,
    fill: item.kind === "line" || item.kind === "text" ? "none" : pointed && style.fill !== "none" ? P.attention.fill : style.fill,
  };
  let body;
  if (item.kind === "text") {
    body = <text x={item.cx} y={item.cy} dy="0.35em" textAnchor="middle" fontSize={item.size} fontWeight={700} fill={pointed ? P.attention.stroke : style.stroke === "none" ? P.ink : style.stroke} className="omx-sci-symbol">{item.text}</text>;
  } else if (item.kind === "ellipse") {
    body = item.role === "kinetochore" || item.role === "ribosome"
      ? <ellipse cx={item.cx} cy={item.cy} rx={item.rx} ry={item.ry} fill={pointed ? P.attention.stroke : style.fill} />
      : item.role === "gloss"
        ? <ellipse cx={item.cx} cy={item.cy} rx={item.rx} ry={item.ry} fill={I.gloss} fillOpacity={0.55} />
        : <ellipse cx={item.cx} cy={item.cy} rx={item.rx} ry={item.ry} {...common} />;
  } else if (item.kind === "line") {
    body = <line x1={item.x1} y1={item.y1} x2={item.x2} y2={item.y2} {...common} pathLength={item.draw ? 1 : undefined} className={item.draw && !still ? "omx-sci-draw" : undefined} />;
  } else if (item.tube) {
    body = (
      <>
        <path d={item.d} fill="none" stroke={pointed ? P.attention.stroke : style.stroke} strokeWidth={TUBE.outer} strokeLinecap="round" strokeLinejoin="round" />
        <path d={item.d} fill="none" stroke={pointed ? P.attention.fill : TUBE.core} strokeWidth={TUBE.inner} strokeLinecap="round" strokeLinejoin="round" />
      </>
    );
  } else {
    body = (
      <path d={item.d} {...common} fill={item.closed ? style.fill : "none"} pathLength={item.draw ? 1 : undefined} className={item.draw && !still ? "omx-sci-draw" : item.flow && !still ? "omx-sci-flow-" + item.flow : undefined}>
        {item.morph && !still ? <Morph key={item.d} from={item.morph} to={item.d} /> : null}
      </path>
    );
  }
  // Soft volume: a light-to-shadow wash drawn over the closed shapes that are
  // bodies (cell, nucleus, organelles). It only adds white and ink at low
  // opacity, so a structure's colour still comes from its role alone.
  const shaded = VOLUME.has(item.role) && (item.kind === "ellipse" || (item.kind === "path" && item.closed && !item.tube));
  const shade = shaded
    ? item.kind === "ellipse"
      ? <ellipse cx={item.cx} cy={item.cy} rx={item.rx} ry={item.ry} fill="url(#omx-vol)" stroke="none" pointerEvents="none" />
      : <path d={item.d} fill="url(#omx-vol)" stroke="none" pointerEvents="none" />
    : null;
  if (shade) body = <>{body}{shade}</>;
  const poseStyle: CSSProperties | undefined = item.pose
    ? {
      transform: css(item.pose),
      transition: still ? undefined : "transform 900ms cubic-bezier(0.4, 0, 0.2, 1)",
      ...(item.from && !still ? { ["--sci-from" as string]: css(item.from), ["--sci-to" as string]: css(item.pose), animation: "omx-sci-enter 900ms cubic-bezier(0.4, 0, 0.2, 1) backwards" } : {}),
    }
    : undefined;
  const entering = !item.pose && !still ? " omx-sci-fade" : "";
  return (
    <g className={"omx-sci-part omx-sci-" + item.role + (pointed ? " is-pointed" : "") + entering} data-part={item.part} data-step={item.step} style={{ opacity: dim ? 0.5 : 1 }}>
      {poseStyle ? <g className="omx-sci-pose" style={poseStyle}>{body}</g> : body}
    </g>
  );
}


const ANIMAL = { kind: "cell", variant: "animal" }, VEGETAL = { kind: "cell", variant: "vegetal" };
const SHORT = { interfase: "Inter.", profase: "Prof.", prometafase: "Promet.", metafase: "Metaf.", anafase: "Anaf.", telofase: "Telof.", citocinesis: "Citoc." } as const;
const named = (s: string) => s[0].toUpperCase() + s.slice(1);
/** The cell cycle with the phase the drawing is really in. Interphase and cytokinesis sit outside the blue group: they are not phases of mitosis. */
function CycleStrip({ state, plant, height, narrow }: { state: PhaseState; plant: boolean; height: number; narrow: boolean }) {
  const { phase, towards } = state, { keeps, change, plant: inPlant } = MITOSIS_CHANGE[phase];
  return (
    <div className="omx-cycle" style={{ height }} data-cycle-stage={phase} data-cycle-towards={towards}>
      <ol aria-label="Ciclo celular: interfase, mitosis (cinco fases) y citocinesis">
        {MITOSIS_STAGES.map((s) => <li key={s} data-group={s === "interfase" || s === "citocinesis" ? "fuera" : "mitosis"} data-towards={s === towards ? "true" : undefined} aria-current={s === phase && !towards ? "step" : undefined} data-from={s === phase && towards ? "true" : undefined}>{narrow ? SHORT[s] : named(s)}</li>)}
      </ol>
      {towards ? <p data-phase-text="cambio"><b>{named(phase)} → {named(towards)}.</b> La célula está cambiando de fase…</p>
        : <p data-phase-text={phase}>{keeps ? <><b>Se conserva:</b> {keeps} <b>Cambia:</b> </> : <b>Antes de la mitosis: </b>}{(plant && inPlant) || change}</p>}
    </div>
  );
}

function subscribeReducedMotion(notify: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener?.("change", notify);
  return () => query.removeEventListener?.("change", notify);
}
const readReducedMotion = () => typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Free board to the right of the headings that are right above a drawing, or null when there is something else up there. */
function roomBesideTitle(node: HTMLElement): { up: number; left: number } | null {
  const own = node.closest<HTMLElement>("[data-omx-stack]"), sheet = own?.parentElement; if (!own || !sheet || own.querySelectorAll("[data-omx-el]").length > 1) return null;
  const scale = own.getBoundingClientRect().width / Math.max(1, own.offsetWidth) || 1, x0 = own.getBoundingClientRect().left, above = Array.from(sheet.querySelectorAll<HTMLElement>(":scope > [data-omx-stack]")).filter((o) => o !== own && o.dataset.omxPage === own.dataset.omxPage && o.offsetTop < own.offsetTop && o.offsetLeft < own.offsetLeft + own.offsetWidth && o.offsetLeft + o.offsetWidth > own.offsetLeft);
  if (!above.length || above.some((o) => Array.from(o.querySelectorAll<HTMLElement>("[data-omx-el]")).some((e) => e.dataset.omxEl !== "title" && !e.matches(".omx-style-heading") && !e.querySelector(".omx-style-heading")))) return null;
  let right = 0, top = own.offsetTop; for (const o of above) { top = Math.min(top, o.offsetTop); const range = document.createRange(); range.selectNodeContents(o); for (const b of Array.from(range.getClientRects())) if (b.width < own.offsetWidth * scale * 0.7) right = Math.max(right, (b.right - x0) / scale); }
  const left = Math.ceil(right + 34), up = own.offsetTop - top; return right > 0 && up > 40 && left < own.offsetWidth * 0.46 ? { up, left } : null;
}

export function OmegaXScienceDiagram({ id, request, pointed, zoom, maxHeight, width: fixedWidth, still, paused, pace, inkAt, replay, onTouch, onPhase, onDrawn }: {
  id: string; request: ScienceRequest; pointed?: string; zoom?: string; maxHeight?: number;
  /** Overrides the measured width (server render, tests). */
  width?: number;
  /** No animation (reduced motion, tests that look at a final frame). */
  still?: boolean;
  /** The student is talking, typing or the class is paused: every animation freezes where it is. */
  paused?: boolean;
  /** How long the hand takes with what is new, in ms: the length of the sentence that goes with it. */
  pace?: number;
  /** When something new was last drawn here: a drawing that comes back later (another page, a reopened class) is shown finished. */
  inkAt?: number;
  /** "Show me again how it is formed", from a layer. */
  replay?: { from: number; at: number };
  /** The student touched a part of the drawing. */
  onTouch?: (part: string) => void;
  /** The phase the cell is in, each time it settles or starts to change: the class speaks of a phase only when the drawing is in it. */
  onPhase?: (state: PhaseState) => void;
  /** Whether the hand has finished this drawing: the class does not leave a picture that is still being made. */
  onDrawn?: (done: boolean) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [settled] = useState(() => inkAt !== undefined && Date.now() - inkAt > 2_500);
  const [measured, setMeasured] = useState(0);
  const reduced = useSyncExternalStore(subscribeReducedMotion, readReducedMotion, () => false);
  useBrowserLayoutEffect(() => {
    const node = box.current;
    if (!node) return;
    const read = () => setMeasured(Math.round(node.clientWidth));
    read();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(read);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const full = fixedWidth ?? (measured || 560);
  // The picture uses the board beside its title too: when only headings are above it, it goes up next to them and gains that height.
  const [beside, setBeside] = useState({ up: 0, left: 0 });
  useBrowserLayoutEffect(() => {
    const node = box.current; if (!node || fixedWidth || !request.art || !maxHeight || measured < 900 || request.kind === "mitosis" || request.variant === "compare") { setBeside((old) => (old.up ? { up: 0, left: 0 } : old)); return; }
    const free = roomBesideTitle(node); if (!free) { setBeside((old) => (old.up ? { up: 0, left: 0 } : old)); return; }
    const now = buildScienceScene(request, { width: measured, maxHeight }).cells[0].s, then = buildScienceScene(request, { width: measured - free.left, maxHeight: maxHeight + free.up }).cells[0].s;
    setBeside(then > now * 1.08 ? free : { up: 0, left: 0 });
  }, [measured, maxHeight, fixedWidth, request.kind, request.art]); // eslint-disable-line react-hooks/exhaustive-deps -- decided once per size: a drawing does not jump while it is explained
  const width = full - beside.left;
  const strip = request.kind === "mitosis" ? cycleHeight(width) : 0;
  const scene = useMemo(() => buildScienceScene(request, { width, maxHeight: maxHeight ? maxHeight - strip + beside.up : maxHeight }), [request, width, maxHeight, strip, beside.up]);
  const labels = useMemo(() => scene.mode === "inline" ? placeLabels(scene) : [], [scene]);
  const legend = useMemo(() => scene.mode === "legend" ? compactLegend(scene) : [], [scene]);
  // A part this stage does not have (chromosomes already decondensed) dims nothing.
  const focused = Boolean(pointed) && (Boolean(scene.art) || scene.shapes.some((item) => item.part === pointed || item.part.startsWith(pointed + "-")));
  const isPointed = (part: string) => Boolean(pointed) && (part === pointed || part.startsWith(pointed + "-"));
  const noMotion = Boolean(still) || reduced;
  // SMIL (the morph between stages) does not obey CSS animation-play-state: freeze its clock too.
  useEffect(() => {
    const svg = box.current?.querySelector("svg");
    if (!svg) return;
    if (paused) svg.pauseAnimations?.(); else svg.unpauseAnimations?.();
  }, [paused, scene]);
  const baseBox = useMemo(() => sceneViewBox(scene, scene.art ? undefined : zoom).split(/\s+/).map(Number), [scene, zoom]);
  // A drawing of the library is enlarged by its own camera, in the same place; a generated one, by moving its viewBox. Either way
  // the labels and the title step aside, because they belong to the whole view.
  const artZoom = scene.art && zoom && sceneArt(scene).labels.some((item) => item.part === zoom) ? zoom : undefined;
  const procZoom = !scene.art && zoom && scene.labels.some((item) => item.part === zoom) ? zoom : undefined;
  const zoomed = Boolean(artZoom || procZoom);
  const viewBox = baseBox.map((value) => Math.round(value * 10) / 10).join(" ");
  const zoomLabel = artZoom ? sceneArt(scene).labels.find((item) => item.part === artZoom)?.long : procZoom ? scene.labels.find((item) => item.part === procZoom)?.long : undefined;
  // Layers already inked by the hand: a label never names something that is still being drawn.
  const layerCount = scene.art ? scene.layerStep ?? artLayersFor(scene.art, scene.artRequest).length : 0;
  const [ink, setInk] = useState({ layers: noMotion || settled ? 99 : 0, changing: false, moment: -1 });
  const report = useCallback((layers: number, changing: boolean, moment: number) => setInk((old) => (old.layers === layers && old.changing === changing && old.moment === moment ? old : { layers, changing, moment })), []);
  // A stage is named when the cell has finished becoming it, not when it is announced.
  const stageAt = request.kind === "mitosis" ? MITOSIS_STAGES.indexOf(request.stage ?? "interfase") : -1;
  // The one authority of the phase: everything below (tab, text, labels, accessible name) and the class outside read this value.
  const phase = useMemo(() => (stageAt < 0 ? null : noMotion && !scene.art ? readPhase(request.stage, -1, false) : readPhase(request.stage, scene.art ? ink.moment : -1, ink.changing)), [stageAt, noMotion, scene.art, request.stage, ink.moment, ink.changing]);
  const phaseReady = Boolean(phase) && !phase?.towards && (noMotion || settled || !scene.art || (ink.layers >= layerCount && !ink.changing));
  const tellPhase = useRef(onPhase); useBrowserLayoutEffect(() => { tellPhase.current = onPhase; });
  useBrowserLayoutEffect(() => { if (phase) tellPhase.current?.({ ...phase, ready: phaseReady }); }, [phase, phaseReady]);
  const drawn = noMotion || !scene.art || Boolean(scene.art2) || (ink.layers >= layerCount && !ink.changing), tellDrawn = useRef(onDrawn);
  useBrowserLayoutEffect(() => { tellDrawn.current = onDrawn; });
  useBrowserLayoutEffect(() => { tellDrawn.current?.(drawn); }, [drawn]);
  const written = (part: string) => !scene.art || Boolean(scene.art2) || noMotion || (artLayerOf(scene.art, part, scene.artRequest) < ink.layers && (stageAt < 0 || (!ink.changing && ink.moment === stageAt) || (settled && ink.moment < 0)));
  const live = (index: 0 | 1) => { const cell = scene.cells[index], art = index ? scene.art2 : scene.art; return art ? (
    <OmegaXLiveDrawing uid={id + (index ? "-b" : "")} art={art} request={index ? VEGETAL : scene.art2 ? ANIMAL : scene.artRequest ?? request} x={cell.ox} y={cell.oy} scale={cell.s} view={scene.view} layers={index || scene.art2 ? artLayersFor(art).length : layerCount} ghost={scene.reveal === "layers"}
      pointed={pointed} zoom={scene.art2 ? undefined : artZoom} still={noMotion} paused={paused} compare={Boolean(scene.art2)} pace={pace} settled={settled} replay={replay} onInk={report} onTouch={onTouch} />
  ) : null; };

  return (
    <div ref={box} className={"omx-sci-wrap is-" + scene.mode} data-science={id} data-phase={phase?.phase} data-phase-towards={phase?.towards} data-paused={paused ? "true" : undefined} data-drawn={scene.art ? String(drawn) : undefined} data-beside={beside.up ? "true" : undefined} style={beside.up ? { marginTop: -beside.up, paddingLeft: beside.left } : undefined}>
      {strip ? <CycleStrip state={phase ?? { phase: request.stage ?? "interfase" }} plant={request.variant === "vegetal"} height={strip} narrow={width < 700} /> : null}
      <svg viewBox={viewBox} width={scene.w} height={scene.h} className="omx-sci" role="img" aria-label={phase?.towards ? `La célula pasa de ${phase.phase} a ${phase.towards}` : scene.title} style={{ maxWidth: "100%", height: "auto", overflow: procZoom ? "hidden" : undefined }}>
        <defs>
          <radialGradient id="omx-vol" cx="0.34" cy="0.28" r="0.85">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.62" />
            <stop offset="0.45" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="1" stopColor="#2b2a33" stopOpacity="0.14" />
          </radialGradient>
        </defs>
        {scene.art && !scene.art2 && scene.art !== "circuit" && scene.art !== "drawing" ? null : <text x={scene.w / 2} y={TITLE_FONT + 4} textAnchor="middle" fontSize={TITLE_FONT} fontWeight={700} fill={P.concept.stroke} className="omx-sci-title" style={{ opacity: zoomed ? 0 : 1, transition: "opacity 260ms ease" }}>{scene.title}</text>}
        {scene.cells.map((cell, index) => (
          <g key={index} transform={`translate(${cell.ox} ${cell.oy}) scale(${cell.s})`} data-cell={index}>
            {scene.shapes.filter((item) => (item.cell ?? 0) === index).map((item) => (
              <Shape key={item.id} item={item} scale={cell.s} pointed={isPointed(item.part) && !procZoom} dim={focused && !isPointed(item.part)} still={noMotion} />
            ))}
          </g>
        ))}
        {live(0)}
        {live(1)}
        {(scene.tags || (scene.view && scene.art !== "mitosis")) && !(scene.art && isPainted(scene.art) && !scene.view) ? (() => { const cell = scene.cells[0], w = sceneArt(scene).w * cell.s, h = sceneArt(scene).h * cell.s, edge = washEdge(w, h, scene.art === "trench-1916" ? 9 : 5); return (
          <g transform={`translate(${cell.ox} ${cell.oy})`} pointerEvents="none" aria-hidden="true">
            <image href={GRAIN} width={w} height={h} preserveAspectRatio="xMidYMid slice" /><path d={edge.rim} fill="none" stroke="#5a463a" strokeWidth={3} opacity={0.28} /><path d={edge.paper} fillRule="evenodd" fill="#fffdf8" />
          </g>); })() : null}
        {(scene.groups ?? []).map((group) => (
          <g key={group.title} className="omx-sci-group">
            <text x={group.x} y={group.y} fontSize={LABEL_FONT + 1} fontWeight={700} fill={P.explain.stroke}>{group.title}</text>
            <line x1={group.x + group.title.length * (LABEL_FONT + 1) * 0.54 + 8} y1={group.y - 5} x2={group.x2} y2={group.y - 5} stroke={P.explain.stroke} strokeWidth={1.4} opacity={0.55} />
          </g>
        ))}
        {scene.captions.map((caption) => <text key={caption.text} x={caption.x} y={caption.y} textAnchor="middle" fontSize={LABEL_FONT} fontWeight={600} fill={P.ink} className="omx-sci-caption">{caption.text}</text>)}
        {labels.map((label) => {
          const hot = isPointed(label.part);
          const color = hot ? P.attention.stroke : P.ink;
          return (
            <g key={label.part + ":" + label.text} className={"omx-sci-label" + (hot ? " is-pointed" : "")} data-part={label.part} style={{ opacity: zoomed || !written(label.part) ? 0 : focused && !hot ? (scene.tags ? 0 : 0.4) : 1, transition: "opacity 260ms ease" }}>
              <path d={`M ${label.anchorPx[0]} ${label.anchorPx[1]} L ${label.leaderTo[0]} ${label.leaderTo[1]}`} stroke={color} strokeWidth={scene.tags ? 2 : 1.2} fill="none" />
              <circle cx={label.anchorPx[0]} cy={label.anchorPx[1]} r={scene.tags ? 4 : 3.2} fill={color} stroke={scene.tags ? "#fffdf6" : "none"} strokeWidth={scene.tags ? 1.5 : 0} />
              {scene.tags ? <><rect x={label.x} y={label.y} width={label.width} height={label.height} rx={5} fill="#fffdf6" stroke={color} strokeWidth={hot ? 2 : 1.1} /><text x={label.x + label.width / 2} y={label.y + label.height / 2} dy="0.35em" textAnchor="middle" fontSize={TAG_FONT} fontWeight={hot ? 700 : 600} fill={color}>{label.text}</text></> : <text x={label.x} y={label.y + LABEL_FONT * 0.95} textAnchor={label.side === "left" ? "end" : "start"} fontSize={LABEL_FONT} fontWeight={hot ? 700 : 500} fill={color}>
                {label.lines.map((line, index) => <tspan key={index} x={label.x} dy={index === 0 ? 0 : LABEL_FONT * 1.2}>{line}</tspan>)}
              </text>}
            </g>
          );
        })}
        {legend.map((entry) => {
          const hot = isPointed(entry.part);
          const color = hot ? P.attention.stroke : P.ink;
          return (
            <g key={entry.number} className={"omx-sci-label" + (hot ? " is-pointed" : "")} data-part={entry.part} data-number={entry.number} style={{ opacity: zoomed || !written(entry.part) ? 0 : focused && !hot ? 0.4 : 1, transition: "opacity 260ms ease" }}>
              <path d={`M ${entry.anchorPx[0]} ${entry.anchorPx[1]} L ${entry.marker[0]} ${entry.marker[1]}`} stroke={color} strokeWidth={1.2} fill="none" />
              <circle cx={entry.anchorPx[0]} cy={entry.anchorPx[1]} r={3.2} fill={color} />
              <circle cx={entry.marker[0]} cy={entry.marker[1]} r={MARKER_RADIUS} fill={color} />
              <text x={entry.marker[0]} y={entry.marker[1] + 5.5} textAnchor="middle" fontSize={15} fontWeight={700} fill="#fff">{entry.number}</text>
            </g>
          );
        })}
      </svg>
      {zoomed && zoomLabel ? <p className="omx-sci-zoomcap" aria-live="polite">Ampliación: {zoomLabel}</p> : null}
      {scene.credit ? <p className="omx-sci-credit">{scene.credit}</p> : null}
      {legend.length && !zoomed ? (
        <ol className="omx-sci-legend" data-cols={scene.art && (scene.brief || scene.w >= ART_LEGEND_TWO_COLUMNS_FROM) ? 2 : 1} data-aside={scene.aside ? "true" : undefined} style={scene.aside ? { left: scene.aside, width: scene.w - scene.aside } : { minHeight: scene.legendHeight }}>
          {legend.map((entry) => <li key={entry.number} style={written(entry.part) ? undefined : { visibility: "hidden" }} className={isPointed(entry.part) ? "is-pointed" : undefined} data-part={entry.part}><b>{entry.number}</b><span>{entry.text}</span></li>)}
        </ol>
      ) : null}
    </div>
  );
}
