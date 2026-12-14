import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";
import { isNotMigrated, readAvatarOwnership } from "@/lib/avatar/avatar-ownership";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { LpcCatalog } from "@/lib/avatar/lpc-catalog";
import { colorOptions, generatedCharacter, generatedIndexOf, pieceRarity } from "@/lib/avatar/avatar-shop";
import catalogJson from "@/public/avatar-assets/lpc/catalog.json";
import marketData from "@/lib/avatar/market-data.json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const OFFER_ID = /^(char|piece):[a-z0-9_-]{1,80}(~[a-z0-9_]{1,40})?$/;
const catalog = catalogJson as unknown as LpcCatalog;
const prices = marketData.piecePrices as Record<string, number>;

type OfferRow = { id: string; kind: "character" | "piece"; name: string; price_coins: number; rarity: string; items: string[]; sort_order: number };

/**
 * Personajes generados y colores sueltos no están sembrados en la base: el
 * servidor los rehace aquí (mismo código que ve el estudiante) y registra la
 * oferta con su precio real antes de cobrar. El navegador nunca pone el precio.
 */
function derivedOffer(offerId: string): OfferRow | null {
  const index = generatedIndexOf(offerId);
  if (index !== null) {
    const character = generatedCharacter(catalog, marketData, index);
    if (!character) return null;
    return { id: offerId, kind: "character", name: character.name.slice(0, 120), price_coins: character.price, rarity: character.rarity, items: character.items, sort_order: 100000 + index };
  }
  const color = /^piece:([a-z0-9_-]{1,80})~([a-z0-9_]{1,40})$/.exec(offerId);
  if (color) {
    const [, itemId, key] = color;
    const unit = prices[itemId];
    const option = unit === undefined ? undefined : colorOptions(catalog, itemId).find((o) => o.key === key);
    if (!option) return null;
    return { id: offerId, kind: "piece", name: `${catalog.items[itemId].n} (${option.label})`.slice(0, 120), price_coins: unit, rarity: pieceRarity(unit), items: [`${itemId}~${key}`], sort_order: 200000 };
  }
  return null;
}

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

/** Compra un personaje o una pieza con PeakCoins. El precio lo pone la base de datos. */
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Inicia sesión para comprar en el Mercado.", 401);

  const raw = await readBodyWithinLimit(request, 512);
  if (raw === null) return fail("La solicitud es demasiado grande.", 413);

  let offerId = "";
  try {
    offerId = String((JSON.parse(raw) as { offerId?: unknown }).offerId ?? "");
  } catch {
    return fail("La solicitud no tiene un formato válido.", 400);
  }
  if (!OFFER_ID.test(offerId)) return fail("Ese artículo no existe en el Mercado.", 400);

  const derived = derivedOffer(offerId);
  if (offerId.includes("~") || offerId.startsWith("char:gen-")) {
    if (!derived) return fail("Ese artículo no existe en el Mercado.", 404);
    const { error: upsertError } = await supabaseAdmin.from("avatar_shop_offers").upsert({ ...derived, unlock_method: "coins", is_active: true }, { onConflict: "id" });
    if (upsertError) {
      if (isNotMigrated(upsertError.code)) return fail("El Mercado todavía no está activo en la base de datos.", 503);
      console.error("[AvatarShop] Offer registration failed.", { code: upsertError.code });
      return fail("No se pudo completar la compra. No se descontaron PeakCoins.", 503);
    }
  }

  const { data, error } = await supabase.rpc("purchase_avatar_offer", { p_offer_id: offerId });

  if (error) {
    if (isNotMigrated(error.code)) return fail("El Mercado todavía no está activo en la base de datos.", 503);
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
