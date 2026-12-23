import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Invitaciones a grupo firmadas por el servidor. El líder las pide a la ruta
 * (que comprueba que tiene grupo y cupo), y la firma ata el permiso a UN
 * invitado (los primeros 12 caracteres de su id) durante 3 minutos. Aceptar
 * exige un token válido cuyo invitado coincida con la sesión de quien acepta:
 * ver el token por Realtime no sirve a nadie más.
 */
const TTL_MS = 3 * 60 * 1000;

function clave() {
  const k = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.DUELOS_FIRMA;
  return k ? `duelos-v1:${k}` : null;
}
const firmar = (cuerpo: string, k: string) => createHmac("sha256", k).update(cuerpo).digest("base64url");

export type Invitacion = { lider: string; invitado: string; grupo: string; exp: number };

export function crearInvitacion(lider: string, invitadoKey: string, grupo: string, ahora = Date.now()): string | null {
  const k = clave();
  if (!k) return null;
  const cuerpo = Buffer.from(JSON.stringify({ l: lider, i: invitadoKey, g: grupo, e: ahora + TTL_MS })).toString("base64url");
  return `${cuerpo}.${firmar(cuerpo, k)}`;
}

export function leerInvitacion(token: unknown, ahora = Date.now()): Invitacion | null {
  const k = clave();
  if (!k || typeof token !== "string" || token.length > 600) return null;
  const [cuerpo, firma] = token.split(".");
  if (!cuerpo || !firma) return null;
  const esperada = firmar(cuerpo, k);
  const a = Buffer.from(firma);
  const b = Buffer.from(esperada);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const d = JSON.parse(Buffer.from(cuerpo, "base64url").toString("utf8")) as { l?: string; i?: string; g?: string; e?: number };
    if (typeof d.l !== "string" || typeof d.i !== "string" || typeof d.g !== "string" || typeof d.e !== "number" || d.e < ahora) return null;
    return { lider: d.l, invitado: d.i, grupo: d.g, exp: d.e };
  } catch {
    return null;
  }
}
