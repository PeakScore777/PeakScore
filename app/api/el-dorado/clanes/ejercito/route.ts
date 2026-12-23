import { currentUserId } from "@/lib/game/server/rewards";
import { fail, guardedJson } from "@/lib/game/server/seguridad";
import { UUID, call, ok } from "@/lib/game/server/online";
import { DESTINOS, MAX_POR_COMPRA, UNIDAD_POR_ID, capacidadEjercito, segundosEntrenamiento } from "@/lib/game/clanes/ejercito";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Soldados del clan agrupados por unidad, destino y estado de entrenamiento, y el nivel del cuartel. */
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return fail("Inicia sesión para ver tu ejército.", 401);
  const r = await call<Record<string, unknown>>("el_ejercito", { p_user: userId });
  return r.ok ? ok(r.data) : r.response;
}

/**
 * Reclutar y asignar. Precio, tiempo, nivel de cuartel y capacidad salen SIEMPRE del catálogo del servidor
 * (`lib/game/clanes/ejercito.ts`); lo que mande el navegador (aparte de qué unidad y cuántas) no cuenta.
 */
export async function POST(request: Request) {
  const g = await guardedJson<Record<string, unknown>>(request, { bucket: "clanes", maxBytes: 1024, requireUser: true });
  if (!g.ok) return g.response;
  const b = g.body;
  const user = g.userId!;
  const u = typeof b.unidad === "string" ? UNIDAD_POR_ID.get(b.unidad) : undefined;
  if (!u) return fail("Unidad no válida.", 400);
  const cantidad = typeof b.cantidad === "number" && Number.isInteger(b.cantidad) ? b.cantidad : 0;
  switch (b.accion) {
    case "reclutar": {
      if (cantidad < 1 || cantidad > MAX_POR_COMPRA) return fail(`Puedes reclutar de 1 a ${MAX_POR_COMPRA} soldados por vez.`, 400);
      if (typeof b.idem !== "string" || !UUID.test(b.idem)) return fail("Falta el identificador de la compra.", 400);
      // Nivel real del cuartel para fijar el tiempo de entrenamiento (la base vuelve a comprobar nivel y capacidad).
      const est = await call<{ cuartel: number }>("el_ejercito", { p_user: user });
      if (!est.ok) return est.response;
      const seg = segundosEntrenamiento(u, est.data.cuartel);
      const r = await call<Record<string, unknown>>("el_tropas_reclutar", {
        p_user: user, p_unidad: u.id, p_cantidad: cantidad, p_precio: u.costo, p_segundos: seg,
        p_cuartel_min: u.cuartel, p_capacidad_base: capacidadEjercito(0), p_capacidad_nivel: capacidadEjercito(1) - capacidadEjercito(0), p_idem: b.idem,
      }, {
        P0003: `Necesitas un cuartel de nivel ${u.cuartel} para reclutar ${u.nombre}.`,
        P0004: "Tu ejército está al máximo de capacidad. Mejora el cuartel para tener más.",
        P0007: `Reclutar cuesta ${u.costo * cantidad} PeakCoins y no te alcanzan.`,
        "42501": "Solo el líder o un colíder pueden reclutar.",
      });
      return r.ok ? ok(r.data) : r.response;
    }
    case "asignar": {
      if (cantidad < 1 || cantidad > 500) return fail("Cantidad no válida.", 400);
      if (typeof b.hacia !== "string" || !(DESTINOS as readonly string[]).includes(b.hacia)) return fail("Destino no válido.", 400);
      const r = await call<Record<string, unknown>>("el_tropas_asignar", { p_user: user, p_unidad: u.id, p_cantidad: cantidad, p_hacia: b.hacia }, {
        P0003: "No hay soldados entrenados que mover a ese destino.", "42501": "Solo el líder o un colíder pueden asignar tropas.",
      });
      return r.ok ? ok(r.data) : r.response;
    }
    default:
      return fail("Acción no válida.", 400);
  }
}
