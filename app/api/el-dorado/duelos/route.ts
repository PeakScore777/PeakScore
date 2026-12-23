import { currentUserId } from "@/lib/game/server/rewards";
import { fail, guardedJson } from "@/lib/game/server/seguridad";
import { call, ok } from "@/lib/game/server/online";
import { hasServiceRole, supabaseAdmin } from "@/lib/supabase/admin";
import { crearInvitacion, leerInvitacion } from "@/lib/game/duelos/invitaciones";
import { rangoDe } from "@/lib/game/duelos/rangos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Datos del lobby de Duelos. Todo sale de las tablas del PvP que ya existen
 * (el_pvp_*): rating, victorias, colas y grupos los decide la base; aquí solo
 * se leen y se presentan. El navegador nunca manda su rating ni su resultado.
 */
const KEY = /^[0-9a-f]{8}-[0-9a-f]{3}$/;
const nombreDe = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 24) : "Aventurero");

type GrupoFila = { id: string; lider: string; modo: number };

async function miGrupo(userId: string): Promise<GrupoFila | null> {
  const { data: m } = await supabaseAdmin.from("el_pvp_grupo_miembros").select("grupo_id").eq("user_id", userId).maybeSingle();
  if (!m) return null;
  const { data: g } = await supabaseAdmin.from("el_pvp_grupos").select("id,lider,modo").eq("id", m.grupo_id).maybeSingle();
  return (g as GrupoFila | null) ?? null;
}

export type HistorialFila = { modo: number; resultado: "victoria" | "derrota" | "empate"; mis_puntos: number; puntos_propios: number; puntos_rival: number; fecha: string | null; motivo: string | null };

/**
 * Historial (últimas partidas terminadas) y total de aciertos (respuestas correctas) de un jugador.
 * Usa el marcador real de el_pvp_partidas (puntos_1/puntos_2) para mostrar el resultado como "5 - 1",
 * no inventa una estadística de "kills" que este juego de preguntas no tiene.
 */
async function historialDe(userId: string, limite = 8): Promise<{ historial: HistorialFila[]; aciertos: number }> {
  const { data: partR } = await supabaseAdmin.from("el_pvp_participantes").select("partida_id,equipo,puntos,aciertos").eq("user_id", userId).limit(200);
  const parts = (partR ?? []) as { partida_id: string; equipo: number; puntos: number; aciertos: number }[];
  const aciertos = parts.reduce((s, p) => s + (p.aciertos || 0), 0);
  if (!parts.length) return { historial: [], aciertos };
  const { data } = await supabaseAdmin.from("el_pvp_partidas").select("id,modo,estado,ganador,motivo,terminada_at,puntos_1,puntos_2").in("id", parts.map((p) => p.partida_id)).eq("estado", "terminada").order("terminada_at", { ascending: false }).limit(limite);
  const mine = new Map(parts.map((p) => [p.partida_id, p]));
  const historial = ((data ?? []) as { id: string; modo: number; ganador: number | null; motivo: string | null; terminada_at: string | null; puntos_1: number; puntos_2: number }[]).map((p) => {
    const m = mine.get(p.id)!;
    const propios = m.equipo === 1 ? p.puntos_1 : p.puntos_2;
    const rival = m.equipo === 1 ? p.puntos_2 : p.puntos_1;
    return { modo: p.modo, resultado: (p.ganador === 0 || p.ganador === null ? "empate" : p.ganador === m.equipo ? "victoria" : "derrota") as HistorialFila["resultado"], mis_puntos: m.puntos, puntos_propios: propios, puntos_rival: rival, fecha: p.terminada_at, motivo: p.motivo };
  });
  return { historial, aciertos };
}

/** Perfil público de otro jugador del lobby (por los 12 primeros caracteres de su id): lo que ya muestra el ranking. */
async function perfil(key: string) {
  const { data } = await supabaseAdmin.from("profiles").select("id,full_name").gte("id", `${key}0-0000-0000-000000000000`).lte("id", `${key}f-ffff-ffff-ffffffffffff`).limit(2);
  const lista = (data ?? []) as { id: string; full_name: string | null }[];
  if (lista.length !== 1) return fail("No se encontró ese jugador.", 404);
  const { data: j } = await supabaseAdmin.from("el_pvp_jugadores").select("rating,partidas,victorias,derrotas,empates").eq("user_id", lista[0].id).maybeSingle();
  const s = j ?? { rating: 1000, partidas: 0, victorias: 0, derrotas: 0, empates: 0 };
  const { historial, aciertos } = await historialDe(lista[0].id);
  return ok({ nombre: nombreDe(lista[0].full_name), rating: s.rating, rango: rangoDe(s.rating), partidas: s.partidas, victorias: s.victorias, derrotas: s.derrotas, empates: s.empates, aciertos, historial });
}

export async function GET(request: Request) {
  const userId = await currentUserId();
  if (!userId) return fail("Inicia sesión para entrar a Duelos.", 401);
  if (!hasServiceRole) return fail("Duelos aún no está activo en este servidor.", 503);
  const key = new URL(request.url).searchParams.get("perfil");
  if (key !== null) return KEY.test(key) ? perfil(key) : fail("Jugador no válido.", 400);

  const [yoR, perfilR, colaR, topR, historialR, grupo] = await Promise.all([
    supabaseAdmin.from("el_pvp_jugadores").select("rating,partidas,victorias,derrotas,empates").eq("user_id", userId).maybeSingle(),
    supabaseAdmin.from("profiles").select("full_name").eq("id", userId).maybeSingle(),
    supabaseAdmin.from("el_pvp_cola").select("modo"),
    supabaseAdmin.from("el_pvp_jugadores").select("user_id,rating,victorias,derrotas,partidas").order("rating", { ascending: false }).limit(10),
    historialDe(userId),
    miGrupo(userId),
  ]);
  if (colaR.error) return fail("El Dorado en línea aún no está activo en este servidor.", 503);

  const yo = yoR.data ?? { rating: 1000, partidas: 0, victorias: 0, derrotas: 0, empates: 0 };
  const colas: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const c of (colaR.data ?? []) as { modo: number }[]) colas[c.modo] = (colas[c.modo] ?? 0) + 1;

  const top = (topR.data ?? []) as { user_id: string; rating: number; victorias: number; derrotas: number; partidas: number }[];
  const ids = new Set<string>(top.map((t) => t.user_id));
  let miembros: { user_id: string }[] = [];
  if (grupo) {
    const r = await supabaseAdmin.from("el_pvp_grupo_miembros").select("user_id").eq("grupo_id", grupo.id);
    miembros = (r.data ?? []) as { user_id: string }[];
    for (const m of miembros) ids.add(m.user_id);
  }
  const nombres = new Map<string, string>();
  if (ids.size) {
    const { data } = await supabaseAdmin.from("profiles").select("id,full_name").in("id", [...ids]);
    for (const p of (data ?? []) as { id: string; full_name: string | null }[]) nombres.set(p.id, nombreDe(p.full_name));
  }

  return ok({
    yo: { id: userId, key: userId.slice(0, 12), nombre: nombreDe(perfilR.data?.full_name), rating: yo.rating, partidas: yo.partidas, victorias: yo.victorias, derrotas: yo.derrotas, empates: yo.empates, aciertos: historialR.aciertos, rango: rangoDe(yo.rating) },
    colas,
    ranking: top.map((t, i) => ({ puesto: i + 1, nombre: nombres.get(t.user_id) ?? "Aventurero", rating: t.rating, victorias: t.victorias, derrotas: t.derrotas, rango: rangoDe(t.rating).nombre, yo: t.user_id === userId })),
    historial: historialR.historial,
    grupo: grupo ? {
      id: grupo.id, modo: grupo.modo, soy_lider: grupo.lider === userId, lider_key: grupo.lider.slice(0, 12),
      miembros: miembros.map((m) => ({ key: m.user_id.slice(0, 12), nombre: nombres.get(m.user_id) ?? "Aventurero", lider: m.user_id === grupo.lider, yo: m.user_id === userId })),
    } : null,
  });
}

export async function POST(request: Request) {
  const g = await guardedJson<Record<string, unknown>>(request, { bucket: "pvp", maxBytes: 1024, requireUser: true });
  if (!g.ok) return g.response;
  if (!hasServiceRole) return fail("Duelos aún no está activo en este servidor.", 503);
  const b = g.body;
  const user = g.userId!;

  switch (b.accion) {
    // El líder pide permiso para invitar a UN jugador que ve en el lobby.
    case "invitar": {
      if (typeof b.key !== "string" || !KEY.test(b.key)) return fail("Jugador no válido.", 400);
      if (b.key === user.slice(0, 12)) return fail("No puedes invitarte a ti mismo.", 400);
      const grupo = await miGrupo(user);
      if (!grupo) return fail("Primero crea un grupo.", 409);
      if (grupo.lider !== user) return fail("Solo el líder invita.", 403);
      const { count } = await supabaseAdmin.from("el_pvp_grupo_miembros").select("user_id", { count: "exact", head: true }).eq("grupo_id", grupo.id);
      if ((count ?? 0) >= grupo.modo) return fail("Tu grupo ya está completo.", 409);
      const token = crearInvitacion(user, b.key, grupo.id);
      if (!token) return fail("Las invitaciones no están disponibles ahora.", 503);
      const { data: p } = await supabaseAdmin.from("profiles").select("full_name").eq("id", user).maybeSingle();
      return ok({ token, lider: nombreDe(p?.full_name), modo: grupo.modo });
    }
    // Aceptar: el token debe estar firmado por el servidor, ser para esta cuenta y el grupo debe seguir existiendo con cupo.
    case "unir": {
      const inv = leerInvitacion(b.token);
      if (!inv || inv.invitado !== user.slice(0, 12)) return fail("La invitación no es válida o venció.", 403);
      const grupo = await miGrupo(inv.lider);
      if (!grupo || grupo.id !== inv.grupo || grupo.lider !== inv.lider) return fail("Ese grupo ya no existe.", 404);
      const r = await call("el_pvp_grupo", { p_user: user, p_accion: "unir", p_objetivo: inv.lider, p_modo: null }, { P0003: "Ese grupo ya está completo.", P0001: "Ya estás en un grupo.", P0002: "Ese grupo ya no existe." });
      return r.ok ? ok(r.data) : r.response;
    }
    // El líder saca a un integrante (y si el grupo estaba buscando, cancela la búsqueda).
    case "expulsar": {
      if (typeof b.key !== "string" || !KEY.test(b.key)) return fail("Jugador no válido.", 400);
      const grupo = await miGrupo(user);
      if (!grupo || grupo.lider !== user) return fail("Solo el líder del grupo puede expulsar.", 403);
      const { data } = await supabaseAdmin.from("el_pvp_grupo_miembros").select("user_id").eq("grupo_id", grupo.id);
      const objetivo = ((data ?? []) as { user_id: string }[]).find((m) => m.user_id.startsWith(b.key as string));
      if (!objetivo || objetivo.user_id === user) return fail("Ese jugador no está en tu grupo.", 404);
      await supabaseAdmin.from("el_pvp_cola").delete().eq("grupo_id", grupo.id);
      const del = await supabaseAdmin.from("el_pvp_grupo_miembros").delete().eq("user_id", objetivo.user_id).eq("grupo_id", grupo.id);
      if (del.error) return fail("No se pudo expulsar.", 500);
      return ok({ estado: "ok" });
    }
    // El líder cambia la modalidad del grupo (no puede quedar más pequeña que el grupo) y la búsqueda activa se cancela.
    case "modo": {
      const modo = typeof b.modo === "number" && Number.isInteger(b.modo) && b.modo >= 2 && b.modo <= 5 ? b.modo : null;
      if (!modo) return fail("Modalidad no válida para un grupo (2v2 a 5v5).", 400);
      const grupo = await miGrupo(user);
      if (!grupo || grupo.lider !== user) return fail("Solo el líder elige la modalidad.", 403);
      const { count } = await supabaseAdmin.from("el_pvp_grupo_miembros").select("user_id", { count: "exact", head: true }).eq("grupo_id", grupo.id);
      if ((count ?? 0) > modo) return fail("Tu grupo es más grande que esa modalidad.", 409);
      await supabaseAdmin.from("el_pvp_cola").delete().eq("grupo_id", grupo.id);
      const up = await supabaseAdmin.from("el_pvp_grupos").update({ modo }).eq("id", grupo.id).eq("lider", user);
      if (up.error) return fail("No se pudo cambiar la modalidad.", 500);
      return ok({ estado: "ok", modo });
    }
    default:
      return fail("Acción no válida.", 400);
  }
}
