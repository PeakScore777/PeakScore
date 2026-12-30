"use client";

import { useEffect, useMemo, useRef, useState, useId } from "react";
import { describeData, EVENT_KINDS, histogramBins, MAP_PRESETS, niceTicks, timelineEvents, timelineLayout, timelinePages, TIMELINE_BAND, type EventKind, type ChartAction, type MapAction, type MapPreset } from "@/lib/ai/omegax-data-visuals";
import { placeLabels } from "@/lib/ai/omegax-label-place";

const INK = "#2b2b2b";
const SERIES = ["#2f7fb8", "#c8553d", "#3f8f63", "#b98a1f", "#7a5fae", "#4d8f94"];
const FILLS = ["#a9cce3", "#e9b3a4", "#b2d6bf", "#ecd595", "#cdc0e4", "#aed4d6"];
const fmt = (v: number) => new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 }).format(v);

type MapData = { w: number; h: number; graticule: string; sphere?: string; back?: string; shapes: Array<{ id: string; name: string; d: string; c: [number, number]; a: number }>; rivers: Array<{ name: string; d: string }>; places: Record<string, [number, number]>; scale?: { km: number; px: number }; source: string; crops?: Record<string, [number, number, number, number]>; outline?: string; fronts?: Record<string, { name: string; d: string; at: [number, number] }> };
const cache = new Map<string, Promise<MapData>>();
/** One small file per view, fetched only when a class shows that map. A failed load is not cached. */
function loadMap(view: string): Promise<MapData> {
  let hit = cache.get(view);
  if (!hit) {
    hit = fetch("/omegax-maps/" + view + ".json").then((r) => { if (!r.ok) throw new Error("map " + r.status); return r.json() as Promise<MapData>; });
    hit.catch(() => cache.delete(view));
    cache.set(view, hit);
  }
  return hit;
}
const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function OmegaXMap({ map, maxHeight }: { map: MapAction; maxHeight?: number }) {
  const [raw, setData] = useState<MapData | null>(null);
  const [failed, setFailed] = useState(false);
  const preset: MapPreset | undefined = map.preset ? MAP_PRESETS[map.preset] : undefined;
  // The student can walk through the periods; a new period sent by the teacher moves the map there again.
  const [chosen, setChosen] = useState<{ from: number; index: number } | null>(null);
  const asked = map.period ?? 0;
  const index = chosen && chosen.from === asked ? chosen.index : asked;
  const period = preset?.periods?.[index];
  const view = period?.view ?? map.view;
  const groups = period?.groups ?? map.groups;
  const wanted = period?.places ?? map.places;
  useEffect(() => {
    let alive = true;
    loadMap(view).then((d) => { if (alive) setData(d); }, () => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [view]);
  // Letters keep a readable size on screen (13 px or more) whatever the size the map is drawn at.
  const wrapRef = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  useEffect(() => {
    const node = wrapRef.current;
    if (!node) return;
    // offset size, not the bounding box: the board camera scales the latter.
    const observer = new ResizeObserver(([entry]) => setRoom(Math.round(entry.contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  // On a phone the map and its explanation do not fit one above the other: two tabs, nothing cut off.
  const [tab, setTab] = useState<"map" | "info">("map");
  const narrow = room > 0 && room < 640;
  const side = room >= 900;
  const panel = side ? Math.round(Math.max(330, Math.min(460, room * 0.325))) : 0;
  const budget = Math.max(230, (maxHeight ?? 620) - 8);
  // A portrait map (Colombia) leaves more room at its right than the panel needs: the panel takes it, in two columns.
  const open = side && !period;
  // Under the map there is room for the key only on a tablet; the panel at the right costs no height.
  const mapRoom = { w: Math.max(200, room - (side ? panel + 24 : 0)),  h: side ? budget : narrow ? budget - (preset?.periods ? 158 : 110) : Math.min(budget - 330, 620) };
  // The window of the map: the region of the lesson, widened (never stretched) to the proportions of the room.
  const { data, drawn } = useMemo(() => {
    if (!raw) return { data: null, drawn: 0 };
    const core = period?.crop && raw.crops?.[period.crop] ? raw.crops[period.crop] : null;
    if (!core) { const s = Math.min(mapRoom.w / raw.w, mapRoom.h / raw.h); return { data: { ...raw, x: 0, y: 0 }, drawn: Math.round(raw.w * s) }; }
    let [x, y, w, h] = core;
    const aspect = mapRoom.w / mapRoom.h;
    if (w / h < aspect) { const nw = Math.min(raw.w, h * aspect); x = Math.max(0, Math.min(raw.w - nw, x - (nw - w) / 2)); w = nw; }
    else { const nh = Math.min(raw.h, w / aspect); y = Math.max(0, Math.min(raw.h - nh, y - (nh - h) / 2)); h = nh; }
    const at = (q: [number, number]): [number, number] => [q[0] - x, q[1] - y];
    return {
      data: { ...raw, x, y, w, h, shapes: raw.shapes.map((s) => ({ ...s, c: at(s.c) })), places: Object.fromEntries(Object.entries(raw.places).map(([k, v]) => [k, at(v)])), ...(raw.fronts ? { fronts: Object.fromEntries(Object.entries(raw.fronts).map(([k, f]) => [k, { ...f, at: at(f.at) }])) } : {}) },
      drawn: Math.round(w * Math.min(mapRoom.w / w, mapRoom.h / h)),
    };
  }, [raw, period, mapRoom.w, mapRoom.h]);
  const scene = useMemo(() => {
    if (!data) return null;
    const groupOf = new Map(groups.flatMap((g, i) => g.members.map((m) => [plain(m), i] as const)));
    const kinds = new Map(Object.entries(preset?.placeKinds ?? {}).map(([k, v]) => [plain(k), v]));
    const byName = new Map(Object.entries(data.places).map(([k, v]) => [plain(k), { name: k, xy: v }]));
    const size = ((narrow ? 12.5 : 15) * data.w) / Math.max(1, drawn);
    // Marks and strokes keep their size on screen whatever part of the map is shown.
    const k = data.w / Math.max(1, drawn);
    const places = wanted.flatMap((p) => { const hit = byName.get(plain(p)); return hit && hit.xy[0] > 4 && hit.xy[1] > 4 && hit.xy[0] < data.w - 4 && hit.xy[1] < data.h - 4 ? [{ ...hit, kind: kinds.get(plain(p)) ?? "ciudad" }] : []; });
    const pads: Array<[number, number, number, number]> = [[data.w - 46 * k, 0, data.w, 54 * k + size], ...(data.scale ? [[data.w - data.scale.px - 32 * k, data.h - 26 * k - size, data.w, data.h] as [number, number, number, number]] : [])];
    const fronts = (period?.fronts ?? []).flatMap((id) => { const f = data.fronts?.[id]; return f ? [{ id, ...f }] : []; });
    type Rect = [number, number, number, number];
    const widthOf = (text: string) => text.length * size * 0.56 + 4;
    const rectOf = (l: { x: number; y: number; anchor: string } | null, text: string): Rect[] => { if (!l) return []; const w = widthOf(text), x = l.anchor === "start" ? l.x : l.anchor === "end" ? l.x - w : l.x - w / 2; return [[x, l.y - size, x + w, l.y + 3]]; };
    const dots = places.map((p): Rect => [p.xy[0] - 6 * k, p.xy[1] - 6 * k, p.xy[0] + 6 * k, p.xy[1] + 6 * k]);
    // A front is an obstacle too: no city or country name is written over the line.
    const along = fronts.flatMap((f): Rect[] => { const v = (f.d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number); const out: Rect[] = []; for (let i = 0; i + 3 < v.length; i += 2) for (let s = 0; s <= 6; s += 1) { const x = v[i] + ((v[i + 2] - v[i]) * s) / 6 - data.x, y = v[i + 1] + ((v[i + 3] - v[i + 1]) * s) / 6 - data.y; out.push([x - 3 * k, y - 3 * k, x + 3 * k, y + 3 * k]); } return out; });
    // Front names first (they are the lesson), then cities; a country is named only INSIDE its own land, or not at all.
    const frontLabels = placeLabels(fronts.map((f) => ({ x: f.at[0], y: f.at[1], w: widthOf(f.name), h: size * 1.2, r: 6 * k })), data, [...pads, ...dots, ...along]);
    const frontRects = fronts.flatMap((f, i) => rectOf(frontLabels[i], f.name));
    const labels = placeLabels(places.map((p) => ({ x: p.xy[0], y: p.xy[1], w: widthOf(p.name), h: size * 1.2, r: 6 * k })), data, [...pads, ...frontRects, ...along]).map((l, i) => (fronts.some((f) => f.name === places[i].name) ? null : l));
    const taken: Rect[] = [...pads, ...dots, ...along, ...frontRects, ...places.flatMap((p, i) => rectOf(labels[i], p.name))];
    const countries = period ? data.shapes.filter((s) => groupOf.has(plain(s.name)) && s.a > 500).sort((m, n) => n.a - m.a) : [];
    const limit = (c: { a: number }) => Math.sqrt(c.a) * 0.24;
    const countryLabels = countries.map((c) => {
      const text = c.name.replace(/ \(.*\)$/, ""), w = widthOf(text);
      // Wider than the land it names: it would be read as a neighbour or as the sea.
      if (w * w > c.a * 3.4) return null;
      const reach = Math.sqrt(c.a) * 0.16;
      for (const [dx, dy] of [[0, 0], [0, -1.3], [0, 1.3], [reach, 0], [-reach, 0], [reach, 1.2 * size], [-reach, 1.2 * size], [reach, -1.2 * size], [-reach, -1.2 * size], [0, -2.6], [0, 2.6]].map(([a, b]) => [a, Math.abs(b) < 3 ? b * size : b])) {
        // Never so far from its own land that it is read as the neighbour's name.
        if (Math.abs(dy) > limit(c)) continue;
        const y = c.c[1] + dy;
        const rect: Rect = [c.c[0] + dx - w / 2, y - size, c.c[0] + dx + w / 2, y + 3];
        if (rect[0] < 2 || rect[2] > data.w - 2 || rect[1] < 2 || rect[3] > data.h - 2 || taken.some((t) => t[0] < rect[2] && t[2] > rect[0] && t[1] < rect[3] && t[3] > rect[1])) continue;
        taken.push(rect);
        return { x: c.c[0] + dx, y, text };
      }
      return null;
    });
    return { groupOf, places, labels, size, k, fronts, frontLabels, countries, countryLabels };
  }, [data, preset, drawn, narrow, period, groups, wanted]);
  const maskId = "omx-front-" + useId().replace(/[^\w-]/g, "");
  const caption = map.title + (period ? ": " + period.when : preset?.period ? " (" + preset.period + ")" : "");
  if (failed) return <p role="note" className="omx-element-notice">El mapa no se pudo cargar. Sigamos con la explicación.</p>;
  const [w, h] = data ? [data.w, data.h] : [mapRoom.w, mapRoom.h];
  const unnamed = scene ? scene.places.filter((p, i) => !scene.labels[i] && !scene.fronts.some((f) => f.name === p.name)).map((p) => p.name).concat(period ? scene.countries.filter((_, i) => !scene.countryLabels[i]).map((c) => c.name) : []) : [];
  const k = scene?.k ?? 1;
  const shift = data ? `translate(${-data.x} ${-data.y})` : undefined;
  const chips = (list: typeof groups) => <ul className="omx-map-chips">{list.map((g, i) => <li key={g.label}><i style={{ background: FILLS[i % FILLS.length] }} />{g.label}</li>)}</ul>;
  const periods = !preset?.periods ? null : narrow ? <select className="omx-map-select" aria-label="Período histórico" value={index} onChange={(e) => setChosen({ from: asked, index: Number(e.target.value) })}>{preset.periods.map((p, i) => <option key={p.label} value={i}>{p.label} ({p.when})</option>)}</select> : <div className="omx-map-periods" role="group" aria-label="Período histórico">{preset.periods.map((p, i) => <button key={p.label} type="button" aria-pressed={i === index} onClick={() => setChosen({ from: asked, index: i })}>{p.label}</button>)}</div>;
  return (
    <div className={"omx-map-wrap" + (side ? " is-side" : narrow ? " is-narrow" : "")} ref={wrapRef}>
    {side ? null : periods}
    {narrow ? <div className="omx-map-tabs" role="group" aria-label="Vista"><button type="button" aria-pressed={tab === "map"} onClick={() => setTab("map")}>Mapa</button><button type="button" aria-pressed={tab === "info"} onClick={() => setTab("info")}>Explicación</button></div> : null}
    <figure className="omx-map" aria-label={caption} data-map-period={period ? index : undefined}>
      {narrow && tab === "info" ? null : <div className="omx-map-view">
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={caption} style={{ aspectRatio: `${w} / ${h}`, width: drawn || Math.round(mapRoom.w) }}>
        {data && scene ? <>
          <g transform={shift}>
          {data.sphere ? <path d={data.sphere} fill="#e3eef4" /> : <rect x={data.x} y={data.y} width={w} height={h} fill="#e3eef4" />}
          <path d={data.graticule} fill="none" stroke="#b9d0dc" strokeWidth={0.8 * k} />
          {data.back ? <path d={data.back} fill="#eceae4" stroke="#b5b2aa" strokeWidth={0.8 * k} /> : null}
          {data.shapes.map((s) => { const g = scene.groupOf.get(plain(s.name)); return <path key={s.id} data-map-unit={s.name} className="omx-map-land" pathLength={1} style={{ animationDelay: Math.round(Math.max(0, Math.min(1, s.c[0] / data.w)) * 900) + "ms, " + (500 + Math.round(Math.max(0, Math.min(1, s.c[0] / data.w)) * 900)) + "ms" }} d={s.d} fill={g === undefined ? "#f3efe4" : FILLS[g % FILLS.length]} stroke="#8b8779" strokeWidth={0.8 * k} strokeLinejoin="round"><title>{s.name}</title></path>; })}
          {data.outline ? <path d={data.outline} fill="none" stroke="#4a473f" strokeWidth={1.3 * k} strokeLinejoin="round" /> : null}
          {map.rivers ? data.rivers.map((r, i) => <path key={i} d={r.d} pathLength={1} className="omx-map-river" fill="none" stroke="#3f8fc4" strokeWidth={1.7 * k} strokeLinecap="round"><title>{"Río " + r.name}</title></path>) : null}
          {scene.fronts.map((f) => <g key={f.id} data-map-front={f.id} mask={`url(#${maskId}-${f.id})`}>
            <mask id={`${maskId}-${f.id}`} maskUnits="userSpaceOnUse" x={data.x} y={data.y} width={data.w} height={data.h}><path d={f.d} pathLength={1} className="omx-map-front" fill="none" stroke="#fff" strokeWidth={12 * k} strokeLinejoin="round" /></mask>
            <path d={f.d} fill="none" stroke="#fffef8" strokeWidth={7 * k} strokeLinecap="round" strokeLinejoin="round" />
            <path d={f.d} fill="none" stroke="#a32020" strokeWidth={3.6 * k} strokeDasharray={`${9 * k} ${5 * k}`} strokeLinejoin="round" />
          </g>)}
          </g>
          {/* An island too small to see its colour gets a ring of its region. */}
          {period ? null : data.shapes.filter((s) => s.a < 40 && scene.groupOf.has(plain(s.name))).map((s) => <circle key={"i" + s.id} cx={s.c[0]} cy={s.c[1]} r={11 * k} fill={FILLS[(scene.groupOf.get(plain(s.name)) ?? 0) % FILLS.length]} stroke={INK} strokeWidth={1.4 * k}><title>{s.name}</title></circle>)}
          {scene.countries.map((c, i) => { const l = scene.countryLabels[i]; return l ? <text key={c.id} className="omx-map-name" data-map-text="" x={l.x} y={l.y} textAnchor="middle" fontSize={scene.size * 0.95} fontStyle="italic" fill="#3c3a34" stroke="#fffef8" strokeOpacity={0.75} strokeWidth={2.6 * k} paintOrder="stroke">{l.text}</text> : null; })}
          {scene.fronts.map((f, i) => { const l = scene.frontLabels[i]; return l ? <text key={f.id} className="omx-map-name is-late" data-map-text="" x={l.x} y={l.y} textAnchor={l.anchor} fontSize={scene.size} fontWeight={700} fill="#a32020" stroke="#fffef8" strokeWidth={3.4 * k} paintOrder="stroke">{f.name}</text> : null; })}
          {scene.places.map((p, i) => { const l = scene.labels[i]; const [x, y] = p.xy; return (
            <g key={p.name} className="omx-map-name is-late" data-map-place={p.name}>
              <g transform={`translate(${x} ${y}) scale(${k})`}>{p.kind === "batalla" ? <path d="M -5 -5 L 5 5 M 5 -5 L -5 5" stroke="#a32020" strokeWidth={2.6} /> : p.kind === "tratado" ? <rect x={-4.5} y={-4.5} width={9} height={9} fill={INK} stroke="#fff" strokeWidth={1.4} /> : <circle r={p.kind === "detonante" ? 6 : 4} fill={p.kind === "detonante" ? "#a32020" : INK} stroke="#fff" strokeWidth={1.4} />}</g>
              {l ? <text data-map-text="" x={l.x} y={l.y} textAnchor={l.anchor} fontSize={scene.size} fontWeight={p.kind === "detonante" ? 700 : 500} fill={INK} stroke="#fffef8" strokeWidth={3.4 * k} paintOrder="stroke">{p.name}</text> : null}
            </g>); })}
          {data.scale ? <g transform={`translate(${w - data.scale.px - 16 * k} ${h - 12 * k})`}><path d={`M 0 ${-6 * k} V 0 H ${data.scale.px} V ${-6 * k}`} fill="none" stroke={INK} strokeWidth={2 * k} /><text x={data.scale.px / 2} y={-5 * k} textAnchor="middle" fontSize={scene.size * 0.95} fill={INK} stroke="#fffef8" strokeWidth={3 * k} paintOrder="stroke">{fmt(data.scale.km)} km</text></g> : null}
          <g transform={`translate(${w - 24 * k} ${34 * k})`}><path d="M 0 -26 L 8 0 L 0 -6 L -8 0 Z" transform={`scale(${k})`} fill={INK} /><text y={scene.size} textAnchor="middle" fontSize={scene.size} fontWeight={700} fill={INK}>N</text></g>
        </> : null}
      </svg>
      {narrow ? <><strong className="omx-map-when">{period ? period.when : map.title}</strong>{chips(groups)}</> : null}
      </div>}
      {narrow && tab === "map" ? null : <figcaption className={"omx-map-key" + (open ? " is-open" : "")} style={open ? { flex: "1 1 0", maxWidth: 780 } : side ? { flex: `0 0 ${panel}px`, maxHeight: budget } : undefined}>
        <strong>{caption}</strong>
        {side ? periods : null}
        {period ? <p className="omx-map-note">{period.note}</p> : null}
        {period?.facts?.length ? <ul className="omx-map-facts">{period.facts.map((f) => { const cut = f.indexOf(":"); return <li key={f}>{cut > 0 ? <span><b className="is-name">{f.slice(0, cut + 1)}</b>{f.slice(cut + 1)}</span> : f}</li>; })}</ul> : null}
        {groups.length && !(narrow && period) ? <ul className={preset?.details ? "has-details" : undefined}>{groups.map((g, i) => <li key={g.label}><i style={{ background: FILLS[i % FILLS.length] }} />{preset?.details?.[g.label] ? <span><b className="is-name">{g.label}.</b> {preset.details[g.label]}</span> : g.label}</li>)}</ul> : null}
        {scene && period ? <ul className="omx-map-marks">{scene.places.some((p) => p.kind === "detonante") ? <li><b className="is-red">●</b>Detonante</li> : null}{scene.places.some((p) => p.kind === "batalla") ? <li><b className="is-red">✕</b>Batalla</li> : null}{scene.places.some((p) => p.kind === "tratado") ? <li><b>■</b>Tratado o armisticio</li> : null}{scene.fronts.length ? <li><i className="is-front" />Frente (esquemático)</li> : null}</ul> : null}
        {scene?.fronts.some((_, i) => !scene.frontLabels[i]) ? <p>Otros frentes marcados: {scene.fronts.filter((_, i) => !scene.frontLabels[i]).map((f) => f.name).join(", ")}.</p> : null}
        {map.rivers ? <ul><li><i className="is-river" />Ríos principales</li></ul> : null}
        {unnamed.length ? <p>Sin rótulo por falta de espacio: {unnamed.join(", ")}.</p> : null}
        {preset && !period ? <p>{preset.note}</p> : null}
        <small>{view === "europa" || view === "mundo" ? "Límites de facto actuales; Crimea está en disputa. " : ""}{view === "mundo" || view === "america" ? "La escala varía con la latitud. " : ""}{period ? "" : "Fuente: "}{(data?.source ?? "Natural Earth").replace(/\.$/, "")}.</small>
      </figcaption>}
    </figure>
    </div>
  );
}

export function OmegaXChart({ chart, maxHeight }: { chart: ChartAction; maxHeight?: number }) {
  const W = 640, H = 400, L = 58, R = 16, T = 18, B = 52;
  const { type, values, labels, unit } = chart;
  const stats = chart.stats && (type === "histogram" || type === "bar" || type === "line") ? describeData(values) : null;
  const text = { fontSize: 15, fill: INK } as const;
  let body = null;
  if (type === "pie") {
    const total = values.reduce((a, b) => a + b, 0);
    const edges = values.reduce<number[]>((acc, v) => [...acc, acc[acc.length - 1] + v], [0]);
    const p = (f: number, r: number) => [190 + r * Math.sin(2 * Math.PI * f), 200 - r * Math.cos(2 * Math.PI * f)];
    body = <>{values.map((v, i) => { const a = edges[i] / total, b = edges[i + 1] / total; const [x0, y0] = p(a, 165), [x1, y1] = p(b, 165), [tx, ty] = p((a + b) / 2, 105); return <g key={i}>{b - a > 0.9999 ? <circle cx={190} cy={200} r={165} fill={FILLS[i % 6]} stroke="#fff" /> : <path d={`M 190 200 L ${x0} ${y0} A 165 165 0 ${b - a > 0.5 ? 1 : 0} 1 ${x1} ${y1} Z`} fill={FILLS[i % 6]} stroke="#fffef8" strokeWidth={2.5} />}{b - a > 0.05 ? <text {...text} x={tx} y={ty + 5} textAnchor="middle" fontWeight={700}>{fmt(Math.round((b - a) * 1000) / 10)} %</text> : null}</g>; })}
      {labels.map((l, i) => <g key={i} transform={`translate(392 ${200 - labels.length * 15 + i * 30})`}><rect y={-12} width={15} height={15} fill={FILLS[i % 6]} stroke={SERIES[i % 6]} /><text {...text} x={24}>{l}: {fmt(values[i])}{unit ? " " + unit : ""}</text></g>)}</>;
  } else if (type === "numberline") {
    const ticks = niceTicks(Math.min(...values), Math.max(...values), 8);
    const X = (v: number) => 30 + ((v - ticks[0]) / (ticks[ticks.length - 1] - ticks[0])) * (W - 60);
    const placed = placeLabels(values.map((v, i) => ({ x: X(v), y: 120, w: (labels[i] || fmt(v)).length * 8.4 + 4, h: 18, r: 7 })), { w: W, h: 200 }, [[0, 126, W, 170]]);
    body = <><path d={`M 14 120 H ${W - 14}`} stroke={INK} strokeWidth={2} />{ticks.map((t) => <g key={t}><path d={`M ${X(t)} 113 V 127`} stroke={INK} strokeWidth={1.6} /><text {...text} x={X(t)} y={148} textAnchor="middle">{fmt(t)}</text></g>)}
      {values.map((v, i) => <g key={i}><circle cx={X(v)} cy={120} r={7} fill={SERIES[1]} />{placed[i] ? <text {...text} x={placed[i].x} y={placed[i].y} textAnchor={placed[i].anchor} fontWeight={700}>{labels[i] || fmt(v)}</text> : <text {...text} x={X(v)} y={74 - (i % 3) * 20} textAnchor="middle" fontWeight={700}>{labels[i] || fmt(v)}</text>}</g>)}
      {unit ? <text {...text} x={W / 2} y={178} textAnchor="middle">{unit}</text> : null}</>;
  } else {
    const bins = type === "histogram" ? histogramBins(values) : [];
    const heights = type === "histogram" ? bins.map((b) => b.count) : values;
    // Bars and histograms always start at zero: a cut axis would exaggerate differences.
    const zero = type === "bar" || type === "histogram";
    const ys = niceTicks(zero ? Math.min(0, ...heights) : Math.min(...heights), zero ? Math.max(0, ...heights) : Math.max(...heights));
    const Y = (v: number) => H - B - ((v - ys[0]) / (ys[ys.length - 1] - ys[0])) * (H - T - B);
    const n = heights.length, slot = (W - L - R) / n;
    const xs = chart.x ? niceTicks(Math.min(...chart.x), Math.max(...chart.x), 6) : [];
    const SX = (v: number) => L + ((v - xs[0]) / (xs[xs.length - 1] - xs[0])) * (W - L - R);
    const line = values.map((v, i) => [L + slot * (i + 0.5), Y(v)]);
    body = <>{ys.map((t) => <g key={t}><path d={`M ${L} ${Y(t)} H ${W - R}`} stroke={t === 0 && zero ? INK : "#e2e0d8"} strokeWidth={t === 0 && zero ? 1.6 : 1} /><text {...text} x={L - 8} y={Y(t) + 5} textAnchor="end">{fmt(t)}</text></g>)}
      <path d={`M ${L} ${T} V ${H - B}`} stroke={INK} strokeWidth={1.4} />
      {type === "bar" ? values.map((v, i) => <g key={i}><rect data-chart-bar={labels[i]} x={L + slot * (i + 0.16)} width={slot * 0.68} y={Math.min(Y(v), Y(0))} height={Math.abs(Y(v) - Y(0))} fill={FILLS[0]} stroke={SERIES[0]} strokeWidth={1.4} /><text {...text} x={L + slot * (i + 0.5)} y={v >= 0 ? Y(v) - 6 : Y(v) + 17} textAnchor="middle" fontWeight={700}>{fmt(v)}</text></g>) : null}
      {type === "histogram" ? bins.map((b, i) => <g key={i}><rect x={L + slot * i} width={slot} y={Y(b.count)} height={Y(0) - Y(b.count)} fill={FILLS[0]} stroke={SERIES[0]} strokeWidth={1.4} /><text {...text} x={L + slot * i} y={H - B + 19} textAnchor="middle">{fmt(b.from)}</text>{i === n - 1 ? <text {...text} x={L + slot * n} y={H - B + 19} textAnchor="end">{fmt(b.to)}</text> : null}</g>) : null}
      {type === "line" ? <><path d={"M " + line.map((p) => p.join(" ")).join(" L ")} fill="none" stroke={SERIES[0]} strokeWidth={2.6} />{line.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={4.5} fill={SERIES[0]}><title>{labels[i] + ": " + fmt(values[i])}</title></circle>)}</> : null}
      {type === "bar" || type === "line" ? labels.map((l, i) => <text key={i} {...text} fontSize={l.length * 8 > slot ? Math.max(10, (slot / l.length) * 1.75) : 15} x={L + slot * (i + 0.5)} y={H - B + 20} textAnchor="middle">{l}</text>) : null}
      {type === "scatter" ? <>{xs.map((t) => <text key={t} {...text} x={SX(t)} y={H - B + 20} textAnchor="middle">{fmt(t)}</text>)}{values.map((v, i) => <circle key={i} cx={SX(chart.x?.[i] ?? 0)} cy={Y(v)} r={5} fill={SERIES[0]} fillOpacity={0.75} />)}</> : null}
      <text {...text} x={(L + W - R) / 2} y={H - 8} textAnchor="middle">{type === "histogram" ? (unit ? unit + " · " : "") + "altura = frecuencia" : unit}</text></>;
  }
  return (
    <figure className="omx-chart" aria-label={chart.title}>
      {chart.title ? <figcaption><strong>{chart.title}</strong></figcaption> : null}
      <svg viewBox={`0 0 ${W} ${type === "numberline" ? 190 : H}`} role="img" aria-label={(chart.title ? chart.title + ": " : "") + values.slice(0, 12).map((v, i) => (labels[i] ? labels[i] + " " : "") + fmt(v)).join(", ")} style={{ maxHeight: maxHeight ? Math.max(180, maxHeight - (stats ? 76 : 40)) : undefined }}>{body}</svg>
      {stats ? <p className="omx-chart-stats"><span>n = {stats.n}</span><span>Media = {fmt(stats.mean)}</span><span>Mediana = {fmt(stats.median)}</span><span>Moda = {stats.modes.length ? stats.modes.map(fmt).join(", ") : "no hay"}</span><span>Rango = {fmt(stats.range)}</span></p> : null}
    </figure>
  );
}

const KIND_COLOR: Record<EventKind, string> = { detonante: "#a32020", guerra: "#c8553d", frente: "#6b5a2e", revolucion: "#7a5fae", neutral: "#77746a", salida: "#4d8f94", armisticio: "#3f8f63", tratado: "#2f7fb8" };
/**
 * Timeline to scale. Every mark sits at (day − first day) / (last day − first day) of the axis, always; `timelineLayout` moves
 * only the cards. The years live inside the axis band, so no leader ever crosses a date. A phone or a tablet gets the
 * vertical version: dated cards with the real number of days between them, in whole pages (nothing is cut off).
 */
export function OmegaXTimeline({ items, step, pointed, maxHeight }: { items: readonly string[]; step?: number; pointed?: string; maxHeight?: number }) {
  const line = useMemo(() => timelineEvents(items), [items]);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const { events, scaled } = line;
  const kinds = [...new Set(events.flatMap((e) => (e.kind ? [e.kind] : [])))];
  const later = (i: number) => step !== undefined && step < 2 + i;
  const color = (e: (typeof events)[number]) => (e.kind ? KIND_COLOR[e.kind] : "#a32020");
  const budget = maxHeight ?? 620;
  const julian = events.some((e) => /juliano/i.test(e.text)) ? "Rusia usaba el calendario juliano, 13 días atrás del gregoriano; aquí todo está en fechas gregorianas. " : "";
  const key = kinds.length ? <ul className="omx-timeline-key">{kinds.map((k) => <li key={k}><i style={{ background: KIND_COLOR[k] }} />{EVENT_KINDS[k]}</li>)}</ul> : null;
  const PAD = 12, inner = width - PAD * 2;
  const layout = useMemo(() => {
    if (inner < 880) return null;
    for (const card of inner > 1500 ? [190, 168] : [132]) { const hit = timelineLayout(events, inner, budget - 62, card); if (hit) return hit; }
    return null;
  }, [events, inner, budget]);
  if (!layout) {
    const pages = timelinePages(events, Math.max(260, width), Math.max(200, budget - (kinds.length > 3 ? 128 : kinds.length ? 44 : 20)));
    const shown = Math.min(page, pages.length - 1);
    return <figure className="omx-timeline is-list" aria-label="Línea de tiempo"><div ref={box} />
      {pages.length > 1 ? <div className="omx-map-tabs" role="group" aria-label="Partes de la cronología">{pages.map((p, i) => <button key={i} type="button" aria-pressed={i === shown} onClick={() => setPage(i)}>{(events[p[0]].label.match(/\d{4}$/)?.[0] ?? String(p[0] + 1)) + (events[p[p.length - 1]].label.slice(-4) !== events[p[0]].label.slice(-4) ? "–" + (events[p[p.length - 1]].label.match(/\d{4}$/)?.[0] ?? String(p[p.length - 1] + 1)) : "") + ` (${i + 1}/${pages.length})`}</button>)}</div> : null}
      {width ? <ol>{pages[shown].map((i) => { const e = events[i]; const gap = i && e.day !== null && events[i - 1].day !== null ? e.day - (events[i - 1].day ?? 0) : null; return <li key={i} data-part={"hito-" + i} style={{ borderColor: color(e) }} className={(pointed === "hito-" + i ? "is-pointed" : "") + (later(i) ? " is-later" : "")}><b>{e.label || i + 1}{gap !== null ? <em>{gap === 0 ? "el mismo día" : "+" + gap.toLocaleString("es-CO") + (gap === 1 ? " día" : " días")}</em> : null}</b><span>{e.text}</span></li>; })}</ol> : null}{key}{julian ? <small>{julian}</small> : null}</figure>;
  }
  const { cards, axis, height: H } = layout;
  const x = (at: number) => PAD + at * inner;
  // The band is split at every real 1 January; the year is written in the middle of its stretch when it fits.
  const edges = [0, ...line.years.map((y) => y.at), 1];
  const firstYear = scaled ? (line.years[0]?.year ?? new Date(line.first * 86_400_000).getUTCFullYear() + 1) - 1 : 0;
  return (
    <figure className="omx-timeline is-scaled" aria-label="Línea de tiempo" data-collisions={layout.collisions}>
      <div ref={box} className="omx-timeline-stage" style={{ height: H }}>
        <svg width={width} height={H} aria-hidden="true">
          {events.map((e, i) => { const c = cards[i]; return <path key={i} data-leader={i} d={`M ${PAD + c.from[0]} ${c.from[1]} L ${PAD + c.to[0]} ${c.to[1]}`} stroke={color(e)} strokeWidth={1.6} fill="none" opacity={later(i) ? 0 : 0.85} />; })}
          {edges.slice(0, -1).map((at, i) => { const a = x(at), b = x(edges[i + 1]); return <g key={i}><rect x={a} y={axis} width={b - a} height={TIMELINE_BAND} fill={i % 2 ? "#4a473f" : "#2b2b2b"} />{scaled && b - a > 44 ? <text x={(a + b) / 2} y={axis + TIMELINE_BAND / 2 + 5.5} textAnchor="middle" fontSize={16} fontWeight={700} fill="#fffef8">{firstYear + i}</text> : null}</g>; })}
          {events.map((e, i) => <circle key={i} data-day={e.day ?? undefined} data-at={e.at} cx={x(e.at)} cy={cards[i].from[1]} r={5.5} fill={color(e)} stroke="#fff" strokeWidth={1.6} opacity={later(i) ? 0 : 1} />)}
        </svg>
        {events.map((e, i) => { const c = cards[i]; return <div key={i} data-part={"hito-" + i} className={"omx-timeline-card" + (pointed === "hito-" + i ? " is-pointed" : "") + (later(i) ? " is-later" : "")} style={{ left: PAD + c.x, top: c.y, width: layout.card, height: c.h, borderColor: color(e) }}><b>{e.label || i + 1}</b><span>{e.text}</span></div>; })}
      </div>
      {key}
      <small>{julian}{scaled ? `Dibujada a escala: cuanto más separadas están dos fechas, más tiempo pasó entre ellas. Cada cambio de tono es un 1 de enero.` + (events.some((e) => e.precision === "month") ? " Sin día exacto: se ubica a mitad de mes." : "") + (events.some((e) => e.precision === "year") ? " Solo con año: se ubica a mitad de año." : "") : "Orden de los hechos, sin escala de tiempo."}</small>
    </figure>
  );
}
