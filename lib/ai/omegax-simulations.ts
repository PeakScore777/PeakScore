/**
 * Simulations of the board. The student moves a variable and sees the consequence, computed here from the real relation: the
 * tutor never draws a result by eye. The tutor only NAMES the simulation and its starting values; the values the student
 * leaves are reported back with the board, so the next explanation can start from what he did.
 */
export type SimParam = { key: string; label: string; min: number; max: number; step: number; value: number; unit?: string; /** Names for a discrete choice. */ options?: string[] };
export type SimReadout = { label: string; value: string };
export type SimKind = "cuadratica" | "lineal" | "exponencial" | "proyectil" | "newton" | "ohm" | "onda" | "gas" | "punnett" | "probabilidad" | "mercado" | "contagio";
export type SimValues = Record<string, number>;
export type SimDef = {
  kind: SimKind; title: string; subjects: string[]; words: RegExp; params: SimParam[];
  /** The question the student should answer by moving something. */
  challenge: string;
  /** What the model leaves out: always shown. */
  limits: string;
  readouts: (v: SimValues) => SimReadout[];
};
const f = (n: number, d = 2) => new Intl.NumberFormat("es-CO", { maximumFractionDigits: d }).format(Object.is(n, -0) ? 0 : n);
const rad = (deg: number) => (deg * Math.PI) / 180;
export const G = 9.8;

export const quadratic = ({ a, b, c }: SimValues) => {
  const disc = b * b - 4 * a * c;
  const xv = -b / (2 * a);
  return { disc, vertex: [xv, a * xv * xv + b * xv + c] as [number, number], roots: disc < 0 ? [] : disc === 0 ? [xv] : [(-b - Math.sqrt(disc)) / (2 * a), (-b + Math.sqrt(disc)) / (2 * a)].sort((p, q) => p - q) };
};
export const projectile = ({ v, angle }: SimValues) => {
  const vx = v * Math.cos(rad(angle)), vy = v * Math.sin(rad(angle)), time = (2 * vy) / G;
  return { vx, vy, time, range: vx * time, height: (vy * vy) / (2 * G) };
};
export const newton = ({ force, mass, mu }: SimValues) => {
  const normal = mass * G, maxStatic = mu * normal;
  // One coefficient for both frictions (declared in `limits`): it does not move until the push beats it.
  const moves = force > maxStatic + 1e-9;
  const friction = moves ? maxStatic : force;
  return { normal, friction, moves, a: moves ? (force - friction) / mass : 0 };
};
export const ohm = ({ volts, ohms }: SimValues) => ({ current: volts / ohms, power: (volts * volts) / ohms });
export const wave = ({ freq, speed }: SimValues) => ({ lambda: speed / freq, period: 1 / freq });
/** 1 mol of ideal gas: P in kPa with V in litres and T in kelvin. */
export const gas = ({ temp, vol }: SimValues) => ({ kelvin: temp + 273.15, pressure: (8.314 * (temp + 273.15)) / vol });
const GENOTYPE = ["AA", "Aa", "aa"];
export const punnett = ({ p1, p2 }: SimValues) => {
  const cells = [...GENOTYPE[p1]].flatMap((x) => [...GENOTYPE[p2]].map((y) => [x, y].sort().join("")));
  const count = (g: string) => cells.filter((c) => c === g).length;
  return { cells, AA: count("AA"), Aa: count("Aa"), aa: count("aa"), dominant: count("AA") + count("Aa") };
};
/** Deterministic trials (same seed, same result) so the board can be saved and restored exactly. */
export const trials = ({ p, n, seed }: SimValues) => {
  let s = (Math.floor(seed) * 48271 + 11) % 2147483647, hits = 0;
  const path: number[] = [];
  for (let i = 1; i <= n; i += 1) { s = (s * 48271) % 2147483647; if (s / 2147483647 < p / 100) hits += 1; path.push(hits / i); }
  return { hits, freq: n ? hits / n : 0, path };
};
/** Qd = 100 + shift − 2P; Qs = −20 + shift + 2P. Quantities never go below zero. */
export const market = ({ demand, supply }: SimValues) => {
  const price = (120 + demand - supply) / 4;
  return { price, quantity: 100 + demand - 2 * price };
};

/**
 * Contagion by rounds among 96 people: each sick person infects r others, minus the contacts that are avoided and those who already
 * had it; after their round they recover. The same values always give the same people, so each red dot has one culprit that can be seen.
 */
export const CROWD = { cols: 12, rows: 8 } as const;
export const contagion = ({ r, ronda, evita }: SimValues) => {
  const total = CROWD.cols * CROWD.rows, at = (i: number) => [i % CROWD.cols, Math.floor(i / CROWD.cols)];
  const round = new Array<number>(total).fill(-1), links: Array<{ from: number; to: number; round: number }> = [];
  const effective = r * (1 - evita / 100), first = 3 * CROWD.cols + 5;
  round[first] = 0;
  let sick = [first]; const perRound = [1];
  for (let k = 1; k <= ronda && sick.length; k += 1) {
    const free = total - round.filter((x) => x >= 0).length;
    // The share of people who can still catch it: that is why an epidemic slows down by itself.
    const count = Math.min(free, Math.round(sick.length * effective * (free / (total - 1))));
    const next: number[] = [];
    for (let i = 0; i < count; i += 1) {
      const from = sick[i % sick.length], [fx, fy] = at(from);
      let best = -1, far = Infinity;
      for (let j = 0; j < total; j += 1) { if (round[j] >= 0) continue; const [x, y] = at(j), d = Math.hypot(x - fx, y - fy) + ((j * 37 + i * 11) % 10) / 12; if (d < far) { far = d; best = j; } }
      round[best] = k; next.push(best); links.push({ from, to: best, round: k });
    }
    perRound.push(next.length); sick = next;
  }
  return { round, links, effective, perRound, sick: perRound[ronda] ?? 0, total: round.filter((x) => x >= 0).length, people: total };
};

export const SIMULATIONS: Record<SimKind, SimDef> = {
  contagio: { kind: "contagio", title: "De un caso a una epidemia", subjects: ["cie"], words: /contagi|epidemi|pandemi|brote|cuarentena|transmision de enfermedades|zombi/, params: [{ key: "r", label: "contagia cada enfermo", min: 1, max: 5, step: 0.5, value: 2 }, { key: "ronda", label: "ronda de contagio", min: 0, max: 6, step: 1, value: 2 }, { key: "evita", label: "contactos que se evitan", min: 0, max: 90, step: 10, value: 0, unit: "%" }], challenge: "Mueve un control y mira por dónde pasa el contagio.", limits: "Modelo de 96 personas: cada enfermo contagia solo durante una ronda y todos se cruzan por igual.",
    readouts: (v) => { const c = contagion(v); return [{ label: "Enfermos ahora", value: String(c.sick) }, { label: "Contagiados en total", value: `${c.total} de ${c.people}` }, { label: "Contagia de verdad", value: f(c.effective, 1) + (c.effective > 1 ? " (crece)" : c.effective < 1 ? " (se apaga)" : " (se mantiene)") }]; } },
  cuadratica: { kind: "cuadratica", title: "Mueve los coeficientes de una parábola", subjects: ["mat"], words: /cuadratic|parabola|vertice|discriminante/, params: [{ key: "a", label: "a", min: -3, max: 3, step: 0.5, value: 1 }, { key: "b", label: "b", min: -6, max: 6, step: 1, value: -2 }, { key: "c", label: "c", min: -6, max: 6, step: 1, value: -3 }], challenge: "¿Qué tienes que cambiar para que la parábola no toque el eje x?", limits: "Si a = 0 deja de ser una parábola: el control salta ese valor.",
    readouts: (v) => { const q = quadratic(v); return [{ label: "Vértice", value: `(${f(q.vertex[0])}; ${f(q.vertex[1])})` }, { label: "Discriminante", value: f(q.disc) }, { label: "Cortes con el eje x", value: q.roots.length ? q.roots.map((r) => f(r)).join(" y ") : "ninguno" }]; } },
  lineal: { kind: "lineal", title: "Mueve la pendiente y el corte", subjects: ["mat"], words: /lineal|pendiente|\brecta/, params: [{ key: "m", label: "m (pendiente)", min: -4, max: 4, step: 0.5, value: 1 }, { key: "b", label: "b (corte con y)", min: -6, max: 6, step: 1, value: 2 }], challenge: "Deja la recta creciendo más lento sin mover su corte con el eje y.", limits: "Una recta vertical no cabe en y = mx + b.",
    readouts: (v) => [{ label: "Por cada 1 en x, y cambia", value: f(v.m) }, { label: "Corte con y", value: f(v.b) }, { label: "Corte con x", value: v.m === 0 ? (v.b === 0 ? "toda la recta" : "ninguno") : f(-v.b / v.m) }] },
  exponencial: { kind: "exponencial", title: "Crecer multiplicando frente a crecer sumando", subjects: ["mat", "cie"], words: /exponencial|interes compuesto|poblacion de bacterias/, params: [{ key: "a", label: "valor inicial", min: 1, max: 10, step: 1, value: 2 }, { key: "b", label: "se multiplica por", min: 0.5, max: 3, step: 0.25, value: 2 }], challenge: "¿Con qué factor deja de crecer y empieza a decrecer?", limits: "Ningún crecimiento real es exponencial para siempre: faltan recursos.",
    readouts: (v) => [{ label: "Después de 5 pasos", value: f(v.a * v.b ** 5) }, { label: "Sumando lo mismo del primer paso, 5 veces", value: f(v.a + 5 * (v.a * v.b - v.a)) }] },
  proyectil: { kind: "proyectil", title: "Lanza y mira hasta dónde llega", subjects: ["cie"], words: /proyectil|parabolico|alcance|lanzamiento/, params: [{ key: "v", label: "rapidez", min: 5, max: 30, step: 1, value: 20, unit: "m/s" }, { key: "angle", label: "ángulo", min: 5, max: 85, step: 5, value: 30, unit: "°" }], challenge: "Hay dos ángulos distintos que llegan al mismo punto. Encuéntralos.", limits: "Sin resistencia del aire y con g = 9,8 m/s².",
    readouts: (v) => { const p = projectile(v); return [{ label: "Alcance", value: f(p.range, 1) + " m" }, { label: "Altura máxima", value: f(p.height, 1) + " m" }, { label: "Tiempo en el aire", value: f(p.time, 1) + " s" }]; } },
  newton: { kind: "newton", title: "Empuja la caja", subjects: ["cie"], words: /newton|fuerza|friccion|inercia|segunda ley|dinamica/, params: [{ key: "force", label: "fuerza", min: 0, max: 100, step: 5, value: 40, unit: "N" }, { key: "mass", label: "masa", min: 1, max: 20, step: 1, value: 5, unit: "kg" }, { key: "mu", label: "rozamiento μ", min: 0, max: 0.8, step: 0.1, value: 0.2 }], challenge: "Duplica la masa. ¿Qué le pasa a la aceleración, y por qué no queda exactamente en la mitad?", limits: "Usa el mismo μ en reposo y en movimiento; en la realidad el estático suele ser mayor.",
    readouts: (v) => { const n = newton(v); return [{ label: "Fricción", value: f(n.friction, 1) + " N" }, { label: "Fuerza neta", value: f(v.force - n.friction, 1) + " N" }, { label: "Aceleración", value: f(n.a) + " m/s²" }, { label: "Estado", value: n.moves ? "se mueve" : "no se mueve" }]; } },
  ohm: { kind: "ohm", title: "Cambia el voltaje y la resistencia", subjects: ["cie"], words: /ohm|circuito|voltaje|resistencia|corriente electrica/, params: [{ key: "volts", label: "voltaje", min: 1, max: 24, step: 1, value: 12, unit: "V" }, { key: "ohms", label: "resistencia", min: 2, max: 48, step: 2, value: 6, unit: "Ω" }], challenge: "Deja la corriente en la mitad de dos maneras distintas. ¿El bombillo queda igual en las dos?", limits: "Resistencia constante: un bombillo real cambia la suya al calentarse.",
    readouts: (v) => { const o = ohm(v); return [{ label: "Corriente", value: f(o.current) + " A" }, { label: "Potencia", value: f(o.power, 1) + " W" }]; } },
  onda: { kind: "onda", title: "Cambia la frecuencia de una onda", subjects: ["cie"], words: /\bonda|frecuencia|longitud de onda|sonido/, params: [{ key: "freq", label: "frecuencia", min: 1, max: 10, step: 1, value: 2, unit: "Hz" }, { key: "speed", label: "velocidad en el medio", min: 2, max: 20, step: 2, value: 8, unit: "m/s" }, { key: "amp", label: "amplitud", min: 1, max: 5, step: 1, value: 3, unit: "cm" }], challenge: "¿Qué control cambia el volumen de un sonido y no su tono?", limits: "Onda ideal, sin perder energía.",
    readouts: (v) => { const w = wave(v); return [{ label: "Longitud de onda", value: f(w.lambda) + " m" }, { label: "Período", value: f(w.period) + " s" }]; } },
  gas: { kind: "gas", title: "Comprime y calienta un gas", subjects: ["cie"], words: /\bgas(es)?\b|boyle|charles|presion de un gas/, params: [{ key: "temp", label: "temperatura", min: -50, max: 200, step: 10, value: 20, unit: "°C" }, { key: "vol", label: "volumen", min: 5, max: 50, step: 5, value: 25, unit: "L" }], challenge: "Sube de 20 °C a 40 °C. ¿Por qué la presión no se duplica?", limits: "1 mol de gas ideal: falla a presiones altas y temperaturas bajas.",
    readouts: (v) => { const g = gas(v); return [{ label: "Presión", value: f(g.pressure, 1) + " kPa" }, { label: "En kelvin", value: f(g.kelvin, 0) + " K" }]; } },
  punnett: { kind: "punnett", title: "Cruza dos genotipos", subjects: ["cie"], words: /mendel|herencia|alelo|punnett|genotipo|genetica/, params: [{ key: "p1", label: "progenitor 1", min: 0, max: 2, step: 1, value: 1, options: GENOTYPE }, { key: "p2", label: "progenitor 2", min: 0, max: 2, step: 1, value: 1, options: GENOTYPE }], challenge: "¿Qué cruce da mitad y mitad?", limits: "Un gen, dominancia completa. Son probabilidades para cada hijo, no un reparto obligatorio.",
    readouts: (v) => { const c = punnett(v); return [{ label: "AA : Aa : aa", value: `${c.AA} : ${c.Aa} : ${c.aa}` }, { label: "Muestra el rasgo dominante", value: f(c.dominant * 25, 0) + " %" }, { label: "Muestra el recesivo", value: f(c.aa * 25, 0) + " %" }]; } },
  probabilidad: { kind: "probabilidad", title: "Repite el experimento muchas veces", subjects: ["mat"], words: /probabilidad|azar|moneda|dado|frecuencia relativa/, params: [{ key: "p", label: "probabilidad teórica", min: 5, max: 95, step: 5, value: 50, unit: "%" }, { key: "n", label: "repeticiones", min: 10, max: 1000, step: 10, value: 20 }, { key: "seed", label: "tanda", min: 1, max: 30, step: 1, value: 1 }], challenge: "Con 20 repeticiones cambia de tanda varias veces; luego hazlo con 1.000. ¿Qué cambió?", limits: "Números pseudoaleatorios: la misma tanda da siempre el mismo resultado.",
    readouts: (v) => { const t = trials(v); return [{ label: "Éxitos", value: `${t.hits} de ${v.n}` }, { label: "Frecuencia", value: f(t.freq * 100, 1) + " %" }, { label: "Diferencia con la teoría", value: f(Math.abs(t.freq * 100 - v.p), 1) + " puntos" }]; } },
  mercado: { kind: "mercado", title: "Mueve la oferta y la demanda", subjects: ["soc"], words: /oferta|demanda|precio|mercado|equilibrio/, params: [{ key: "demand", label: "cambio en la demanda", min: -40, max: 40, step: 10, value: 0 }, { key: "supply", label: "cambio en la oferta", min: -40, max: 40, step: 10, value: 0 }], challenge: "Una helada daña la cosecha. ¿Qué control lo representa y qué pasa con el precio y la cantidad?", limits: "Curvas rectas inventadas para el ejemplo: enseñan el sentido del cambio, no precios reales.",
    readouts: (v) => { const m = market(v); return [{ label: "Precio de equilibrio", value: f(m.price, 1) }, { label: "Cantidad vendida", value: f(m.quantity, 0) }]; } },
};
export const SIM_KINDS = Object.keys(SIMULATIONS) as SimKind[];
export type SimAction = { a: "sim"; id: string; kind: SimKind; values: SimValues; goal: string };

/** Values inside their range and on their step; `a` of a parabola never lands on zero. */
export function cleanValues(kind: SimKind, raw: Record<string, unknown> = {}): SimValues {
  return Object.fromEntries(SIMULATIONS[kind].params.map((p) => {
    const n = typeof raw[p.key] === "number" && Number.isFinite(raw[p.key]) ? raw[p.key] as number : p.value;
    let v = Math.min(p.max, Math.max(p.min, Math.round((n - p.min) / p.step) * p.step + p.min));
    v = Math.round(v * 1e6) / 1e6;
    if (kind === "cuadratica" && p.key === "a" && v === 0) v = p.step;
    return [p.key, v];
  }));
}
export function sanitizeSim(raw: Record<string, unknown>, id: string): SimAction | null {
  if (typeof raw.kind !== "string" || !Object.hasOwn(SIMULATIONS, raw.kind)) return null;
  const kind = raw.kind as SimKind;
  const set = raw.values ?? raw.set;
  return { a: "sim", id, kind, values: cleanValues(kind, set && typeof set === "object" ? set as Record<string, unknown> : {}), goal: typeof raw.goal === "string" ? raw.goal.replace(/\s+/g, " ").trim().slice(0, 140) : "" };
}
/** The simulation that belongs to a topic, if there is one. */
export function simFor(text: string): SimDef | null {
  const t = text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  return SIM_KINDS.map((k) => SIMULATIONS[k]).find((s) => s.words.test(t)) ?? null;
}
/** One line for the tutor: what the student left on the board. */
export function describeSim(sim: SimAction, touched: boolean): string {
  const def = SIMULATIONS[sim.kind];
  return `simulación «${def.title}»; ${touched ? "EL ESTUDIANTE la dejó en" : "valores"}: ${def.params.map((p) => p.label + "=" + (p.options ? p.options[sim.values[p.key]] : f(sim.values[p.key]) + (p.unit ? " " + p.unit : ""))).join(", ")} → ${def.readouts(sim.values).map((r) => r.label + " " + r.value).join(", ")}`;
}
const AREA_WORD: Record<string, string> = { mat: "Matemáticas", cie: "Ciencias", soc: "Sociales" };
export const simPrompt = (area: string) => {
  const own = SIM_KINDS.map((k) => SIMULATIONS[k]).filter((s) => area === "gen" || s.subjects.includes(area));
  if (!own.length) return "";
  return `{"a":"sim","id":"sm1","kind":"${own[0].kind}","values":{${own[0].params.slice(0, 1).map((p) => `"${p.key}":${p.value}`).join(",")}},"goal":"qué debe descubrir"}\n  sim: SIMULACIÓN INTERACTIVA (el sistema calcula; el estudiante mueve controles). Úsala cuando entender dependa de CAMBIAR una variable: primero pide una predicción, luego que la mueva, luego que explique. En la pizarra verás en qué valores la dejó: parte de ahí. Una por concepto; no decora. ${AREA_WORD[area] ?? "Todas"}: ${own.map((s) => `${s.kind} (${s.params.map((p) => `${p.key} ${p.min} a ${p.max}`).join(", ")})`).join("; ")}.`;
};
