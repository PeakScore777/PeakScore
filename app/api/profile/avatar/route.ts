import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";
import { isDressed, sanitizeAvatarConfig, type LpcCatalog } from "@/lib/avatar/lpc-catalog";
import { bodyTypeUsable, lockedPieces, usableItems, type AvatarShop } from "@/lib/avatar/avatar-shop";
import { isNotMigrated, readAvatarOwnership } from "@/lib/avatar/avatar-ownership";
import catalogJson from "@/public/avatar-assets/lpc/catalog.json";
import marketData from "@/lib/avatar/market-data.json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const catalog = catalogJson as unknown as LpcCatalog;
const shop: Pick<AvatarShop, "free"> = marketData;
const NO_STORE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

function fail(message: string, status: number, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...extra }, { status, headers: NO_STORE });
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Inicia sesión para ver tu avatar.", 401);

  const [avatarResult, ownership] = await Promise.all([
    supabase.from("user_avatars").select("config,updated_at").eq("user_id", user.id).maybeSingle(),
    readAvatarOwnership(supabase, user.id),
  ]);

  let storage: "ready" | "unavailable" = "ready";
  if (avatarResult.error) {
    if (!isNotMigrated(avatarResult.error.code)) {
      console.error("[Avatar] Read failed.", { code: avatarResult.error.code });
      return fail("No se pudo cargar tu avatar.", 503);
    }
    storage = "unavailable";
  }

  const usable = usableItems(shop, ownership.ownedItems);
  let config = avatarResult.data ? sanitizeAvatarConfig(catalog, avatarResult.data.config) : null;
  // Si una pieza dejó de estar disponible, se vuelve al kit inicial.
  if (config && (lockedPieces(config, usable, catalog).length > 0 || !bodyTypeUsable(config.bodyType, usable))) config = null;

  return NextResponse.json(
    { config, updatedAt: avatarResult.data?.updated_at ?? null, storage, ...ownership },
    { headers: NO_STORE },
  );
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
  if (!isDressed(config)) return fail("Tu avatar necesita ropa en el torso y en las piernas.", 400);

  // Solo se guardan piezas gratuitas o compradas: la comprobación ocurre aquí, en el servidor.
  const ownership = await readAvatarOwnership(supabase, user.id);
  const locked = lockedPieces(config, usableItems(shop, ownership.ownedItems), catalog);
  if (!bodyTypeUsable(config.bodyType, usableItems(shop, ownership.ownedItems))) {
    return fail("Esa complexión se desbloquea en el Mercado, en Linajes.", 403, { locked: [`bodytype-${config.bodyType}`] });
  }
  if (locked.length > 0) {
    const names = locked.map((id) => catalog.items[id]?.n ?? id);
    return fail(`Aún no tienes ${names.join(", ")}. Cómpralas en el Mercado para guardarlas.`, 403, { locked });
  }

  const { error } = await supabase
    .from("user_avatars")
    .upsert({ user_id: user.id, config }, { onConflict: "user_id" });

  if (error) {
    if (isNotMigrated(error.code)) {
      return fail("El guardado de avatares todavía no está activo en la base de datos.", 503);
    }
    console.error("[Avatar] Save failed.", { code: error.code });
    return fail("No se pudo guardar tu avatar.", 503);
  }

  return NextResponse.json({ success: true, config }, { headers: NO_STORE });
}
