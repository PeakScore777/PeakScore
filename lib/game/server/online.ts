import "server-only";

import { NextResponse } from "next/server";
import { rpc } from "@/lib/game/server/partida";
import { NO_STORE, fail } from "@/lib/game/server/seguridad";
import { arenaQuestion } from "@/lib/game/server/bank";
import { CLAN_REGION_NAMES, buildClanWorldChunk } from "@/lib/game/world/clan-map";

/**
 * Utilidades de las rutas de El Dorado online (clanes, honor, guerras, PvP,
 * mundo compartido). Todas llaman a funciones de Postgres con service_role y
 * el usuario de la sesión; ninguna confía en ids de usuario del navegador.
 */

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const EMBLEMAS = ["sol", "jaguar", "condor", "serpiente", "luna", "montana", "rana", "colibri", "mascara", "espiral"] as const;
export const ESTANDARTES = ["franjas", "cruz", "diagonal", "partido", "chevron", "liso"] as const;
export const ESTRUCTURAS = ["murallas", "torres", "porton", "salon", "cuartel", "herreria", "biblioteca", "establos", "almacen", "jardines", "estandartes", "vigia"] as const;

/** Geografía oficial del atlas de clanes: cliente y servidor usan el mismo generador. */
export function worldRegions(chunkX?: number, chunkY?: number) {
  // Sin coordenadas, devuelve el catálogo que alimenta el selector del formulario.
  if (chunkX === undefined && chunkY === undefined) {
    return new Map(Object.keys(CLAN_REGION_NAMES).map((id) => [id, { x: 0, y: 0, r: 0 }] as const));
  }
  const chunk = buildClanWorldChunk(chunkX ?? 0, chunkY ?? 0);
  return new Map(chunk.zones.map((zone) => [zone.id, { x: zone.x, y: zone.y, r: zone.r }] as const));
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
