import { currentUserId } from "@/lib/game/server/rewards";
import { fail, guardedJson } from "@/lib/game/server/seguridad";
import { EMBLEMAS, ESTANDARTES, ESTRUCTURAS, UUID, bosquesDespejadosMapa, call, edificiosMapa, errorDe, mundoClanes, ok, terrenosMapa, versionTerritorio, worldRegions } from "@/lib/game/server/online";
import { elegirPlaza, plazaDeClan } from "@/lib/game/clanes/mundo/plazas";
import { MOTIVO_BLOQUEO, lotesDe } from "@/lib/game/clanes/mundo/territorio";
import { TIPO_POR_ID, puedeConstruir } from "@/lib/game/clanes/mundo/edificios";
import { rpc } from "@/lib/game/server/partida";
import { PIEZA_POR_ID } from "@/lib/game/clanes/constructor/catalogo";
import { validarLote, validarPieza, huellaDe, ocupacion, zonasDelClan, MAX_LOTE, type PiezaColocada, type Peticion } from "@/lib/game/clanes/constructor/colocar";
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


type ClanCtx = { clanId: string; plaza: { x: number; y: number }; nivel: number; lotes: number[]; piezas: PiezaColocada[]; viejos: { x: number; y: number; w: number; h: number }[] };
/** Contexto de construcción del clan del jugador, leído con la llave de servicio. Todo lo geométrico se decide aquí, nunca en el cliente. */
async function contextoClan(user: string): Promise<ClanCtx | { error: Response }> {
  if (!hasServiceRole) return { error: fail("El Dorado en línea aún no está activo en este servidor.", 503) };
  const { data: mi } = await supabaseAdmin.from("el_clan_miembros").select("clan_id").eq("user_id", user).maybeSingle();
  if (!mi) return { error: fail("Necesitas un clan para construir.", 403) };
  const { data: c } = await supabaseAdmin.from("el_clanes").select("id,region,pos_x,pos_y,nivel").eq("id", mi.clan_id).is("disuelto_at", null).maybeSingle();
  if (!c) return { error: fail("No se encontró tu clan.", 404) };
  const [t, e, pz] = await Promise.all([terrenosMapa(), edificiosMapa(), supabaseAdmin.from("el_clan_piezas").select("id,pieza,variante,gx,gy,rot,w,h").eq("clan_id", c.id)]);
  if (pz.error) return { error: fail("El constructor aún no está activo en este servidor.", 503) };
  const viejos = (e.edificios[c.id] ?? []).flatMap((q) => { const tp = TIPO_POR_ID.get(q.tipo); return tp ? [{ x: q.x, y: q.y, w: tp.w, h: tp.h }] : []; });
  return { clanId: c.id, plaza: plazaDeClan(c.id, c.region, c.pos_x, c.pos_y), nivel: Math.max(1, c.nivel), lotes: t.lotes[c.id] ?? [], piezas: (pz.data ?? []) as PiezaColocada[], viejos };
}
const claveValida = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(v);
const peticion = (v: unknown): Peticion | null => {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (typeof o.pieza !== "string" || !PIEZA_POR_ID.has(o.pieza)) return null;
  if (![o.gx, o.gy, o.rot].every((n) => typeof n === "number" && Number.isInteger(n))) return null;
  return { pieza: o.pieza, gx: o.gx as number, gy: o.gy as number, rot: o.rot as number };
};

const str = (v: unknown, max: number) => (typeof v === "string" && v.trim().length > 0 && v.length <= max ? v.trim() : null);

/** Acciones sobre clanes. Todo se valida otra vez en la base (permisos, unicidad, candados). */
export async function POST(request: Request) {
  const g = await guardedJson<Record<string, unknown>>(request, { bucket: "clanes", maxBytes: 48 * 1024, requireUser: true });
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
      // Versión 2 (espacio + nivel esperado): solo se activa con EL_DORADO_MEJORAR_V2=on, cuando la migración propuesta ya esté aplicada.
      // Mientras tanto la llamada es la de siempre y nada cambia en producción.
      const v2 = rpcMejora === "el_mejorar" && process.env.EL_DORADO_MEJORAR_V2 === "on";
      const args: Record<string, unknown> = { p_user: user, p_estructura: b.estructura };
      if (v2) args.p_nivel_esperado = typeof b.nivel === "number" && Number.isInteger(b.nivel) ? b.nivel : null;
      const r = await call(rpcMejora, args, { P0001: "No hay honor disponible suficiente.", P0003: "Una estructura no puede superar el nivel del clan (máximo 40).", P0006: "Te faltan materiales de El Dorado para esta mejora.", P0005: "Esa estructura todavía se está construyendo.", P0009: "La estructura ya cambió de nivel. No se cobró nada; revisa el Reino.", P0010: "Tu reino necesita más territorio. No se cobró nada: compra una parcela para seguir mejorando." });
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
    case "pieza_colocar": {
      // Un lote = una compra atómica (una muralla de diez tramos entra entera o no entra).
      if (!Array.isArray(b.items) || b.items.length < 1 || b.items.length > MAX_LOTE || !claveValida(b.clave)) return fail("Solicitud de construcción no válida.", 400);
      const items = b.items.map(peticion);
      if (items.some((q) => !q)) return fail("Alguna pieza no es válida.", 400);
      const ctx = await contextoClan(user);
      if ("error" in ctx) return ctx.error;
      const peticiones = items as Peticion[];
      const v = validarLote({ plaza: ctx.plaza, nivel: ctx.nivel, lotes: ctx.lotes, piezas: ctx.piezas, edificiosViejos: ctx.viejos }, peticiones);
      if (!v.ok) return fail(v.motivo, 409);
      // Precio, huella y variante salen del catálogo del servidor, no del cliente.
      // Cuenta admin en modo pruebas (el mismo control del servidor que las mejoras): sin costo de honor. El resto paga el precio del catálogo.
      const gratis = await esAdminPruebas(user);
      const filas = peticiones.map((q, i) => ({ pieza: q.pieza, variante: "", gx: q.gx, gy: q.gy, rot: q.rot, w: v.huellas[i].w, h: v.huellas[i].h, honor: gratis ? 0 : PIEZA_POR_ID.get(q.pieza)!.honor }));
      const r = await call("el_pieza_colocar", { p_user: user, p_items: filas, p_idem: b.clave }, {
        P0001: `Te falta honor: esta construcción cuesta ${v.honor}.`, P0003: "Tu reino alcanzó el máximo de piezas.", P0005: "Alguien acaba de construir en ese espacio.",
      });
      return r.ok ? ok({ ...(r.data as object), avisos: v.avisos }) : r.response;
    }
    case "pieza_mover": {
      const id = typeof b.id === "string" && UUID.test(b.id) ? b.id : null;
      const [gx, gy, rot] = [b.gx, b.gy, b.rot];
      if (!id || ![gx, gy, rot].every((n) => typeof n === "number" && Number.isInteger(n))) return fail("Pieza no válida.", 400);
      const ctx = await contextoClan(user);
      if ("error" in ctx) return ctx.error;
      const actual = ctx.piezas.find((q) => q.id === id);
      if (!actual) return fail("Esa pieza ya no existe.", 404);
      const pet: Peticion = { pieza: actual.pieza, gx: gx as number, gy: gy as number, rot: rot as number };
      const resto = ctx.piezas.filter((q) => q.id !== id);
      const v = validarPieza({ plaza: ctx.plaza, nivel: ctx.nivel, lotes: ctx.lotes, piezas: resto, edificiosViejos: ctx.viejos }, pet, ocupacion(resto), zonasDelClan(ctx.plaza, ctx.nivel, ctx.lotes));
      if (!v.ok) return fail(v.motivo, 409);
      const h = huellaDe(PIEZA_POR_ID.get(pet.pieza)!, pet);
      const r = await call("el_pieza_mover", { p_user: user, p_id: id, p_gx: pet.gx, p_gy: pet.gy, p_rot: pet.rot, p_w: h.w, p_h: h.h }, { P0002: "Esa pieza ya no existe.", P0005: "Alguien acaba de construir en ese espacio." });
      return r.ok ? ok(r.data) : r.response;
    }
    case "pieza_quitar": {
      if (!Array.isArray(b.ids) || b.ids.length < 1 || b.ids.length > MAX_LOTE || !b.ids.every((x) => typeof x === "string" && UUID.test(x))) return fail("Selección no válida.", 400);
      if (!hasServiceRole) return fail("El Dorado en línea aún no está activo en este servidor.", 503);
      const r = await call("el_pieza_quitar", { p_user: user, p_ids: b.ids }, { P0002: "Esas piezas ya no existen." });
      return r.ok ? ok(r.data) : r.response;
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
