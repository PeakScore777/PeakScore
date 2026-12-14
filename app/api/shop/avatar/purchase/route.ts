import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";
import { isNotMigrated, readAvatarOwnership } from "@/lib/avatar/avatar-ownership";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const OFFER_ID = /^(char|piece):[a-z0-9_-]{1,80}$/;

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

/** Compra un personaje o una pieza con PeakCoins. El precio lo pone la base de datos. */
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Inicia sesión para comprar en la tienda.", 401);

  const raw = await readBodyWithinLimit(request, 512);
  if (raw === null) return fail("La solicitud es demasiado grande.", 413);

  let offerId = "";
  try {
    offerId = String((JSON.parse(raw) as { offerId?: unknown }).offerId ?? "");
  } catch {
    return fail("La solicitud no tiene un formato válido.", 400);
  }
  if (!OFFER_ID.test(offerId)) return fail("Ese artículo no existe en la tienda.", 400);

  const { data, error } = await supabase.rpc("purchase_avatar_offer", { p_offer_id: offerId });

  if (error) {
    if (isNotMigrated(error.code)) return fail("La tienda todavía no está activa en la base de datos.", 503);
    if (error.code === "P0001") return fail("No te alcanzan los PeakCoins para esta compra.", 409);
    if (error.code === "P0002") return fail("Este artículo ya no está a la venta.", 404);
    if (error.code === "42501") return fail("Este artículo se desbloquea con logros, no con PeakCoins.", 403);
    console.error("[AvatarShop] Purchase failed.", { code: error.code });
    return fail("No se pudo completar la compra. No se descontaron PeakCoins.", 503);
  }

  const row = Array.isArray(data) ? data[0] : data;
  const ownership = await readAvatarOwnership(supabase, user.id);

  return NextResponse.json(
    {
      success: Boolean(row?.success),
      alreadyOwned: Boolean(row?.already_owned),
      offerId,
      ...ownership,
      coins: Number(row?.new_balance ?? ownership.coins),
    },
    { headers: NO_STORE },
  );
}
