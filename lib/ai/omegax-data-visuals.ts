/**
 * Maps and statistical charts asked for by the tutor. The model only NAMES things: coordinates come from the gazetteer in
 * public/omegax-maps (Natural Earth, public domain) and every statistic is computed here from the data.
 */
export const MAP_VIEWS = ["colombia", "colombia-regiones", "europa", "europa-1914", "europa-1920", "america", "mundo"] as const;
export type MapView = (typeof MAP_VIEWS)[number];
export type MapGroup = { label: string; members: string[] };
export type MapAction = { a: "map"; id: string; title: string; view: MapView; preset?: MapPresetId; groups: MapGroup[]; places: string[]; rivers: boolean; /** Historical period shown (index in the preset). */ period?: number };
/** One moment of a map that changes: its own borders, blocs, fronts and dated explanation. */
export type MapPeriod = { label: string; when: string; view: MapView; groups: MapGroup[]; places: string[]; fronts: string[]; note: string; /** Window of the map (key of `crops` in the map file). */ crop?: "europa" | "total"; /** Dated facts listed beside the map. */ facts?: string[] };
export type MapPreset = { view: MapView; title: string; groups: MapGroup[]; places: string[]; rivers: boolean; placeKinds?: Record<string, string>; note: string; period?: string; periods?: MapPeriod[]; details?: Record<string, string> };

export const MAP_PRESETS = {
  "regiones-colombia": {
    view: "colombia-regiones", title: "Regiones naturales de Colombia", rivers: true,
    places: ["Bogotá", "Medellín", "Cali", "Barranquilla", "Quibdó", "Villavicencio", "Leticia", "San Andrés", "Malpelo", "San José del Guaviare"],
    groups: ["Andina", "Caribe", "Pacífica", "Orinoquía", "Amazonía", "Insular"].map((r) => ({ label: r, members: [r] })),
    details: {
      Andina: "Tres cordilleras (Occidental, Central y Oriental) separadas por los valles del Cauca y el Magdalena.",
      Caribe: "Relieve plano a ondulado entre el mar y el piedemonte; se alza aislada la Sierra Nevada (más de 5.700 m).",
      "Pacífica": "Franja entre el océano y la Cordillera Occidental; serranía del Baudó. Costa alta al norte, baja e inundable al sur.",
      "Orinoquía": "Llanuras y sabanas al este de la Cordillera Oriental, hasta el río Guaviare.",
      "Amazonía": "Selva plana a ondulada al sur del Guaviare; relieve aislado de Chiribiquete.",
      Insular: "San Andrés, Providencia y Santa Catalina (Caribe); Gorgona y Malpelo (Pacífico).",
    },
    note: "Regionalización didáctica aproximada, hecha por OmegaX: no son límites oficiales y las regiones se mezclan en franjas de transición. Los límites siguen el piedemonte, las ecorregiones y el río Guaviare, no los departamentos. Las ciudades son solo puntos de referencia. En el valle del Magdalena no hay un borde natural único: el corte recto (7,8° N) es una decisión de OmegaX.",
  },
  "primera-guerra": {
    view: "europa-1914", title: "Primera Guerra Mundial", rivers: false, groups: [], places: [],
    note: "Frentes: trazado esquemático. Los colores muestran el bloque en la fecha indicada, no la ocupación militar.",
    placeKinds: { Sarajevo: "detonante", Tannenberg: "batalla", "Verdún": "batalla", Caporetto: "batalla", "Galípoli": "batalla", "Brest-Litovsk": "tratado", "Compiègne": "tratado", Versalles: "tratado" },
    periods: [
      { label: "Antes de la guerra", when: "1907 – junio de 1914", view: "europa-1914", fronts: [], places: ["Berlín", "Viena", "Roma", "París", "Londres", "Petrogrado", "Sarajevo"],
        groups: [{ label: "Triple Alianza (1882)", members: ["Imperio alemán", "Austria-Hungría", "Italia"] }, { label: "Triple Entente (1907)", members: ["Francia", "Reino Unido", "Imperio ruso"] }],
        note: "Son alianzas de paz, no bandos en guerra.", crop: "europa", facts: ["1882: Triple Alianza (Italia es miembro).", "1894: alianza franco-rusa.", "1904: Entente Cordiale.", "1907: acuerdo anglo-ruso."] },
      { label: "Estalla la guerra", when: "agosto de 1914", view: "europa-1914", fronts: ["occidental", "oriental-1914", "serbia-1914"], places: ["Berlín", "Viena", "Roma", "París", "Londres", "Petrogrado", "Belgrado", "Tannenberg"],
        groups: [{ label: "Potencias Centrales", members: ["Imperio alemán", "Austria-Hungría"] }, { label: "Aliados", members: ["Francia", "Reino Unido", "Imperio ruso", "Serbia", "Bélgica", "Montenegro"] }, { label: "Italia: neutral", members: ["Italia"] }],
        note: "Italia aún es miembro de la Triple Alianza, pero no entra: el pacto era defensivo y Austria-Hungría atacó primero.", crop: "europa", facts: ["28 jul: Austria-Hungría contra Serbia.", "1 ago: Alemania contra Rusia.", "3 ago: Alemania contra Francia. Italia se declara neutral.", "4 ago: entra el Reino Unido."] },
      { label: "Se amplían los bandos", when: "fines de 1915", view: "europa-1914", fronts: ["occidental", "oriental", "italiano", "salonica", "galipoli", "caucaso-1915", "mesopotamia-1915", "sinai-1915"], places: ["Berlín", "Constantinopla", "Roma", "París", "Petrogrado", "Sofía", "Galípoli", "Bagdad"],
        groups: [{ label: "Potencias Centrales", members: ["Imperio alemán", "Austria-Hungría", "Imperio otomano", "Bulgaria"] }, { label: "Aliados", members: ["Francia", "Reino Unido", "Imperio ruso", "Serbia", "Bélgica", "Montenegro", "Italia"] }],
        note: "Italia pasa a los Aliados con una guerra solo contra Austria-Hungría; las demás llegaron después. El Imperio otomano entró en 1914 y Bulgaria en octubre de 1915, con las Potencias Centrales.", crop: "total", facts: ["26 abr 1915: Italia firma el Pacto de Londres.", "3 may 1915: Italia deja la Triple Alianza.", "23 may 1915: Italia contra Austria-Hungría.", "Ago 1915: Italia contra el Imperio otomano.", "28 ago 1916: Italia contra Alemania."] },
      { label: "El año de las revoluciones", when: "1917", view: "europa-1914", fronts: ["occidental", "oriental", "italiano", "salonica", "caucaso-1917", "mesopotamia-1917", "palestina-1917"], places: ["Berlín", "Constantinopla", "París", "Petrogrado", "Caporetto", "Verdún", "Jerusalén", "Bagdad"],
        groups: [{ label: "Potencias Centrales", members: ["Imperio alemán", "Austria-Hungría", "Imperio otomano", "Bulgaria"] }, { label: "Aliados (y EE. UU., fuera del mapa)", members: ["Francia", "Reino Unido", "Serbia", "Bélgica", "Montenegro", "Italia", "Portugal", "Rumania", "Grecia"] }, { label: "Rusia: en guerra y en revolución", members: ["Imperio ruso"] }],
        note: "Rusia usaba el calendario juliano, 13 días atrás del gregoriano. Por eso los nombres no coinciden con nuestras fechas.", crop: "total", facts: ["6 abr: entra Estados Unidos.", "Revolución de Febrero: 23 feb juliano = 8 mar gregoriano.", "Revolución de Octubre: 25 oct juliano = 7 nov gregoriano."] },
      { label: "Rusia sale; armisticio", when: "marzo – noviembre de 1918", view: "europa-1914", fronts: ["occidental", "piave", "salonica", "mesopotamia-1917", "palestina-1918"], places: ["Berlín", "París", "Petrogrado", "Constantinopla", "Brest-Litovsk", "Compiègne"],
        groups: [{ label: "Potencias Centrales", members: ["Imperio alemán", "Austria-Hungría", "Imperio otomano", "Bulgaria"] }, { label: "Aliados (y EE. UU., fuera del mapa)", members: ["Francia", "Reino Unido", "Serbia", "Bélgica", "Montenegro", "Italia", "Portugal", "Grecia"] }, { label: "Firmaron la paz por separado", members: ["Imperio ruso", "Rumania"] }],
        note: "Desaparece el frente oriental. Se ven las fronteras de 1914: las nuevas aún no existían.", crop: "total", facts: ["3 mar: Brest-Litovsk, Rusia sale.", "29 sep: armisticio de Bulgaria.", "30 oct: armisticio otomano.", "3 nov: armisticio de Austria-Hungría.", "11 nov: armisticio de Alemania."] },
      { label: "Después de los tratados", when: "1920–1921", view: "europa-1920", fronts: [], places: ["Berlín", "Viena", "Versalles", "París", "Constantinopla"],
        groups: [{ label: "Vencidos, con territorio reducido", members: ["Alemania", "Austria", "Hungría", "Bulgaria", "Sultanato otomano"] }, { label: "Estados nuevos o restablecidos", members: ["Polonia", "Checoslovaquia", "Reino SCS (Yugoslavia)", "Finlandia", "Estonia", "Letonia", "Lituania"] }, { label: "Mandatos franceses y británicos", members: ["Siria (mandato francés)", "Mesopotamia (mandato británico)", "Palestina (mandato británico)"] }],
        note: "Cinco tratados, uno por cada vencido. Sèvres nunca entró en vigor: la guerra de independencia turca lo hizo inviable y lo sustituyó Lausana (24 jul 1923), que reconoció a Turquía.", crop: "total", facts: ["Versalles, 28 jun 1919: Alemania.", "Saint-Germain, 10 sep 1919: Austria.", "Neuilly, 27 nov 1919: Bulgaria.", "Trianon, 4 jun 1920: Hungría.", "Sèvres, 10 ago 1920: Imperio otomano."] },
    ],
  },
} satisfies Record<string, MapPreset>;
export type MapPresetId = keyof typeof MAP_PRESETS;

export const CHART_TYPES = ["bar", "histogram", "pie", "line", "scatter", "numberline"] as const;
export type ChartType = (typeof CHART_TYPES)[number];
export type ChartAction = { a: "chart"; id: string; title: string; type: ChartType; labels: string[]; values: number[]; x?: number[]; unit: string; stats: boolean };

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const strings = (v: unknown, n: number, max: number) => (Array.isArray(v) ? v.map((i) => str(i, max)).filter(Boolean).slice(0, n) : []);
const numbers = (v: unknown, n: number) => (Array.isArray(v) ? v.slice(0, n).map((i) => (typeof i === "number" ? i : typeof i === "string" && i.trim() ? Number(i) : NaN)) : []);

export function sanitizeMap(raw: Record<string, unknown>, id: string): MapAction | null {
  const preset = typeof raw.preset === "string" && Object.hasOwn(MAP_PRESETS, raw.preset) ? raw.preset as MapPresetId : undefined;
  const base: MapPreset | undefined = preset ? MAP_PRESETS[preset] : undefined;
  const view = base?.view ?? (MAP_VIEWS.includes(raw.view as MapView) ? raw.view as MapView : null);
  if (!view) return null;
  const groups = base?.groups ?? (Array.isArray(raw.groups) ? raw.groups : []).slice(0, 6).flatMap((g) => {
    const item = (g && typeof g === "object" ? g : {}) as Record<string, unknown>;
    const members = strings(item.members, 40, 40);
    const label = str(item.label, 40);
    return label && members.length ? [{ label, members }] : [];
  });
  const last = (base?.periods?.length ?? 0) - 1;
  const period = last >= 0 ? Math.min(last, Math.max(0, typeof raw.period === "number" && Number.isFinite(raw.period) ? Math.floor(raw.period) : 0)) : undefined;
  return { ...(period === undefined ? {} : { period }), a: "map", id, title: str(raw.title, 70) || base?.title || "Mapa", view, ...(preset ? { preset } : {}), groups, places: base?.places ?? strings(raw.places, 14, 40), rivers: typeof raw.rivers === "boolean" ? raw.rivers : base?.rivers ?? false };
}

export function sanitizeChart(raw: Record<string, unknown>, id: string): ChartAction | null {
  const type = CHART_TYPES.includes(raw.type as ChartType) ? raw.type as ChartType : null;
  if (!type) return null;
  const values = numbers(raw.values, type === "histogram" || type === "scatter" ? 200 : 12);
  const labels = (Array.isArray(raw.labels) ? raw.labels : []).map((l) => str(typeof l === "number" ? String(l) : l, 24)).slice(0, 12);
  // A number that cannot be read is never replaced or dropped in silence: the whole chart is refused.
  if (!values.length || values.some((v) => !Number.isFinite(v))) return null;
  if (type === "pie" && (values.some((v) => v < 0) || values.reduce((a, b) => a + b, 0) <= 0)) return null;
  if ((type === "bar" || type === "pie" || type === "line") && labels.length !== values.length) return null;
  const x = type === "scatter" ? numbers(raw.x, 200) : undefined;
  if (type === "scatter" && (!x || x.length !== values.length || x.some((v) => !Number.isFinite(v)))) return null;
  return { a: "chart", id, title: str(raw.title, 70), type, labels, values, ...(x ? { x } : {}), unit: str(raw.unit, 24), stats: raw.stats === true };
}

export type Stats = { n: number; mean: number; median: number; modes: number[]; range: number };
export function describeData(values: readonly number[]): Stats {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length / 2;
  const counts = new Map<number, number>();
  for (const v of s) counts.set(v, (counts.get(v) ?? 0) + 1);
  const top = Math.max(...counts.values());
  return { n: s.length, mean: s.reduce((a, b) => a + b, 0) / s.length, median: s.length % 2 ? s[Math.floor(mid)] : (s[mid - 1] + s[mid]) / 2, modes: top > 1 && top * counts.size !== s.length ? [...counts].filter(([, c]) => c === top).map(([v]) => v) : [], range: s[s.length - 1] - s[0] };
}

export function niceTicks(lo: number, hi: number, count = 5): number[] {
  const span = hi - lo || Math.abs(hi) || 1;
  const raw = span / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? 10 * power;
  const out: number[] = [];
  for (let v = Math.floor(lo / step) * step; v < hi + step * 0.999; v += step) out.push(Number(v.toPrecision(12)));
  return out;
}
export function histogramBins(values: readonly number[]): Array<{ from: number; to: number; count: number }> {
  const lo = Math.min(...values), hi = Math.max(...values);
  const edges = niceTicks(lo, hi === lo ? lo + 1 : hi, Math.max(4, Math.min(9, Math.ceil(Math.sqrt(values.length)))));
  return edges.slice(0, -1).map((from, i) => ({ from, to: edges[i + 1], count: values.filter((v) => v >= from && (v < edges[i + 1] || (i === edges.length - 2 && v === edges[i + 1]))).length }));
}

// ── Timeline: every position is computed from a real date ───────────────────
export const EVENT_KINDS = { detonante: "Detonante", guerra: "Entrada en guerra", frente: "Frentes y batallas", revolucion: "Revolución", neutral: "Neutralidad", salida: "Salida de Rusia", armisticio: "Armisticio", tratado: "Tratado" } as const;
export type EventKind = keyof typeof EVENT_KINDS;
export type TimelineEvent = { label: string; text: string; kind?: EventKind; /** Days since 1 Jan 1970 (proleptic Gregorian); null without a date. */ day: number | null; precision: "day" | "month" | "year" | null; at: number };
export type Timeline = { events: TimelineEvent[]; scaled: boolean; first: number; last: number; /** 1 January of every year inside the range. */ years: Array<{ year: number; at: number }> };
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const dayNumber = (y: number, m: number, d: number) => { const t = new Date(0); t.setUTCFullYear(y, m, d); return Math.round(t.getTime() / 86_400_000); };

/** "28 jun 1914", "28 de junio de 1914", "marzo de 1917" or "1914". A month sits on its middle day and a year on 1 July: declared, not hidden. */
export function parseEventDate(text: string): { day: number; precision: "day" | "month" | "year" } | null {
  const m = /^(?:(\d{1,2})\s+(?:de\s+)?)?(?:([a-záéíóú]{3,10})\.?\s+(?:de\s+)?)?(\d{3,4})$/i.exec(text.trim());
  if (!m) return null;
  const year = Number(m[3]);
  if (!m[2]) return m[1] ? null : { day: dayNumber(year, 6, 1), precision: "year" };
  const month = MONTHS.indexOf(m[2].toLowerCase().slice(0, 3));
  if (month < 0) return null;
  if (!m[1]) return { day: dayNumber(year, month, 15), precision: "month" };
  const d = Number(m[1]);
  // 31 February is a mistake, not 3 March.
  return d >= 1 && d <= new Date(Date.UTC(2000 + (year % 400), month + 1, 0)).getUTCDate() ? { day: dayNumber(year, month, d), precision: "day" } : null;
}

/** Items "28 jun 1914 [detonante]: Asesinato en Sarajevo". position = (day − first) / (last − first). */
export function timelineEvents(items: readonly string[]): Timeline {
  const parsed = items.slice(0, 20).map((item) => {
    const m = /^\s*([^:[\]]+?)\s*(?:\[([a-zó]+)\])?\s*:\s*(.+)$/i.exec(item);
    const date = m ? parseEventDate(m[1]) : null;
    if (!m || !date) return { label: m && /\d{3,4}/.test(m[1]) ? m[1] : "", text: (m && /\d{3,4}/.test(m[1]) ? m[3] : item).trim(), day: null, precision: null };
    const kind = m[2]?.toLowerCase().replace("ó", "o") as EventKind | undefined;
    return { label: m[1], text: m[3].trim(), ...(kind && Object.hasOwn(EVENT_KINDS, kind) ? { kind } : {}), day: date.day, precision: date.precision };
  });
  const days = parsed.map((e) => e.day);
  const scaled = parsed.length > 1 && days.every((d) => d !== null) && new Set(days).size > 1;
  if (scaled) parsed.sort((a, b) => (a.day ?? 0) - (b.day ?? 0));
  const first = scaled ? parsed[0].day ?? 0 : 0, last = scaled ? parsed[parsed.length - 1].day ?? 1 : 1;
  const at = (day: number) => (day - first) / (last - first);
  const years: Timeline["years"] = [];
  if (scaled) for (let y = new Date(first * 86_400_000).getUTCFullYear() + 1; dayNumber(y, 0, 1) <= last && years.length < 40; y += 1) years.push({ year: y, at: at(dayNumber(y, 0, 1)) });
  return { scaled, first, last, years, events: parsed.map((e, i) => ({ ...e, at: scaled ? at(e.day ?? first) : parsed.length === 1 ? 0.5 : i / (parsed.length - 1) })) };
}

export type TimelineCard = { x: number; /** Top of the card, from the top of the stage. */ y: number; h: number; side: "up" | "down"; /** Where the leader leaves the axis band and where it meets the card. */ from: [number, number]; to: [number, number] };
export type TimelineLayout = { cards: TimelineCard[]; card: number; height: number; /** Top edge of the axis band. */ axis: number; collisions: number };
export const TIMELINE_BAND = 26;
/** Lines a text takes in a column (word wrap; about 0.53 em per character, rounded up on purpose). */
export function wrappedLines(text: string, width: number, font = 14): number {
  const per = Math.max(6, Math.floor(width / (font * 0.53)));
  let lines = 1, used = 0;
  for (const word of text.split(/\s+/)) { const need = word.length + (used ? 1 : 0); if (used + need > per && used) { lines += 1; used = word.length; } else used += need; }
  return lines;
}
type Rect4 = [number, number, number, number];
const crosses = (a: [number, number], b: [number, number], c: [number, number], d: [number, number]) => {
  const o = (p: [number, number], q: [number, number], r: [number, number]) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};
const segmentHits = (a: [number, number], b: [number, number], [l, t, r, bt]: Rect4) => {
  // Liang–Barsky clip of the segment against the rectangle.
  let lo = 0, hi = 1;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] - l], [dx, r - a[0]], [-dy, a[1] - t], [dy, bt - a[1]]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const s = q / p;
    if (p < 0) lo = Math.max(lo, s); else hi = Math.min(hi, s);
    if (lo > hi) return false;
  }
  return true;
};
/** Every overlap between cards, between a leader and a card that is not its own, and between two leaders. 0 is the only acceptable value. */
export function timelineCollisions(cards: readonly TimelineCard[], card: number, gap = 4): number {
  let n = 0;
  const rect = (c: TimelineCard, m = 0): Rect4 => [c.x - m, c.y - m, c.x + card + m, c.y + c.h + m];
  for (let i = 0; i < cards.length; i += 1) for (let j = 0; j < cards.length; j += 1) {
    if (i === j) continue;
    const a = rect(cards[i], gap / 2), b = rect(cards[j], gap / 2);
    if (i < j && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) n += 1;
    if (segmentHits(cards[i].from, cards[i].to, rect(cards[j], 1))) n += 1;
    if (i < j && crosses(cards[i].from, cards[i].to, cards[j].from, cards[j].to)) n += 1;
  }
  return n;
}
/**
 * Places the cards of a scaled timeline in lanes above and below the axis. The date mark NEVER moves: `at` is the day fraction
 * and `from` always leaves that exact point. What moves is the card. Each card tries both sides, every lane and several
 * offsets, and is accepted only if it touches no card and its leader crosses no text and no other leader. Several orders are
 * tried (deterministic) and the cheapest complete one wins. Returns null when it does not fit: the caller then uses the
 * vertical list instead of piling cards up.
 */
export function timelineLayout(items: ReadonlyArray<{ at: number; text: string }>, width: number, maxHeight: number, card = 150): TimelineLayout | null {
  const n = items.length;
  if (!n || width < card * 2) return null;
  const heights = items.map((e) => 18 + wrappedLines(e.text, card - 14) * 17 + 5);
  const stub = 14, step = 9;
  const px = items.map((e) => e.at * width);
  let best: { cards: TimelineCard[]; cost: number; axis: number } | null = null;
  // The smallest stage that holds everything wins: the reading order stays close to the axis.
  const most = Math.floor((maxHeight - TIMELINE_BAND) / 2), least = stub + Math.max(...heights);
  if (most < least) return null;
  for (let half = least; !best; half = Math.min(most, half + 40)) {
    // Every place a card may take, cheapest first: close to the axis, over its own date, alternating sides.
    const options = items.map((_, i) => {
      const list: Array<{ c: TimelineCard; cost: number; walls: number }> = [];
      for (const side of ["up", "down"] as const) for (let d = stub; d + heights[i] <= half; d += step) for (let s = -14; s <= 18; s += 1) {
        const x = Math.round(Math.max(0, Math.min(width - card, px[i] - card / 2 + s * (card / 8))));
        const y = side === "up" ? half - d - heights[i] : half + TIMELINE_BAND + d;
        const from: [number, number] = [px[i], side === "up" ? half : half + TIMELINE_BAND];
        const to: [number, number] = [Math.max(x + 4, Math.min(x + card - 4, px[i])), side === "up" ? y + heights[i] : y];
        // How many other dates this card walls off: their leaders could no longer go past it.
        const walls = px.filter((q, j) => j !== i && q > x - 6 && q < x + card + 6).length;
        list.push({ c: { x, y, h: heights[i], side, from, to }, walls, cost: d * 0.45 + Math.abs(to[0] - px[i]) * 0.9 + Math.abs(x + card / 2 - px[i]) * 0.12 + ((i % 2 === 0) === (side === "up") ? 0 : 16) });
      }
      return list;
    });
    let seed = 7;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const wall = [0, 14, 30, 50, 80][attempt % 5];
      const ranked = options.map((list) => list.map((o) => ({ c: o.c, cost: o.cost + o.walls * wall })).sort((p, q) => p.cost - q.cost));
      const order = items.map((_, i) => i);
      // Left to right, right to left, then the crowded dates first, with a little deterministic noise.
      if (attempt < 10 && attempt >= 5) order.reverse();
      if (attempt >= 10) { const key = order.map((i) => px.filter((x) => Math.abs(x - px[i]) < card).length + random() * (attempt % 12) * 0.9); order.sort((p, q) => key[q] - key[p]); }
      const cards: Array<TimelineCard | undefined> = items.map(() => undefined);
      const placed: TimelineCard[] = [];
      let cost = 0, failed = false;
      for (const i of order) {
        const pick = ranked[i].find((o) => placed.every((other) => timelineCollisions([other, o.c], card, 8) === 0));
        if (!pick) { failed = true; break; }
        cards[i] = pick.c; placed.push(pick.c); cost += pick.cost;
      }
      if (!failed && (!best || cost < best.cost)) best = { cards: cards as TimelineCard[], cost, axis: half };
    }
    if (half >= most) break;
  }
  if (!best) return null;
  const axis = best.axis;
  // Empty space above the highest card is trimmed.
  const top = Math.max(0, Math.min(axis - 4, ...best.cards.map((c) => c.y)) - 2), bottom = Math.max(axis + TIMELINE_BAND + 4, ...best.cards.map((c) => c.y + c.h));
  const shift = (c: TimelineCard): TimelineCard => ({ ...c, y: c.y - top, from: [c.from[0], c.from[1] - top], to: [c.to[0], c.to[1] - top] });
  const cards = best.cards.map(shift);
  return { cards, card, height: Math.ceil(bottom + 4 - top), axis: axis - top, collisions: timelineCollisions(cards, card, 0) };
}
/** Pages of the vertical list (phone and tablet): as many whole cards as fit, never a cut one. */
export function timelinePages(items: ReadonlyArray<{ text: string }>, width: number, maxHeight: number): number[][] {
  const pages: number[][] = [[]];
  let used = 0;
  items.forEach((e, i) => {
    const h = 26 + wrappedLines(e.text, width - 40, 15.5) * 20 + 10;
    if (used + h > maxHeight && pages[pages.length - 1].length) { pages.push([]); used = 0; }
    pages[pages.length - 1].push(i); used += h;
  });
  return pages;
}
