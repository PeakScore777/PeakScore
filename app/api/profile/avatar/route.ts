import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";
import { sanitizeAvatarConfig, type LpcCatalog } from "@/lib/avatar/lpc-catalog";
import catalogJson from "@/public/avatar-assets/lpc/catalog.json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const catalog = catalogJson as unknown as LpcCatalog;
const NO_STORE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Inicia sesión para ver tu avatar.", 401);

  const { data, error } = await supabase
    .from("user_avatars")
    .select("config,updated_at")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    // 42P01: la migración aún no se ha aplicado. El editor sigue funcionando sin guardar.
    if (error.code === "42P01" || error.code === "PGRST205") {
      return NextResponse.json({ config: null, storage: "unavailable" }, { headers: NO_STORE });
    }
    console.error("[Avatar] Read failed.", { code: error.code });
    return fail("No se pudo cargar tu avatar.", 503);
  }

  const config = data ? sanitizeAvatarConfig(catalog, data.config) : null;
  return NextResponse.json({ config, updatedAt: data?.updated_at ?? null, storage: "ready" }, { headers: NO_STORE });
}

export async function PUT(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Inicia sesión para guardar tu avatar.", 401);

  const raw = await readBodyWithinLimit(request, 12_288);
  if (raw === null) return fail("La configuración del avatar es demasiado grande.", 413);

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return fail("La configuración del avatar no tiene un formato válido.", 400);
  }

  const config = sanitizeAvatarConfig(catalog, (payload as { config?: unknown })?.config);
  if (!config) return fail("La configuración del avatar no es válida.", 400);

  const { error } = await supabase
    .from("user_avatars")
    .upsert({ user_id: user.id, config }, { onConflict: "user_id" });

  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") {
      return fail("El guardado de avatares todavía no está activo en la base de datos.", 503);
    }
    console.error("[Avatar] Save failed.", { code: error.code });
    return fail("No se pudo guardar tu avatar.", 503);
  }

  return NextResponse.json({ success: true, config }, { headers: NO_STORE });
}
