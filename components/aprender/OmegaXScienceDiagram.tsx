"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import {
  LABEL_FONT, MARKER_RADIUS, TITLE_FONT, buildScienceScene, compactLegend, placeLabels, shapePxBox,
  type ScienceRequest, type SciPose, type SciRole, type SciScene, type SciShape,
  ART_LEGEND_TWO_COLUMNS_FROM, cycleHeight, MITOSIS_CHANGE, MITOSIS_STAGES,
} from "@/lib/ai/omegax-science-diagrams";
import { ART_META, artLayerOf, type ArtReveal } from "@/lib/ai/omegax-art";
import { OMEGAX_ILLUSTRATION as I, OMEGAX_PALETTE } from "@/lib/ai/omegax-palette";
import { ART_MARKUP } from "@/lib/ai/omegax-art-markup";
import { RASTER_ART } from "@/lib/ai/omegax-raster-art";
import { pickVariant } from "@/lib/ai/omegax-assets";
import type { ArtKey } from "@/lib/ai/omegax-art";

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


/**
 * The illustrated piece: markup written once (never rebuilt while the class
 * runs); pointing only changes the opacity and glow of the groups that carry
 * `data-part`, so nothing is redrawn and every structure keeps its own id.
 */
function ArtLayer({ artKey, pointed, still, reveal, layerStep, compare }: { artKey: ArtKey; pointed?: string; still?: boolean; reveal?: ArtReveal; layerStep?: number; compare?: boolean }) {
  const host = useRef<SVGGElement>(null);
  // A curated painted picture (PNG/WebP) replaces the vector markup of its key: same parts, same coordinates, same effect below.
  const raster = RASTER_ART[artKey];
  const layersWanted = Boolean(raster && raster.layers.length && (pointed || reveal));
  const [needPx, setNeedPx] = useState(0);
  // Without motion (reduced motion, tests) the piece is drawn in its final state: the animation tags are dropped.
  const html = useMemo(() => ({ __html: raster ? "" : still ? ART_MARKUP[artKey].replace(/<animate(Transform)?\b[^>]*\/>/g, "") : ART_MARKUP[artKey] }), [artKey, still, raster]);
  useEffect(() => {
    if (!raster) return;
    const svg = host.current?.ownerSVGElement;
    if (!svg) return;
    const measure = () => setNeedPx(Math.ceil(svg.getBoundingClientRect().width * (window.devicePixelRatio || 1)));
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(svg);
    return () => observer?.disconnect();
  }, [raster]);
  useEffect(() => {
    const root = host.current;
    if (!root) return;
    const parts = Array.from(root.querySelectorAll<SVGElement>("[data-part]"));
    const tokens = (node: Element) => (node.getAttribute("data-part") ?? "").split(/\s+/);
    const hit = (node: Element) => Boolean(pointed) && tokens(node).some((token) => token === pointed || token.startsWith(pointed + "-"));
    const matched = parts.filter(hit);
    // Nothing to focus on (this piece has no such structure): nothing is dimmed. In a comparison the rest only softens (never hides information).
    const dimTo = matched.length === 0 ? "" : compare ? "0.6" : artKey === "bogota-1948" ? "0.5" : "0.6";
    // A layer that has not entered: absent ("build") or ghosted ("layers"). A node that holds a visible structure stays (its own paint is part of that structure's container).
    const entered = (node: Element) => !reveal || !layerStep || artLayerOf(artKey, node.getAttribute("data-part") ?? "") < layerStep;
    const holdsEntered = (node: Element) => parts.some((other) => other !== node && node.contains(other) && entered(other));
    for (const node of parts) {
      const on = matched.includes(node);
      const related = on || matched.some((other) => node.contains(other) || other.contains(node));
      const absent = !entered(node) && !holdsEntered(node);
      const ghost = absent ? (reveal === "layers" ? "0.13" : "0") : "";
      // A ring marks a part that has no geometry of its own (a node, the axon): invisible until pointed.
      node.style.opacity = node.hasAttribute("data-ring") ? (on && entered(node) ? "1" : "0") : absent ? ghost : !pointed || related ? "" : dimTo;
      node.style.filter = on && !absent && !node.hasAttribute("data-ring") ? "drop-shadow(0 0 3px #d9534a) drop-shadow(0 0 1.5px #d9534a)" : "";
      node.style.transition = "opacity 380ms ease, filter 300ms ease";
    }
  }, [pointed, artKey, reveal, layerStep, compare, layersWanted]);
  if (raster) {
    const meta = ART_META[artKey];
    // The first paint uses the smallest variant; once the real width is known the right one replaces it.
    const href = (variants: Parameters<typeof pickVariant>[0]) => pickVariant(variants, needPx).src;
    return (
      <g ref={host} className="omx-art omx-art-raster" data-art={artKey}>
        <image href={href(raster.composite)} width={meta.w} height={meta.h} data-composite="" style={{ display: layersWanted ? "none" : undefined }} />
        {layersWanted ? raster.layers.map((layer) => <g key={layer.id} data-part={layer.parts.join(" ")}><image href={href(layer.variants)} width={meta.w} height={meta.h} /></g>) : null}
      </g>
    );
  }
  return <g ref={host} className="omx-art" data-art={artKey} dangerouslySetInnerHTML={html} />;
}

const SHORT = { interfase: "Inter.", profase: "Prof.", prometafase: "Promet.", metafase: "Metaf.", anafase: "Anaf.", telofase: "Telof.", citocinesis: "Citoc." } as const;
/** The cell cycle with the current stage marked. Interphase and cytokinesis sit outside the blue group: they are not phases of mitosis. */
function CycleStrip({ stage, plant, height, narrow }: { stage: (typeof MITOSIS_STAGES)[number]; plant: boolean; height: number; narrow: boolean }) {
  const { keeps, change, plant: inPlant } = MITOSIS_CHANGE[stage];
  return (
    <div className="omx-cycle" style={{ height }} data-cycle-stage={stage}>
      <ol aria-label="Ciclo celular: interfase, mitosis (cinco fases) y citocinesis">
        {MITOSIS_STAGES.map((s) => <li key={s} data-group={s === "interfase" || s === "citocinesis" ? "fuera" : "mitosis"} aria-current={s === stage ? "step" : undefined}>{narrow ? SHORT[s] : s[0].toUpperCase() + s.slice(1)}</li>)}
      </ol>
      <p>{keeps ? <><b>Se conserva:</b> {keeps} <b>Cambia:</b> </> : <b>Antes de la mitosis: </b>}{(plant && inPlant) || change}</p>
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

export function OmegaXScienceDiagram({ id, request, pointed, zoom, maxHeight, width: fixedWidth, still, paused }: {
  id: string; request: ScienceRequest; pointed?: string; zoom?: string; maxHeight?: number;
  /** Overrides the measured width (server render, tests). */
  width?: number;
  /** No animation (reduced motion, tests that look at a final frame). */
  still?: boolean;
  /** The student is talking, typing or the class is paused: every animation freezes where it is. */
  paused?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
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
  const width = fixedWidth ?? (measured || 560);
  const strip = request.kind === "mitosis" ? cycleHeight(width) : 0;
  const scene = useMemo(() => buildScienceScene(request, { width, maxHeight: maxHeight && strip ? maxHeight - strip : maxHeight }), [request, width, maxHeight, strip]);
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
  // Zoom on an illustrated piece: the WHOLE piece stays in view, untouched, with a frame on the structure; beside it a second
  // window shows that region enlarged, with its surroundings. The box is measured on the real geometry of the parts.
  const baseBox = useMemo(() => sceneViewBox(scene, scene.art ? undefined : zoom).split(/\s+/).map(Number), [scene, zoom]);
  const [artBox, setArtBox] = useState<number[] | null>(null);
  const zoomPart = scene.art && zoom ? zoom : undefined;
  useEffect(() => {
    const host = box.current;
    const svg = host?.querySelector<SVGSVGElement>("svg.omx-sci");
    const matrix = svg?.getScreenCTM?.();
    if (!host || !svg || !matrix || !zoomPart) { setArtBox(null); return; }
    const hit = (node: Element) => (node.getAttribute("data-part") ?? "").split(/\s+/).some((token) => token === zoomPart || token.startsWith(zoomPart + "-"));
    const nodes = Array.from(svg.querySelectorAll<SVGElement>(".omx-art [data-part]")).filter(hit);
    const solid = nodes.filter((node) => !node.hasAttribute("data-ring"));
    const rects = (solid.length ? solid : nodes).map((node) => node.getBoundingClientRect()).filter((rect) => rect.width > 0 && rect.height > 0);
    if (!rects.length) { setArtBox(null); return; }
    const l = (Math.min(...rects.map((r) => r.left)) - matrix.e) / matrix.a, r = (Math.max(...rects.map((q) => q.right)) - matrix.e) / matrix.a;
    const t = (Math.min(...rects.map((q) => q.top)) - matrix.f) / matrix.d, b = (Math.max(...rects.map((q) => q.bottom)) - matrix.f) / matrix.d;
    const cell = scene.cells[0], meta = ART_META[scene.art!];
    const piece = [cell.ox, cell.oy, meta.w * cell.s, meta.h * cell.s];
    // 1.5 × the structure on its larger side: neighbours stay recognisable. 5:4 window, kept inside the piece.
    const side = Math.max((r - l) * 1.5, (b - t) * 1.5 * 1.25, piece[2] * 0.24);
    const w = Math.min(side, piece[2], piece[3] * 1.25), h = w / 1.25;
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    setArtBox([clamp((l + r) / 2 - w / 2, piece[0], piece[0] + piece[2] - w), clamp((t + b) / 2 - h / 2, piece[1], piece[1] + piece[3] - h), w, h]);
  }, [zoomPart, scene]);
  // A procedural drawing zooms by moving its viewBox onto the shapes of the pointed part; its labels and title would be cut off, so they step aside.
  const procZoom = !scene.art && zoom && scene.labels.some((item) => item.part === zoom) ? zoom : undefined;
  const zoomed = Boolean((zoomPart && artBox) || procZoom);
  const inset = zoomPart && artBox ? artBox : null;
  // With the enlargement open, the overview is cropped to the piece itself (its labels step aside for the enlargement).
  const pieceBox = scene.art && inset ? [scene.cells[0].ox - 6, scene.cells[0].oy - 6, ART_META[scene.art].w * scene.cells[0].s + 12, ART_META[scene.art].h * scene.cells[0].s + 12] : null;
  const viewBox = (pieceBox ?? baseBox).map((value) => Math.round(value * 10) / 10).join(" ");
  const zoomLabel = zoomPart ? (scene.art ? ART_META[scene.art].labels.find((item) => item.part === zoomPart)?.long : undefined) : procZoom ? scene.labels.find((item) => item.part === procZoom)?.long : undefined;

  return (
    <div ref={box} className={"omx-sci-wrap is-" + scene.mode} data-science={id} data-paused={paused ? "true" : undefined}>
      {strip ? <CycleStrip stage={request.stage ?? "interfase"} plant={request.variant === "vegetal"} height={strip} narrow={width < 700} /> : null}
      <div className={inset ? "omx-sci-duo" : undefined}>
      <svg viewBox={viewBox} width={scene.w} height={scene.h} className="omx-sci" role="img" aria-label={scene.title} style={{ maxWidth: "100%", height: "auto", overflow: procZoom ? "hidden" : undefined, ...(pieceBox ? { aspectRatio: `${pieceBox[2]} / ${pieceBox[3]}` } : {}) }}>
        <defs>
          <radialGradient id="omx-vol" cx="0.34" cy="0.28" r="0.85">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.62" />
            <stop offset="0.45" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="1" stopColor="#2b2a33" stopOpacity="0.14" />
          </radialGradient>
        </defs>
        <text x={scene.w / 2} y={TITLE_FONT + 4} textAnchor="middle" fontSize={TITLE_FONT} fontWeight={700} fill={P.concept.stroke} className="omx-sci-title" style={{ opacity: zoomed ? 0 : 1, transition: "opacity 260ms ease" }}>{scene.title}</text>
        {scene.cells.map((cell, index) => (
          <g key={index} transform={`translate(${cell.ox} ${cell.oy}) scale(${cell.s})`} data-cell={index}>
            {scene.art && index === 0 ? <ArtLayer artKey={scene.art} pointed={inset ? undefined : pointed} still={noMotion} reveal={scene.reveal} layerStep={scene.layerStep} compare={Boolean(scene.art2)} /> : null}
            {scene.art2 && index === 1 ? <ArtLayer artKey={scene.art2} pointed={pointed} still={noMotion} compare /> : null}
            {scene.shapes.filter((item) => (item.cell ?? 0) === index).map((item) => (
              <Shape key={item.id} item={item} scale={cell.s} pointed={isPointed(item.part) && !procZoom} dim={focused && !isPointed(item.part)} still={noMotion} />
            ))}
          </g>
        ))}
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
            <g key={label.part + ":" + label.text} className={"omx-sci-label" + (hot ? " is-pointed" : "")} data-part={label.part} style={{ opacity: zoomed ? 0 : focused && !hot ? 0.4 : 1, transition: "opacity 260ms ease" }}>
              <path d={`M ${label.anchorPx[0]} ${label.anchorPx[1]} L ${label.leaderTo[0]} ${label.leaderTo[1]}`} stroke={color} strokeWidth={1.2} fill="none" />
              <circle cx={label.anchorPx[0]} cy={label.anchorPx[1]} r={3.2} fill={color} />
              <text x={label.x} y={label.y + LABEL_FONT * 0.95} textAnchor={label.side === "left" ? "end" : "start"} fontSize={LABEL_FONT} fontWeight={hot ? 700 : 500} fill={color}>
                {label.lines.map((line, index) => <tspan key={index} x={label.x} dy={index === 0 ? 0 : LABEL_FONT * 1.2}>{line}</tspan>)}
              </text>
            </g>
          );
        })}
        {legend.map((entry) => {
          const hot = isPointed(entry.part);
          const color = hot ? P.attention.stroke : P.ink;
          return (
            <g key={entry.number} className={"omx-sci-label" + (hot ? " is-pointed" : "")} data-part={entry.part} data-number={entry.number} style={{ opacity: zoomed ? 0 : focused && !hot ? 0.4 : 1, transition: "opacity 260ms ease" }}>
              <path d={`M ${entry.anchorPx[0]} ${entry.anchorPx[1]} L ${entry.marker[0]} ${entry.marker[1]}`} stroke={color} strokeWidth={1.2} fill="none" />
              <circle cx={entry.anchorPx[0]} cy={entry.anchorPx[1]} r={3.2} fill={color} />
              <circle cx={entry.marker[0]} cy={entry.marker[1]} r={MARKER_RADIUS} fill={color} />
              <text x={entry.marker[0]} y={entry.marker[1] + 5.5} textAnchor="middle" fontSize={15} fontWeight={700} fill="#fff">{entry.number}</text>
            </g>
          );
        })}
        {inset ? <rect x={inset[0]} y={inset[1]} width={inset[2]} height={inset[3]} fill="none" stroke={P.attention.stroke} strokeWidth={3} rx={4} className="omx-sci-frame" /> : null}
      </svg>
      {inset && scene.art ? (
        <svg viewBox={inset.map((value) => Math.round(value * 10) / 10).join(" ")} className="omx-sci-inset" role="img" aria-label={"Ampliación: " + (zoomLabel ?? zoomPart)} style={{ aspectRatio: "5 / 4", maxWidth: Math.round(Math.max(220, (maxHeight ?? 620) - 56) * 1.25) }}>
          <g transform={`translate(${scene.cells[0].ox} ${scene.cells[0].oy}) scale(${scene.cells[0].s})`}><ArtLayer artKey={scene.art} still={noMotion} reveal={scene.reveal} layerStep={scene.layerStep} /></g>
        </svg>
      ) : null}
      </div>
      {zoomed && zoomLabel ? <p className="omx-sci-zoomcap" aria-live="polite">Ampliación: {zoomLabel}</p> : null}
      {scene.credit ? <p className="omx-sci-credit">{scene.credit}</p> : null}
      {legend.length && !zoomed ? (
        <ol className="omx-sci-legend" data-cols={scene.art && scene.w >= ART_LEGEND_TWO_COLUMNS_FROM ? 2 : 1} style={{ minHeight: scene.legendHeight }}>
          {legend.map((entry) => <li key={entry.number} className={isPointed(entry.part) ? "is-pointed" : undefined} data-part={entry.part}><b>{entry.number}</b><span>{entry.text}</span></li>)}
        </ol>
      ) : null}
    </div>
  );
}
