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
  return (label?.length ?? 0) * 2.05;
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

const CLOSED: ReadonlySet<string> = new Set(["circle", "ellipse", "blob", "rect"]);

/**
 * Makes the figure big, keeps every inner part INSIDE its outline, and keeps
 * inner parts from piling on top of each other.
 *
 * 1. The main outline (largest closed shape) is scaled up to fill the canvas,
 *    and every part is scaled with it, so the structure is always drawn large
 *    whatever sizes the model chose.
 * 2. A part whose centre is inside or near the outline is pulled toward the
 *    centre (and shrunk if needed) until its whole box fits in 86 % of it.
 *    Parts clearly placed outside (a sun beside a plant) stay outside.
 * 3. Two inner parts that partly overlap are pushed apart. A part fully inside
 *    another (the nucleolus in the nucleus) is left there on purpose.
 */
export function containParts(input: OmegaXSketchPart[]): OmegaXSketchPart[] {
  const container0 = input
    .filter((part) => CLOSED.has(part.shape) && part.w * part.h >= 100 * 75 * 0.12)
    .sort((a, b) => b.w * b.h - a.w * a.h)[0];
  if (!container0) return input;

  // 1. Scale the whole figure around the outline's centre so it fills the canvas.
  const scale = Math.min(2.4, Math.max(1, Math.min(88 / container0.w, 68 / container0.h)));
  const cx0 = container0.x;
  const cy0 = container0.y;
  const place = (x: number, y: number) => [50 + (x - cx0) * scale, 38 + (y - cy0) * scale] as const;
  let parts = input.map((part) => {
    const [x, y] = place(part.x, part.y);
    const moved: OmegaXSketchPart = { ...part, x, y, w: part.w * scale, h: part.h * scale };
    if (part.x2 !== undefined && part.y2 !== undefined) {
      const [x2, y2] = place(part.x2, part.y2);
      moved.x2 = x2;
      moved.y2 = y2;
    }
    return moved;
  });
  const scaled = parts;
  const container = parts[input.indexOf(container0)];
  const rx = container.w / 2;
  const ry = container.h / 2;
  const limit = 0.86;
  const inside = (x: number, y: number) => ((x - container.x) / (rx * limit)) ** 2 + ((y - container.y) / (ry * limit)) ** 2 <= 1;
  const fits = (x: number, y: number, w: number, h: number) =>
    [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]
      .every(([dx, dy]) => inside(x + (dx * w) / 2, y + (dy * h) / 2));
  const isInner = (part: OmegaXSketchPart) => part !== container && part.shape !== "line" && part.shape !== "arrow"
    && ((part.x - container.x) / rx) ** 2 + ((part.y - container.y) / ry) ** 2 <= 1.4 ** 2;

  // Parts the model drew inside another one (the nucleolus in the nucleus)
  // stay together; everything else is free to be separated below.
  const boxOf = (part: OmegaXSketchPart) => ({ l: part.x - part.w / 2, r: part.x + part.w / 2, t: part.y - part.h / 2, b: part.y + part.h / 2 });
  const intended = new Set<string>();
  for (const outer of parts) {
    for (const inner of parts) {
      if (outer === inner || outer === container) continue;
      const o = boxOf(outer);
      const i = boxOf(inner);
      if (i.l >= o.l - 1 && i.r <= o.r + 1 && i.t >= o.t - 1 && i.b <= o.b + 1) intended.add(outer.id + "|" + inner.id);
    }
  }

  // 2. Inner parts fit inside the outline. A part that sits inside another
  // inner part (the nucleolus) follows its host instead of moving on its own.
  const hostOf = (part: OmegaXSketchPart) => parts.find((other) => intended.has(other.id + "|" + part.id) && other !== part);
  parts = parts.map((part) => {
    if (hostOf(part)) return part;
    if (!isInner(part) || fits(part.x, part.y, part.w, part.h)) return part;
    for (let shrink = 1; shrink >= 0.5; shrink -= 0.1) {
      for (let pull = 0.9; pull >= 0; pull -= 0.1) {
        const x = container.x + (part.x - container.x) * pull;
        const y = container.y + (part.y - container.y) * pull;
        if (fits(x, y, part.w * shrink, part.h * shrink)) return { ...part, x, y, w: part.w * shrink, h: part.h * shrink };
      }
    }
    return { ...part, x: container.x, y: container.y, w: part.w * 0.5, h: part.h * 0.5 };
  });

  const original = new Map(scaled.map((part) => [part.id, part]));
  const followHosts = (list: OmegaXSketchPart[]) => list.map((part) => {
    const host = list.find((other) => other !== part && intended.has(other.id + "|" + part.id));
    if (!host) return part;
    const hostBefore = original.get(host.id)!;
    const partBefore = original.get(part.id)!;
    const ratio = host.w / hostBefore.w;
    return { ...part, x: host.x + (partBefore.x - hostBefore.x) * ratio, y: host.y + (partBefore.y - hostBefore.y) * ratio, w: partBefore.w * ratio, h: partBefore.h * ratio };
  });
  parts = followHosts(parts);

  // 3. Inner parts that overlap another one are moved to the nearest free spot
  // inside the outline (shrinking a little only if there is no room), smallest
  // parts first. A part drawn inside another one on purpose is not an overlap.
  const related = (first: OmegaXSketchPart, second: OmegaXSketchPart) => intended.has(first.id + "|" + second.id) || intended.has(second.id + "|" + first.id);
  const overlaps = (first: OmegaXSketchPart, second: OmegaXSketchPart, margin = 0.8) => {
    const p = boxOf(first);
    const q = boxOf(second);
    return Math.min(p.r, q.r) - Math.max(p.l, q.l) > -margin && Math.min(p.b, q.b) - Math.max(p.t, q.t) > -margin;
  };
  const order = parts
    .map((part, index) => ({ part, index }))
    .filter(({ part }) => isInner(part) && !hostOf(part))
    .sort((first, second) => first.part.w * first.part.h - second.part.w * second.part.h);
  for (const { index } of order) {
    const part = parts[index];
    const others = parts.filter((other) => other !== part && isInner(other) && !hostOf(other) && !related(part, other));
    if (!others.some((other) => overlaps(part, other))) continue;
    let best: OmegaXSketchPart | null = null;
    let bestDistance = Infinity;
    for (const shrink of [1, 0.85, 0.7]) {
      const w = part.w * shrink;
      const h = part.h * shrink;
      for (let y = container.y - ry; y <= container.y + ry; y += 1.5) {
        for (let x = container.x - rx; x <= container.x + rx; x += 1.5) {
          if (!fits(x, y, w, h)) continue;
          const candidate = { ...part, x, y, w, h };
          if (others.some((other) => overlaps(candidate, other))) continue;
          const distance = (x - part.x) ** 2 + (y - part.y) ** 2;
          if (distance < bestDistance) { bestDistance = distance; best = candidate; }
        }
      }
      if (best) break;
    }
    if (best) parts[index] = best;
  }
  parts = followHosts(parts);
  // Parts outside the outline may have been scaled off the canvas: keep them on it.
  // Inner labels go to the nearest side edge with a horizontal leader line: a
  // label above or below would draw its line across the whole figure.
  parts = parts.map((part) => isInner(part) && part.label ? { ...part, side: part.x < container.x ? "left" : "right" } : part);
  return parts.map((part) => isInner(part) || part === container ? part : {
    ...part,
    x: Math.min(100 - part.w / 2, Math.max(part.w / 2, part.x)),
    y: Math.min(75 - part.h / 2, Math.max(part.h / 2, part.y)),
  });
}


/**
 * maxHeight keeps a drawing inside its page: the SVG keeps its proportions and
 * shrinks to fit, so it never runs past the page bottom onto the next page's
 * notes.
 */
export function OmegaXSketch({ id, title, parts: rawParts, pointed, maxHeight }: { id: string; title: string; parts: OmegaXSketchPart[]; pointed?: string; maxHeight?: number }) {
  const parts = containParts(rawParts);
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
    <svg viewBox={`${viewLeft} ${viewTop} ${viewRight - viewLeft} ${viewHeight}`} className="omx-sketch w-full" style={maxHeight ? { maxHeight } : undefined} role="img" aria-label={title || "Dibujo"} data-sketch={id}>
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
