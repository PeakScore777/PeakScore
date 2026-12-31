"use client";

import type { ReactNode } from "react";
import { compileOmegaXFunction } from "@/lib/ai/omegax-math";
import { samplePath } from "@/components/aprender/OmegaXPrecise";
import { contagion, CROWD, SIMULATIONS, cleanValues, gas, G, market, newton, ohm, projectile, punnett, quadratic, trials, wave, type SimAction, type SimValues } from "@/lib/ai/omegax-simulations";

/**
 * A simulation on the board: the student moves a variable and the figure is recomputed from the relation (never animated by
 * eye). The scene keeps a faint trace of the starting values, so what changed can be seen and not only remembered.
 */
const INK = "#2b2b2b", BLUE = "#2f86c9", RED = "#d4425a", GREEN = "#2e9a62", GREY = "#9aa0a8";
const W = 320, H = 200;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const T = ({ x, y, children, anchor = "middle", color = INK, size = 11 }: { x: number; y: number; children: ReactNode; anchor?: "start" | "middle" | "end"; color?: string; size?: number }) => <text x={x} y={y} textAnchor={anchor} fill={color} fontSize={size} fontWeight={600} stroke="#fff" strokeWidth={size > 13 ? 0 : 3} paintOrder="stroke">{children}</text>;
const Arrow = ({ x1, y1, x2, y2, color }: { x1: number; y1: number; x2: number; y2: number; color: string }) => {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 3) return null;
  const ux = (x2 - x1) / len, uy = (y2 - y1) / len, h = Math.min(9, len * 0.5);
  return <g stroke={color} fill={color}><line x1={x1} y1={y1} x2={x2 - ux * h} y2={y2 - uy * h} strokeWidth={3} /><polygon stroke="none" points={`${x2},${y2} ${x2 - ux * h - uy * 5},${y2 - uy * h + ux * 5} ${x2 - ux * h + uy * 5},${y2 - uy * h - ux * 5}`} /></g>;
};

function Axes({ xr, yr, xs, ys }: { xr: [number, number]; yr: [number, number]; xs: number; ys: number }) {
  const X = (x: number) => 26 + ((x - xr[0]) / (xr[1] - xr[0])) * (W - 36), Y = (y: number) => H - 18 - ((y - yr[0]) / (yr[1] - yr[0])) * (H - 28);
  const range = (a: number, b: number, s: number) => Array.from({ length: Math.floor((b - Math.ceil(a / s) * s) / s + 1e-9) + 1 }, (_, i) => Math.ceil(a / s) * s + i * s);
  const x0 = X(clamp(0, ...xr)), y0 = Y(clamp(0, ...yr));
  return <g>
    {range(...xr, xs).map((v) => <g key={"x" + v}><line x1={X(v)} x2={X(v)} y1={10} y2={H - 18} stroke="#eceef1" />{v !== 0 ? <T x={X(v)} y={Math.min(H - 6, y0 + 12)} color="#6b7078" size={11}>{String(v).replace("-", "−")}</T> : null}</g>)}
    {range(...yr, ys).map((v) => <g key={"y" + v}><line y1={Y(v)} y2={Y(v)} x1={26} x2={W - 10} stroke="#eceef1" />{v !== 0 ? <T x={x0 - 4} y={Y(v) + 3} anchor="end" color="#6b7078" size={11}>{String(v).replace("-", "−")}</T> : null}</g>)}
    <line x1={26} x2={W - 8} y1={y0} y2={y0} stroke={INK} strokeWidth={1.4} /><line y1={H - 18} y2={8} x1={x0} x2={x0} stroke={INK} strokeWidth={1.4} />
  </g>;
}
const plotXY = (xr: [number, number], yr: [number, number]) => ({ X: (x: number) => 26 + ((x - xr[0]) / (xr[1] - xr[0])) * (W - 36), Y: (y: number) => H - 18 - ((y - yr[0]) / (yr[1] - yr[0])) * (H - 28) });

function Curve({ expr, xr, yr, color, ghost }: { expr: string; xr: [number, number]; yr: [number, number]; color: string; ghost?: boolean }) {
  const f = compileOmegaXFunction(expr);
  if (!f) return null;
  const { X, Y } = plotXY(xr, yr);
  return <path d={samplePath(f, xr, yr, X, Y)} fill="none" stroke={color} strokeWidth={ghost ? 1.6 : 2.8} strokeDasharray={ghost ? "4 4" : undefined} opacity={ghost ? 0.6 : 1} />;
}
const n = (v: number) => `(${v})`;

function Scene({ kind, v, from, id }: { kind: SimAction["kind"]; v: SimValues; from: SimValues; id: string }) {
  const clip = "omx-sim-" + id;
  const graph = (xr: [number, number], yr: [number, number], xs: number, ys: number, expr: (p: SimValues) => string, extra?: ReactNode) => <>
    <defs><clipPath id={clip}><rect x={26} y={8} width={W - 34} height={H - 26} /></clipPath></defs>
    <Axes xr={xr} yr={yr} xs={xs} ys={ys} />
    <g clipPath={`url(#${clip})`}><Curve expr={expr(from)} xr={xr} yr={yr} color={GREY} ghost /><Curve expr={expr(v)} xr={xr} yr={yr} color={BLUE} />{extra}</g></>;
  switch (kind) {
    case "contagio": {
      // People, not dots: healthy, sick now, recovered. The thread goes from who had it to who caught it.
      const c = contagion(v), dx = (W - 24) / CROWD.cols, dy = (H - 30) / CROWD.rows, X = (i: number) => 12 + dx * (i % CROWD.cols) + dx / 2 + ((i * 29) % 7) - 3, Y = (i: number) => 12 + dy * Math.floor(i / CROWD.cols) + dy / 2 + ((i * 17) % 5) - 2;
      return <>
        {c.links.map((l) => <path key={l.to} className="omx-contagion-link" style={{ animationDelay: (l.round - 1) * 0.55 + "s" }} pathLength={1} d={`M ${X(l.from)} ${Y(l.from)} Q ${(X(l.from) + X(l.to)) / 2} ${(Y(l.from) + Y(l.to)) / 2 - 7} ${X(l.to)} ${Y(l.to)}`} fill="none" stroke={RED} strokeWidth={l.round === v.ronda ? 1.8 : 1} opacity={l.round === v.ronda ? 0.85 : 0.35} />)}
        {c.round.map((k, i) => { const now = k >= 0 && k === v.ronda, had = k >= 0 && k < v.ronda, color = now ? RED : had ? "#2a8f8f" : "#c3c8cf"; return <g key={i} transform={`translate(${X(i)} ${Y(i)}) scale(${now ? 1.18 : 1})`}>
          {k === 0 ? <circle r={9.5} cy={0.5} fill="none" stroke={RED} strokeWidth={1.3} strokeDasharray="2.5 2" /> : null}
          <g className={k > 0 ? "omx-contagion-person" : undefined} style={{ fill: color, animationDelay: Math.max(0, k) * 0.55 + "s" }}><circle cy={-3.4} r={2.9} /><path d="M -4.6 6.4 C -4.6 1.6 -2.6 0.2 0 0.2 S 4.6 1.6 4.6 6.4 Z" /></g></g>; })}
        {[["#c3c8cf", "sano"], [RED, "enfermo ahora"], ["#2a8f8f", "ya se recuperó"]].map(([color, name], i) => <g key={name}><circle cx={52 + i * 88} cy={H - 7} r={4} fill={color} /><T x={60 + i * 88} y={H - 3.5} anchor="start" size={10}>{name}</T></g>)}</>;
    }
    case "cuadratica": {
      const xr: [number, number] = [-6, 6], yr: [number, number] = [-12, 12], { X, Y } = plotXY(xr, yr), q = quadratic(v);
      return graph(xr, yr, 2, 4, (p) => `${n(p.a)}*x^2+${n(p.b)}*x+${n(p.c)}`, <>
        {q.roots.map((r, i) => <circle key={i} cx={X(r)} cy={Y(0)} r={4.5} fill={RED} />)}<circle cx={X(q.vertex[0])} cy={Y(q.vertex[1])} r={4.5} fill={GREEN} /></>);
    }
    case "lineal": {
      const xr: [number, number] = [-6, 6], yr: [number, number] = [-10, 10], { X, Y } = plotXY(xr, yr);
      return graph(xr, yr, 2, 4, (p) => `${n(p.m)}*x+${n(p.b)}`, <><circle cx={X(0)} cy={Y(v.b)} r={4.5} fill={GREEN} /><path d={`M ${X(1)} ${Y(v.m + v.b)} H ${X(2)} V ${Y(2 * v.m + v.b)}`} fill="none" stroke={RED} strokeWidth={2} /></>);
    }
    case "exponencial": {
      const top = Math.max(20, Math.ceil(v.a * Math.max(1, v.b ** 5) / 20) * 20), xr: [number, number] = [0, 5], yr: [number, number] = [0, top];
      return graph(xr, yr, 1, top / 4, (p) => `${n(p.a)}*${n(p.b)}^x`, <Curve expr={`${n(v.a)}+${n(v.a * v.b - v.a)}*x`} xr={xr} yr={yr} color={RED} />);
    }
    case "proyectil": {
      // One fixed scale for every launch: a longer throw LOOKS longer.
      const S = (W - 30) / 95, ground = H - 24, path = (p: SimValues) => { const q = projectile(p); return "M " + Array.from({ length: 41 }, (_, i) => { const t = (q.time * i) / 40; return `${(15 + q.vx * t * S).toFixed(1)} ${(ground - (q.vy * t - (G * t * t) / 2) * S).toFixed(1)}`; }).join(" L "); };
      const p = projectile(v), end = 15 + p.range * S;
      return <><line x1={6} x2={W - 6} y1={ground} y2={ground} stroke={INK} strokeWidth={1.6} />{[0, 20, 40, 60, 80].map((m) => <g key={m}><line x1={15 + m * S} x2={15 + m * S} y1={ground} y2={ground + 4} stroke={INK} /><T x={15 + m * S} y={ground + 15} size={9} color="#6b7078">{m} m</T></g>)}
        <path d={path(from)} fill="none" stroke={GREY} strokeDasharray="4 4" /><path d={path(v)} fill="none" stroke={BLUE} strokeWidth={2.8} /><Arrow x1={15} y1={ground} x2={15 + Math.cos((v.angle * Math.PI) / 180) * (v.v * 1.5)} y2={ground - Math.sin((v.angle * Math.PI) / 180) * (v.v * 1.5)} color={RED} /><circle cx={end} cy={ground - 4} r={5} fill={BLUE} /></>;
    }
    case "newton": {
      const r = newton(v), side = 34 + v.mass * 2.4, x = W / 2 - side / 2, ground = 158, k = 1.05;
      return <><line x1={6} x2={W - 6} y1={ground} y2={ground} stroke={INK} strokeWidth={2} /><rect x={x} y={ground - side} width={side} height={side} rx={4} fill="#f2d9a6" stroke={INK} strokeWidth={1.6} /><T x={W / 2} y={ground - side / 2 + 4}>{v.mass} kg</T>
        <Arrow x1={x + side} y1={ground - side / 2} x2={x + side + v.force * k} y2={ground - side / 2} color={BLUE} /><Arrow x1={x} y1={ground - 8} x2={x - r.friction * k} y2={ground - 8} color={RED} />
        {v.force ? <T x={x + side + 4} y={ground - side / 2 - 10} anchor="start" color={BLUE}>empuje</T> : null}{r.friction > 0 ? <T x={x - 4} y={ground - 20} anchor="end" color={RED}>fricción</T> : null}
        <T x={W / 2} y={ground + 22} color={r.moves ? GREEN : RED}>{r.moves ? "acelera →" : "quieta: la fricción iguala el empuje"}</T></>;
    }
    case "ohm": {
      const o = ohm(v), glow = clamp(o.power / 60, 0.04, 1), dots = clamp(Math.round(o.current * 3), 1, 26), per = 2 * (220 + 110);
      const at = (d: number) => (d < 220 ? [50 + d, 30] : d < 330 ? [270, 30 + d - 220] : d < 550 ? [270 - (d - 330), 140] : [50, 140 - (d - 550)]);
      return <><rect x={50} y={30} width={220} height={110} fill="none" stroke={INK} strokeWidth={2.4} />{Array.from({ length: dots }, (_, i) => { const [cx, cy] = at((per * (i + 0.5)) / dots); return <circle key={i} cx={cx} cy={cy} r={3} fill={BLUE} />; })}
        <rect x={36} y={62} width={28} height={46} rx={3} fill="#fff" stroke={INK} strokeWidth={2} /><T x={50} y={80}>+</T><T x={50} y={101}>−</T><T x={24} y={88} anchor="end" size={12}>{" "}</T>
        <circle cx={270} cy={85} r={30 + glow * 14} fill="#ffd84a" opacity={glow * 0.55} /><circle cx={270} cy={85} r={19} fill={`rgba(255,216,74,${glow})`} stroke={INK} strokeWidth={2} /><path d="M262 92 l5 -14 l5 14 l5 -14" fill="none" stroke={INK} strokeWidth={1.5} />
        <T x={50} y={160}>{v.volts} V</T><T x={270} y={160}>{v.ohms} Ω</T><T x={160} y={180} color={BLUE}>más puntos = más corriente</T></>;
    }
    case "onda": {
      const w = wave(v), S = (W - 30) / 8, mid = 88, path = (p: SimValues) => "M " + Array.from({ length: 401 }, (_, i) => { const x = (8 * i) / 400; return `${(15 + x * S).toFixed(1)} ${(mid - p.amp * 13 * Math.sin((2 * Math.PI * x) / wave(p).lambda)).toFixed(1)}`; }).join(" L ");
      const one = Math.min(8, w.lambda) * S;
      return <><line x1={10} x2={W - 8} y1={mid} y2={mid} stroke={GREY} />{path(from) !== path(v) ? <path d={path(from)} fill="none" stroke={GREY} strokeDasharray="4 4" opacity={0.7} /> : null}<path d={path(v)} fill="none" stroke={BLUE} strokeWidth={2.6} />
        <path d={`M15 170 H${15 + one}`} stroke={RED} strokeWidth={2.4} /><T x={15} y={186} anchor="start" color={RED}>{w.lambda > 8 ? "una longitud de onda (no cabe entera)" : "una longitud de onda"}</T></>;
    }
    case "gas": {
      const g = gas(v), h = 22 + v.vol * 2.3, top = 168 - h, hot = clamp((v.temp + 50) / 250, 0, 1), speed = 5 + Math.sqrt(g.kelvin) * 0.75;
      return <><path d="M95 20 V168 H225 V20" fill="none" stroke={INK} strokeWidth={2.4} /><rect x={97} y={top - 9} width={126} height={9} fill="#8c929b" /><rect x={155} y={8} width={10} height={Math.max(0, top - 17)} fill="#b7bcc4" />
        {Array.from({ length: 18 }, (_, i) => { const x = 106 + ((i * 47) % 108), y = top + 8 + ((i * 31) % 100) / 100 * Math.max(2, h - 16), a = i * 2.4; return <g key={i}><line x1={x} y1={y} x2={clamp(x - Math.cos(a) * speed, 98, 222)} y2={clamp(y - Math.sin(a) * speed, top + 2, 166)} stroke={RED} opacity={0.25 + hot * 0.4} strokeWidth={1.6} /><circle cx={x} cy={y} r={3.4} fill={BLUE} /></g>; })}
        <rect x={262} y={20} width={16} height={148} fill="#eef0f3" stroke={INK} /><rect x={263} y={168 - clamp(g.pressure / 800, 0, 1) * 147} width={14} height={clamp(g.pressure / 800, 0, 1) * 147} fill={RED} /><T x={270} y={184} size={10}>presión</T><T x={160} y={186} size={10}>estela larga = más rápido</T></>;
    }
    case "punnett": {
      const c = punnett(v), names = ["AA", "Aa", "aa"], a = names[v.p1], b = names[v.p2], fill = (g: string) => (g === "aa" ? "#f6d3d9" : g === "Aa" ? "#d9ecd9" : "#cfe4f5");
      return <>{[0, 1].map((i) => <g key={i}><T x={118} y={72 + i * 62} size={18} color={BLUE}>{a[i]}</T><T x={165 + i * 62} y={34} size={18} color={RED}>{b[i]}</T></g>)}
        {c.cells.map((g, i) => <g key={i}><rect x={134 + (i % 2) * 62} y={42 + Math.floor(i / 2) * 62} width={62} height={62} fill={fill(g)} stroke={INK} strokeWidth={1.6} /><T x={165 + (i % 2) * 62} y={80 + Math.floor(i / 2) * 62} size={20}>{g}</T></g>)}
        <T x={196} y={186} size={10}>azul y verde muestran el rasgo dominante</T></>;
    }
    case "probabilidad": {
      const t = trials(v), xr: [number, number] = [0, v.n], yr: [number, number] = [0, 100], { X, Y } = plotXY(xr, yr), step = Math.max(1, Math.floor(v.n / 260));
      return <><Axes xr={xr} yr={yr} xs={v.n / 4} ys={25} /><line x1={26} x2={W - 10} y1={Y(v.p)} y2={Y(v.p)} stroke={GREEN} strokeWidth={2} strokeDasharray="6 4" /><path d={"M " + t.path.map((q, i) => [i, q] as const).filter(([i]) => i % step === 0 || i === v.n - 1).map(([i, q]) => `${X(i + 1).toFixed(1)} ${Y(q * 100).toFixed(1)}`).join(" L ")} fill="none" stroke={BLUE} strokeWidth={2.2} /><T x={W - 12} y={Y(v.p) + (v.p > 85 ? 13 : -6)} anchor="end" color={GREEN} size={10}>teórica</T></>;
    }
    case "mercado": {
      const X = (q: number) => 34 + (q / 150) * (W - 46), Y = (p: number) => H - 24 - (p / 60) * (H - 38), m = market(v);
      const line = (p: SimValues, k: "d" | "s") => { const q = (price: number) => (k === "d" ? 100 + p.demand - 2 * price : -20 + p.supply + 2 * price); const lo = k === "d" ? 0 : Math.max(0, (20 - p.supply) / 2), hi = k === "d" ? Math.min(60, (100 + p.demand) / 2) : 60; return `M ${X(q(lo))} ${Y(lo)} L ${X(q(hi))} ${Y(hi)}`; };
      const same = v.demand === from.demand && v.supply === from.supply;
      return <><path d={`M34 10 V${H - 24} H${W - 8}`} fill="none" stroke={INK} strokeWidth={1.6} /><T x={36} y={12} anchor="start" size={10}>precio</T><T x={W - 8} y={H - 10} anchor="end" size={10}>cantidad</T>
        {same ? null : <><path d={line(from, "d")} stroke={BLUE} strokeDasharray="4 4" opacity={0.5} /><path d={line(from, "s")} stroke={RED} strokeDasharray="4 4" opacity={0.5} /></>}
        <path d={line(v, "d")} stroke={BLUE} strokeWidth={2.8} /><path d={line(v, "s")} stroke={RED} strokeWidth={2.8} /><path d={`M34 ${Y(m.price)} H${X(m.quantity)} V${H - 24}`} fill="none" stroke={GREY} strokeDasharray="3 3" /><circle cx={X(m.quantity)} cy={Y(m.price)} r={5} fill={GREEN} />
        <T x={X(100 + v.demand - 24) + 6} y={Y(12) - 4} anchor="start" color={BLUE} size={10}>demanda</T><T x={Math.min(W - 26, X(-20 + v.supply + 108))} y={Y(56)} color={RED} size={10} anchor="end">oferta</T></>;
    }
  }
}

/** What each drawing really uses of its canvas, so a flat scene does not leave an empty band above it. */
const VIEW: Partial<Record<SimAction["kind"], [number, number]>> = { newton: [48, 140], ohm: [22, 166], onda: [14, 180] };
const viewOf = (kind: SimAction["kind"]) => VIEW[kind] ?? [0, H];
/** Height of the drawing alone: it gives way so the controls, the readings and the button always fit in the page. */
function sceneHeight(kind: SimAction["kind"], width: number, page: number): number {
  const def = SIMULATIONS[kind], ratio = viewOf(kind)[1] / W;
  if (width >= 640) return Math.round(Math.min(width * 0.54 * ratio, page * 0.47));
  // Three short controls in one row leave the room for what has to be seen.
  if (kind === "contagio") return Math.round(Math.max(150, Math.min((width - 34) * ratio, page - 262)));
  const rest = 128 + def.params.length * 46 + Math.ceil(def.readouts(cleanValues(kind)).length / 2) * 42 + 72;
  return Math.round(Math.max(130, Math.min((width - 34) * ratio, page - rest)));
}
/** Height the board reserves (checked against the browser for every simulation, see docs/OMEGAX-ARQUITECTURA.md). */
export function simulationHeight(kind: SimAction["kind"], width: number, page: number): number {
  const def = SIMULATIONS[kind], scene = sceneHeight(kind, width, page), readings = def.readouts(cleanValues(kind)).length;
  if (kind === "contagio" && width < 640) return width < 420 ? scene + 330 : scene + 262;
  return width >= 640 ? 139 + Math.max(scene, def.params.length * 54 + readings * 27) : 128 + scene + def.params.length * 46 + Math.ceil(readings / 2) * 42 + 72;
}

export function OmegaXSimulation({ sim, from, touched, wide, width, page, onChange, onReport }: { sim: SimAction; from: SimValues; touched?: boolean; wide?: boolean; /** Room of the card and of the page, in px. */ width: number; page: number; onChange?: (values: SimValues) => void; onReport?: () => void }) {
  const def = SIMULATIONS[sim.kind], v = sim.values;
  return <section className={"omx-sim is-" + sim.kind + (wide ? " is-wide" : "")} aria-label={"Simulación: " + def.title}>
    <h3 className="omx-sim-title">{def.title}</h3>
    <p className="omx-sim-challenge">{sim.goal || def.challenge}</p>
    <div className="omx-sim-body">
      <svg viewBox={`0 ${viewOf(sim.kind)[0]} ${W} ${viewOf(sim.kind)[1]}`} style={{ height: sceneHeight(sim.kind, width, page) }} role="img" aria-label={def.readouts(v).map((r) => r.label + ": " + r.value).join(". ")}><Scene kind={sim.kind} v={v} from={from} id={sim.id} /></svg>
      <div className="omx-sim-side">
        {def.params.map((p) => p.options ? (
          <div key={p.key} className="omx-sim-param" role="radiogroup" aria-label={p.label}><span>{p.label}</span><div className="omx-sim-options">{p.options.map((o, i) => <button key={o} type="button" role="radio" aria-checked={v[p.key] === i} onClick={() => onChange?.(cleanValues(sim.kind, { ...v, [p.key]: i }))}>{o}</button>)}</div></div>
        ) : (
          <label key={p.key} className="omx-sim-param"><span>{p.label}</span><output>{String(v[p.key]).replace(".", ",").replace("-", "−")}{p.unit ? " " + p.unit : ""}</output>
            <input type="range" min={p.min} max={p.max} step={p.step} value={v[p.key]} onChange={(e) => { const next = Number(e.target.value); onChange?.(cleanValues(sim.kind, { ...v, [p.key]: sim.kind === "cuadratica" && p.key === "a" && next === 0 ? (v.a > 0 ? -p.step : p.step) : next })); }} /></label>
        ))}
        <dl className="omx-sim-readouts" aria-live="polite">{def.readouts(v).map((r) => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}</dl>
      </div>
    </div>
    <footer className="omx-sim-foot"><small>{def.limits}</small>{onReport ? <button type="button" disabled={!touched} onClick={onReport}>{touched ? "Contarle al profe qué vi" : "Mueve un control"}</button> : null}</footer>
  </section>;
}
