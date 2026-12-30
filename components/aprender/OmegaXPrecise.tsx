"use client";

import type { OmegaXInclineForce, OmegaXPlotFunction, OmegaXPlotPoint } from "@/lib/ai/omegax-stream-protocol";
import { compileOmegaXFunction } from "@/lib/ai/omegax-math";
import { analyzePlot } from "@/lib/ai/omegax-plot-analysis";
import { placeLabels } from "@/lib/ai/omegax-label-place";

/**
 * Precision engine (SVG): figures whose geometry is COMPUTED, not sketched.
 * A plot samples the real function; an inclined plane derives every vector
 * from the angle. Both draw themselves in stroke by stroke like the rest of
 * the board and stay sharp at any zoom.
 */

const INK = "#2b2b2b";
const COLORS: Record<OmegaXPlotFunction["color"], string> = {
  blue: "#2f86c9", red: "#d4425a", green: "#2e9a62", purple: "#7a5cc7", orange: "#e0802c",
};

/** "Nice" tick step for an axis range: 1, 2 or 5 × 10^k, about 6–16 ticks. */
export function niceStep(span: number): number {
  const raw = span / 8;
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  return (unit >= 5 ? 5 : unit >= 2 ? 2 : 1) * power;
}

/** Samples f on [x0, x1] into SVG path segments, breaking where it is undefined or leaves the view. */
export function samplePath(f: (x: number) => number, xr: [number, number], yr: [number, number], toX: (x: number) => number, toY: (y: number) => number, samples = 240): string {
  const span = yr[1] - yr[0];
  let d = "";
  let drawing = false;
  for (let index = 0; index <= samples; index += 1) {
    const x = xr[0] + ((xr[1] - xr[0]) * index) / samples;
    const y = f(x);
    // Outside a generous band (or not a number): lift the pen, so asymptotes are not joined.
    if (!Number.isFinite(y) || y < yr[0] - span * 2 || y > yr[1] + span * 2) {
      drawing = false;
      continue;
    }
    // No clamping (that drew flat lines along the edge): the plot clips to its frame.
    d += (drawing ? " L " : " M ") + toX(x).toFixed(2) + " " + toY(y).toFixed(2);
    drawing = true;
  }
  return d.trim();
}

/** Decimal comma and a real minus sign, as Colombian textbooks write them. */
const format = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, "")).replace(".", ",").replace("-", "−");

export function OmegaXPlot({ id, title, functions, x: xr, y: yr, points: givenPoints, maxHeight }: { id: string; title: string; functions: OmegaXPlotFunction[]; x: [number, number]; y: [number, number]; points: OmegaXPlotPoint[]; maxHeight?: number }) {
  let points = givenPoints;
  const W = 160;
  const H = 120;
  const pad = { l: 12, r: 6, t: title ? 14 : 5, b: 10 };
  const toX = (x: number) => pad.l + ((x - xr[0]) / (xr[1] - xr[0])) * (W - pad.l - pad.r);
  const toY = (y: number) => H - pad.b - ((y - yr[0]) / (yr[1] - yr[0])) * (H - pad.t - pad.b);
  const xStep = niceStep(xr[1] - xr[0]);
  const yStep = niceStep(yr[1] - yr[0]);
  const xTicks: number[] = [];
  for (let v = Math.ceil(xr[0] / xStep) * xStep; v <= xr[1] + 1e-9; v += xStep) xTicks.push(Number(v.toFixed(10)));
  const yTicks: number[] = [];
  for (let v = Math.ceil(yr[0] / yStep) * yStep; v <= yr[1] + 1e-9; v += yStep) yTicks.push(Number(v.toFixed(10)));
  // Axes sit at 0 when 0 is in view, otherwise on the edge.
  const axisY = toY(Math.min(yr[1], Math.max(yr[0], 0)));
  const axisX = toX(Math.min(xr[1], Math.max(xr[0], 0)));
  const markerId = "omx-plot-arrow-" + id;
  const compiled = functions.map((fn) => ({ ...fn, f: compileOmegaXFunction(fn.expr) }));
  // Vertex, roots and intersections come from the formulas; the ones the tutor already marked are not drawn twice.
  const given = points;
  const computed = analyzePlot(compiled, xr, yr).filter((k) => !given.some((p) => Math.abs(p.x - k.x) < (xr[1] - xr[0]) * 0.04 && Math.abs(p.y - k.y) < (yr[1] - yr[0]) * 0.04));
  points = [...given, ...computed.map((k, i) => ({ x: k.x, y: k.y, label: String(i + 1) }))].filter((p) => p.x >= xr[0] && p.x <= xr[1] && p.y >= yr[0] && p.y <= yr[1]);
  const labelOf = (p: OmegaXPlotPoint) => p.label || `(${format(p.x)}, ${format(p.y)})`;
  // Point labels avoid the curves, the axis numbers and each other; without a free spot the panel still lists the point.
  const occupied: Array<[number, number, number, number]> = [
    ...compiled.flatMap((fn) => { const f = fn.f; return f ? Array.from({ length: 160 }, (_, i) => { const x = xr[0] + ((xr[1] - xr[0]) * i) / 159; return [toX(x), toY(f(x))]; }).filter(([, y]) => Number.isFinite(y) && y > pad.t && y < H - pad.b).map(([x, y]): [number, number, number, number] => [x - 0.5, y - 0.5, x + 0.5, y + 0.5]) : []; }),
    [pad.l, axisY, W - pad.r, axisY + 4], [axisX - 5, pad.t, axisX, H - pad.b],
  ];
  const spots = placeLabels(points.map((p) => ({ x: toX(p.x), y: toY(p.y), w: labelOf(p).length * 1.6 + 0.6, h: 3.6, r: 1.3 })), { w: W, h: H }, occupied);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="omx-precise w-full" style={maxHeight ? { maxHeight } : undefined} role="img" aria-label={title || functions.map((fn) => fn.label).join(", ")}>
      <defs>
        <clipPath id={markerId + "-clip"}><rect x={toX(xr[0])} y={toY(yr[1])} width={toX(xr[1]) - toX(xr[0])} height={toY(yr[0]) - toY(yr[1])} /></clipPath>
        <marker id={markerId} markerWidth="4" markerHeight="4" refX="3.4" refY="2" orient="auto"><path d="M0,0 L4,2 L0,4 z" fill={INK} /></marker>
      </defs>
      {title ? <text x={W / 2} y={7} textAnchor="middle" fontSize="5" fontWeight="700" className="omx-precise-title">{title}</text> : null}
      {/* Grid */}
      <g className="omx-precise-grid">
        {xTicks.map((v) => <line key={"gx" + v} x1={toX(v)} x2={toX(v)} y1={toY(yr[0])} y2={toY(yr[1])} stroke="#e4e6ea" strokeWidth="0.25" />)}
        {yTicks.map((v) => <line key={"gy" + v} y1={toY(v)} y2={toY(v)} x1={toX(xr[0])} x2={toX(xr[1])} stroke="#e4e6ea" strokeWidth="0.25" />)}
      </g>
      {/* Axes with arrows and numbered ticks */}
      <path d={`M ${toX(xr[0])} ${axisY} L ${toX(xr[1]) + 2} ${axisY}`} stroke={INK} strokeWidth="0.5" markerEnd={`url(#${markerId})`} pathLength={1} className="omx-draw" />
      <path d={`M ${axisX} ${toY(yr[0])} L ${axisX} ${toY(yr[1]) - 2}`} stroke={INK} strokeWidth="0.5" markerEnd={`url(#${markerId})`} pathLength={1} className="omx-draw" />
      <text x={toX(xr[1]) + 1} y={axisY + 4.5} fontSize="4.4" className="omx-precise-axis">x</text>
      <text x={axisX + 1.5} y={toY(yr[1]) - 1} fontSize="4.4" className="omx-precise-axis">y</text>
      {xTicks.filter((v) => Math.abs(v) > 1e-9).map((v) => (
        <g key={"tx" + v}>
          <line x1={toX(v)} x2={toX(v)} y1={axisY - 0.9} y2={axisY + 0.9} stroke={INK} strokeWidth="0.3" />
          <text x={toX(v)} y={axisY + 4.2} textAnchor="middle" fontSize="3.3" className="omx-precise-tick">{format(v)}</text>
        </g>
      ))}
      {yTicks.filter((v) => Math.abs(v) > 1e-9).map((v) => (
        <g key={"ty" + v}>
          <line y1={toY(v)} y2={toY(v)} x1={axisX - 0.9} x2={axisX + 0.9} stroke={INK} strokeWidth="0.3" />
          <text x={axisX - 1.6} y={toY(v) + 0.9} textAnchor="end" fontSize="3.3" className="omx-precise-tick">{format(v)}</text>
        </g>
      ))}
      {/* Curves, computed from the formula */}
      {compiled.map((fn, index) => fn.f ? (
        <g key={"f" + index}>
          <path clipPath={`url(#${markerId}-clip)`} d={samplePath(fn.f, xr, yr, toX, toY)} fill="none" stroke={COLORS[fn.color]} strokeWidth="0.9" strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="omx-draw omx-precise-curve" style={{ animationDelay: `${500 + index * 500}ms` }} />
        </g>
      ) : null)}
      {/* Key points: dashed guides to both axes, dot and coordinate label */}
      {points.map((p, index) => (
        <g key={"p" + index} className="omx-precise-point" style={{ animationDelay: `${1400 + index * 350}ms` }}>
          {Math.abs(p.y) > 1e-9 ? <line x1={toX(p.x)} x2={toX(p.x)} y1={toY(p.y)} y2={axisY} stroke="#d4425a" strokeWidth="0.3" strokeDasharray="1 1" /> : null}
          {Math.abs(p.x) > 1e-9 ? <line y1={toY(p.y)} y2={toY(p.y)} x1={toX(p.x)} x2={axisX} stroke="#d4425a" strokeWidth="0.3" strokeDasharray="1 1" /> : null}
          <circle cx={toX(p.x)} cy={toY(p.y)} r="1.3" fill="#d4425a" />
          {spots[index] ? <text x={spots[index].x} y={spots[index].y} textAnchor={spots[index].anchor} fontSize="3.2" className="omx-precise-label">{labelOf(p)}</text> : null}
        </g>
      ))}
    </svg>
  );
}

const FORCE_STYLE: Record<Exclude<OmegaXInclineForce, "components">, { color: string; label: string }> = {
  weight: { color: "#7a5cc7", label: "mg" },
  normal: { color: "#2f86c9", label: "N" },
  friction: { color: "#e0802c", label: "f" },
  applied: { color: "#d4425a", label: "F" },
};

/**
 * Inclined plane: the ramp, a block resting on it (rotated with the slope)
 * and the forces on the block, all from the angle θ: weight straight down,
 * normal perpendicular to the surface, friction along the surface against the
 * motion, applied force up the slope, and (optionally) the weight's
 * components mg·sinθ along and mg·cosθ into the surface.
 */
export function OmegaXIncline({ id, title, angle, forces, motion, maxHeight }: { id: string; title: string; angle: number; forces: OmegaXInclineForce[]; motion?: "up" | "down" | "rest"; maxHeight?: number }) {
  const W = 160;
  const H = 110;
  const theta = (angle * Math.PI) / 180;
  // Ramp: right angle at bottom-right, slope rising to the right.
  const baseY = H - 14;
  const left = 18;
  const run = 116;
  const rise = Math.min(run * Math.tan(theta), H - 34);
  const runUsed = rise / Math.tan(theta);
  const x0 = left + (run - runUsed);
  const x1 = left + run;
  const top = baseY - rise;
  // Unit vectors: along the slope (up the ramp) and the outward normal.
  const ux = Math.cos(theta);
  const uy = -Math.sin(theta);
  const nx = -Math.sin(theta);
  const ny = -Math.cos(theta);
  // Block centred at 55 % of the slope, sitting on it.
  const size = 16;
  const t = 0.55;
  const sx = x0 + (x1 - x0) * t;
  const sy = baseY - rise * t;
  const cx = sx + nx * (size / 2);
  const cy = sy + ny * (size / 2);
  const L = 26;
  const arrow = (fx: number, fy: number, dx: number, dy: number, length: number) => ({ x1: fx, y1: fy, x2: fx + dx * length, y2: fy + dy * length });
  const vectors: Array<{ key: string; color: string; label: string; v: ReturnType<typeof arrow>; dashed?: boolean }> = [];
  if (forces.includes("weight")) vectors.push({ key: "weight", ...FORCE_STYLE.weight, v: arrow(cx, cy, 0, 1, L) });
  if (forces.includes("normal")) vectors.push({ key: "normal", ...FORCE_STYLE.normal, v: arrow(cx, cy, nx, ny, L * Math.cos(theta)) });
  if (forces.includes("applied")) vectors.push({ key: "applied", ...FORCE_STYLE.applied, v: arrow(cx + ux * (size / 2), cy + uy * (size / 2), ux, uy, L * 0.9) });
  if (forces.includes("friction")) {
    // Friction opposes the motion (or the tendency to slide down when at rest).
    const direction = motion === "up" ? -1 : 1;
    vectors.push({ key: "friction", ...FORCE_STYLE.friction, v: arrow(sx, sy, ux * direction, uy * direction, L * 0.55) });
  }
  if (forces.includes("components")) {
    vectors.push({ key: "parallel", color: "#9aa3ad", label: "mg sen θ", v: arrow(cx, cy, -ux, -uy, L * Math.sin(theta)), dashed: true });
    vectors.push({ key: "perpendicular", color: "#9aa3ad", label: "mg cos θ", v: arrow(cx, cy, -nx, -ny, L * Math.cos(theta)), dashed: true });
  }
  const markerFor = (color: string) => "omx-incline-" + id + "-" + color.slice(1);
  const colors = [...new Set(vectors.map((vector) => vector.color))];
  const arcR = 12;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="omx-precise w-full" style={maxHeight ? { maxHeight } : undefined} role="img" aria-label={title || "Plano inclinado"}>
      <defs>
        {colors.map((color) => (
          <marker key={color} id={markerFor(color)} markerWidth="4" markerHeight="4" refX="3.4" refY="2" orient="auto"><path d="M0,0 L4,2 L0,4 z" fill={color} /></marker>
        ))}
      </defs>
      {title ? <text x={W / 2} y={7} textAnchor="middle" fontSize="5" fontWeight="700" className="omx-precise-title">{title}</text> : null}
      {/* Ground hatching and the ramp */}
      <path d={`M ${x0 - 8} ${baseY} L ${x1 + 8} ${baseY}`} stroke={INK} strokeWidth="0.5" />
      {Array.from({ length: 14 }, (_, index) => <path key={index} d={`M ${x0 - 6 + index * 9.6} ${baseY} l -2.4 3`} stroke="#9aa3ad" strokeWidth="0.3" />)}
      <path d={`M ${x0} ${baseY} L ${x1} ${top} L ${x1} ${baseY} Z`} fill="#f3efe6" stroke={INK} strokeWidth="0.6" strokeLinejoin="round" pathLength={1} className="omx-draw" />
      {/* Right-angle marker and the angle θ at the base */}
      <path d={`M ${x1 - 4} ${baseY} L ${x1 - 4} ${baseY - 4} L ${x1} ${baseY - 4}`} fill="none" stroke={INK} strokeWidth="0.35" />
      <path d={`M ${x0 + arcR} ${baseY} A ${arcR} ${arcR} 0 0 0 ${x0 + arcR * Math.cos(theta)} ${baseY - arcR * Math.sin(theta)}`} fill="none" stroke="#d4425a" strokeWidth="0.45" />
      <text x={x0 + (arcR + 3) * Math.cos(theta / 2)} y={baseY - (arcR + 3) * Math.sin(theta / 2) + 1.4} fontSize="4" fill="#d4425a" className="omx-precise-label">θ = {format(angle)}°</text>
      {/* The block, rotated with the slope */}
      <g transform={`rotate(${-angle} ${cx} ${cy})`}>
        <rect x={cx - size / 2} y={cy - size / 2} width={size} height={size} rx="1" fill="#d8ecfa" stroke="#2f86c9" strokeWidth="0.6" />
        <text x={cx} y={cy + 1.6} textAnchor="middle" fontSize="4.4" className="omx-precise-label">m</text>
      </g>
      {/* Forces, from the computed geometry */}
      {vectors.map((vector, index) => {
        const { x1: ax, y1: ay, x2: bx, y2: by } = vector.v;
        const dx = bx - ax;
        const dy = by - ay;
        const length = Math.hypot(dx, dy) || 1;
        return (
          <g key={vector.key} className="omx-precise-point" style={{ animationDelay: `${700 + index * 450}ms` }}>
            <line x1={ax} y1={ay} x2={bx} y2={by} stroke={vector.color} strokeWidth={vector.dashed ? 0.45 : 0.75} strokeDasharray={vector.dashed ? "1.4 1" : undefined} markerEnd={`url(#${markerFor(vector.color)})`} />
            <text x={bx + (dx / length) * 2.6 + (Math.abs(dy) > Math.abs(dx) ? 2.2 : 0)} y={by + (dy / length) * 2.6 + 1.4} textAnchor={dx < -0.5 ? "end" : "start"} fontSize={vector.dashed ? 3 : 4.2} fontWeight={vector.dashed ? 400 : 700} fill={vector.color} className="omx-precise-label">{vector.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

const KIND_NAME = { vertex: "Vértice", root: "Raíz (corte con x)", "y-intercept": "Corte con y", intersection: "Intersección" } as const;

/**
 * Companion panel of a plot, built from the same formulas: the formulas, the
 * numbered key points (the numbers drawn on the graph), a table of values and
 * one sentence per finding. Text at reading size; nothing is placed over the graph.
 */
export function OmegaXPlotPanel({ functions, x: xr, y: yr, points }: { functions: OmegaXPlotFunction[]; x: [number, number]; y: [number, number]; points: OmegaXPlotPoint[] }) {
  const compiled = functions.map((fn) => ({ ...fn, f: compileOmegaXFunction(fn.expr) }));
  const given = points;
  const key = analyzePlot(compiled, xr, yr).filter((k) => !given.some((p) => Math.abs(p.x - k.x) < (xr[1] - xr[0]) * 0.04 && Math.abs(p.y - k.y) < (yr[1] - yr[0]) * 0.04));
  const lo = Math.max(Math.ceil(xr[0]), -3), hi = Math.min(Math.floor(xr[1]), lo + 6);
  const xs: number[] = [];
  for (let v = lo; v <= hi; v += 1) xs.push(v);
  const cell = (f: ((x: number) => number) | null, x: number) => { const y = f ? f(x) : NaN; return Number.isFinite(y) ? format(Math.round(y * 100) / 100) : "—"; };
  const sentence = (k: (typeof key)[number]) => k.kind === "vertex" ? `El vértice es el punto donde la curva cambia de dirección: (${format(k.x)}; ${format(k.y)}).`
    : k.kind === "intersection" ? `Las dos funciones valen lo mismo en (${format(k.x)}; ${format(k.y)}).`
    : k.kind === "root" ? `Corta el eje x en x = ${format(k.x)}: ahí y = 0.` : `Corta el eje y en y = ${format(k.y)} (cuando x = 0).`;
  return (
    <div className="omx-plot-panel">
      <ul className="omx-plot-formulas">
        {compiled.map((fn, i) => <li key={i} style={{ color: COLORS[fn.color] }}>{fn.label}</li>)}
      </ul>
      {key.length ? (
        <table className="omx-plot-table"><caption>Puntos clave</caption><tbody>
          {key.map((k, i) => <tr key={i}><td className="omx-plot-n">{given.length + i === given.length + i ? i + 1 : i + 1}</td><td>{KIND_NAME[k.kind]}</td><td>({format(k.x)}; {format(k.y)})</td></tr>)}
        </tbody></table>
      ) : null}
      {xs.length >= 2 ? (
        <table className="omx-plot-table omx-plot-values"><caption>Tabla de valores</caption>
          <tbody>
            <tr><th>x</th>{xs.map((x) => <td key={x}>{x}</td>)}</tr>
            {compiled.map((fn, i) => <tr key={i}><th style={{ color: COLORS[fn.color] }}>{fn.label.replace(/^y\s*=\s*/, "").replace(/\s/g, "")}</th>{xs.map((x) => <td key={x}>{cell(fn.f, x)}</td>)}</tr>)}
          </tbody>
        </table>
      ) : null}
      {key.length ? <ol className="omx-plot-notes">{key.slice(0, 3).map((k, i) => <li key={i} value={i + 1}>{sentence(k)}</li>)}</ol> : null}
    </div>
  );
}
