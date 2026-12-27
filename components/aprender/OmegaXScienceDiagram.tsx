"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import {
  LABEL_FONT, MARKER_RADIUS, TITLE_FONT, buildScienceScene, compactLegend, placeLabels, shapePxBox,
  type ScienceRequest, type SciPose, type SciRole, type SciScene, type SciShape,
} from "@/lib/ai/omegax-science-diagrams";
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
  membrane: { stroke: P.neutral.stroke, fill: P.neutral.fill, width: 3.2 },
  cytoplasm: { stroke: P.neutral.stroke, fill: P.neutral.fill, width: 2 },
  nucleus: { stroke: P.neutral.stroke, fill: P.neutral.soft, width: 2.6 },
  envelope: { stroke: P.neutral.stroke, fill: "none", width: 1.6 },
  nucleolus: { stroke: P.neutral.stroke, fill: "#e4dfd2", width: 2 },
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
};
/** A chromatid is a hollow tube: a wide gold stroke with a light one inside. */
const TUBE = { outer: 8.2, inner: 3.4, core: P.concept.fill };
const MIN_PX = 1.2;

const css = (pose: SciPose) => `translate(${pose.x}px, ${pose.y}px) rotate(${pose.rot ?? 0}deg) scale(${pose.sx ?? 1}, ${pose.sy ?? 1})`;

/** The crop of the canvas around one part (or one stage of the overview), keeping the canvas proportions. */
export function sceneViewBox(scene: SciScene, zoom?: string): string {
  if (zoom) {
    const boxes = scene.shapes.filter((item) => item.part === zoom || item.part.startsWith(zoom + "-")).map((item) => shapePxBox(scene, item));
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
    strokeDasharray: item.dashed ? "7 6" : undefined,
    fill: item.kind === "line" ? "none" : pointed && style.fill !== "none" ? P.attention.fill : style.fill,
  };
  let body;
  if (item.kind === "ellipse") {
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
      <path d={item.d} {...common} fill={item.closed ? style.fill : "none"} pathLength={item.draw ? 1 : undefined} className={item.draw && !still ? "omx-sci-draw" : undefined}>
        {item.morph && !still ? <animate attributeName="d" from={item.morph} to={item.d} dur="1.3s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.4 0 0.2 1" /> : null}
      </path>
    );
  }
  const poseStyle: CSSProperties | undefined = item.pose
    ? {
      transform: css(item.pose),
      transition: still ? undefined : "transform 900ms cubic-bezier(0.4, 0, 0.2, 1)",
      ...(item.from && !still ? { ["--sci-from" as string]: css(item.from), ["--sci-to" as string]: css(item.pose), animation: "omx-sci-enter 900ms cubic-bezier(0.4, 0, 0.2, 1) backwards" } : {}),
    }
    : undefined;
  const entering = !item.pose && !still ? " omx-sci-fade" : "";
  return (
    <g className={"omx-sci-part omx-sci-" + item.role + (pointed ? " is-pointed" : "") + entering} data-part={item.part} data-step={item.step} style={{ opacity: dim ? 0.28 : 1 }}>
      {poseStyle ? <g className="omx-sci-pose" style={poseStyle}>{body}</g> : body}
    </g>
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
  const scene = useMemo(() => buildScienceScene(request, { width, maxHeight }), [request, width, maxHeight]);
  const labels = useMemo(() => scene.mode === "inline" ? placeLabels(scene) : [], [scene]);
  const legend = useMemo(() => scene.mode === "legend" ? compactLegend(scene) : [], [scene]);
  const focused = Boolean(pointed);
  const isPointed = (part: string) => Boolean(pointed) && (part === pointed || part.startsWith(pointed + "-"));
  const noMotion = Boolean(still) || reduced;
  // SMIL (the morph between stages) does not obey CSS animation-play-state: freeze its clock too.
  useEffect(() => {
    const svg = box.current?.querySelector("svg");
    if (!svg) return;
    if (paused) svg.pauseAnimations?.(); else svg.unpauseAnimations?.();
  }, [paused, scene]);
  const viewBox = sceneViewBox(scene, zoom);

  return (
    <div ref={box} className={"omx-sci-wrap is-" + scene.mode} data-science={id} data-paused={paused ? "true" : undefined}>
      <svg viewBox={viewBox} width={scene.w} height={scene.h} className="omx-sci" role="img" aria-label={scene.title} style={{ maxWidth: "100%", height: "auto" }}>
        <text x={scene.w / 2} y={TITLE_FONT + 4} textAnchor="middle" fontSize={TITLE_FONT} fontWeight={700} fill={P.concept.stroke} className="omx-sci-title">{scene.title}</text>
        {scene.cells.map((cell, index) => (
          <g key={index} transform={`translate(${cell.ox} ${cell.oy}) scale(${cell.s})`} data-cell={index}>
            {scene.shapes.filter((item) => (item.cell ?? 0) === index).map((item) => (
              <Shape key={item.id} item={item} scale={cell.s} pointed={isPointed(item.part)} dim={focused && !isPointed(item.part)} still={noMotion} />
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
            <g key={label.part + ":" + label.text} className={"omx-sci-label" + (hot ? " is-pointed" : "")} data-part={label.part} style={{ opacity: focused && !hot ? 0.4 : 1 }}>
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
            <g key={entry.number} className={"omx-sci-label" + (hot ? " is-pointed" : "")} data-part={entry.part} data-number={entry.number} style={{ opacity: focused && !hot ? 0.4 : 1 }}>
              <path d={`M ${entry.anchorPx[0]} ${entry.anchorPx[1]} L ${entry.marker[0]} ${entry.marker[1]}`} stroke={color} strokeWidth={1.2} fill="none" />
              <circle cx={entry.anchorPx[0]} cy={entry.anchorPx[1]} r={3.2} fill={color} />
              <circle cx={entry.marker[0]} cy={entry.marker[1]} r={MARKER_RADIUS} fill={color} />
              <text x={entry.marker[0]} y={entry.marker[1] + 5.5} textAnchor="middle" fontSize={15} fontWeight={700} fill="#fff">{entry.number}</text>
            </g>
          );
        })}
      </svg>
      {legend.length ? (
        <ol className="omx-sci-legend" style={{ minHeight: scene.legendHeight }}>
          {legend.map((entry) => <li key={entry.number} className={isPointed(entry.part) ? "is-pointed" : undefined} data-part={entry.part}><b>{entry.number}</b><span>{entry.text}</span></li>)}
        </ol>
      ) : null}
    </div>
  );
}
