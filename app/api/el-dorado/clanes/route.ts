import { currentUserId } from "@/lib/game/server/rewards";
import { fail, guardedJson } from "@/lib/game/server/seguridad";
import { EMBLEMAS, ESTANDARTES, ESTRUCTURAS, UUID, call, ok, worldRegions } from "@/lib/game/server/online";
import { parseWorldRegionKey, worldRegionKey } from "@/lib/game/world/map";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Panel del clan del jugador (o invitaciones si no tiene) y las fortalezas que puede ver en el mapa. */
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return fail("Inicia sesión para ver los clanes.", 401);
  const [panel, mapa] = await Promise.all([
    call<Record<string, unknown>>("el_panel", { p_user: userId }),
    call<unknown[]>("el_fortalezas_visibles", { p_user: userId }),
  ]);
  if (!panel.ok) return panel.response;
  if (!mapa.ok) return mapa.response;
  return ok({ ...panel.data, fortalezas: mapa.data, regiones: [...worldRegions().keys()] });
}

const str = (v: unknown, max: number) => (typeof v === "string" && v.trim().length > 0 && v.length <= max ? v.trim() : null);

/** Acciones sobre clanes. Todo se valida otra vez en la base (permisos, unicidad, candados). */
export async function POST(request: Request) {
  const g = await guardedJson<Record<string, unknown>>(request, { bucket: "clanes", maxBytes: 2048, requireUser: true });
  if (!g.ok) return g.response;
  const b = g.body;
  const user = g.userId!;
  switch (b.accion) {
    case "crear": {
      const nombre = str(b.nombre, 32);
      const etiqueta = typeof b.etiqueta === "string" ? b.etiqueta.trim().toUpperCase() : "";
      const region = str(b.region, 24);
      const coordinate = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && Math.abs(value) <= 1_000_000 ? value : null;
      const chunkX = b.chunk_x === undefined ? 0 : coordinate(b.chunk_x);
      const chunkY = b.chunk_y === undefined ? 0 : coordinate(b.chunk_y);
      const zona = region && chunkX !== null && chunkY !== null ? worldRegions(chunkX, chunkY).get(region) : null;
      if (!nombre || !/^[A-Z0-9]{2,5}$/.test(etiqueta) || chunkX === null || chunkY === null || !zona || !EMBLEMAS.includes(b.emblema as never) || !ESTANDARTES.includes(b.estandarte as never) || typeof b.color !== "string" || !/^#[0-9a-f]{6}$/i.test(b.color)) {
        return fail("Revisa nombre, etiqueta, territorio y coordenadas del mundo.", 400);
      }
      // El servidor ubica la fortaleza dentro de la región elegida.
      const ang = Math.random() * Math.PI * 2;
      const d = zona.r * (0.35 + Math.random() * 0.3);
      const r = await call<string>("el_clan_crear", {
        p_user: user, p_nombre: nombre, p_etiqueta: etiqueta, p_emblema: b.emblema, p_estandarte: b.estandarte, p_color: (b.color as string).toLowerCase(),
        p_descripcion: typeof b.descripcion === "string" ? b.descripcion.slice(0, 280) : "", p_region: region, p_x: Math.round(zona.x + Math.cos(ang) * d), p_y: Math.round(zona.y + Math.sin(ang) * d),
        p_chunk_x: chunkX, p_chunk_y: chunkY,
      }, { P0001: "Ya perteneces a un clan.", P0007: "Fundar un clan cuesta 250 PeakCoins y no te alcanzan.", "23505": "Ese nombre o esa etiqueta ya están en uso." });
      return r.ok ? ok({ clan: r.data }) : r.response;
    }
    case "invitar":
    case "solicitar": {
      if (typeof b.clan !== "string" || !UUID.test(b.clan)) return fail("Clan no válido.", 400);
      if (b.accion === "invitar" && (typeof b.jugador !== "string" || !UUID.test(b.jugador))) return fail("Jugador no válido.", 400);
      const r = await call<string>("el_clan_solicitar", { p_user: user, p_clan: b.clan, p_tipo: b.accion === "invitar" ? "invitacion" : "solicitud", p_objetivo: b.accion === "invitar" ? b.jugador : null }, { P0001: "Ese jugador ya está en un clan." });
      return r.ok ? ok({ solicitud: r.data }) : r.response;
    }
    case "resolver": {
      if (typeof b.solicitud !== "string" || !UUID.test(b.solicitud) || typeof b.aceptar !== "boolean") return fail("Solicitud no válida.", 400);
      const r = await call<string>("el_clan_resolver", { p_user: user, p_solicitud: b.solicitud, p_aceptar: b.aceptar }, { P0003: "El clan está lleno (50 miembros)." });
      return r.ok ? ok({ estado: r.data }) : r.response;
    }
    case "rol":
    case "expulsar":
    case "transferir":
    case "abandonar":
    case "disolver": {
      const objetivo = typeof b.jugador === "string" && UUID.test(b.jugador) ? b.jugador : null;
      if (["rol", "expulsar", "transferir"].includes(b.accion) && !objetivo) return fail("Jugador no válido.", 400);
      const r = await call<string>("el_clan_gestionar", { p_user: user, p_accion: b.accion, p_objetivo: objetivo, p_rol: typeof b.rol === "string" ? b.rol : null }, {
        P0001: b.accion === "abandonar" ? "El líder debe transferir el liderazgo o disolver el clan." : "No se puede durante una guerra activa.",
      });
      return r.ok ? ok({ estado: r.data }) : r.response;
    }
    case "editar": {
      if (b.emblema !== undefined && !EMBLEMAS.includes(b.emblema as never)) return fail("Emblema no válido.", 400);
      if (b.estandarte !== undefined && !ESTANDARTES.includes(b.estandarte as never)) return fail("Estandarte no válido.", 400);
      if (b.color !== undefined && (typeof b.color !== "string" || !/^#[0-9a-f]{6}$/i.test(b.color))) return fail("Color no válido.", 400);
      const r = await call("el_clan_editar", { p_user: user, p_emblema: b.emblema ?? null, p_estandarte: b.estandarte ?? null, p_color: b.color ?? null, p_descripcion: typeof b.descripcion === "string" ? b.descripcion.slice(0, 280) : null });
      return r.ok ? ok({ estado: "ok" }) : r.response;
    }
    case "mejorar": {
      if (!ESTRUCTURAS.includes(b.estructura as never)) return fail("Estructura no válida.", 400);
      const r = await call("el_mejorar", { p_user: user, p_estructura: b.estructura }, { P0001: "No hay honor disponible suficiente.", P0003: "Una estructura no puede superar el nivel del clan (máximo 40).", P0006: "Te faltan materiales de El Dorado para esta mejora.", P0005: "Esa estructura todavía se está construyendo." });
      return r.ok ? ok(r.data) : r.response;
    }
    case "explorar": {
      const requested = str(b.region, 80);
      const parsed = requested ? parseWorldRegionKey(requested) : null;
      const chunkX = parsed?.chunkX ?? 0;
      const chunkY = parsed?.chunkY ?? 0;
      const region = parsed?.region ?? requested;
      const validRegions = parsed ? worldRegions(chunkX, chunkY) : worldRegions();
      if (!region || !validRegions.has(region)) return fail("Región no válida.", 400);
      const key = parsed ? worldRegionKey(chunkX, chunkY, region) : region;
      const r = await call("el_explorar", { p_user: user, p_region: key });
      return r.ok ? ok(r.data) : r.response;
    }
    case "declarar": {
      if (typeof b.clan !== "string" || !UUID.test(b.clan)) return fail("Clan no válido.", 400);
      const r = await call<string>("el_guerra_declarar", { p_user: user, p_objetivo: b.clan }, { P0003: "Primero hay que descubrir la fortaleza de ese clan explorando el mundo.", "23505": "Uno de los dos clanes ya está en guerra." });
      return r.ok ? ok({ guerra: r.data }) : r.response;
    }
    case "desafio": {
      if (typeof b.guerra !== "string" || !UUID.test(b.guerra) || typeof b.aceptar !== "boolean") return fail("Guerra no válida.", 400);
      const r = await call("el_guerra_responder_desafio", { p_user: user, p_guerra: b.guerra, p_aceptar: b.aceptar });
      return r.ok ? ok(r.data) : r.response;
    }
    default:
      return fail("Acción no válida.", 400);
  }
}
