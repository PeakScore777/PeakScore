import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";
import { isDressed, sanitizeAvatarConfig, type LpcCatalog } from "@/lib/avatar/lpc-catalog";
import { isNotMigrated } from "@/lib/avatar/avatar-ownership";
import catalogJson from "@/public/avatar-assets/lpc/catalog.json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const catalog = catalogJson as unknown as LpcCatalog;
const NO_STORE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

async function currentUser() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  return { supabase, user: error ? null : user };
}

/** Creaciones del estudiante ("Crear un nuevo personaje"). */
export async function GET() {
  const { supabase, user } = await currentUser();
  if (!user) return fail("Inicia sesión para ver tus creaciones.", 401);
  const { data, error } = await supabase
    .from("user_avatar_outfits")
    .select("id,name,config,created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(60);
  if (error) {
    if (isNotMigrated(error.code)) return fail("Las creaciones todavía no están activas.", 503);
    return fail("No se pudieron cargar tus creaciones.", 503);
  }
  const outfits = (data ?? []).flatMap((row) => {
    const config = sanitizeAvatarConfig(catalog, row.config);
    return config ? [{ id: row.id as string, name: row.name as string, config }] : [];
  });
  return NextResponse.json({ outfits }, { headers: NO_STORE });
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const { supabase, user } = await currentUser();
  if (!user) return fail("Inicia sesión para guardar creaciones.", 401);
  const raw = await readBodyWithinLimit(request, 16_384);
  if (raw === null) return fail("La creación es demasiado grande.", 413);
  let payload: { name?: unknown; config?: unknown };
  try {
    payload = JSON.parse(raw);
  } catch {
    return fail("La solicitud no tiene un formato válido.", 400);
  }
  const name = String(payload.name ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
  if (!name) return fail("Ponle un nombre a tu personaje.", 400);
  const config = sanitizeAvatarConfig(catalog, payload.config);
  if (!config || !isDressed(config)) return fail("Ese look no es válido.", 400);

  const { data, error } = await supabase
    .from("user_avatar_outfits")
    .insert({ user_id: user.id, name, config })
    .select("id,name,config")
    .single();
  if (error) {
    if (isNotMigrated(error.code)) return fail("Las creaciones todavía no están activas.", 503);
    if (error.code === "42501") return fail("Llegaste al máximo de 60 creaciones. Borra alguna para guardar otra.", 409);
    return fail("No se pudo guardar tu creación.", 503);
  }
  return NextResponse.json({ outfit: { id: data.id, name: data.name, config } }, { headers: NO_STORE });
}

export async function DELETE(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const { supabase, user } = await currentUser();
  if (!user) return fail("Inicia sesión.", 401);
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!UUID.test(id)) return fail("Esa creación no existe.", 400);
  const { error } = await supabase.from("user_avatar_outfits").delete().eq("id", id).eq("user_id", user.id);
  if (error) return fail("No se pudo borrar tu creación.", 503);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
