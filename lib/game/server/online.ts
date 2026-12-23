import "server-only";

import { NextResponse } from "next/server";
import { rpc } from "@/lib/game/server/partida";
import { hasServiceRole, supabaseAdmin } from "@/lib/supabase/admin";
import { NO_STORE, fail } from "@/lib/game/server/seguridad";
import { arenaQuestion } from "@/lib/game/server/bank";
import { regionesDelMundo } from "@/lib/game/clanes/mundo/zonas";
import { plazaDeClan } from "@/lib/game/clanes/mundo/plazas";
import { territoriosDe, type TerritorioClan } from "@/lib/game/clanes/mundo/territorio";

/**
 * Utilidades de las rutas de El Dorado online (clanes, honor, guerras, PvP,
 * mundo compartido). Todas llaman a funciones de Postgres con service_role y
 * el usuario de la sesión; ninguna confía en ids de usuario del navegador.
 */

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const EMBLEMAS = ["sol", "jaguar", "condor", "serpiente", "luna", "montana", "rana", "colibri", "mascara", "espiral"] as const;
export const ESTANDARTES = ["franjas", "cruz", "diagonal", "partido", "chevron", "liso"] as const;
export const ESTRUCTURAS = ["murallas", "torres", "porton", "salon", "cuartel", "herreria", "biblioteca", "establos", "almacen", "jardines", "estandartes", "vigia"] as const;

let regions: Map<string, { x: number; y: number; r: number }> | null = null;
/** Regiones reales del mundo de los clanes (10 km x 10 km): no se puede "explorar" una región inventada. */
export function worldRegions() {
  if (!regions) regions = regionesDelMundo();
  return regions;
}

/** Posiciones de los clanes que ya viven en una región (para no ocupar una plaza dos veces). */
export async function clanesEnRegion(region: string): Promise<{ x: number; y: number }[]> {
  if (!hasServiceRole) return [];
  const { data } = await supabaseAdmin.from("el_clanes").select("pos_x,pos_y").eq("region", region).is("disuelto_at", null);
  return (data ?? []).map((c: { pos_x: number; pos_y: number }) => ({ x: c.pos_x, y: c.pos_y }));
}

/** Lotes comprados por cada clan (id del clan → ids de lote). Si la función aún no existe en la base, el mapa queda sin terrenos. */
export async function terrenosMapa(): Promise<{ activo: boolean; lotes: Record<string, number[]> }> {
  const r = await rpc<Record<string, number[]>>("el_terrenos_mapa", {});
  if (!r.ok) return { activo: false, lotes: {} };
  return { activo: true, lotes: r.data ?? {} };
}

/** Edificios de todos los clanes vivos (si la migración aún no está, el mapa simplemente no los muestra). */
export async function edificiosMapa(): Promise<{ activo: boolean; edificios: Record<string, { id: string; tipo: string; x: number; y: number }[]> }> {
  const r = await rpc<Record<string, { id: string; tipo: string; x: number; y: number }[]>>("el_edificios_mapa", {});
  if (!r.ok) return { activo: false, edificios: {} };
  return { activo: true, edificios: r.data ?? {} };
}

/** Clanes que ya despejaron la vegetación de su territorio base. */
export async function bosquesDespejadosMapa(): Promise<{ activo: boolean; clanes: string[] }> {
  const r = await rpc<string[]>("el_bosques_despejados_mapa", {});
  if (!r.ok) return { activo: false, clanes: [] };
  return { activo: true, clanes: r.data ?? [] };
}

/** Errores de Postgres → mensajes claros (sin filtrar detalles internos). */
const MENSAJES: Record<string, [string, number]> = {
  "28000": ["Inicia sesión para jugar en línea.", 401],
  "42501": ["No tienes permiso para hacer eso.", 403],
  "23505": ["Eso ya existe o ya está en curso.", 409],
  "23514": ["Algún dato no es válido.", 400],
  "22023": ["La solicitud no es válida.", 400],
  P0001: ["No se puede hacer ahora.", 409],
  P0002: ["No se encontró.", 404],
  P0003: ["Aún no se cumplen los requisitos.", 409],
  P0004: ["Llegaste al límite por ahora. Vuelve más tarde.", 429],
  P0005: ["Termina primero lo que tienes pendiente.", 409],
  P0006: ["Te faltan materiales.", 409],
};

export async function call<T>(fn: string, args: Record<string, unknown>, especiales: Record<string, string> = {}) {
  const r = await rpc<T>(fn, args);
  if (r.ok) return { ok: true as const, data: r.data };
  if (r.notMigrated) return { ok: false as const, response: fail("El Dorado en línea aún no está activo en este servidor.", 503) };
  const [msg, status] = MENSAJES[r.code ?? ""] ?? ["El servidor no pudo completar la acción.", 500];
  return { ok: false as const, response: fail(especiales[r.code ?? ""] ?? msg, status) };
}

/** Convierte el error de un rpc ya hecho en la misma respuesta que daría `call`. */
export function errorDe(r: { code?: string | null; notMigrated?: boolean }, especiales: Record<string, string> = {}) {
  if (r.notMigrated) return fail("El Dorado en línea aún no está activo en este servidor.", 503);
  const [msg, status] = MENSAJES[r.code ?? ""] ?? ["El servidor no pudo completar la acción.", 500];
  return fail(especiales[r.code ?? ""] ?? msg, status);
}

/**
 * Versión global del territorio (sube con cada fundación o compra de terreno). Sirve de "compare-and-swap":
 * el servidor valida la geometría con el mapa que leyó y manda esta versión; si algo cambió entre medias,
 * la base rechaza la operación (P0008) y se revalida. Devuelve null si la migración aún no está aplicada.
 */
export async function versionTerritorio(): Promise<number | null> {
  const r = await rpc<number | string>("el_territorio_version", {});
  return r.ok && r.data != null ? Number(r.data) : null;
}

export type MundoClanes = {
  clanes: { id: string; color: string; region: string; px: number; py: number; nivel: number }[];
  lotes: Record<string, number[]>;
  territorios: TerritorioClan[];
};

/** Todos los clanes vivos con sus plazas reales, lotes comprados y los polígonos de su territorio (base + parcelas). */
export async function mundoClanes(): Promise<MundoClanes> {
  if (!hasServiceRole) return { clanes: [], lotes: {}, territorios: [] };
  const [{ data }, t] = await Promise.all([
    supabaseAdmin.from("el_clanes").select("id,color,region,pos_x,pos_y,nivel").is("disuelto_at", null),
    terrenosMapa(),
  ]);
  const clanes = (data ?? []).map((c: { id: string; color: string; region: string; pos_x: number; pos_y: number; nivel: number }) => {
    const p = plazaDeClan(c.id, c.region, c.pos_x, c.pos_y);
    return { id: c.id, color: c.color, region: c.region, px: p.x, py: p.y, nivel: c.nivel };
  });
  return { clanes, lotes: t.lotes, territorios: territoriosDe(clanes, t.lotes) };
}

export const ok = (data: unknown) => NextResponse.json(data, { headers: NO_STORE });

/**
 * Asigna una pregunta Saber 11 (honor o guerra): la elige el servidor sin
 * repetir las que el jugador ya vio, guarda la correcta en la base y devuelve
 * al navegador solo enunciado y opciones.
 */
export async function assignQuestion(userId: string, contexto: "honor" | "guerra", ref: string | null, materia?: string) {
  const seen = await call<string[]>("el_preguntas_vistas", { p_user: userId, p_contexto: contexto, p_ref: ref });
  if (!seen.ok) return seen;
  const q = arenaQuestion(new Set(seen.data ?? []), Math.random, materia);
  if (!q) return { ok: false as const, response: fail("Ya respondiste todas las preguntas disponibles para esto.", 409) };
  const r = await call<string>("el_asignar_pregunta", {
    p_user: userId, p_contexto: contexto, p_ref: ref, p_pregunta: q.id, p_opciones: q.opciones, p_correcta: q.correcta, p_materia: q.materia, p_dificultad: q.dificultad,
  }, { P0005: "Responde primero la pregunta que tienes abierta.", P0004: "Ya respondiste el máximo de preguntas por ahora.", P0003: "La guerra no está activa." });
  if (!r.ok) return r;
  return { ok: true as const, data: { asignacion: r.data, enunciado: q.enunciado, pasaje: q.pasaje ?? null, pasajeTitulo: q.pasajeTitulo ?? null, opciones: q.opciones, materia: q.materia, dificultad: q.dificultad } };
}
