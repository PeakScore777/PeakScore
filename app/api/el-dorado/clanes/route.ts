import { currentUserId } from "@/lib/game/server/rewards";
import { fail, guardedJson } from "@/lib/game/server/seguridad";
import { EMBLEMAS, ESTANDARTES, ESTRUCTURAS, UUID, bosquesDespejadosMapa, call, edificiosMapa, errorDe, mundoClanes, ok, terrenosMapa, versionTerritorio, worldRegions } from "@/lib/game/server/online";
import { elegirPlaza, plazaDeClan } from "@/lib/game/clanes/mundo/plazas";
import { MOTIVO_BLOQUEO, lotesDe } from "@/lib/game/clanes/mundo/territorio";
import { TIPO_POR_ID, puedeConstruir } from "@/lib/game/clanes/mundo/edificios";
import { rpc } from "@/lib/game/server/partida";
import { hasServiceRole, supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Panel del clan del jugador (o invitaciones si no tiene) y las fortalezas que puede ver en el mapa. */
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return fail("Inicia sesión para ver los clanes.", 401);
  const [panel, mapa, terr, edif, bosques, modoAdmin] = await Promise.all([
    call<Record<string, unknown>>("el_panel", { p_user: userId }),
    call<unknown[]>("el_fortalezas_visibles", { p_user: userId }),
    terrenosMapa(),
    edificiosMapa(),
    bosquesDespejadosMapa(),
    esAdminPruebas(userId),
  ]);
  if (!panel.ok) return panel.response;
  if (!mapa.ok) return mapa.response;

  // La fortaleza de cada clan usa los niveles reales de sus 12 estructuras, no una estimación desde el nivel global.
  // Esta lectura solo ocurre en el servidor con service_role; la respuesta contiene únicamente niveles visuales públicos.
  let fortalezas = mapa.data as Array<Record<string, unknown>>;
  if (hasServiceRole && fortalezas.length > 0) {
    const ids = fortalezas.map((f) => f.id).filter((id): id is string => typeof id === "string");
    if (ids.length > 0) {
      const { data: niveles, error: nivelesError } = await supabaseAdmin
        .from("el_clan_estructuras")
        .select("clan_id,estructura,nivel")
        .in("clan_id", ids);
      if (!nivelesError && niveles) {
        const porClan = new Map<string, Record<string, number>>();
        for (const fila of niveles as { clan_id: string; estructura: string; nivel: number }[]) {
          const actual = porClan.get(fila.clan_id) ?? {};
          actual[fila.estructura] = Math.max(0, Math.min(40, Number(fila.nivel) || 0));
          porClan.set(fila.clan_id, actual);
        }
        fortalezas = fortalezas.map((f) => ({
          ...f,
          niveles: porClan.get(String(f.id)) ?? null,
        }));
      }
    }
  }

  return ok({ ...panel.data, fortalezas, regiones: [...worldRegions().keys()], terrenos: terr.lotes, terrenosActivos: terr.activo, edificios: edif.edificios, edificiosActivos: edif.activo, bosquesDespejados: bosques.clanes, despejeActivo: bosques.activo, modoAdminPruebas: modoAdmin });
}

/** Administrador con el modo de pruebas activo. La fuente de verdad es profiles.role, leído con la llave de servicio. */
async function esAdminPruebas(userId: string): Promise<boolean> {
  if (process.env.EL_DORADO_ADMIN_PRUEBAS === "off" || !hasServiceRole) return false;
  // La base comprueba rol, liderazgo y configuración privada del clan; el cliente no puede activar este modo.
  const { data, error } = await supabaseAdmin.rpc("el_admin_modo_pruebas", { p_user: userId });
  return !error && data === true;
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
      const zona = region ? worldRegions().get(region) : null;
      if (!nombre || !/^[A-Z0-9]{2,5}$/.test(etiqueta) || !zona || !EMBLEMAS.includes(b.emblema as never) || !ESTANDARTES.includes(b.estandarte as never) || typeof b.color !== "string" || !/^#[0-9a-f]{6}$/i.test(b.color)) {
        return fail("Revisa nombre (3–32), etiqueta (2–5 letras o números), región, emblema, estandarte y color.", 400);
      }
      // El servidor ubica la fortaleza en una plaza libre: nunca sobre propiedades existentes (base ni parcelas compradas).
      // La fundación va con la versión del territorio que se validó: si otro clan fundó o compró entre medias, se revalida.
      const especiales = { P0001: "Ya perteneces a un clan.", P0007: "Fundar un clan cuesta 250 PeakCoins y no te alcanzan.", "23505": "Ese nombre o esa etiqueta ya están en uso." };
      for (let intento = 0; intento < 4; intento++) {
        const ver = await versionTerritorio();
        const mundo = await mundoClanes();
        const plaza = elegirPlaza(region!, mundo.clanes.filter((c) => c.region === region).map((c) => ({ x: c.px, y: c.py })), nombre, mundo.territorios);
        if (!plaza) return fail("No queda un espacio libre en esa región: las propiedades de otros clanes lo ocupan. Elige otra región.", 409);
        const args = { p_user: user, p_nombre: nombre, p_etiqueta: etiqueta, p_emblema: b.emblema, p_estandarte: b.estandarte, p_color: (b.color as string).toLowerCase(), p_descripcion: typeof b.descripcion === "string" ? b.descripcion.slice(0, 280) : "", p_region: region, p_x: plaza.x, p_y: plaza.y };
        const r = ver === null ? await rpc<string>("el_clan_crear", args) : await rpc<string>("el_clan_crear_v", { p_version: ver, ...args });
        if (r.ok) return ok({ clan: r.data });
        if (r.code !== "P0008") return errorDe(r, especiales);
      }
      return fail("Otro clan se fundó al mismo tiempo. Inténtalo de nuevo.", 409);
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
      // Modo de pruebas: solo para administradores, decidido aquí en el servidor (profiles.role) y otra vez dentro de la función SQL.
      // Se apaga con EL_DORADO_ADMIN_PRUEBAS=off. Nada en el navegador puede activarlo.
      const rpcMejora = (await esAdminPruebas(user)) ? "el_mejorar_admin" : "el_mejorar";
      const r = await call(rpcMejora, { p_user: user, p_estructura: b.estructura }, { P0001: "No hay honor disponible suficiente.", P0003: "Una estructura no puede superar el nivel del clan (máximo 40).", P0006: "Te faltan materiales de El Dorado para esta mejora.", P0005: "Esa estructura todavía se está construyendo." });
      return r.ok ? ok(r.data) : r.response;
    }
    case "comprar": {
      const lote = typeof b.lote === "number" && Number.isInteger(b.lote) ? b.lote : -1;
      if (lote < 0 || lote > 15) return fail("Terreno no válido.", 400);
      if (!hasServiceRole) return fail("El Dorado en línea aún no está activo en este servidor.", 503);
      const { data: mi } = await supabaseAdmin.from("el_clan_miembros").select("clan_id").eq("user_id", user).maybeSingle();
      if (!mi) return fail("Necesitas un clan para comprar terreno.", 403);
      const especiales = { P0001: "Ese terreno ya es de tu clan.", P0003: "Primero compra el terreno de adentro." } as Record<string, string>;
      for (let intento = 0; intento < 4; intento++) {
        const ver = await versionTerritorio();
        const mundo = await mundoClanes();
        const mio = mundo.clanes.find((c) => c.id === mi.clan_id);
        if (!mio) return fail("No se encontró tu clan.", 404);
        const ajenos = mundo.territorios.filter((t) => t.clan !== mio.id);
        const l = lotesDe({ x: mio.px, y: mio.py }, mundo.lotes[mio.id] ?? [], ajenos).find((x) => x.id === lote);
        if (!l) return fail("Terreno no válido.", 400);
        if ((mundo.lotes[mio.id] ?? []).includes(lote)) return fail("Ese terreno ya es de tu clan.", 409);
        if (l.bloqueo) return fail(MOTIVO_BLOQUEO[l.bloqueo], 409);
        especiales.P0007 = `Este terreno cuesta ${l.precio} PeakCoins y no te alcanzan.`;
        const args = { p_user: user, p_lote: l.id, p_tipo: l.tipo, p_area: l.area, p_precio: l.precio };
        const r = ver === null ? await rpc("el_clan_comprar_terreno", args) : await rpc("el_clan_comprar_terreno_v", { p_version: ver, ...args });
        if (r.ok) return ok({ terreno: r.data });
        if (r.code !== "P0008") return errorDe(r, especiales);
      }
      return fail("El mapa cambió mientras comprabas. Inténtalo de nuevo.", 409);
    }
    case "construir": {
      const tipo = typeof b.tipo === "string" ? TIPO_POR_ID.get(b.tipo) : undefined;
      const x = typeof b.x === "number" ? Math.round(b.x) : NaN, y = typeof b.y === "number" ? Math.round(b.y) : NaN;
      if (!tipo || !Number.isFinite(x) || !Number.isFinite(y)) return fail("Edificio no válido.", 400);
      if (!hasServiceRole) return fail("El Dorado en línea aún no está activo en este servidor.", 503);
      const { data: mi } = await supabaseAdmin.from("el_clan_miembros").select("clan_id").eq("user_id", user).maybeSingle();
      if (!mi) return fail("Necesitas un clan para construir.", 403);
      const { data: c } = await supabaseAdmin.from("el_clanes").select("id,region,pos_x,pos_y,nivel").eq("id", mi.clan_id).is("disuelto_at", null).maybeSingle();
      if (!c) return fail("No se encontró tu clan.", 404);
      const plaza = plazaDeClan(c.id, c.region, c.pos_x, c.pos_y);
      const [t, e] = await Promise.all([terrenosMapa(), edificiosMapa()]);
      // El servidor repite la validación de huella con el catálogo propio: lo que mande el cliente no cuenta.
      const v = puedeConstruir({ plaza, nivel: c.nivel, lotes: t.lotes[c.id] ?? [], edificios: e.edificios[c.id] ?? [] }, tipo, x, y);
      if (!v.ok) return fail(v.motivo, 409);
      const r = await call("el_clan_construir", { p_user: user, p_tipo: tipo.id, p_x: x, p_y: y, p_w: tipo.w, p_h: tipo.h, p_honor: tipo.honor }, {
        P0001: `Faltan honor para construir (${tipo.honor}).`, P0003: "Tu clan alcanzó el máximo de edificios.", P0005: "Ya hay un edificio ahí.",
      });
      return r.ok ? ok({ edificio: r.data }) : r.response;
    }
    case "despejar": {
      const r = await call<{ clan_id: string; despejado: boolean; ya_estaba: boolean }>("el_clan_despejar_base", { p_user: user }, {
        P0001: "Tu clan ya despejó este terreno.",
      });
      return r.ok ? ok({ despejado: true, clan_id: r.data.clan_id, ya_estaba: r.data.ya_estaba }) : r.response;
    }
    case "mover": {
      const id = typeof b.id === "string" && UUID.test(b.id) ? b.id : null;
      const x = Number(b.x), y = Number(b.y);
      if (!id || !Number.isFinite(x) || !Number.isFinite(y)) return fail("Edificio no válido.", 400);
      if (!hasServiceRole) return fail("El Dorado en línea aún no está activo en este servidor.", 503);
      const { data: mi } = await supabaseAdmin.from("el_clan_miembros").select("clan_id").eq("user_id", user).maybeSingle();
      if (!mi) return fail("Necesitas un clan para mover edificios.", 403);
      const { data: c } = await supabaseAdmin.from("el_clanes").select("id,region,pos_x,pos_y,nivel").eq("id", mi.clan_id).is("disuelto_at", null).maybeSingle();
      if (!c) return fail("No se encontró tu clan.", 404);
      const [t, e] = await Promise.all([terrenosMapa(), edificiosMapa()]);
      const mios = e.edificios[c.id] ?? [];
      const mov = mios.find((q) => q.id === id);
      const tipo = mov ? TIPO_POR_ID.get(mov.tipo) : undefined;
      if (!mov || !tipo) return fail("Ese edificio ya no existe.", 404);
      // Se valida el nuevo sitio como si el edificio no existiera todavía en el viejo.
      const v = puedeConstruir({ plaza: plazaDeClan(c.id, c.region, c.pos_x, c.pos_y), nivel: c.nivel, lotes: t.lotes[c.id] ?? [], edificios: mios.filter((q) => q.id !== id) }, tipo, Math.round(x), Math.round(y));
      if (!v.ok) return fail(v.motivo, 409);
      const r = await call("el_clan_mover_edificio", { p_user: user, p_id: id, p_x: Math.round(x), p_y: Math.round(y) }, { P0002: "Ese edificio ya no existe.", P0005: "Ya hay un edificio ahí." });
      return r.ok ? ok({ edificio: r.data }) : r.response;
    }
    case "demoler": {
      if (typeof b.id !== "string" || !UUID.test(b.id)) return fail("Edificio no válido.", 400);
      const r = await call("el_clan_demoler", { p_user: user, p_id: b.id }, { P0002: "Ese edificio ya no existe." });
      return r.ok ? ok(r.data) : r.response;
    }
    case "explorar": {
      const region = str(b.region, 24);
      if (!region || !worldRegions().has(region)) return fail("Región no válida.", 400);
      const r = await call("el_explorar", { p_user: user, p_region: region });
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
