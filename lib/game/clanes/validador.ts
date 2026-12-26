/**
 * Validador arquitectónico del Reino (6.0, spec §22).
 *
 * Cada pieza que la ciudad coloca tiene una FUNCIÓN (vivienda, molino, puente, torre defensiva…), no solo un nombre de sprite: el
 * mismo sprite puede ser una casa en una manzana o la biblioteca de un distrito. La función sale de la tabla `META` (por id de sprite)
 * o la declara el que coloca la pieza (`Obj.fn`). Las reglas se escriben contra la función, el distrito y el entorno (agua, calles,
 * cultivos, contorno del territorio), nunca contra nombres de archivo.
 *
 * `validarObjeto` decide antes de colocar (lo usa el planificador de extensión) y `auditar` revisa una capital terminada (lo usan
 * las pruebas y el informe). Es puro y determinista.
 */
import type { Capital, Distrito, Obj } from "@/lib/game/clanes/capital";
import { escalaHay, medidasSerene } from "@/lib/game/clanes/escala-visual";
import { celdaDentro, hondura } from "@/lib/game/clanes/territorio-reino";

export type Funcion =
  | "vivienda" | "edificio_publico" | "comercio" | "puesto" | "panaderia" | "taberna" | "molino" | "granero" | "granja" | "establo"
  | "forja" | "taller" | "cuartel" | "maquina_asedio" | "defensa_campo" | "torneo" | "forraje" | "huerto" | "maniqui" | "torre_defensiva" | "puerta_muralla" | "porton_cercado"
  | "puente" | "escalera" | "carro" | "almacenaje" | "pozo" | "decoracion" | "vegetacion" | "otro";
export type Clase = "I" | "II" | "III";
export type Lado = "sur" | "norte" | "este" | "oeste";

export type Meta = {
  fn: Funcion;
  /** huella en el suelo (px, ya a escala de dibujo): ancho y fondo de la base */
  w: number; h: number;
  /** escala con la que se dibuja si el que coloca no da otra */
  e?: number;
  /** lado al que mira la fachada del sprite (todas las casas de la biblioteca miran al sur: vista cenital oblicua) */
  frente?: Lado;
  clase?: Clase;
  /** ¿admite reflejo horizontal sin cambiar lo que muestra (simétrico)? Una casa con chimenea de un lado no. */
  simetrico?: boolean;
};

/** Distritos donde cada función puede estar. "*" = cualquiera. */
export const DISTRITOS_DE: Record<Funcion, Distrito[] | "*"> = {
  vivienda: ["residencial", "barrio", "arrabal"],
  edificio_publico: ["cultural", "castillo", "plaza", "residencial", "barrio"],
  comercio: ["mercado", "barrio", "plaza", "residencial"],
  puesto: ["mercado", "plaza"],
  panaderia: ["mercado"],
  taberna: ["mercado", "plaza", "barrio", "taller"],
  molino: ["agricola"],
  granero: ["agricola", "mercado"],
  granja: ["agricola", "campo", "arrabal"],
  establo: ["agricola", "ecuestre", "militar", "arrabal"],
  torneo: ["ecuestre", "militar"],
  forraje: ["agricola", "ecuestre", "militar", "arrabal", "campo"],
  huerto: ["residencial", "barrio", "agricola", "campo", "arrabal"],
  maniqui: ["militar"],
  forja: ["taller"],
  taller: ["taller", "barrio"],
  cuartel: ["militar"],
  maquina_asedio: ["militar"],
  defensa_campo: ["militar", "defensa"],
  torre_defensiva: ["defensa", "castillo"],
  puerta_muralla: ["defensa"],
  porton_cercado: ["militar", "agricola", "taller", "arrabal"],
  puente: ["defensa"],
  escalera: ["castillo", "defensa"],
  carro: "*", almacenaje: "*", pozo: "*", decoracion: "*", vegetacion: "*", otro: "*",
};

/** Funciones que son edificios con puerta y volumen (no se solapan entre sí y piden acceso). */
export const EDIFICIOS: Funcion[] = ["vivienda", "edificio_publico", "comercio", "panaderia", "taberna", "molino", "granero", "granja", "establo", "forja", "taller", "cuartel"];
/** Cosas que no pueden quedar delante de una puerta. */
export const OBSTACULOS: Funcion[] = ["carro", "almacenaje", "puesto", "maquina_asedio", "defensa_campo"];

const V = (w: number, h: number, e: number, clase: Clase, fn: Funcion = "vivienda"): Meta => ({ fn, w, h, e, frente: "sur", clase });
/** 6.1: las casas Serene se dibujaban a 0,58 (59–70 px de alto, más que una casa noble Fan-tasy); a 0,47 miden 48 y 56 px, como su clase. */
/** Función y huella de cada sprite de la biblioteca. Las casas dibujadas a la escala `e` ocupan lo que dice la huella. */
export const META: Record<string, Meta> = {
  // 6.2: huellas de las casas de paja derivadas de la misma regla de escala que las Serene (altura y ancho de su categoría).
  "m:casa_hay_1": V(Math.round(88 * escalaHay("m:casa_hay_1", "I")), Math.round(103 * escalaHay("m:casa_hay_1", "I")), escalaHay("m:casa_hay_1", "I"), "I"),
  "m:casa_hay_2": V(Math.round(157 * escalaHay("m:casa_hay_2", "II")), Math.round(112 * escalaHay("m:casa_hay_2", "II")), escalaHay("m:casa_hay_2", "II"), "II"),
  "m:casa_hay_3": V(Math.round(180 * escalaHay("m:casa_hay_3", "III")), Math.round(128 * escalaHay("m:casa_hay_3", "III")), escalaHay("m:casa_hay_3", "III"), "III"),
  "m:casa_hay_4": V(Math.round(128 * escalaHay("m:casa_hay_4", "III")), Math.round(128 * escalaHay("m:casa_hay_4", "III")), escalaHay("m:casa_hay_4", "III"), "III"),
  // 6.2: todas las casas Serene (colores × modelos 1–8) salen de su silueta opaca medida y su categoría (escala-visual.ts).
  ...Object.fromEntries(["verde", "roja", "azul"].flatMap((c) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => { const id = `d:sr:casa_${c}_${n}`, m = medidasSerene(id)!; return [id, V(Math.round(m.w), Math.round(m.h), m.e, m.clase)] as const; }))),
  "v:village-cottage-a": V(40, 44, 0.62, "I"),
  "v:village-windmill": { fn: "molino", w: 56, h: 40, frente: "sur" },
  "v:village-haystack": { fn: "forraje", w: 24, h: 16 }, "v:village-scarecrow": { fn: "huerto", w: 12, h: 10 },
  "m:heno": { fn: "forraje", w: 22, h: 14 }, "d:sv:hay_bale": { fn: "forraje", w: 16, h: 10 },
  "v:village-stable": { fn: "establo", w: 56, h: 40, frente: "sur" },
  "v:village-shop": { fn: "comercio", w: 44, h: 38, frente: "sur" },
  "v:village-church": { fn: "edificio_publico", w: 64, h: 60, frente: "sur" },
  "v:village-blacksmith": { fn: "forja", w: 56, h: 44, frente: "sur" },
  "v:village-cart": { fn: "carro", w: 30, h: 16 }, "d:sv:cart": { fn: "carro", w: 26, h: 14 },
  "b:market_stall_bread": { fn: "panaderia", w: 34, h: 22, frente: "sur" },
  "b:market_stall_fruit": { fn: "puesto", w: 34, h: 22, frente: "sur" }, "b:market_stall_green": { fn: "puesto", w: 34, h: 22, frente: "sur" },
  "k:palisade_gate": { fn: "porton_cercado", w: 32, h: 12 },
  "puente": { fn: "puente", w: 48, h: 64 },
  "p:porton_empalizada": { fn: "puerta_muralla", w: 64, h: 40 },
  "torre_madera": { fn: "torre_defensiva", w: 24, h: 20 },
  "m:vigia_roca": { fn: "torre_defensiva", w: 32, h: 28 }, "m:vigia_piedra": { fn: "torre_defensiva", w: 28, h: 24 },
  "x:watchtower:64": { fn: "torre_defensiva", w: 40, h: 30 },
  "m:pozo_hay": { fn: "pozo", w: 20, h: 14 },
  "m:puesto_1": { fn: "puesto", w: 44, h: 26, e: 0.33 }, "m:puesto_2": { fn: "puesto", w: 44, h: 26, e: 0.33 }, "m:puesto_3": { fn: "puesto", w: 44, h: 26, e: 0.33 },
  "m:forja": { fn: "forja", w: 60, h: 48, e: 0.4, frente: "sur" },
};
const SIEGE = /^k:(catapult|trebuchet|ballista|battering_ram|siege_tower|siege_ladder|mantlet|cheval_de_frise|palisade_wall|palisade_post)/;
const STAIRS = /stair|escalera/i;

/** Función de una pieza: la que declara quien la coloca; si no, la de la tabla; si no, la que se deduce del prefijo del id. */
export function funcionDe(o: Pick<Obj, "id" | "fn">): Funcion {
  if (o.fn) return o.fn;
  const m = META[o.id]?.fn;
  if (m) return m;
  const id = o.id;
  if (STAIRS.test(id)) return "escalera";
  if (id.startsWith("c:torre:") || /^torre_(round|square)/.test(id) || id.startsWith("x:castle-tower") || id.startsWith("x:keep")) return "torre_defensiva";
  if (id.startsWith("c:porton:")) return "puerta_muralla";
  if (/^k:(archery_target|quintain|tilt_barrier|tilt_end_post|pavilion|trophy_cup|hitching_rail)/.test(id) || id.startsWith("j:") || id.startsWith("h:escudo") || id.startsWith("h:gallardete")) return /^k:(archery_target|quintain|tilt_)/.test(id) ? "torneo" : "otro";
  if (SIEGE.test(id)) return id.includes("palisade") || id.includes("cheval") || id.includes("mantlet") ? "defensa_campo" : "maquina_asedio";
  if (/^d:sv:(crate|barrel|sack)|^m:(cajas|barril|saco|cesta)/.test(id)) return "almacenaje";
  if (id.startsWith("a:tree") || id.startsWith("m:arbol") || id.startsWith("m:arbusto") || id.startsWith("v:village-oak")) return "vegetacion";
  return "otro";
}
export const metaDe = (id: string): Meta | undefined => META[id];

export type Huella = { x0: number; y0: number; x1: number; y1: number };
/** Huella (px) de una pieza colocada con la base en (x, y), a la escala `e` si no es la de la tabla. */
export function huellaPieza(id: string, x: number, y: number, e?: number): Huella {
  const m = META[id];
  const k = m && e && m.e ? e / m.e : 1;
  const w = (m?.w ?? 16) * k, h = (m?.h ?? 12) * k;
  return { x0: x - w / 2, y0: y - h, x1: x + w / 2, y1: y };
}
const choca = (a: Huella, b: Huella, m = 0) => !(a.x1 + m <= b.x0 || a.x0 - m >= b.x1 || a.y1 + m <= b.y0 || a.y0 - m >= b.y1);

export type Violacion = { regla: string; id: string; x: number; y: number; d: Distrito; motivo: string };
const SUELOS_CALLE = new Set(["camino_adoquin", "camino_losas", "camino_ladrillo", "camino_hay", "tierra", "ladrillo_real"]);
const CELDA = 16;

/** Índices de lo que el validador necesita saber del entorno de una capital. */
export function entorno(c: Pick<Capital, "suelos" | "foso">) {
  const calle = new Set<number>(), cultivo = new Set<number>(), agua = new Set<number>();
  const k = (x: number, y: number) => (y + 4096) * 8192 + (x + 4096);
  for (const s of c.suelos) {
    const dst = SUELOS_CALLE.has(s.id) ? calle : s.id === "cultivo" ? cultivo : null;
    if (dst) for (const [x, y] of s.celdas) dst.add(k(x, y));
  }
  for (const [x, y] of c.foso) agua.add(k(x, y));
  return {
    calle: (x: number, y: number) => calle.has(k(Math.floor(x / CELDA), Math.floor(y / CELDA))),
    cultivo: (cx: number, cy: number) => cultivo.has(k(cx, cy)),
    agua: (x: number, y: number) => agua.has(k(Math.floor(x / CELDA), Math.floor(y / CELDA))),
    aguaCelda: (cx: number, cy: number) => agua.has(k(cx, cy)),
  };
}
export type Entorno = ReturnType<typeof entorno>;

/** Cuántas celdas de cultivo hay alrededor (radio en celdas) de un punto en px. */
function cultivosCerca(env: Entorno, x: number, y: number, r: number) {
  const cx = Math.floor(x / CELDA), cy = Math.floor(y / CELDA);
  let n = 0;
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (env.cultivo(cx + i, cy + j)) n++;
  return n;
}

/** Decide si una pieza puede ir ahí. Devuelve el motivo del rechazo, o null si es válida. `otros` son las huellas ya colocadas (edificios). */
export function validarObjeto(o: Obj, c: Pick<Capital, "suelos" | "foso"> & { T?: Capital["T"]; yPorton?: number }, env: Entorno, otros: { fn: Funcion; huella: Huella; id: string }[] = []): { regla: string; motivo: string } | null {
  const fn = funcionDe(o), meta = META[o.id];
  const dist = DISTRITOS_DE[fn];
  if (dist !== "*" && !dist.includes(o.d)) return { regla: "distrito", motivo: `${fn} no puede estar en el distrito ${o.d}` };
  const h = huellaPieza(o.id, o.x, o.y, o.e);

  if (fn === "molino" && cultivosCerca(env, o.x, o.y, 7) < 12) return { regla: "molino-sin-campos", motivo: "el molino necesita campos de cultivo alrededor" };
  if (fn === "puente") {
    if (!env.agua(o.x, o.y - 8) && !env.agua(o.x, o.y + 8)) return { regla: "puente-sin-agua", motivo: "no hay agua bajo el puente" };
    const cx = Math.floor(o.x / CELDA), cy = Math.floor(o.y / CELDA);
    let n = cy, s = cy;
    while (env.aguaCelda(cx, n - 1)) n--;
    while (env.aguaCelda(cx, s + 1)) s++;
    if (env.aguaCelda(cx, n - 2) || !env.aguaCelda(cx, n)) return { regla: "puente-sin-orilla", motivo: "el puente no une dos orillas" };
  }
  if (fn === "escalera" && o.d !== "castillo" && o.d !== "defensa") return { regla: "escalera-sin-desnivel", motivo: "una escalera necesita un desnivel real" };
  if (fn === "puerta_muralla") {
    // La puerta va en el perímetro: sobre la avenida (núcleo) o a pocas celdas del contorno del territorio.
    const enAvenida = Math.abs(o.x - 960) < 96 && (c.yPorton === undefined || o.y >= c.yPorton - 64);
    const enContorno = c.T ? hondura(c.T, Math.floor(o.x / CELDA), Math.floor(o.y / CELDA)) <= 9 : false;
    if (!enAvenida && !enContorno) return { regla: "puerta-fuera-del-perimetro", motivo: "una puerta de muralla solo va en el perímetro" };
  }
  if (fn === "torre_defensiva" && o.d === "defensa" && c.T) {
    const dentro = celdaDentro(c.T, Math.floor(o.x / CELDA), Math.floor((o.y - 6) / CELDA));
    if (dentro && hondura(c.T, Math.floor(o.x / CELDA), Math.floor((o.y - 6) / CELDA)) > 12 && !(Math.abs(o.x - 960) < 200)) return { regla: "torre-suelta", motivo: "una torre defensiva suelta dentro del barrio" };
  }
  // Territorio: nada se construye fuera de lo comprado (las piezas del perímetro se apoyan en el propio muro).
  if (c.T && o.d !== "defensa" && o.d !== "campo") {
    const pts: [number, number][] = [[h.x0, h.y1], [h.x1, h.y1], [(h.x0 + h.x1) / 2, h.y1]];
    if (!pts.every(([px, py]) => celdaDentro(c.T!, Math.floor(px / CELDA), Math.floor((py - 2) / CELDA)))) return { regla: "fuera-del-territorio", motivo: "la huella sale del terreno comprado" };
  }
  if (EDIFICIOS.includes(fn)) {
    for (const q of otros) if (EDIFICIOS.includes(q.fn) && q.id !== o.id + "@" && choca(h, q.huella, -2)) return { regla: "solape", motivo: `se solapa con ${q.id}` };
    // Calle: la fachada (sur) tiene que dar a un camino, plaza o patio a menos de 2 celdas.
    if (meta?.frente === "sur" && (fn === "vivienda" || fn === "comercio" || fn === "taberna")) {
      const alcanza = [-12, 0, 12].some((dx) => [4, 12, 24, 36].some((dy) => env.calle(o.x + dx, o.y + dy)));
      if (!alcanza) return { regla: "sin-acceso", motivo: "la fachada no da a ninguna calle" };
    }
    // Nada que estorbe la puerta: ni un carro ni cajas en los 22 px de delante.
    const puerta: Huella = { x0: o.x - 12, y0: o.y, x1: o.x + 12, y1: o.y + 22 };
    for (const q of otros) if (OBSTACULOS.includes(q.fn) && choca(puerta, q.huella)) return { regla: "puerta-bloqueada", motivo: `${q.id} tapa la puerta` };
  }
  if (OBSTACULOS.includes(fn) && fn !== "puesto") {
    const puerta = h;
    for (const q of otros) if (EDIFICIOS.includes(q.fn) && choca({ x0: q.huella.x0 + 8, y0: q.huella.y1, x1: q.huella.x1 - 8, y1: q.huella.y1 + 22 }, puerta)) return { regla: "puerta-bloqueada", motivo: `tapa la puerta de ${q.id}` };
  }
  if (fn === "vivienda" && o.espejo && !(meta?.simetrico)) return { regla: "reflejo", motivo: "reflejo horizontal sin variante real" };
  return null;
}

/** Revisa una capital terminada con las mismas reglas que se usan al colocar. */
export function auditar(c: Capital): Violacion[] {
  const env = entorno(c), out: Violacion[] = [];
  const edificios: { fn: Funcion; huella: Huella; id: string }[] = [];
  for (const o of c.objs) { const fn = funcionDe(o); if (EDIFICIOS.includes(fn) || OBSTACULOS.includes(fn)) edificios.push({ fn, huella: huellaPieza(o.id, o.x, o.y, o.e), id: o.id }); }
  // Las huellas se comparan de a pares: cada objeto contra los demás (no contra sí mismo).
  const sorted = c.objs.map((o) => ({ o, fn: funcionDe(o), h: huellaPieza(o.id, o.x, o.y, o.e) }));
  for (const { o, fn, h } of sorted) {
    const otros = edificios.filter((q) => !(q.huella.x0 === h.x0 && q.huella.y0 === h.y0 && q.huella.x1 === h.x1 && q.id === o.id));
    const r = validarObjeto(o, { suelos: c.suelos, foso: c.foso, T: c.T, yPorton: c.yPorton }, env, otros);
    if (r) out.push({ regla: r.regla, id: o.id, x: o.x, y: o.y, d: o.d, motivo: r.motivo });
    void fn;
  }
  return out;
}

/**
 * Despeja las puertas: un carro, un barril o unas cajas que quedaron delante de la puerta de un edificio se corren de lado hasta que la
 * puerta queda libre (determinista: prueba siempre los mismos desplazamientos en el mismo orden). Los edificios no se mueven.
 */
export function despejarPuertas(objs: Obj[]) {
  const edificios = objs.filter((o) => EDIFICIOS.includes(funcionDe(o))).map((o) => ({ o, h: huellaPieza(o.id, o.x, o.y, o.e) }));
  // Dos definiciones de "delante de la puerta" que el validador comprueba: la de 24 px junto al ancla del edificio y la de su huella menos 8 px a cada lado.
  const puertas = edificios.flatMap(({ o, h }) => [
    { o, z: { x0: o.x - 12, y0: o.y, x1: o.x + 12, y1: o.y + 22 } as Huella },
    { o, z: { x0: h.x0 + 8, y0: h.y1, x1: h.x1 - 8, y1: h.y1 + 22 } as Huella },
  ]);
  const choca2 = (a: Huella, b: Huella) => a.x1 > b.x0 && a.x0 < b.x1 && a.y1 > b.y0 && a.y0 < b.y1;
  const libre = (q: Obj, x: number, y: number) => {
    const h = huellaPieza(q.id, x, y, q.e);
    return !puertas.some((p) => p.o !== q && choca2(h, p.z)) && !edificios.some((b) => b.o !== q && choca2(h, b.h));
  };
  for (const q of objs) {
    if (!OBSTACULOS.includes(funcionDe(q)) || funcionDe(q) === "puesto") continue;
    if (libre(q, q.x, q.y)) continue;
    for (const [dx, dy] of [[24, 0], [-24, 0], [36, 0], [-36, 0], [24, 14], [-24, 14], [48, 0], [-48, 0], [0, 26], [60, 0], [-60, 0]] as const) {
      if (libre(q, q.x + dx, q.y + dy)) { q.x += dx; q.y += dy; break; }
    }
  }
}
