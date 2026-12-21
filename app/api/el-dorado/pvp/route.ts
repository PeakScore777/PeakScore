import { currentUserId } from "@/lib/game/server/rewards";
import { fail, guardedJson } from "@/lib/game/server/seguridad";
import { arenaQuestion } from "@/lib/game/server/bank";
import { UUID, call, ok } from "@/lib/game/server/online";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Estado = { partida: { id: string; estado: string; ronda: number } | null };

/**
 * Estado del PvP del jugador (también para reconectarse). Si su partida
 * necesita la siguiente ronda, el servidor la abre con una pregunta Saber 11:
 * la ronda empieza y termina con la hora de la base, no del navegador.
 */
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return fail("Inicia sesión para jugar PvP.", 401);
  let estado = await call<Estado>("el_pvp_estado", { p_user: userId });
  if (!estado.ok) return estado.response;
  const p = estado.data.partida;
  if (p && p.estado === "en_curso") {
    const av = await call<{ necesita_ronda: boolean; siguiente?: number }>("el_pvp_avanzar", { p_partida: p.id });
    if (!av.ok) return av.response;
    if (av.data.necesita_ronda && av.data.siguiente) {
      const q = arenaQuestion(new Set());
      if (q) {
        await call("el_pvp_abrir_ronda", {
          p_partida: p.id, p_n: av.data.siguiente,
          p_pregunta: { texto: q.enunciado, opciones: q.opciones, pasaje: q.pasaje ?? null, pasajeTitulo: q.pasajeTitulo ?? null },
          p_pregunta_id: q.id, p_correcta: q.correcta, p_materia: q.materia, p_dificultad: q.dificultad,
        });
      }
    }
    estado = await call<Estado>("el_pvp_estado", { p_user: userId });
    if (!estado.ok) return estado.response;
  }
  return ok(estado.data);
}

export async function POST(request: Request) {
  const g = await guardedJson<Record<string, unknown>>(request, { bucket: "pvp", maxBytes: 1024, requireUser: true });
  if (!g.ok) return g.response;
  const b = g.body;
  const user = g.userId!;
  const modo = typeof b.modo === "number" && Number.isInteger(b.modo) && b.modo >= 1 && b.modo <= 5 ? b.modo : null;
  switch (b.accion) {
    case "cola": {
      if (!modo) return fail("Modalidad no válida (1v1 a 5v5).", 400);
      const r = await call("el_pvp_cola_entrar", { p_user: user, p_modo: modo }, { "42501": "Solo el líder del grupo pone al grupo en la cola.", "22023": "El grupo es más grande que la modalidad." });
      return r.ok ? ok(r.data) : r.response;
    }
    case "salir": {
      const r = await call("el_pvp_cola_salir", { p_user: user });
      return r.ok ? ok({ estado: "fuera" }) : r.response;
    }
    case "grupo": {
      const accion = b.grupo === "crear" || b.grupo === "unir" || b.grupo === "salir" ? b.grupo : null;
      if (!accion) return fail("Acción de grupo no válida.", 400);
      if (accion === "unir" && (typeof b.jugador !== "string" || !UUID.test(b.jugador))) return fail("Jugador no válido.", 400);
      const r = await call("el_pvp_grupo", { p_user: user, p_accion: accion, p_objetivo: accion === "unir" ? b.jugador : null, p_modo: modo }, { P0003: "Ese grupo ya está completo." });
      return r.ok ? ok(r.data) : r.response;
    }
    case "responder": {
      if (typeof b.partida !== "string" || !UUID.test(b.partida) || typeof b.n !== "number" || !Number.isInteger(b.n) || typeof b.opcion !== "string" || b.opcion.length > 300) return fail("Respuesta no válida.", 400);
      const r = await call("el_pvp_responder", { p_user: user, p_partida: b.partida, p_n: b.n, p_opcion: b.opcion }, { P0003: "La ronda ya cerró." });
      return r.ok ? ok(r.data) : r.response;
    }
    default:
      return fail("Acción no válida.", 400);
  }
}
