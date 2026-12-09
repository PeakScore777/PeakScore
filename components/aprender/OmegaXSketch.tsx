"use client";

import type { OmegaXSketchColor, OmegaXSketchPart } from "@/lib/ai/omegax-stream-protocol";

/** A connector drawn between two parts; its ends are resolved after layout. */
export type OmegaXSketchItem = OmegaXSketchPart & { from?: string; to?: string };

/** A filled or stroked piece of a detailed illustration (cells of the corona, a nucleus…). */
type Extra = { d: string; fill?: string; stroke?: string; width?: number; evenOdd?: boolean; text?: { x: number; y: number; value: string; size: number } };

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

const circlePath = (cx: number, cy: number, r: number) => `M ${(cx - r).toFixed(2)} ${cy.toFixed(2)} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0`;
const ellipsePath = (cx: number, cy: number, rx: number, ry: number) => `M ${(cx - rx).toFixed(2)} ${cy.toFixed(2)} a ${rx} ${ry} 0 1 0 ${2 * rx} 0 a ${rx} ${ry} 0 1 0 ${-2 * rx} 0`;
const chromosomeX = (cx: number, cy: number, size: number) =>
  `M ${cx - size * 0.45} ${cy - size * 0.55} Q ${cx} ${cy} ${cx + size * 0.45} ${cy + size * 0.55} M ${cx + size * 0.45} ${cy - size * 0.55} Q ${cx} ${cy} ${cx - size * 0.45} ${cy + size * 0.55}`;

/**
 * Recognizable illustrations. Each is drawn from the part's box (x, y centre;
 * w, h size) with the structures a Saber 11 student is expected to name, so
 * the model only picks the illustration and places it; the anatomy is here.
 */
function illustration(part: OmegaXSketchPart, stroke: string): { outline: string; details: string[]; closed: boolean; extras: Extra[] } | null {
  const { x, y, w, h } = part;
  const left = x - w / 2;
  const right = x + w / 2;
  const top = y - h / 2;
  const bottom = y + h / 2;
  switch (part.shape) {
    case "sperm": {
      // Pointing right: head (acrosome cap + nucleus), mid-piece with its
      // mitochondrial spiral, and a long tapering flagellum.
      const headLength = w * 0.2;
      const rx = headLength / 2;
      const ry = Math.max(1.2, h / 2);
      const hx = right - rx;
      const midStart = hx - rx;
      const midEnd = midStart - w * 0.15;
      const mh = ry * 0.36;
      let flagellum = `M ${midEnd} ${y}`;
      const waves = 2.5;
      const tailLength = midEnd - left;
      for (let step = 1; step <= 24; step += 1) {
        const t = step / 24;
        const amplitude = ry * 0.75 * (0.35 + t * 0.65);
        flagellum += ` L ${(midEnd - tailLength * t).toFixed(2)} ${(y + Math.sin(t * waves * Math.PI * 2) * amplitude).toFixed(2)}`;
      }
      const spiral = Array.from({ length: 5 }, (_, index) => {
        const sx = midEnd + ((midStart - midEnd) * (index + 0.5)) / 5;
        return `M ${sx - 0.5} ${y - mh} L ${sx + 0.5} ${y + mh}`;
      }).join(" ");
      return {
        outline: ellipsePath(hx, y, rx, ry),
        details: [`M ${midStart} ${y - mh} L ${midEnd} ${y - mh} L ${midEnd} ${y + mh} L ${midStart} ${y + mh}`, flagellum],
        closed: true,
        extras: [
          { d: `M ${hx + rx * 0.05} ${y - ry * 0.92} A ${rx} ${ry} 0 0 1 ${hx + rx * 0.05} ${y + ry * 0.92} Q ${hx + rx * 0.55} ${y} ${hx + rx * 0.05} ${y - ry * 0.92} Z`, fill: "#fbf0c4", stroke, width: 0.35 },
          { d: ellipsePath(hx - rx * 0.15, y, rx * 0.45, ry * 0.55), fill: "#e6defa", stroke: "#7a5cc7", width: 0.3 },
          { d: spiral, stroke, width: 0.3 },
        ],
      };
    }
    case "ovum":
    case "zygote": {
      // Corona radiata (follicle cells), zona pellucida, cytoplasm and nucleus.
      // The zygote shows one nucleus holding chromosomes from both parents.
      const r = Math.min(w, h) / 2;
      const zonaOuter = r * 0.8;
      const zonaInner = r * 0.71;
      const extras: Extra[] = [];
      if (part.shape === "ovum") {
        const cells = 18;
        for (let index = 0; index < cells; index += 1) {
          const angle = (index / cells) * Math.PI * 2;
          extras.push({ d: circlePath(x + Math.cos(angle) * r * 0.9, y + Math.sin(angle) * r * 0.9, r * 0.085), fill: "#fde7d1", stroke: "#e0802c", width: 0.3 });
        }
      }
      extras.push({ d: circlePath(x, y, zonaOuter) + " " + circlePath(x, y, zonaInner), fill: "#fadcec", stroke: "#d3609a", width: 0.35, evenOdd: true });
      if (part.shape === "ovum") {
        extras.push({ d: circlePath(x + r * 0.12, y - r * 0.08, r * 0.22), fill: "#e6defa", stroke: "#7a5cc7", width: 0.45 });
        extras.push({ d: circlePath(x + r * 0.16, y - r * 0.1, r * 0.06), fill: "#7a5cc7" });
      } else {
        extras.push({ d: circlePath(x, y, r * 0.3), fill: "#e6defa", stroke: "#7a5cc7", width: 0.45 });
        const size = r * 0.13;
        extras.push({ d: chromosomeX(x - r * 0.12, y - r * 0.08, size) + " " + chromosomeX(x + r * 0.1, y + r * 0.1, size), stroke: "#2f86c9", width: 0.7 });
        extras.push({ d: chromosomeX(x + r * 0.12, y - r * 0.1, size) + " " + chromosomeX(x - r * 0.1, y + r * 0.12, size), stroke: "#d3609a", width: 0.7 });
      }
      return { outline: circlePath(x, y, zonaInner), details: [], closed: true, extras };
    }
    case "chromosomes": {
      const count = Math.max(2, Math.min(8, Math.round((w * h) / 30)));
      const columns = Math.ceil(Math.sqrt(count));
      const rows = Math.ceil(count / columns);
      const size = Math.min(w / columns, h / rows) * 0.7;
      const marks = Array.from({ length: count }, (_, index) => chromosomeX(left + (w * ((index % columns) + 0.5)) / columns, top + (h * (Math.floor(index / columns) + 0.5)) / rows, size));
      return { outline: marks[0], details: marks.slice(1), closed: false, extras: [] };
    }
    case "heart": {
      // Anatomical outline with aorta, pulmonary trunk, septum and the groove
      // between atria and ventricles (the model labels the chambers with marks).
      const P = (u: number, v: number) => `${(left + u * w).toFixed(2)} ${(top + v * h).toFixed(2)}`;
      return {
        outline: `M ${P(0.47, 0.22)} C ${P(0.3, 0.12)} ${P(0.08, 0.2)} ${P(0.08, 0.42)} C ${P(0.08, 0.66)} ${P(0.38, 0.86)} ${P(0.6, 0.98)} C ${P(0.78, 0.82)} ${P(0.95, 0.62)} ${P(0.92, 0.4)} C ${P(0.9, 0.2)} ${P(0.68, 0.14)} ${P(0.56, 0.22)} Z`,
        details: [
          `M ${P(0.44, 0.22)} C ${P(0.42, 0.02)} ${P(0.68, -0.02)} ${P(0.72, 0.12)}`,
          `M ${P(0.56, 0.22)} C ${P(0.6, 0.08)} ${P(0.8, 0.06)} ${P(0.86, 0.14)}`,
          `M ${P(0.12, 0.47)} Q ${P(0.5, 0.56)} ${P(0.92, 0.44)}`,
          `M ${P(0.52, 0.5)} Q ${P(0.56, 0.74)} ${P(0.6, 0.95)}`,
        ],
        closed: true,
        extras: [],
      };
    }
    case "leaf": {
      const veins = Array.from({ length: 4 }, (_, index) => {
        const t = 0.25 + index * 0.17;
        const vx = left + w * 0.08 + (w * 0.84) * t;
        return `M ${vx} ${y} Q ${vx + w * 0.06} ${y - h * 0.18} ${vx + w * 0.12} ${y - h * 0.34} M ${vx} ${y} Q ${vx + w * 0.06} ${y + h * 0.18} ${vx + w * 0.12} ${y + h * 0.34}`;
      }).join(" ");
      return {
        outline: `M ${left + w * 0.08} ${y} Q ${x} ${top - h * 0.05} ${right} ${y} Q ${x} ${bottom + h * 0.05} ${left + w * 0.08} ${y} Z`,
        details: [`M ${left} ${y + h * 0.04} L ${right - w * 0.04} ${y}`, veins],
        closed: true,
        extras: [],
      };
    }
    case "chloroplast":
    case "mitochondrion": {
      // Double membrane; grana (stacks of thylakoids) in a chloroplast,
      // folded cristae in a mitochondrion.
      const r = Math.min(w, h) / 2;
      const capsule = (inset: number) => {
        const rr = r - inset;
        return `M ${left + r} ${top + inset} H ${right - r} A ${rr} ${rr} 0 0 1 ${right - r} ${bottom - inset} H ${left + r} A ${rr} ${rr} 0 0 1 ${left + r} ${top + inset} Z`;
      };
      const extras: Extra[] = [];
      let inner = capsule(Math.min(w, h) * 0.12);
      if (part.shape === "chloroplast") {
        const stacks = Math.max(3, Math.round(w / (h * 0.9)));
        for (let index = 0; index < stacks; index += 1) {
          const gx = left + r * 0.7 + ((w - r * 1.4) * (index + 0.5)) / stacks;
          for (let layer = 0; layer < 4; layer += 1) {
            const gy = y - h * 0.2 + layer * h * 0.12;
            extras.push({ d: `M ${gx - w * 0.05} ${gy} h ${w * 0.1} v ${h * 0.08} h ${-w * 0.1} Z`, fill: "#2e9a62", stroke: "#1d6e45", width: 0.2 });
          }
        }
        extras.push({ d: `M ${left + r * 0.6} ${y} L ${right - r * 0.6} ${y}`, stroke: "#1d6e45", width: 0.25 });
      } else {
        const folds = Math.max(3, Math.round(w / (r * 0.9)));
        let cristae = `M ${left + r * 0.5} ${y}`;
        for (let index = 0; index < folds; index += 1) {
          const fx = left + r * 0.5 + ((w - r) * (index + 0.5)) / folds;
          const reach = index % 2 ? -1 : 1;
          cristae += ` L ${fx - w * 0.03} ${y} L ${fx - w * 0.03} ${y + reach * h * 0.3} Q ${fx} ${y + reach * h * 0.36} ${fx + w * 0.03} ${y + reach * h * 0.3} L ${fx + w * 0.03} ${y}`;
        }
        cristae += ` L ${right - r * 0.5} ${y}`;
        inner = cristae;
      }
      return { outline: capsule(0), details: [inner], closed: true, extras };
    }
    case "sun": {
      const r = Math.min(w, h) * 0.3;
      const rays = Array.from({ length: 12 }, (_, index) => {
        const angle = (index / 12) * Math.PI * 2;
        return `M ${x + Math.cos(angle) * r * 1.3} ${y + Math.sin(angle) * r * 1.3} L ${x + Math.cos(angle) * r * 1.75} ${y + Math.sin(angle) * r * 1.75}`;
      }).join(" ");
      return { outline: circlePath(x, y, r), details: [rays], closed: true, extras: [] };
    }
    case "ground": {
      const hatch = Array.from({ length: Math.max(4, Math.round(w / 3)) }, (_, index) => {
        const hx = left + (w * (index + 0.5)) / Math.max(4, Math.round(w / 3));
        return `M ${hx} ${y} L ${hx - 2} ${y + Math.max(2, h)}`;
      }).join(" ");
      return { outline: `M ${left} ${y} L ${right} ${y}`, details: [hatch], closed: false, extras: [] };
    }
    case "neuron": {
      // Soma with dendrites on the left, myelinated axon to the right, terminals.
      const sx = left + w * 0.16;
      const sr = Math.min(h * 0.28, w * 0.1);
      const dendrites = [-2.4, -1.6, 1.6, 2.4, 3.1].map((angle) => {
        const ex = sx + Math.cos(angle) * sr * 2.4;
        const ey = y + Math.sin(angle) * sr * 2.4;
        return `M ${sx + Math.cos(angle) * sr} ${y + Math.sin(angle) * sr} Q ${(sx + ex) / 2} ${(y + ey) / 2 + 1} ${ex} ${ey} M ${ex} ${ey} l ${Math.cos(angle - 0.5) * sr} ${Math.sin(angle - 0.5) * sr}`;
      }).join(" ");
      const axonEnd = right - w * 0.08;
      const extras: Extra[] = [{ d: circlePath(sx, y, sr * 0.38), fill: "#e6defa", stroke: "#7a5cc7", width: 0.3 }];
      const sheaths = 4;
      for (let index = 0; index < sheaths; index += 1) {
        const mx = sx + sr * 1.6 + ((axonEnd - sx - sr * 2) * (index + 0.1)) / sheaths;
        extras.push({ d: `M ${mx} ${y - h * 0.08} h ${(axonEnd - sx) / sheaths * 0.7} a ${h * 0.08} ${h * 0.08} 0 0 1 0 ${h * 0.16} h ${-(axonEnd - sx) / sheaths * 0.7} a ${h * 0.08} ${h * 0.08} 0 0 1 0 ${-h * 0.16} Z`, fill: "#fbf0c4", stroke: "#c9a21c", width: 0.3 });
      }
      const terminals = [-0.25, 0, 0.25].map((spread) => `M ${axonEnd} ${y} L ${right} ${y + spread * h} m 0 0 a 0.8 0.8 0 1 0 0.01 0`).join(" ");
      return { outline: circlePath(sx, y, sr), details: [dendrites, `M ${sx + sr} ${y} L ${axonEnd} ${y}`, terminals], closed: true, extras };
    }
    case "atom": {
      // Nucleus with protons and neutrons, orbits with electrons.
      const r = Math.min(w, h) / 2;
      const extras: Extra[] = [];
      for (let index = 0; index < 6; index += 1) {
        const angle = (index / 6) * Math.PI * 2;
        extras.push({ d: circlePath(x + Math.cos(angle) * r * 0.08, y + Math.sin(angle) * r * 0.08, r * 0.07), fill: index % 2 ? "#fadadf" : "#d8ecfa", stroke: index % 2 ? "#d4425a" : "#2f86c9", width: 0.25 });
      }
      const orbits = [0, 60, 120].map((degrees) => {
        const angle = (degrees * Math.PI) / 180;
        const ex = x + Math.cos(angle) * r * 0.95;
        const ey = y + Math.sin(angle) * r * 0.35;
        extras.push({ d: circlePath(ex, ey, r * 0.05), fill: stroke });
        return `M ${x - r} ${y} a ${r} ${r * 0.38} ${degrees} 1 0 ${2 * r} 0 a ${r} ${r * 0.38} ${degrees} 1 0 ${-2 * r} 0`;
      });
      return { outline: circlePath(x, y, r * 0.2), details: orbits, closed: false, extras };
    }
    case "molecule": {
      // Bent molecule (water-like): a central atom bonded to two others at 104.5°.
      const r = Math.min(w, h) * 0.18;
      const bond = Math.min(w, h) * 0.38;
      const half = (104.5 / 2) * (Math.PI / 180);
      const a = [x - Math.sin(half) * bond, y + Math.cos(half) * bond * 0.6];
      const b = [x + Math.sin(half) * bond, y + Math.cos(half) * bond * 0.6];
      const cy = y - bond * 0.25;
      return {
        outline: circlePath(x, cy, r),
        details: [`M ${x} ${cy} L ${a[0]} ${a[1]} M ${x} ${cy} L ${b[0]} ${b[1]}`],
        closed: true,
        extras: [
          { d: circlePath(a[0], a[1], r * 0.6), fill: "#eceef1", stroke: "#6b7280", width: 0.4 },
          { d: circlePath(b[0], b[1], r * 0.6), fill: "#eceef1", stroke: "#6b7280", width: 0.4 },
        ],
      };
    }
    case "magnet": {
      return {
        outline: `M ${left} ${top} H ${right} V ${bottom} H ${left} Z`,
        details: [`M ${x} ${top} V ${bottom}`],
        closed: false,
        extras: [
          { d: `M ${left} ${top} H ${x} V ${bottom} H ${left} Z`, fill: "#fadadf" },
          { d: `M ${x} ${top} H ${right} V ${bottom} H ${x} Z`, fill: "#d8ecfa" },
          { d: "", text: { x: left + w * 0.25, y: y + h * 0.18, value: "N", size: Math.min(h * 0.55, 6) } },
          { d: "", text: { x: left + w * 0.75, y: y + h * 0.18, value: "S", size: Math.min(h * 0.55, 6) } },
        ],
      };
    }
    case "battery": {
      // Circuit symbol: long plate (+) and short plate (−) with terminals.
      return {
        outline: `M ${left} ${y} H ${x - w * 0.06} M ${x + w * 0.06} ${y} H ${right}`,
        details: [`M ${x - w * 0.06} ${top} V ${bottom} M ${x + w * 0.06} ${y - h * 0.25} V ${y + h * 0.25}`],
        closed: false,
        extras: [
          { d: "", text: { x: x - w * 0.12, y: top - 0.5, value: "+", size: 4 } },
          { d: "", text: { x: x + w * 0.12, y: top - 0.5, value: "−", size: 4 } },
        ],
      };
    }
    case "bulb": {
      const r = Math.min(w, h * 0.7) / 2;
      const cy = top + r;
      return {
        outline: `M ${x - r * 0.45} ${cy + r * 0.85} A ${r} ${r} 0 1 1 ${x + r * 0.45} ${cy + r * 0.85}`,
        details: [
          `M ${x - r * 0.3} ${cy + r * 0.85} L ${x - r * 0.15} ${cy} L ${x} ${cy + r * 0.2} L ${x + r * 0.15} ${cy} L ${x + r * 0.3} ${cy + r * 0.85}`,
          `M ${x - r * 0.45} ${cy + r * 0.85} V ${bottom} H ${x + r * 0.45} V ${cy + r * 0.85} M ${x - r * 0.45} ${cy + r * 1.05} H ${x + r * 0.45} M ${x - r * 0.45} ${cy + r * 1.2} H ${x + r * 0.45}`,
        ],
        closed: false,
        extras: [{ d: `M ${x - r * 0.45} ${cy + r * 0.85} A ${r} ${r} 0 1 1 ${x + r * 0.45} ${cy + r * 0.85} Z`, fill: "#fbf0c4" }],
      };
    }
    case "mark":
      return { outline: circlePath(x, y, 0.6), details: [], closed: true, extras: [{ d: circlePath(x, y, 0.6), fill: stroke }] };
    case "interphase":
    case "prophase":
    case "metaphase":
    case "anaphase":
    case "telophase":
    case "cytokinesis":
    case "meiosis-cells":
      return divisionStage(part);
    case "cellcycle":
      return cellCycle(part);
    default:
      return null;
  }
}

const MATERNAL = "#d3609a";
const PATERNAL = "#2f86c9";
const SPINDLE = "#9aa3ad";

/** One duplicated chromosome: two sister chromatids joined at the centromere. */
function duplicated(cx: number, cy: number, size: number, vertical = true): string {
  const half = size / 2;
  const gap = size * 0.18;
  return vertical
    ? `M ${cx - gap} ${cy - half} Q ${cx - gap * 0.2} ${cy} ${cx - gap} ${cy + half} M ${cx + gap} ${cy - half} Q ${cx + gap * 0.2} ${cy} ${cx + gap} ${cy + half}`
    : `M ${cx - half} ${cy - gap} Q ${cx} ${cy - gap * 0.2} ${cx + half} ${cy - gap} M ${cx - half} ${cy + gap} Q ${cx} ${cy + gap * 0.2} ${cx + half} ${cy + gap}`;
}


/**
 * Cell division stages (mitosis read left to right). Each stage is drawn as a
 * cell with what defines it: chromatin in interphase; condensed duplicated
 * chromosomes and centrosomes in prophase; chromosomes aligned on the
 * equatorial plate with the spindle in metaphase; sister chromatids pulled to
 * opposite poles in anaphase; two nuclei re-forming and the furrow in
 * telophase; two identical daughter cells after cytokinesis. Homologous
 * chromosomes are coloured by origin (maternal/paternal).
 */
function divisionStage(part: OmegaXSketchPart): { outline: string; details: string[]; closed: boolean; extras: Extra[] } {
  const { x, y, w, h } = part;
  const r = Math.min(w, h) / 2;
  const size = r * 0.34;
  const extras: Extra[] = [];
  const add = (d: string, color: string, width = 0.75) => extras.push({ d, stroke: color, width });
  const poles = (spread: number) => {
    extras.push({ d: circlePath(x - spread, y, r * 0.06), fill: "#6b7280" });
    extras.push({ d: circlePath(x + spread, y, r * 0.06), fill: "#6b7280" });
  };
  switch (part.shape) {
    case "interphase": {
      extras.push({ d: circlePath(x, y, r * 0.42), fill: "#e6defa", stroke: "#7a5cc7", width: 0.45 });
      const random = seeded(part.id);
      let chromatin = "";
      for (let index = 0; index < 5; index += 1) {
        const sx = x + (random() - 0.5) * r * 0.5;
        const sy = y + (random() - 0.5) * r * 0.5;
        chromatin += ` M ${sx} ${sy} q ${r * 0.08} ${-r * 0.1} ${r * 0.16} 0 t ${r * 0.16} 0`;
      }
      add(chromatin, "#7a5cc7", 0.4);
      return { outline: circlePath(x, y, r), details: [], closed: true, extras };
    }
    case "prophase": {
      extras.push({ d: circlePath(x, y, r * 0.48), stroke: "#7a5cc7", width: 0.35 });
      poles(r * 0.72);
      add(duplicated(x - r * 0.18, y - r * 0.15, size), MATERNAL);
      add(duplicated(x + r * 0.12, y - r * 0.2, size), PATERNAL);
      add(duplicated(x - r * 0.1, y + r * 0.2, size), PATERNAL);
      add(duplicated(x + r * 0.2, y + r * 0.15, size), MATERNAL);
      return { outline: circlePath(x, y, r), details: [], closed: true, extras };
    }
    case "metaphase": {
      const spread = r * 0.8;
      poles(spread);
      const rows = [-0.42, -0.14, 0.14, 0.42];
      let spindle = "";
      for (const row of rows) spindle += ` M ${x - spread} ${y} L ${x} ${y + row * r} M ${x + spread} ${y} L ${x} ${y + row * r}`;
      add(spindle, SPINDLE, 0.25);
      add(`M ${x} ${y - r * 0.85} L ${x} ${y + r * 0.85}`, "#c9a21c", 0.3);
      rows.forEach((row, index) => add(duplicated(x, y + row * r, size * 0.8, false), index % 2 ? PATERNAL : MATERNAL));
      return { outline: circlePath(x, y, r), details: [], closed: true, extras };
    }
    case "anaphase": {
      const rx = r * 1.12;
      const ry = r * 0.9;
      const spread = rx * 0.82;
      poles(spread);
      const rows = [-0.4, -0.13, 0.13, 0.4];
      let spindle = "";
      for (const row of rows) spindle += ` M ${x - spread} ${y} L ${x - r * 0.35} ${y + row * r} M ${x + spread} ${y} L ${x + r * 0.35} ${y + row * r}`;
      add(spindle, SPINDLE, 0.25);
      rows.forEach((row, index) => {
        const color = index % 2 ? PATERNAL : MATERNAL;
        add(pulledSide(x - r * 0.38, y + row * r, size * 0.7, -1), color);
        add(pulledSide(x + r * 0.38, y + row * r, size * 0.7, 1), color);
      });
      return { outline: ellipsePath(x, y, rx, ry), details: [], closed: true, extras };
    }
    case "telophase": {
      const rx = r * 1.2;
      const ry = r * 0.85;
      const furrow = r * 0.18;
      const outline = `M ${x} ${y - ry + furrow} C ${x - rx * 0.4} ${y - ry * 1.15} ${x - rx} ${y - ry} ${x - rx} ${y} C ${x - rx} ${y + ry} ${x - rx * 0.4} ${y + ry * 1.15} ${x} ${y + ry - furrow} C ${x + rx * 0.4} ${y + ry * 1.15} ${x + rx} ${y + ry} ${x + rx} ${y} C ${x + rx} ${y - ry} ${x + rx * 0.4} ${y - ry * 1.15} ${x} ${y - ry + furrow} Z`;
      for (const side of [-1, 1]) {
        const nx = x + side * rx * 0.55;
        extras.push({ d: circlePath(nx, y, r * 0.3), fill: "#e6defa", stroke: "#7a5cc7", width: 0.4 });
        add(`M ${nx - r * 0.15} ${y - r * 0.05} q ${r * 0.08} ${-r * 0.1} ${r * 0.16} 0 M ${nx - r * 0.05} ${y + r * 0.1} q ${r * 0.08} ${-r * 0.1} ${r * 0.16} 0`, MATERNAL, 0.4);
        add(`M ${nx - r * 0.12} ${y + r * 0.02} q ${r * 0.08} ${r * 0.1} ${r * 0.16} 0`, PATERNAL, 0.4);
      }
      return { outline, details: [], closed: true, extras };
    }
    case "cytokinesis":
    case "meiosis-cells": {
      // Two identical daughter cells (mitosis), or four haploid cells (meiosis).
      const count = part.shape === "cytokinesis" ? 2 : 4;
      const cellR = part.shape === "cytokinesis" ? Math.min(w / 4.4, h / 2.2) : Math.min(w / 8.8, h / 2.2);
      let outline = "";
      for (let index = 0; index < count; index += 1) {
        const cx = x + (index - (count - 1) / 2) * cellR * 2.3;
        outline += " " + circlePath(cx, y, cellR);
        extras.push({ d: circlePath(cx, y, cellR * 0.42), fill: "#e6defa", stroke: "#7a5cc7", width: 0.4 });
        if (count === 2) {
          add(`M ${cx - cellR * 0.2} ${y - cellR * 0.05} q ${cellR * 0.1} ${-cellR * 0.12} ${cellR * 0.2} 0`, MATERNAL, 0.45);
          add(`M ${cx - cellR * 0.05} ${y + cellR * 0.12} q ${cellR * 0.1} ${-cellR * 0.12} ${cellR * 0.2} 0`, PATERNAL, 0.45);
        } else {
          // Haploid: one chromosome of each pair, mixed origin.
          add(`M ${cx - cellR * 0.1} ${y - cellR * 0.15} l 0 ${cellR * 0.3}`, index % 2 ? PATERNAL : MATERNAL, 0.6);
          add(`M ${cx + cellR * 0.12} ${y - cellR * 0.12} l 0 ${cellR * 0.26}`, index < 2 ? MATERNAL : PATERNAL, 0.6);
        }
      }
      return { outline: outline.trim(), details: [], closed: true, extras };
    }
    default:
      return { outline: circlePath(x, y, r), details: [], closed: true, extras };
  }
}

/** Chromatids moving to a pole, drawn as V shapes pointing toward that pole. */
function pulledSide(cx: number, cy: number, size: number, toward: -1 | 1): string {
  return `M ${cx - toward * size * 0.55} ${cy - size * 0.35} L ${cx} ${cy} L ${cx - toward * size * 0.55} ${cy + size * 0.35}`;
}

/**
 * The cell cycle as a wheel: G1, S (DNA replication), G2 and M (mitosis), with
 * the exit from G1 to G0 (cells that stop dividing, such as mature neurons).
 */
function cellCycle(part: OmegaXSketchPart): { outline: string; details: string[]; closed: boolean; extras: Extra[] } {
  const { x, y, w, h } = part;
  const r = Math.min(w * 0.62, h) / 2;
  const phases: Array<{ name: string; from: number; to: number; color: string }> = [
    { name: "G1", from: -90, to: 40, color: "#d7f1e2" },
    { name: "S", from: 40, to: 150, color: "#d8ecfa" },
    { name: "G2", from: 150, to: 225, color: "#fbf0c4" },
    { name: "M", from: 225, to: 270, color: "#fadadf" },
  ];
  const point = (angle: number, radius: number) => [x + Math.cos((angle * Math.PI) / 180) * radius, y + Math.sin((angle * Math.PI) / 180) * radius];
  const extras: Extra[] = [];
  for (const phase of phases) {
    const [ox1, oy1] = point(phase.from, r);
    const [ox2, oy2] = point(phase.to, r);
    const [ix1, iy1] = point(phase.from, r * 0.55);
    const [ix2, iy2] = point(phase.to, r * 0.55);
    const large = phase.to - phase.from > 180 ? 1 : 0;
    extras.push({ d: `M ${ox1} ${oy1} A ${r} ${r} 0 ${large} 1 ${ox2} ${oy2} L ${ix2} ${iy2} A ${r * 0.55} ${r * 0.55} 0 ${large} 0 ${ix1} ${iy1} Z`, fill: phase.color, stroke: "#6b7280", width: 0.3 });
    const [tx, ty] = point((phase.from + phase.to) / 2, r * 0.78);
    extras.push({ d: "", text: { x: tx, y: ty + 1.4, value: phase.name, size: phase.name === "S" || phase.name === "M" ? 4.2 : 3.8 } });
  }
  // Direction of the cycle and the exit to G0.
  const [ax, ay] = point(-20, r * 1.08);
  const [bx, by] = point(10, r * 1.08);
  const exitFrom = point(-40, r);
  const g0 = [x + r * 1.45, y - r * 0.7];
  extras.push({ d: `M ${ax} ${ay} A ${r * 1.08} ${r * 1.08} 0 0 1 ${bx} ${by} l -1.6 -0.6 M ${bx} ${by} l 0.2 -1.7`, stroke: "#444", width: 0.4 });
  extras.push({ d: `M ${exitFrom[0]} ${exitFrom[1]} Q ${g0[0] - r * 0.2} ${g0[1] + r * 0.1} ${g0[0] - r * 0.22} ${g0[1]} l -1.5 -1 M ${g0[0] - r * 0.22} ${g0[1]} l -1.6 0.9`, stroke: "#d4425a", width: 0.5 });
  extras.push({ d: circlePath(g0[0], g0[1], r * 0.2), fill: "#eceef1", stroke: "#6b7280", width: 0.35 });
  extras.push({ d: "", text: { x: g0[0], y: g0[1] + 1.4, value: "G0", size: 3.8 } });
  extras.push({ d: "", text: { x, y: y - 0.6, value: "Interfase", size: 3 } });
  extras.push({ d: "", text: { x, y: y + 3, value: "(G1 + S + G2)", size: 2.2 } });
  return { outline: circlePath(x, y, r), details: [], closed: false, extras };
}

function shapePaths(part: OmegaXSketchPart): { outline: string; details: string[]; closed: boolean; extras?: Extra[] } {
  const rich = illustration(part, STROKE[part.color]);
  if (rich) return rich;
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
    default:
      return { outline: "", details: [], closed: false };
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
    const rotated = (point: [number, number]): [number, number] => {
      if (!part.angle) return point;
      const radians = (part.angle * Math.PI) / 180;
      const dx = point[0] - part.x;
      const dy = point[1] - part.y;
      return [part.x + dx * Math.cos(radians) - dy * Math.sin(radians), part.y + dx * Math.sin(radians) + dy * Math.cos(radians)];
    };
    const anchor: [number, number] = part.shape === "line" || part.shape === "arrow"
      ? [(part.x + (part.x2 ?? part.x)) / 2, (part.y + (part.y2 ?? part.y)) / 2]
      : rotated(edge);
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

/** Extent of a part on the canvas, connectors included. */
function extent(part: OmegaXSketchPart) {
  if ((part.shape === "line" || part.shape === "arrow") && part.x2 !== undefined && part.y2 !== undefined) {
    return { l: Math.min(part.x, part.x2), r: Math.max(part.x, part.x2), t: Math.min(part.y, part.y2), b: Math.max(part.y, part.y2) };
  }
  return { l: part.x - part.w / 2, r: part.x + part.w / 2, t: part.y - part.h / 2, b: part.y + part.h / 2 };
}

/**
 * A figure with no enclosing outline (stages side by side, a circuit, a free
 * body diagram) is scaled and centred as a whole so it fills the canvas and
 * nothing falls off it, keeping every proportion and relative position.
 */
/**
 * Connectors ("connect" action) join two parts edge to edge along the line
 * between their centres, computed after layout so they follow the parts.
 */
export function resolveConnectors(parts: OmegaXSketchItem[]): OmegaXSketchItem[] {
  const byId = new Map(parts.map((part) => [part.id, part]));
  const edge = (part: OmegaXSketchPart, dx: number, dy: number) => {
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    // Distance from the centre to the ellipse boundary in that direction, plus a gap.
    const rx = Math.max(0.5, part.w / 2);
    const ry = Math.max(0.5, part.h / 2);
    const radius = 1 / Math.sqrt((ux / rx) ** 2 + (uy / ry) ** 2);
    return [part.x + ux * (radius + 1.2), part.y + uy * (radius + 1.2)] as const;
  };
  return parts.flatMap((part) => {
    if (!part.from || !part.to) return [part];
    const from = byId.get(part.from);
    const to = byId.get(part.to);
    if (!from || !to) return [];
    const [x, y] = edge(from, to.x - from.x, to.y - from.y);
    const [x2, y2] = edge(to, from.x - to.x, from.y - to.y);
    return [{ ...part, shape: "arrow" as const, x, y, x2, y2, w: 1, h: 1 }];
  });
}

export function fitToCanvas(parts: OmegaXSketchPart[]): OmegaXSketchPart[] {
  if (!parts.length) return parts;
  const boxes = parts.map(extent);
  const l = Math.min(...boxes.map((box) => box.l));
  const r = Math.max(...boxes.map((box) => box.r));
  const t = Math.min(...boxes.map((box) => box.t));
  const b = Math.max(...boxes.map((box) => box.b));
  const width = Math.max(1, r - l);
  const height = Math.max(1, b - t);
  const scale = Math.min(2.4, 92 / width, 70 / height);
  const ox = 50 - ((l + r) / 2) * scale;
  const oy = 37.5 - ((t + b) / 2) * scale;
  return parts.map((part) => ({
    ...part,
    x: ox + part.x * scale,
    y: oy + part.y * scale,
    w: part.w * scale,
    h: part.h * scale,
    ...(part.x2 !== undefined ? { x2: ox + part.x2 * scale } : {}),
    ...(part.y2 !== undefined ? { y2: oy + part.y2 * scale } : {}),
  }));
}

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
  const candidate = input
    .filter((part) => CLOSED.has(part.shape) && part.w * part.h >= 100 * 75 * 0.12)
    .sort((a, b) => b.w * b.h - a.w * a.h)[0];
  // It is an enclosing outline (a cell membrane) only if the model put other
  // parts inside it. A staged process (gametes → fertilization → zygote) has
  // no enclosing outline: the whole figure is fitted to the canvas instead.
  const enclosed = candidate ? input.filter((part) => part !== candidate
    && ((part.x - candidate.x) / (candidate.w / 2)) ** 2 + ((part.y - candidate.y) / (candidate.h / 2)) ** 2 <= 1).length : 0;
  if (!candidate || enclosed < 2) return fitToCanvas(input);
  const container0 = candidate;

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
  const isInner = (part: OmegaXSketchPart) => part !== container && part.shape !== "line" && part.shape !== "arrow" && part.shape !== "mark"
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
export function OmegaXSketch({ id, title, parts: rawParts, pointed, maxHeight }: { id: string; title: string; parts: OmegaXSketchItem[]; pointed?: string; maxHeight?: number }) {
  // Connectors are not laid out themselves: they are drawn between the parts
  // they join, after those parts have their final place.
  const connectors = rawParts.filter((part) => part.from && part.to);
  const parts = resolveConnectors([...containParts(rawParts.filter((part) => !(part.from && part.to))), ...connectors]);
  // A connector's label is written right over its arrow, like a teacher would.
  const connectorLabels = parts.filter((part) => part.from && part.to && part.label);
  const labels = placeLabels(parts.filter((part) => !(part.from && part.to)), title);
  const hasTop = labels.some((item) => item.side === "top");
  const hasBottom = labels.some((item) => item.side === "bottom");
  const lowest = Math.max(75, ...labels.filter((item) => item.side !== "bottom").map((item) => item.at[1] + 3));
  const viewTop = (hasTop ? -10 : -2) - (title ? 8 : 0);
  const viewHeight = lowest + (hasBottom ? 10 : 2) - viewTop;
  // The canvas widens to fit the longest side label, so no label is clipped.
  const lefts = labels.map(({ part, side, at }) => side === "left" ? at[0] - labelWidth(part.label) : side === "right" ? at[0] : at[0] - labelWidth(part.label) / 2);
  const rights = labels.map(({ part, side, at }) => side === "right" ? at[0] + labelWidth(part.label) : side === "left" ? at[0] : at[0] + labelWidth(part.label) / 2);
  const viewLeft = Math.min(-2, ...lefts) - 2;
  const viewRight = Math.max(102, ...rights) + 2;
  return (
    <svg viewBox={`${viewLeft} ${viewTop} ${viewRight - viewLeft} ${viewHeight}`} className="omx-sketch w-full" style={maxHeight ? { maxHeight } : undefined} role="img" aria-label={title || "Dibujo"} data-sketch={id}>
      {title ? <text x="50" y={viewTop + 6} textAnchor="middle" fontSize="4.6" fontWeight="700" className="omx-sketch-title">{title}</text> : null}
      {parts.map((part, index) => {
        const { outline, details, closed, extras = [] } = shapePaths(part);
        const isPointed = pointed === part.id;
        return (
          <g key={part.id} className={"omx-sketch-part" + (isPointed ? " is-pointed" : "")} style={{ ["--omx-part-delay" as string]: `${Math.min(index, 1) * 120}ms` }}
            transform={part.angle ? `rotate(${part.angle} ${part.x} ${part.y})` : undefined}>
            {closed && (part.fill || extras.length) ? <path d={outline} fill={FILL[part.color]} className="omx-sketch-fill" /> : null}
            {extras.filter((extra) => extra.fill && !extra.text).map((extra, extraIndex) => (
              <path key={"f" + extraIndex} d={extra.d} fill={extra.fill} fillRule={extra.evenOdd ? "evenodd" : undefined} className="omx-sketch-fill" />
            ))}
            <path d={outline} pathLength={1} fill="none" stroke={STROKE[part.color]} strokeWidth={part.shape === "dots" ? 1.1 : 0.7} strokeLinecap="round" strokeLinejoin="round" className="omx-sketch-stroke" />
            {details.map((detail, detailIndex) => (
              <path key={detailIndex} d={detail} pathLength={1} fill="none" stroke={STROKE[part.color]} strokeWidth={part.shape === "dots" ? 1.1 : 0.5} strokeLinecap="round" strokeLinejoin="round" className="omx-sketch-stroke omx-sketch-detail" />
            ))}
            {extras.filter((extra) => extra.stroke && !extra.text).map((extra, extraIndex) => (
              <path key={"s" + extraIndex} d={extra.d} fill="none" fillRule={extra.evenOdd ? "evenodd" : undefined} stroke={extra.stroke} strokeWidth={extra.width ?? 0.4} strokeLinecap="round" pathLength={1} className="omx-sketch-stroke omx-sketch-detail" />
            ))}
            {extras.filter((extra) => extra.text).map((extra, extraIndex) => (
              <text key={"t" + extraIndex} x={extra.text!.x} y={extra.text!.y} textAnchor="middle" fontSize={extra.text!.size} fontWeight="700" className="omx-sketch-glyph">{extra.text!.value}</text>
            ))}
            {isPointed ? <path d={closed ? outline : `M ${part.x - part.w / 2 - 2} ${part.y} a ${part.w / 2 + 2} ${part.h / 2 + 2} 0 1 0 ${part.w + 4} 0 a ${part.w / 2 + 2} ${part.h / 2 + 2} 0 1 0 ${-(part.w + 4)} 0`} fill="none" stroke={STROKE[part.color]} strokeWidth="1.6" className="omx-sketch-pulse" /> : null}
          </g>
        );
      })}
      {connectorLabels.map((part) => {
        // Above the arrow, and above the two things it joins when they are
        // close together, so the words never sit on top of a drawing.
        const ends = parts.filter((other) => other.id === part.from || other.id === part.to);
        const clear = Math.min(...ends.map((other) => other.y - other.h / 2));
        const midY = (part.y + (part.y2 ?? part.y)) / 2;
        const y = Math.min(midY - 2, Number.isFinite(clear) ? clear - 2 : midY - 2);
        return <text key={"cl-" + part.id} x={(part.x + (part.x2 ?? part.x)) / 2} y={y} textAnchor="middle" fontSize="3.3" className="omx-sketch-text">{part.label}</text>;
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
