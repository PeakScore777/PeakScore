"use client";

import { useEffect, useRef, useState } from "react";
import { LABEL_FONT, compactLegend, markerPosition, layoutLabels, shapeBox, type SciRole, type SciScene, type SciShape } from "@/lib/ai/omegax-science-diagrams";
import { OMEGAX_PALETTE } from "@/lib/ai/omegax-palette";

/**
 * Renders a scientific scene (lib/ai/omegax-science-diagrams.ts). Everything
 * here is mechanical: the colour of a structure comes from its ROLE and never
 * changes during the class, labels are tied to their structure with a leader
 * line, a pointed part is pulsed in the attention colour while the rest dims
 * (focus), and parts keep their id as React key, so a later step only draws
 * what is new instead of redrawing the diagram.
 */
const P = OMEGAX_PALETTE;
const STYLE: Record<SciRole, { stroke: string; fill: string; width: number }> = {
  membrane: { stroke: P.neutral.stroke, fill: P.neutral.fill, width: 3 },
  cytoplasm: { stroke: P.neutral.stroke, fill: P.neutral.fill, width: 2 },
  nucleus: { stroke: P.neutral.stroke, fill: P.neutral.soft, width: 2.6 },
  nucleolus: { stroke: P.neutral.stroke, fill: "#e4dfd2", width: 2 },
  dna: { stroke: P.concept.stroke, fill: "none", width: 3.6 },
  spindle: { stroke: P.explain.stroke, fill: "none", width: 1.7 },
  centrosome: { stroke: P.ink, fill: "none", width: 3 },
  plate: { stroke: P.explain.stroke, fill: "none", width: 2.4 },
  wall: { stroke: P.neutral.stroke, fill: "none", width: 5 },
};

export function sceneViewBox(scene: SciScene, zoom?: string): string {
  if (zoom) {
    const boxes = scene.shapes.filter((item) => item.part === zoom || item.part.startsWith(zoom + "-")).map(shapeBox);
    if (boxes.length) {
      const l = Math.min(...boxes.map((b) => b[0])) - 30;
      const t = Math.min(...boxes.map((b) => b[1])) - 30;
      const r = Math.max(...boxes.map((b) => b[2])) + 30;
      const b = Math.max(...boxes.map((box) => box[3])) + 50;
      const w = Math.max(r - l, (b - t) * (scene.w / scene.h));
      const h = w * (scene.h / scene.w);
      return `${(l + r) / 2 - w / 2} ${(t + b) / 2 - h / 2} ${w} ${h}`;
    }
  }
  return `0 0 ${scene.w} ${scene.h}`;
}

function Shape({ item, pointed, dim }: { item: SciShape; pointed: boolean; dim: boolean }) {
  const style = STYLE[item.role];
  const common = {
    stroke: pointed ? P.attention.stroke : style.stroke,
    strokeWidth: pointed ? style.width + 1.2 : style.width,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeDasharray: item.dashed ? "7 6" : undefined,
    fill: item.kind === "line" ? "none" : pointed && style.fill !== "none" ? P.attention.fill : style.fill,
    vectorEffect: "non-scaling-stroke" as const,
  };
  const body = item.kind === "ellipse" ? <ellipse cx={item.cx} cy={item.cy} rx={item.rx} ry={item.ry} {...common} />
    : item.kind === "line" ? <line x1={item.x1} y1={item.y1} x2={item.x2} y2={item.y2} {...common} />
      : <path d={item.d} transform={item.transform} {...common} fill={item.closed ? style.fill === "none" ? "none" : style.fill : "none"} />;
  return <g className={"omx-sci-part omx-sci-" + item.role + (pointed ? " is-pointed" : "")} data-part={item.part} data-step={item.step} style={{ opacity: dim ? 0.3 : 1 }}>{body}</g>;
}

/** Below this rendered width the side labels would be smaller than ~11 px: numbers + legend instead. */
export const COMPACT_BELOW_PX = 460;

export function OmegaXScienceDiagram({ id, scene, pointed, zoom, maxHeight, compact: forced }: { id: string; scene: SciScene; pointed?: string; zoom?: string; maxHeight?: number; compact?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const node = box.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => setNarrow((entries[0]?.contentRect.width ?? COMPACT_BELOW_PX) < COMPACT_BELOW_PX));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const compact = forced ?? narrow;
  const labels = layoutLabels(scene.labels, [0, 0]);
  const legend = compactLegend(scene.labels);
  const focused = Boolean(pointed);
  const isPointed = (part: string) => Boolean(pointed) && (part === pointed || part.startsWith(pointed + "-"));
  const viewBox = compact ? compactViewBox(scene, zoom) : sceneViewBox(scene, zoom);
  return (
    <div ref={box} className={"omx-sci-wrap" + (compact ? " is-compact" : "")}>
      <svg viewBox={viewBox} className="omx-sci w-full" style={maxHeight ? { maxHeight } : undefined} role="img" aria-label={scene.title} data-science={id}>
        <text x={scene.w / 2} y={LABEL_FONT * 1.2} textAnchor="middle" fontSize={LABEL_FONT * (compact ? 1.5 : 1.25)} fontWeight={700} fill={P.concept.stroke} className="omx-sci-title">{scene.title}</text>
        {scene.shapes.map((item) => <Shape key={item.id} item={item} pointed={isPointed(item.part)} dim={focused && !isPointed(item.part)} />)}
        {scene.captions.map((caption) => <text key={caption.text} x={caption.x} y={caption.y} textAnchor="middle" fontSize={compact ? LABEL_FONT * 1.4 : LABEL_FONT} fontWeight={600} fill={P.ink} className="omx-sci-caption">{caption.text}</text>)}
        {compact ? legend.map((entry) => {
          const hot = isPointed(entry.part);
          const [mx, my] = markerPosition(entry);
          return (
            <g key={entry.number} className={"omx-sci-label" + (hot ? " is-pointed" : "")} data-part={entry.part} data-number={entry.number} style={{ opacity: focused && !hot ? 0.35 : 1 }}>
              <path d={`M ${entry.anchor[0]} ${entry.anchor[1]} L ${mx} ${my}`} stroke={hot ? P.attention.stroke : P.ink} strokeWidth={1.2} fill="none" vectorEffect="non-scaling-stroke" />
              <circle cx={entry.anchor[0]} cy={entry.anchor[1]} r={3.2} fill={hot ? P.attention.stroke : P.ink} />
              <circle cx={mx} cy={my} r={11} fill={hot ? P.attention.stroke : P.ink} />
              <text x={mx} y={my + 5} textAnchor="middle" fontSize={15} fontWeight={700} fill="#fff">{entry.number}</text>
            </g>
          );
        }) : labels.map((label) => {
          const hot = isPointed(label.part);
          const textX = label.x;
          return (
            <g key={label.part + ":" + label.text} className={"omx-sci-label" + (hot ? " is-pointed" : "")} data-part={label.part} style={{ opacity: focused && !hot ? 0.35 : 1 }}>
              <path d={`M ${label.anchor[0]} ${label.anchor[1]} L ${label.leaderTo[0]} ${label.leaderTo[1]}`} stroke={hot ? P.attention.stroke : P.ink} strokeWidth={1.2} fill="none" vectorEffect="non-scaling-stroke" />
              <circle cx={label.anchor[0]} cy={label.anchor[1]} r={3.2} fill={hot ? P.attention.stroke : P.ink} />
              <text x={textX} y={label.y + LABEL_FONT} textAnchor={label.side === "left" ? "end" : "start"} fontSize={LABEL_FONT} fontWeight={hot ? 700 : 500} fill={hot ? P.attention.stroke : P.ink}>
                {label.lines.map((line, index) => <tspan key={index} x={textX} dy={index === 0 ? 0 : LABEL_FONT * 1.2}>{line}</tspan>)}
              </text>
            </g>
          );
        })}
      </svg>
      {compact && legend.length ? (
        <ol className="omx-sci-legend">
          {legend.map((entry) => <li key={entry.number} className={isPointed(entry.part) ? "is-pointed" : undefined} data-part={entry.part}><b>{entry.number}</b> {entry.text}</li>)}
        </ol>
      ) : null}
    </div>
  );
}

/** Narrow containers crop the empty label margins: the drawing alone fills the width. */
export function compactViewBox(scene: SciScene, zoom?: string): string {
  if (zoom) return sceneViewBox(scene, zoom);
  const boxes = scene.shapes.map(shapeBox);
  if (!boxes.length) return `0 0 ${scene.w} ${scene.h}`;
  const l = Math.max(0, Math.min(...boxes.map((b) => b[0])) - 40);
  const r = Math.min(scene.w, Math.max(...boxes.map((b) => b[2])) + 40);
  const bottom = Math.max(...boxes.map((b) => b[3]), ...scene.captions.map((c) => c.y + 8)) + 18;
  return `${l} 0 ${r - l} ${Math.min(scene.h, bottom)}`;
}
