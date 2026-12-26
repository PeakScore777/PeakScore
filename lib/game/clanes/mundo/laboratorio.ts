import { ESTRUCTURAS_REINO, NIVEL_MAX } from "@/lib/game/clanes/reino";
import { ZONAS, ZONA_POR_ID } from "@/lib/game/clanes/mundo/zonas";
import { plazasDe } from "@/lib/game/clanes/mundo/rutas";
import { plazaDeClan, plazaLibre } from "@/lib/game/clanes/mundo/plazas";
import { hashStr } from "@/lib/game/clanes/mundo/ruido";
import { NLOTES, dentroPoly, geometriaLote, lotesDe, manchaBase, polysSeCruzan, territoriosDe, tocaTerritorio, type Circulo, type Punto, type TerritorioClan } from "@/lib/game/clanes/mundo/territorio";

/**
 * Laboratorio de Reinos: una proyección VISUAL y temporal del mapa de Clanes para comparar cómo se comporta
 * una fortaleza de nivel 40 cuando compra distintas parcelas. No guarda nada, no cobra nada y no toca la base de datos:
 * recibe los datos reales, los copia y devuelve datos derivados. Las funciones del territorio (lotes, perímetros, plazas)
 * son las reales del mapa; aquí solo se elige qué plaza le toca a cada reino de demostración.
 *
 * Numeración real de las parcelas (territorio.ts → sitio()): dir = id % 8 con el ángulo `dir · 45°` y la y hacia el sur,
 * así que 0 = este, 2 = sur, 4 = oeste, 6 = norte; 1, 3, 5, 7 = diagonales (SE, SO, NO, NE); 8–15 = segundo anillo.
 */

/** Forma de una fortaleza en el mapa (la misma que usa MundoClanes). */
export type FortalezaBase = { id: string; nombre: string; etiqueta: string; color: string; nivel: number; etapa: number; honor_total: number; x: number; y: number; region: string; niveles?: Record<string, number> | null };

export const PREFIJO_LAB = "lab:";
/** Los ids de los reinos de demostración nunca se parecen a un id real (los reales son uuid). */
export const esIdLaboratorio = (id: string | null | undefined) => typeof id === "string" && id.startsWith(PREFIJO_LAB);

export type EscenarioLab = {
  clave: "norte" | "sur" | "este" | "oeste" | "diagonales" | "cruz" | "completo";
  id: string;
  nombre: string;
  /** Texto corto para la ficha: qué parcelas compró. */
  detalle: string;
  color: string;
  lotes: number[];
  /** Región donde se intenta colocar primero (si no sirve, se prueban las demás en orden fijo). */
  preferida: string;
};

export const ESCENARIOS_LAB: EscenarioLab[] = [
  { clave: "norte", id: `${PREFIJO_LAB}norte`, nombre: "LAB · NORTE", detalle: "Parcela 6 (norte)", color: "#2f7de1", lotes: [6], preferida: "bosque" },
  { clave: "sur", id: `${PREFIJO_LAB}sur`, nombre: "LAB · SUR", detalle: "Parcela 2 (sur)", color: "#d8572a", lotes: [2], preferida: "sabana" },
  { clave: "este", id: `${PREFIJO_LAB}este`, nombre: "LAB · ESTE", detalle: "Parcela 0 (este)", color: "#8e44ad", lotes: [0], preferida: "ruinas" },
  { clave: "oeste", id: `${PREFIJO_LAB}oeste`, nombre: "LAB · OESTE", detalle: "Parcela 4 (oeste)", color: "#16a085", lotes: [4], preferida: "cementerio" },
  { clave: "diagonales", id: `${PREFIJO_LAB}diagonales`, nombre: "LAB · DIAGONALES", detalle: "Parcelas 1, 3, 5 y 7 (diagonales)", color: "#c0392b", lotes: [1, 3, 5, 7], preferida: "paramo" },
  { clave: "cruz", id: `${PREFIJO_LAB}cruz`, nombre: "LAB · CRUZ", detalle: "Parcelas 0, 2, 4 y 6 (puntos cardinales)", color: "#e0a100", lotes: [0, 2, 4, 6], preferida: "cafetal" },
  { clave: "completo", id: `${PREFIJO_LAB}completo`, nombre: "LAB · COMPLETO", detalle: "Las 16 parcelas (dos anillos)", color: "#27ae60", lotes: Array.from({ length: NLOTES }, (_, i) => i), preferida: "desierto" },
];

/** Las 16 parcelas de mi reino proyectado. */
export const TODAS_LAS_PARCELAS: number[] = Array.from({ length: NLOTES }, (_, i) => i);

/** Todas las estructuras del catálogo real (reino.ts) a su nivel máximo. */
export const nivelesMaximos = (): Record<string, number> => Object.fromEntries(ESTRUCTURAS_REINO.map((e) => [e.clave, NIVEL_MAX]));

/** Colocación: primero los reinos más grandes (eligen mejor sitio). El resultado no depende del orden de pantalla. */
const ORDEN_COLOCACION: EscenarioLab["clave"][] = ["completo", "cruz", "diagonales", "norte", "sur", "este", "oeste"];
/** Holgura mínima (m) entre el espacio de un reino de demostración y cualquier otro territorio. */
const HOLGURA = 14;

export type Colocado = EscenarioLab & { x: number; y: number; region: string };

export type EntradaLab = {
  fortalezas: FortalezaBase[];
  propio: string | null;
  terrenos: Record<string, number[]>;
  bosquesDespejados: string[];
  regiones: string[];
  exploradas: string[];
};

export type ProyeccionLab = {
  /** Reinos reales (mi reino con una copia maximizada) + los reinos de demostración colocados. */
  fortalezas: FortalezaBase[];
  /** Parcelas por clan: las reales con mi copia a 16 y las de demostración. Es un objeto nuevo; el original no se toca. */
  terrenos: Record<string, number[]>;
  /** Niveles al máximo de mi reino (null si no tengo clan). */
  nivelesPropias: Record<string, number> | null;
  regiones: string[];
  exploradas: string[];
  /** Los reinos de demostración colocados, en el orden de la barra del laboratorio (el mío primero). */
  escenarios: { id: string; nombre: string; detalle: string; x: number; y: number; region: string; lotes: number[]; mio: boolean }[];
  /** Mensajes claros cuando algo no se pudo colocar o choca. Vacío = todo bien. */
  diagnostico: string[];
};

const territorioDe = (id: string, color: string, p: { x: number; y: number }, nivel: number, lotes: number[]) =>
  territoriosDe([{ id, color, px: p.x, py: p.y, nivel }], { [id]: lotes });

/** Polígonos que ocupa un reino al nivel 40 con sus parcelas compradas (base + parcelas). */
const poligonosDeReino = (p: { x: number; y: number }, lotes: number[]): Punto[][] => [manchaBase(p.x, p.y, NIVEL_MAX), ...lotes.map((id) => geometriaLote(p, id).poly)];

/** ¿Dos conjuntos de polígonos se tocan (se cruzan o uno está dentro del otro)? */
export function seSolapan(A: Punto[][], B: Punto[][]): boolean {
  for (const a of A) for (const b of B) {
    if (polysSeCruzan(a, b) || dentroPoly(b, a[0][0], a[0][1]) || dentroPoly(a, b[0][0], b[0][1])) return true;
  }
  return false;
}

/** Regiones a probar para un reino: la preferida, luego el resto en el orden fijo del mapa; primero las que aún no usa otro reino de demostración. */
function regionesCandidatas(preferida: string, usadas: Set<string>): string[] {
  const resto = ZONAS.map((z) => z.id).filter((id) => id !== preferida && plazasDe(id).length > 0);
  const orden = [preferida, ...resto].filter((id) => plazasDe(id).length > 0);
  return [...orden.filter((id) => !usadas.has(id)), ...orden.filter((id) => usadas.has(id))];
}

/**
 * Construye la proyección del laboratorio. Pura y determinista: mismas entradas, mismas posiciones.
 * No muta nada de lo que recibe.
 */
export function proyectarLaboratorio(e: EntradaLab): ProyeccionLab {
  const diagnostico: string[] = [];
  const mia = e.propio ? e.fortalezas.find((f) => f.id === e.propio) ?? null : null;
  const max = nivelesMaximos();

  // 1. Territorios reales de todos los clanes (para no pisarlos) y las plazas ocupadas.
  const plazaReal = (f: FortalezaBase) => plazaDeClan(f.id, f.region, f.x, f.y);
  const otrosReales = e.fortalezas.filter((f) => f.id !== e.propio);
  const ocupadas: { x: number; y: number }[] = e.fortalezas.map(plazaReal);
  const ajenos: Circulo[] = [];
  for (const f of otrosReales) ajenos.push(...territorioDe(f.id, f.color, plazaReal(f), f.nivel, e.terrenos[f.id] ?? []));

  // 2. Mi reino maximizado: nivel 40, etapa 5, todas las estructuras a 40 y las 16 parcelas (solo visual).
  let miaLab: FortalezaBase | null = null;
  if (mia) {
    const p = plazaReal(mia);
    miaLab = { ...mia, nivel: NIVEL_MAX, etapa: 5, niveles: max };
    const mio = territorioDe(mia.id, mia.color, p, NIVEL_MAX, TODAS_LAS_PARCELAS);
    const choques = otrosReales.filter((f) => seSolapan(poligonosDeReino(p, TODAS_LAS_PARCELAS), territorioDe(f.id, f.color, plazaReal(f), f.nivel, e.terrenos[f.id] ?? []).map((t) => t.poly!).filter(Boolean)));
    if (choques.length) diagnostico.push(`Tu reino maximizado (16 parcelas) se superpone visualmente con ${choques.map((f) => f.nombre).join(", ")}. Es solo la proyección del laboratorio: en el juego real esas parcelas no se podrían comprar.`);
    ajenos.push(...mio);
  } else {
    diagnostico.push("No tienes un clan: el laboratorio muestra solo los siete reinos de demostración.");
  }

  // 3. Los siete reinos de demostración, uno por uno, en una plaza válida y estable.
  const colocados: Colocado[] = [];
  const usadas = new Set<string>();
  for (const clave of ORDEN_COLOCACION) {
    const esc = ESCENARIOS_LAB.find((q) => q.clave === clave)!;
    let hecho: Colocado | null = null, probadas = 0, regionesProbadas = 0;
    for (const region of regionesCandidatas(esc.preferida, usadas)) {
      const plazas = plazasDe(region);
      if (!plazas.length) continue;
      regionesProbadas++;
      const ini = hashStr(esc.id) % plazas.length;
      for (let k = 0; k < plazas.length && !hecho; k++) {
        const c = plazas[(ini + k) % plazas.length];
        probadas++;
        // Reglas del sistema real: plaza libre (reserva a nivel 40) y no dentro de otra propiedad.
        if (!plazaLibre(c, ocupadas, ajenos).ok) continue;
        // Mis propias parcelas compradas también cuentan: ni el espacio base ni ninguna parcela puede tocar a otro.
        // Se infla un 7 % para dejar aire entre las murallas de dos reinos vecinos.
        const geo = poligonosDeReino(c, esc.lotes).map((p) => p.map(([x, y]) => [c.x + (x - c.x) * 1.07, c.y + (y - c.y) * 1.07] as Punto));
        if (ajenos.some((o) => geo.some((p) => tocaTerritorio(p, o, HOLGURA)))) continue;
        // Y las parcelas deben caer en terreno firme (sin agua, lava ni fuera del mundo).
        const l = lotesDe(c, [], ajenos);
        if (!esc.lotes.every((id) => { const b = l[id].bloqueo; return b === null || b === "cadena"; })) continue;
        hecho = { ...esc, x: c.x, y: c.y, region };
      }
      if (hecho) break;
    }
    if (!hecho) {
      diagnostico.push(`No encontré una plaza libre para ${esc.nombre} (probé ${probadas} plazas en ${regionesProbadas} regiones). No se muestra para no superponerlo con otro reino.`);
      continue;
    }
    colocados.push(hecho);
    usadas.add(hecho.region);
    ocupadas.push({ x: hecho.x, y: hecho.y });
    ajenos.push(...territorioDe(hecho.id, hecho.color, hecho, NIVEL_MAX, hecho.lotes));
  }

  // 4. Datos derivados (objetos nuevos).
  const demo: FortalezaBase[] = ESCENARIOS_LAB.flatMap((esc) => {
    const c = colocados.find((q) => q.clave === esc.clave);
    return c ? [{ id: esc.id, nombre: esc.nombre, etiqueta: "LAB", color: esc.color, nivel: NIVEL_MAX, etapa: 5, honor_total: 0, x: c.x, y: c.y, region: c.region, niveles: { ...max } }] : [];
  });
  const terrenos: Record<string, number[]> = { ...e.terrenos };
  if (miaLab) terrenos[miaLab.id] = [...TODAS_LAS_PARCELAS];
  for (const c of colocados) terrenos[c.id] = [...c.lotes];

  const regionesLab = [...new Set(colocados.map((c) => c.region).concat(miaLab ? [miaLab.region] : []))];
  const escenarios: ProyeccionLab["escenarios"] = [];
  if (miaLab) { const p = plazaReal(miaLab); escenarios.push({ id: miaLab.id, nombre: "MI REINO · NIVEL 40", detalle: "Las 16 parcelas, todo al máximo", x: p.x, y: p.y, region: miaLab.region, lotes: [...TODAS_LAS_PARCELAS], mio: true }); }
  for (const esc of ESCENARIOS_LAB) { const c = colocados.find((q) => q.clave === esc.clave); if (c) escenarios.push({ id: c.id, nombre: c.nombre, detalle: c.detalle, x: c.x, y: c.y, region: c.region, lotes: [...c.lotes], mio: false }); }

  return {
    fortalezas: [...e.fortalezas.map((f) => (miaLab && f.id === miaLab.id ? miaLab : f)), ...demo],
    terrenos,
    nivelesPropias: miaLab ? { ...max } : null,
    regiones: [...new Set([...e.regiones, ...regionesLab])],
    exploradas: [...new Set([...e.exploradas, ...regionesLab])],
    escenarios,
    diagnostico,
  };
}

/** Territorios (base + parcelas) de todos los reinos de la proyección, con las posiciones que usa el mapa. Para comprobar choques. */
export function territoriosDeProyeccion(p: ProyeccionLab): TerritorioClan[] {
  return territoriosDe(
    p.fortalezas.map((f) => { const q = plazaDeClan(f.id, f.region, f.x, f.y); return { id: f.id, color: f.color, px: q.x, py: q.y, nivel: f.nivel }; }),
    p.terrenos,
  );
}

/** Pares de reinos de la proyección cuyos territorios se tocan. Debe devolver [] siempre. */
export function choquesEntreReinos(p: ProyeccionLab, ids: string[] = p.escenarios.map((s) => s.id)): [string, string][] {
  const t = territoriosDeProyeccion(p);
  const por = new Map<string, Punto[][]>();
  for (const c of t) if (c.poly) { const a = por.get(c.clan); if (a) a.push(c.poly); else por.set(c.clan, [c.poly]); }
  const out: [string, string][] = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const A = por.get(ids[i]), B = por.get(ids[j]);
    if (A && B && seSolapan(A, B)) out.push([ids[i], ids[j]]);
  }
  return out;
}

/** Texto de la región de un reino (para mensajes). */
export const nombreRegion = (id: string) => ZONA_POR_ID.get(id)?.nombre ?? id;
