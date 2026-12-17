import "server-only";

import { BOTIN, EQUIPO, MATERIALES, RECETAS, rollDrops } from "@/lib/game/rpg/items.mjs";
import { winRewards } from "@/lib/game/progression.mjs";

/**
 * Reglas de la economía del juego que decide el servidor. El navegador solo
 * dice QUÉ quiere hacer (comprar una poción, abrir el cofre X, cerrar el
 * combate Y); los montos salen de aquí.
 */

/** Especies que existen (todas tienen tabla de botín). */
export const ESPECIES = new Set(Object.keys(BOTIN));
export const TIPOS = new Set(["normal", "elite", "jefe"] as const);

/**
 * Aciertos mínimos para cobrar un combate. Bajos a propósito: un héroe fuerte
 * puede tumbar a una criatura de un golpe y no debe perder su premio. Los
 * jefes tienen siempre dos fases, así que piden al menos dos.
 */
export function requiredHits(tipo: "normal" | "elite" | "jefe") {
  return tipo === "jefe" ? 2 : 1;
}

/**
 * Jefes del juego: la especie decide el jefe (el navegador no lo elige). La
 * Reina Lich es jefe de fase del Trono y no tiene bono propio.
 */
export const JEFE_DE_ESPECIE: Record<string, string | null> = {
  "rey-huesos": "jefe-cueva",
  jaguar: "jefe-templo",
  caudillo: "jefe-fortaleza",
  cerbero: "inf-cerbero",
  "reina-lich": null,
  zarkhul: "inf-zarkhul",
  nigromante: "inf-cripta",
  forjador: "inf-forja",
};

/** Especies que el juego presenta como élite (mazmorras y spawns de élite). */
export const ELITES = new Set(["licantropo", "orco", "olvidadizo", "lobo-alfa", "dracoide", "troll", "lich", "hechicero", "demonio"]);

/**
 * ¿Puede esta especie aparecer con este tipo? Un jefe solo con su especie de
 * jefe; una élite solo con especies de élite; una criatura normal nunca es
 * jefe. Así el navegador no puede convertir un lobo en jefe para cobrar más.
 */
export function tipoPermitido(especie: string, tipo: "normal" | "elite" | "jefe") {
  if (!ESPECIES.has(especie)) return false;
  const esJefe = Object.prototype.hasOwnProperty.call(JEFE_DE_ESPECIE, especie);
  if (tipo === "jefe") return esJefe;
  if (esJefe) return false;
  return tipo === "elite" ? ELITES.has(especie) : true;
}

/** Bono único por derrotar un jefe por primera vez (se cobra una sola vez). */
export const BONO_JEFE: Record<string, number> = {
  "jefe-cueva": 60,
  "jefe-templo": 120,
  "jefe-fortaleza": 220,
  "inf-cerbero": 700,
  "inf-zarkhul": 1500,
  "inf-cripta": 900,
  "inf-forja": 900,
};

/** Premio de un combate ganado, calculado aquí con un azar del servidor. */
export function combatReward(c: { especie: string; tipo: "normal" | "elite" | "jefe"; nivel: number; aciertos: number }) {
  const base = winRewards(c.nivel, c.tipo, Math.random);
  const materiales = rollDrops(c.especie, c.tipo, Math.random);
  // Lo mismo que el cliente da por acierto (6 de base), con tope.
  const xp = Math.min(5000, base.xp + Math.min(c.aciertos, 12) * 6);
  return { xp, oro: Math.min(2000, base.oro), materiales };
}

/** Gastos con precio fijo. */
export const GASTOS: Record<string, { monto: number; unico?: string }> = {
  posada: { monto: 10 },
  pozo: { monto: 1 },
  "tienda-pocion": { monto: 15 },
  "tienda-pluma": { monto: 25 },
  portal: { monto: 1500, unico: "portal" },
};

/**
 * Premios únicos. Para las misiones se exige que el bestiario del servidor
 * (combates ganados y validados) tenga las criaturas que pide la misión.
 */
export const MISIONES: Record<string, { oro: number; especies: string[]; meta: number }> = {
  // Igual que SIDE_QUESTS en lib/game/world/npcs.ts (una prueba lo verifica).
  yuma: { oro: 80, especies: ["lobo", "lobo-alfa"], meta: 4 },
  kale: { oro: 120, especies: ["minotauro", "esqueleto"], meta: 5 },
  sepulturero: { oro: 140, especies: ["zombi", "vampiro"], meta: 4 },
  alma: { oro: 420, especies: ["segador", "lich"], meta: 5 },
  valkiria: { oro: 520, especies: ["demonio", "dracoide"], meta: 4 },
  kira: { oro: 480, especies: ["hechicero", "diablillo"], meta: 5 },
  thorgar: { oro: 560, especies: ["troll", "gargola"], meta: 4 },
  gaspar: { oro: 180, especies: ["orco"], meta: 5 },
  posadera: { oro: 90, especies: ["lobo", "licantropo"], meta: 4 },
  ramiro: { oro: 100, especies: ["olvidadizo", "calavera"], meta: 6 },
};

/** Cofres: ids que existen en los mapas. El de oro paga 60, una vez por cofre. */
export const COFRE_ORO = 60;
export function isChestId(id: string) {
  return /^(inf-)?cofre-[a-z0-9-]{1,30}$/.test(id);
}

export function recipe(id: string) {
  const r = RECETAS.find((x) => x.id === id);
  if (!r) return null;
  const e = EQUIPO[r.resultado];
  return { ...r, ranura: e.ranura, nivel: e.nivel };
}

export function materialName(id: string) {
  return MATERIALES[id]?.nombre ?? id;
}
