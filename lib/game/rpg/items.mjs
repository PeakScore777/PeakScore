// @ts-check
/**
 * Materiales, botín, recetas y equipo de El Dorado.
 *
 * Todo es dato: para agregar un material, una receta o un arma basta con
 * añadir una entrada aquí. Las funciones son puras para poder probarlas y
 * usarlas igual en el cliente y en el servidor.
 *
 * El equipo cambia el combate de verdad (ver `gearStats`):
 * - El arma multiplica el daño de cada acierto.
 * - La armadura reduce el daño que hace el enemigo cuando fallas.
 * - El accesorio da un efecto: más tiempo para el crítico, vida al ganar, etc.
 */

/** @typedef {{ id: string; nombre: string; desc: string; rareza: 1 | 2 | 3 | 4 }} Material */
/** @typedef {"arma" | "armadura" | "accesorio"} Ranura */
/** @typedef {{ id: string; nombre: string; ranura: Ranura; desc: string; nivel: number; ataque?: number; defensa?: number; critMs?: number; curaVictoria?: number; tipo?: string }} Equipo */
/** @typedef {{ id: string; resultado: string; materiales: Record<string, number>; oro: number; herrero: "gaspar" | "vulkan"; requiere?: string }} Receta */

/** @type {Record<string, Material>} */
export const MATERIALES = {
  "polvo-niebla": { id: "polvo-niebla", nombre: "Polvo de niebla", desc: "Lo que queda de un Olvidadizo. Brilla cuando lo miras de reojo.", rareza: 1 },
  hueso: { id: "hueso", nombre: "Hueso viejo", desc: "Duro y liviano. Sirve para mangos y empuñaduras.", rareza: 1 },
  "colmillo-lobo": { id: "colmillo-lobo", nombre: "Colmillo de lobo", desc: "Afilado como un buen argumento.", rareza: 1 },
  "piel-gruesa": { id: "piel-gruesa", nombre: "Piel gruesa", desc: "De lobos y jaguares. Se curte para armaduras.", rareza: 2 },
  "hierro-orco": { id: "hierro-orco", nombre: "Hierro orco", desc: "Mal fundido, pero abundante.", rareza: 2 },
  "esencia-nocturna": { id: "esencia-nocturna", nombre: "Esencia nocturna", desc: "Gotea de vampiros y licántropos. Fría al tacto.", rareza: 2 },
  "obsidiana": { id: "obsidiana", nombre: "Obsidiana", desc: "Vidrio volcánico del Inframundo. Corta más que el acero.", rareza: 3 },
  "brasa-viva": { id: "brasa-viva", nombre: "Brasa viva", desc: "No se apaga nunca. Vulkan la usa para templar.", rareza: 3 },
  "cristal-alma": { id: "cristal-alma", nombre: "Cristal de alma", desc: "Guarda un recuerdo. Los liches los coleccionan.", rareza: 3 },
  "corazon-abismo": { id: "corazon-abismo", nombre: "Corazón del abismo", desc: "Late. Solo lo sueltan los jefes del Inframundo.", rareza: 4 },
};

/**
 * Botín por especie: [material, probabilidad, cantidad mínima, máxima].
 * Los élites tiran el doble de probabilidad y los jefes siempre sueltan lo suyo.
 * @type {Record<string, [string, number, number, number][]>}
 */
export const BOTIN = {
  olvidadizo: [["polvo-niebla", 0.7, 1, 2]],
  calavera: [["hueso", 0.75, 1, 2], ["polvo-niebla", 0.25, 1, 1]],
  esqueleto: [["hueso", 0.8, 1, 3]],
  zombi: [["hueso", 0.5, 1, 2], ["polvo-niebla", 0.4, 1, 2]],
  lobo: [["colmillo-lobo", 0.6, 1, 2], ["piel-gruesa", 0.3, 1, 1]],
  "lobo-alfa": [["colmillo-lobo", 1, 2, 3], ["piel-gruesa", 0.7, 1, 2]],
  jaguar: [["piel-gruesa", 1, 1, 2], ["colmillo-lobo", 0.5, 1, 1]],
  orco: [["hierro-orco", 0.7, 1, 2]],
  minotauro: [["hierro-orco", 0.6, 1, 2], ["piel-gruesa", 0.4, 1, 1]],
  licantropo: [["esencia-nocturna", 0.5, 1, 1], ["piel-gruesa", 0.5, 1, 1]],
  vampiro: [["esencia-nocturna", 0.7, 1, 2]],
  diablillo: [["brasa-viva", 0.4, 1, 1], ["obsidiana", 0.3, 1, 1]],
  segador: [["cristal-alma", 0.35, 1, 1], ["hueso", 0.6, 1, 2]],
  lich: [["cristal-alma", 0.55, 1, 1]],
  dracoide: [["obsidiana", 0.6, 1, 2], ["brasa-viva", 0.3, 1, 1]],
  demonio: [["brasa-viva", 0.5, 1, 2], ["obsidiana", 0.4, 1, 1]],
  troll: [["piel-gruesa", 0.6, 1, 2], ["obsidiana", 0.3, 1, 1]],
  gargola: [["obsidiana", 0.7, 1, 2]],
  hechicero: [["cristal-alma", 0.45, 1, 1], ["esencia-nocturna", 0.3, 1, 1]],
  // Jefes
  "rey-huesos": [["hueso", 1, 4, 6], ["esencia-nocturna", 1, 1, 1]],
  caudillo: [["hierro-orco", 1, 4, 6]],
  cerbero: [["corazon-abismo", 1, 1, 1], ["obsidiana", 1, 2, 3]],
  "reina-lich": [["cristal-alma", 1, 2, 3]],
  nigromante: [["cristal-alma", 1, 2, 3], ["corazon-abismo", 0.5, 1, 1]],
  forjador: [["brasa-viva", 1, 3, 4], ["corazon-abismo", 1, 1, 1]],
  zarkhul: [["corazon-abismo", 1, 2, 2]],
};

/**
 * Equipo fabricable. Los valores se aplican en `gearStats`. Las armas tienen
 * identidad: la daga es rápida (más ventana de crítico) pero pega menos; el
 * mandoble pega fuerte pero acorta la ventana; la lanza queda en medio.
 * @type {Record<string, Equipo>}
 */
export const EQUIPO = {
  "daga-hueso": { id: "daga-hueso", nombre: "Daga de hueso", ranura: "arma", tipo: "daga", desc: "Liviana. Más tiempo para el golpe crítico.", nivel: 1, ataque: 0.08, critMs: 350 },
  "lanza-colmillo": { id: "lanza-colmillo", nombre: "Lanza de colmillos", ranura: "arma", tipo: "lanza", desc: "Equilibrada: buen daño, ritmo normal.", nivel: 4, ataque: 0.18 },
  "hacha-orca": { id: "hacha-orca", nombre: "Hacha de hierro orco", ranura: "arma", tipo: "hacha", desc: "Pesada. Mucho daño, menos ventana de crítico.", nivel: 8, ataque: 0.32, critMs: -250 },
  "espada-obsidiana": { id: "espada-obsidiana", nombre: "Espada de obsidiana", ranura: "arma", tipo: "espada", desc: "Templada en brasa viva por Vulkan.", nivel: 18, ataque: 0.45, critMs: 100 },
  "mandoble-abismo": { id: "mandoble-abismo", nombre: "Mandoble del abismo", ranura: "arma", tipo: "mandoble", desc: "Lleva un corazón del abismo en la guarda. Golpes brutales y lentos.", nivel: 24, ataque: 0.7, critMs: -400 },
  "chaleco-piel": { id: "chaleco-piel", nombre: "Chaleco de piel", ranura: "armadura", desc: "Reduce el daño que recibes.", nivel: 3, defensa: 0.1 },
  "cota-orca": { id: "cota-orca", nombre: "Cota de hierro orco", ranura: "armadura", desc: "Pesada pero confiable.", nivel: 9, defensa: 0.2 },
  "coraza-obsidiana": { id: "coraza-obsidiana", nombre: "Coraza de obsidiana", ranura: "armadura", desc: "Las garras resbalan sobre ella.", nivel: 20, defensa: 0.32 },
  "colgante-niebla": { id: "colgante-niebla", nombre: "Colgante de niebla", ranura: "accesorio", desc: "Recuperas vida al ganar un combate.", nivel: 2, curaVictoria: 15 },
  "anillo-nocturno": { id: "anillo-nocturno", nombre: "Anillo nocturno", ranura: "accesorio", desc: "Más tiempo para el golpe crítico.", nivel: 10, critMs: 400 },
  "talisman-alma": { id: "talisman-alma", nombre: "Talismán de alma", ranura: "accesorio", desc: "Pequeño bono de daño y vida al ganar.", nivel: 20, ataque: 0.1, curaVictoria: 25 },
};

/** @type {Receta[]} */
export const RECETAS = [
  { id: "r-daga-hueso", resultado: "daga-hueso", materiales: { hueso: 3, "polvo-niebla": 2 }, oro: 15, herrero: "gaspar" },
  { id: "r-colgante-niebla", resultado: "colgante-niebla", materiales: { "polvo-niebla": 5 }, oro: 20, herrero: "gaspar" },
  { id: "r-chaleco-piel", resultado: "chaleco-piel", materiales: { "piel-gruesa": 3, hueso: 1 }, oro: 30, herrero: "gaspar" },
  { id: "r-lanza-colmillo", resultado: "lanza-colmillo", materiales: { "colmillo-lobo": 4, hueso: 2 }, oro: 45, herrero: "gaspar" },
  { id: "r-hacha-orca", resultado: "hacha-orca", materiales: { "hierro-orco": 5, "piel-gruesa": 1 }, oro: 90, herrero: "gaspar" },
  { id: "r-cota-orca", resultado: "cota-orca", materiales: { "hierro-orco": 6, "piel-gruesa": 2 }, oro: 110, herrero: "gaspar" },
  { id: "r-anillo-nocturno", resultado: "anillo-nocturno", materiales: { "esencia-nocturna": 4 }, oro: 120, herrero: "gaspar" },
  { id: "r-espada-obsidiana", resultado: "espada-obsidiana", materiales: { obsidiana: 5, "brasa-viva": 2 }, oro: 400, herrero: "vulkan" },
  { id: "r-coraza-obsidiana", resultado: "coraza-obsidiana", materiales: { obsidiana: 6, "piel-gruesa": 3, "brasa-viva": 1 }, oro: 450, herrero: "vulkan" },
  { id: "r-talisman-alma", resultado: "talisman-alma", materiales: { "cristal-alma": 3, "esencia-nocturna": 2 }, oro: 380, herrero: "vulkan" },
  // Solo después de sacar a Vorgrim de la forja: Vulkan recupera su yunque mayor.
  { id: "r-mandoble-abismo", resultado: "mandoble-abismo", materiales: { "corazon-abismo": 1, obsidiana: 8, "brasa-viva": 4 }, oro: 900, herrero: "vulkan", requiere: "inf-forja" },
];

export const MAX_MATERIAL = 99;

/**
 * Botín de un combate ganado. Determinista con el `random` dado.
 * @param {string} species @param {"normal" | "elite" | "jefe"} kind @param {() => number} random
 * @returns {Record<string, number>}
 */
export function rollDrops(species, kind, random) {
  /** @type {Record<string, number>} */
  const out = {};
  for (const [mat, p, min, max] of BOTIN[species] ?? []) {
    const chance = kind === "jefe" ? Math.max(p, 1) : kind === "elite" ? Math.min(1, p * 2) : p;
    if (random() >= chance) continue;
    out[mat] = (out[mat] ?? 0) + min + Math.floor(random() * (max - min + 1));
  }
  return out;
}

/**
 * Suma materiales al inventario, con tope por material. No muta.
 * @param {Record<string, number>} inv @param {Record<string, number>} add
 */
export function addMaterials(inv, add) {
  const next = { ...inv };
  for (const [k, n] of Object.entries(add)) if (k in MATERIALES && n > 0) next[k] = Math.min(MAX_MATERIAL, (next[k] ?? 0) + Math.floor(n));
  return next;
}

/**
 * ¿Se puede fabricar? Devuelve qué falta para explicárselo al jugador.
 * @param {Receta} r @param {{ inv: Record<string, number>; oro: number; level: number; flags: Record<string, boolean>; forjados: string[] }} s
 */
export function craftCheck(r, s) {
  const eq = EQUIPO[r.resultado];
  /** @type {string[]} */
  const faltan = [];
  for (const [m, n] of Object.entries(r.materiales)) {
    const have = s.inv[m] ?? 0;
    if (have < n) faltan.push(`${n - have} ${MATERIALES[m].nombre.toLowerCase()}`);
  }
  if (s.oro < r.oro) faltan.push(`${r.oro - s.oro} de oro`);
  if (eq && s.level < eq.nivel) faltan.push(`nivel ${eq.nivel}`);
  if (r.requiere && !s.flags[r.requiere]) faltan.push("que Vulkan recupere su forja");
  if (s.forjados.includes(r.resultado)) faltan.push("(ya lo tienes)");
  return { ok: faltan.length === 0, faltan };
}

/**
 * Fabrica: consume materiales y oro y entrega el objeto. Si no se puede,
 * devuelve el estado tal cual. Nunca entrega sin consumir.
 * @template {{ inv: Record<string, number>; oro: number; level: number; flags: Record<string, boolean>; forjados: string[] }} S
 * @param {Receta} r @param {S} s @returns {{ ok: boolean; s: S }}
 */
export function craft(r, s) {
  if (!craftCheck(r, s).ok) return { ok: false, s };
  const inv = { ...s.inv };
  for (const [m, n] of Object.entries(r.materiales)) {
    inv[m] -= n;
    if (inv[m] <= 0) delete inv[m];
  }
  return { ok: true, s: { ...s, inv, oro: s.oro - r.oro, forjados: [...s.forjados, r.resultado] } };
}

/**
 * Lo que el equipo puesto le hace al combate.
 * @param {{ arma?: string | null; armadura?: string | null; accesorio?: string | null }} gear
 */
export function gearStats(gear) {
  let ataque = 0;
  let defensa = 0;
  let critMs = 0;
  let curaVictoria = 0;
  for (const id of [gear.arma, gear.armadura, gear.accesorio]) {
    const e = id ? EQUIPO[id] : null;
    if (!e) continue;
    ataque += e.ataque ?? 0;
    defensa += e.defensa ?? 0;
    critMs += e.critMs ?? 0;
    curaVictoria += e.curaVictoria ?? 0;
  }
  return { ataque, defensa: Math.min(0.6, defensa), critMs, curaVictoria };
}

/** Daño que recibe el héroe con su armadura (nunca menos de 1). @param {number} dmg @param {number} defensa */
export function mitigate(dmg, defensa) {
  return dmg <= 0 ? 0 : Math.max(1, Math.round(dmg * (1 - defensa)));
}

/**
 * Limpia lo que venga del guardado: inventario, equipo y forjados válidos.
 * @param {any} raw
 */
export function sanitizeGear(raw) {
  /** @type {Record<string, number>} */
  const inv = {};
  if (raw?.inv && typeof raw.inv === "object") {
    for (const [k, v] of Object.entries(raw.inv)) if (k in MATERIALES && Number.isFinite(v) && Number(v) > 0) inv[k] = Math.min(MAX_MATERIAL, Math.floor(Number(v)));
  }
  const forjados = Array.isArray(raw?.forjados) ? [...new Set(raw.forjados.filter((/** @type {unknown} */ x) => typeof x === "string" && x in EQUIPO))] : [];
  /** @param {unknown} id @param {Ranura} ranura */
  const slot = (id, ranura) => (typeof id === "string" && forjados.includes(id) && EQUIPO[id]?.ranura === ranura ? id : null);
  const g = raw?.gear ?? {};
  return { inv, forjados: /** @type {string[]} */ (forjados), gear: { arma: slot(g.arma, "arma"), armadura: slot(g.armadura, "armadura"), accesorio: slot(g.accesorio, "accesorio") } };
}

/**
 * Valida el contenido: recetas con materiales y resultados reales, botín con materiales reales.
 * @returns {string[]} errores encontrados
 */
export function validateItems() {
  /** @type {string[]} */
  const errs = [];
  for (const r of RECETAS) {
    if (!EQUIPO[r.resultado]) errs.push(`Receta ${r.id}: resultado inexistente ${r.resultado}`);
    for (const m of Object.keys(r.materiales)) if (!MATERIALES[m]) errs.push(`Receta ${r.id}: material inexistente ${m}`);
  }
  for (const [sp, list] of Object.entries(BOTIN)) for (const [m] of list) if (!MATERIALES[m]) errs.push(`Botín ${sp}: material inexistente ${m}`);
  for (const id of Object.keys(EQUIPO)) if (!RECETAS.some((r) => r.resultado === id)) errs.push(`Equipo ${id} sin receta`);
  return errs;
}
