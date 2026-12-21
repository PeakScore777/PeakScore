import { fail, guardedJson } from "@/lib/game/server/seguridad";
import { UUID, assignQuestion, call, ok } from "@/lib/game/server/online";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MATERIAS = ["Matemáticas", "Lectura Crítica", "Sociales y Ciudadanas", "Ciencias Naturales", "Inglés"];

/**
 * Preguntas Saber 11 para ganar honor o puntos de guerra.
 * - pedir: el servidor elige la pregunta (sin repetir) y guarda la correcta en la base.
 * - responder: la base revisa, paga una sola vez y devuelve la correcta después.
 */
export async function POST(request: Request) {
  const g = await guardedJson<Record<string, unknown>>(request, { bucket: "honor", maxBytes: 1024, requireUser: true });
  if (!g.ok) return g.response;
  const b = g.body;
  if (b.accion === "pedir") {
    const contexto = b.contexto === "guerra" ? "guerra" : b.contexto === "honor" ? "honor" : null;
    if (!contexto) return fail("Contexto no válido.", 400);
    if (contexto === "guerra" && (typeof b.guerra !== "string" || !UUID.test(b.guerra))) return fail("Guerra no válida.", 400);
    const materia = typeof b.materia === "string" && MATERIAS.includes(b.materia) ? b.materia : undefined;
    const r = await assignQuestion(g.userId!, contexto, contexto === "guerra" ? (b.guerra as string) : null, materia);
    return r.ok ? ok(r.data) : r.response;
  }
  if (b.accion === "responder") {
    if (typeof b.asignacion !== "string" || !UUID.test(b.asignacion) || typeof b.opcion !== "string" || b.opcion.length > 300) return fail("Respuesta no válida.", 400);
    const r = await call("el_responder", { p_user: g.userId, p_asignacion: b.asignacion, p_opcion: b.opcion });
    return r.ok ? ok(r.data) : r.response;
  }
  return fail("Acción no válida.", 400);
}
