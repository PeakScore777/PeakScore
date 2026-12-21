import { currentUserId } from "@/lib/game/server/rewards";
import { fail } from "@/lib/game/server/seguridad";
import { call, ok } from "@/lib/game/server/online";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await currentUserId())) return fail("Inicia sesión para ver la clasificación.", 401);
  const r = await call("el_clasificacion", {});
  return r.ok ? ok(r.data) : r.response;
}
