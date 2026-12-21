import "server-only";

import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { hasServiceRole, supabaseAdmin } from "@/lib/supabase/admin";
import { isNotMigrated } from "@/lib/avatar/avatar-ownership";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";
import { currentUserId } from "./rewards";

export const NO_STORE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export type Bucket = "responder" | "pista" | "cartas" | "combate" | "forja" | "oro" | "partida" | "jefe" | "clanes" | "honor" | "guerra" | "pvp" | "mundo";

export function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

/**
 * IP del cliente según el proxy de Vercel, nunca guardada en claro. Primero
 * x-vercel-forwarded-for / x-real-ip, que pone la plataforma; x-forwarded-for
 * solo como respaldo (en Vercel también lo reescribe el proxy).
 */
function ipKey(request: Request) {
  const raw =
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "desconocida";
  return `ip:${createHash("sha256").update(`peakscore-juego:${raw}`).digest("hex").slice(0, 40)}`;
}

/**
 * Límite distribuido (en Postgres) por usuario o, sin sesión, por IP.
 * - Si la migración aún no está aplicada, deja pasar: sin ella no hay economía
 *   en el servidor que proteger, y el juego tiene que seguir funcionando.
 * - Cualquier otro error falla cerrado.
 */
export async function consumeLimit(request: Request, bucket: Bucket, userId: string | null): Promise<"ok" | "limite" | "no-disponible"> {
  if (!hasServiceRole) return "ok";
  const clave = userId ? `u:${userId}` : ipKey(request);
  const { data, error } = await supabaseAdmin.rpc("juego_consumir_limite", { p_clave: clave, p_bucket: bucket });
  if (error) {
    if (isNotMigrated(error.code)) return "ok";
    console.error("[Juego] Rate limit unavailable.", { bucket, code: error.code });
    return "no-disponible";
  }
  return data === true ? "ok" : "limite";
}

/**
 * Entrada común de las rutas que escriben: mismo origen, tamaño máximo, JSON
 * válido, sesión (si se exige) y límite de uso. El usuario sale siempre de la
 * sesión del servidor; nunca de un id enviado por el navegador.
 */
export async function guardedJson<T>(
  request: Request,
  opts: { bucket: Bucket; maxBytes: number; requireUser: boolean },
): Promise<{ ok: true; body: T; userId: string | null } | { ok: false; response: NextResponse }> {
  if (!isSameOriginMutation(request)) return { ok: false, response: fail("La solicitud no es válida.", 403) };
  const raw = await readBodyWithinLimit(request, opts.maxBytes);
  if (raw === null) return { ok: false, response: fail("La solicitud es demasiado grande.", 413) };
  let body: T;
  try {
    body = JSON.parse(raw) as T;
  } catch {
    return { ok: false, response: fail("La solicitud no tiene un formato válido.", 400) };
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, response: fail("La solicitud no tiene un formato válido.", 400) };
  const userId = await currentUserId();
  if (opts.requireUser && !userId) return { ok: false, response: fail("Inicia sesión para guardar tu partida.", 401) };
  const limit = await consumeLimit(request, opts.bucket, userId);
  if (limit === "limite") return { ok: false, response: fail("Vas muy rápido. Espera unos segundos.", 429) };
  if (limit === "no-disponible") return { ok: false, response: fail("El servidor no está disponible en este momento.", 503) };
  return { ok: true, body, userId };
}

/** Error de base de datos sin filtrar detalles al navegador. */
export function dbError(where: string, error: { code?: string } | null) {
  if (error && isNotMigrated(error.code)) return fail("La partida en la nube aún no está activa.", 503);
  console.error(`[Juego] ${where} failed.`, { code: error?.code });
  return fail("No se pudo completar la operación. Inténtalo de nuevo.", 500);
}
