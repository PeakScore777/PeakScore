"use client";

import type { OmegaXSketchColor, OmegaXSketchPart } from "@/lib/ai/omegax-stream-protocol";

/**
 * Hand-drawn board figure, drawn part by part like a teacher with a marker:
 * each new part strokes itself in, then its leader line and label appear.
 * The model only describes parts on a 100 × 75 canvas; nothing here calls an
 * image model, so figures cost no neurons or tokens beyond a few JSON lines.
 *
 * Parts keep their React key (their id), so when the teacher re-sends the same
 * sketch with more parts, only the new ones animate; earlier ones stay still.
 */

const STROKE: Record<OmegaXSketchColor, string> = {
  blue: "#2f86c9", purple: "#7a5cc7", green: "#2e9a62", orange: "#e0802c", red: "#d4425a",
  pink: "#d3609a", yellow: "#c9a21c", teal: "#1f9c9a", gray: "#6b7280", brown: "#8a5a3c",
};
const FILL: Record<OmegaXSketchColor, string> = {
  blue: "#d8ecfa", purple: "#e6defa", green: "#d7f1e2", orange: "#fde7d1", red: "#fadadf",
  pink: "#fadcec", yellow: "#fbf0c4", teal: "#d2f1f0", gray: "#eceef1", brown: "#efe1d6",
};

/** Deterministic wobble so a circle looks drawn by hand but never flickers between renders. */
function seeded(seed: string) {
  let hash = 2166136261;
  for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return () => {
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
    hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
    return ((hash ^= hash >>> 16) >>> 0) / 4294967296;
  };
}

function closedWobble(part: OmegaXSketchPart, amount: number): string {
  const random = seeded(part.id);
  const rx = part.w / 2;
  const ry = part.h / 2;
  const steps = 18;
  const points = Array.from({ length: steps }, (_, index) => {
    const angle = (index / steps) * Math.PI * 2;
    const jitter = 1 + (random() - 0.5) * amount;
    return [part.x + Math.cos(angle) * rx * jitter, part.y + Math.sin(angle) * ry * jitter];
  });
  // Smooth closed curve through the points (midpoint quadratic smoothing).
  const mid = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(points[steps - 1], points[0]);
  let d = `M ${start[0].toFixed(2)} ${start[1].toFixed(2)}`;
  for (let index = 0; index < steps; index += 1) {
    const point = points[index];
    const next = mid(point, points[(index + 1) % steps]);
    d += ` Q ${point[0].toFixed(2)} ${point[1].toFixed(2)} ${next[0].toFixed(2)} ${next[1].toFixed(2)}`;
  }
  return d + " Z";
}

function shapePaths(part: OmegaXSketchPart): { outline: string; details: string[]; closed: boolean } {
  const left = part.x - part.w / 2;
  const top = part.y - part.h / 2;
  const right = part.x + part.w / 2;
  const bottom = part.y + part.h / 2;
  switch (part.shape) {
    case "circle":
    case "ellipse":
      return { outline: closedWobble(part, 0.035), details: [], closed: true };
    case "blob":
      return { outline: closedWobble(part, 0.16), details: [], closed: true };
    case "rect": {
      const r = Math.min(part.w, part.h) * 0.12;
      return { outline: `M ${left + r} ${top} H ${right - r} Q ${right} ${top} ${right} ${top + r} V ${bottom - r} Q ${right} ${bottom} ${right - r} ${bottom} H ${left + r} Q ${left} ${bottom} ${left} ${bottom - r} V ${top + r} Q ${left} ${top} ${left + r} ${top} Z`, details: [], closed: true };
    }
    case "bean": {
      // Capsule with folded inner membrane (reads as a mitochondrion, a seed, a bacterium…).
      const r = Math.min(part.w, part.h) / 2;
      const outline = `M ${left + r} ${top} H ${right - r} A ${r} ${r} 0 0 1 ${right - r} ${bottom} H ${left + r} A ${r} ${r} 0 0 1 ${left + r} ${top} Z`;
      const folds = Math.max(3, Math.round(part.w / (r * 1.1)));
      let zig = `M ${left + r * 0.7} ${part.y}`;
      for (let index = 1; index <= folds; index += 1) {
        const x = left + r * 0.7 + ((part.w - r * 1.4) * index) / folds;
        zig += ` L ${x - (part.w - r * 1.4) / folds / 2} ${index % 2 ? top + r * 0.45 : bottom - r * 0.45} L ${x} ${part.y}`;
      }
      return { outline, details: [zig], closed: true };
    }
    case "stack": {
      // Stacked curved sacs (Golgi, layers, strata, a pile of plates…).
      const layers = 4;
      const arcs = Array.from({ length: layers }, (_, index) => {
        const y = top + (part.h * (index + 0.5)) / layers;
        const inset = part.w * 0.06 * Math.abs(index - (layers - 1) / 2);
        return `M ${left + inset} ${y} Q ${part.x} ${y - part.h / layers} ${right - inset} ${y}`;
      });
      return { outline: arcs[0], details: arcs.slice(1), closed: false };
    }
    case "wave": {
      // Folded ribbon (endoplasmic reticulum, a river, a sound wave…).
      const turns = Math.max(3, Math.round(part.w / 6));
      let d = `M ${left} ${part.y}`;
      for (let index = 0; index < turns; index += 1) {
        const x0 = left + (part.w * index) / turns;
        const x1 = left + (part.w * (index + 1)) / turns;
        d += ` Q ${(x0 + x1) / 2} ${index % 2 ? bottom : top} ${x1} ${part.y}`;
      }
      return { outline: d, details: [], closed: false };
    }
    case "dots": {
      const random = seeded(part.id);
      const count = Math.max(5, Math.min(18, Math.round((part.w * part.h) / 10)));
      const dots = Array.from({ length: count }, () => {
        const x = left + random() * part.w;
        const y = top + random() * part.h;
        return `M ${x - 0.55} ${y} a 0.55 0.55 0 1 0 1.1 0 a 0.55 0.55 0 1 0 -1.1 0`;
      });
      return { outline: dots[0], details: dots.slice(1), closed: false };
    }
    case "triangle":
      return { outline: `M ${part.x} ${top} L ${right} ${bottom} L ${left} ${bottom} Z`, details: [], closed: true };
    case "line":
    case "arrow": {
      const x2 = part.x2 ?? part.x + 10;
      const y2 = part.y2 ?? part.y;
      const details: string[] = [];
      if (part.shape === "arrow") {
        const angle = Math.atan2(y2 - part.y, x2 - part.x);
        const head = 2.4;
        details.push(`M ${x2} ${y2} L ${x2 - head * Math.cos(angle - 0.45)} ${y2 - head * Math.sin(angle - 0.45)} M ${x2} ${y2} L ${x2 - head * Math.cos(angle + 0.45)} ${y2 - head * Math.sin(angle + 0.45)}`);
      }
      return { outline: `M ${part.x} ${part.y} L ${x2} ${y2}`, details, closed: false };
    }
  }
}

/** Approximate rendered width of a label at the label font size (handwriting font). */
function labelWidth(label?: string) {
  return (label?.length ?? 0) * 1.85;
}

type Placed = { part: OmegaXSketchPart; side: "left" | "right" | "top" | "bottom"; anchor: [number, number]; at: [number, number] };

/** Labels sit in the margins with leader lines, spread so they never overlap. */
function placeLabels(parts: OmegaXSketchPart[], title: string): Placed[] {
  const key = (value: string) => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  const seen = new Set([key(title)]);
  // A label that just repeats the figure's title (or another label) is noise.
  const labelled = parts.filter((part) => {
    if (!part.label || seen.has(key(part.label))) return false;
    seen.add(key(part.label));
    return true;
  });
  const placed: Placed[] = labelled.map((part) => {
    const side = part.side ?? (part.x < 42 ? "left" : part.x > 58 ? "right" : part.y < 37 ? "top" : "bottom");
    const edge: [number, number] = side === "left" ? [part.x - part.w / 2, part.y]
      : side === "right" ? [part.x + part.w / 2, part.y]
        : side === "top" ? [part.x, part.y - part.h / 2]
          : [part.x, part.y + part.h / 2];
    // Lines and arrows are pointed at their middle.
    const anchor: [number, number] = part.shape === "line" || part.shape === "arrow"
      ? [(part.x + (part.x2 ?? part.x)) / 2, (part.y + (part.y2 ?? part.y)) / 2]
      : edge;
    const at: [number, number] = side === "left" ? [-4, anchor[1]] : side === "right" ? [104, anchor[1]] : side === "top" ? [anchor[0], -4] : [anchor[0], 80];
    return { part, side, anchor, at };
  });
  for (const side of ["left", "right"] as const) {
    const column = placed.filter((item) => item.side === side).sort((a, b) => a.at[1] - b.at[1]);
    for (let index = 1; index < column.length; index += 1) {
      column[index].at[1] = Math.max(column[index].at[1], column[index - 1].at[1] + 6.5);
    }
  }
  for (const side of ["top", "bottom"] as const) {
    const row = placed.filter((item) => item.side === side).sort((a, b) => a.at[0] - b.at[0]);
    for (let index = 1; index < row.length; index += 1) {
      const gap = (labelWidth(row[index - 1].part.label) + labelWidth(row[index].part.label)) / 2 + 3;
      row[index].at[0] = Math.max(row[index].at[0], row[index - 1].at[0] + gap);
    }
  }
  return placed;
}

export function OmegaXSketch({ id, title, parts, pointed }: { id: string; title: string; parts: OmegaXSketchPart[]; pointed?: string }) {
  const labels = placeLabels(parts, title);
  const hasTop = labels.some((item) => item.side === "top");
  const hasBottom = labels.some((item) => item.side === "bottom");
  const lowest = Math.max(75, ...labels.filter((item) => item.side !== "bottom").map((item) => item.at[1] + 3));
  const viewTop = (hasTop ? -10 : -2) - (title ? 8 : 0);
  const viewHeight = lowest + (hasBottom ? 10 : 2) - viewTop;
  // The canvas widens to fit the longest side label, so no label is clipped.
  const extents = labels.map(({ part, side, at }) => side === "left" ? at[0] - labelWidth(part.label)
    : side === "right" ? at[0] + labelWidth(part.label)
      : at[0] + labelWidth(part.label) / 2);
  const viewLeft = Math.min(-2, ...extents.filter((value, index) => labels[index].side !== "right")) - 2;
  const viewRight = Math.max(102, ...extents.filter((value, index) => labels[index].side !== "left")) + 2;
  return (
    <svg viewBox={`${viewLeft} ${viewTop} ${viewRight - viewLeft} ${viewHeight}`} className="omx-sketch w-full" role="img" aria-label={title || "Dibujo"} data-sketch={id}>
      {title ? <text x="50" y={viewTop + 6} textAnchor="middle" fontSize="4.6" fontWeight="700" className="omx-sketch-title">{title}</text> : null}
      {parts.map((part, index) => {
        const { outline, details, closed } = shapePaths(part);
        const isPointed = pointed === part.id;
        return (
          <g key={part.id} className={"omx-sketch-part" + (isPointed ? " is-pointed" : "")} style={{ ["--omx-part-delay" as string]: `${Math.min(index, 1) * 120}ms` }}>
            {closed && part.fill ? <path d={outline} fill={FILL[part.color]} className="omx-sketch-fill" /> : null}
            <path d={outline} pathLength={1} fill="none" stroke={STROKE[part.color]} strokeWidth={part.shape === "dots" ? 1.1 : 0.7} strokeLinecap="round" strokeLinejoin="round" className="omx-sketch-stroke" />
            {details.map((detail, detailIndex) => (
              <path key={detailIndex} d={detail} pathLength={1} fill="none" stroke={STROKE[part.color]} strokeWidth={part.shape === "dots" ? 1.1 : 0.5} strokeLinecap="round" className="omx-sketch-stroke omx-sketch-detail" />
            ))}
            {isPointed ? <path d={closed ? outline : `M ${part.x - part.w / 2 - 2} ${part.y} a ${part.w / 2 + 2} ${part.h / 2 + 2} 0 1 0 ${part.w + 4} 0 a ${part.w / 2 + 2} ${part.h / 2 + 2} 0 1 0 ${-(part.w + 4)} 0`} fill="none" stroke={STROKE[part.color]} strokeWidth="1.6" className="omx-sketch-pulse" /> : null}
          </g>
        );
      })}
      {labels.map(({ part, side, anchor, at }) => (
        <g key={"label-" + part.id} className={"omx-sketch-label" + (pointed === part.id ? " is-pointed" : "")}>
          <path d={`M ${anchor[0]} ${anchor[1]} L ${at[0] + (side === "left" ? 1.5 : side === "right" ? -1.5 : 0)} ${at[1] + (side === "top" ? 1.5 : side === "bottom" ? -2.5 : 0)}`} pathLength={1} stroke="#555" strokeWidth="0.35" fill="none" className="omx-sketch-leader" />
          <circle cx={anchor[0]} cy={anchor[1]} r="0.7" fill="#555" className="omx-sketch-dot" />
          <text x={at[0]} y={at[1] + 1.4} textAnchor={side === "left" ? "end" : side === "right" ? "start" : "middle"} fontSize="3.6" className="omx-sketch-text">{part.label}</text>
        </g>
      ))}
    </svg>
  );
}
