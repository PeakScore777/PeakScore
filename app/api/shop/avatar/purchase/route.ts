import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";
import { isNotMigrated, readAvatarOwnership } from "@/lib/avatar/avatar-ownership";
import { hasServiceRole, supabaseAdmin } from "@/lib/supabase/admin";
import type { LpcCatalog } from "@/lib/avatar/lpc-catalog";
import { allColorsPrice, colorOptions, generatedCharacter, generatedIndexOf, pieceRarity, type AvatarShop } from "@/lib/avatar/avatar-shop";
import shopJson from "@/public/avatar-assets/lpc/shop.json";
import catalogJson from "@/public/avatar-assets/lpc/catalog.json";
import marketData from "@/lib/avatar/market-data.json";
import rotation from "@/lib/avatar/market-rotation.json";
import { decodeBitset, touchesReserved } from "@/lib/avatar/battle-pass-pool.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const OFFER_ID = /^(char|piece):[a-z0-9_-]{1,80}(~[a-z0-9_]{1,40})?$/;
const catalog = catalogJson as unknown as LpcCatalog;
const prices = marketData.piecePrices as Record<string, number>;
// Con ?? [] por si el archivo de la tienda que quedó en caché es de otra versión:
// mejor que un personaje no aparezca a que se caiga toda la ruta de compra.
const shop = shopJson as unknown as AvatarShop;
const featured = [...(shop.characters ?? []), ...(shop.lineages ?? [])];
// Rotación: personajes retirados (guardados para eventos) y piezas exclusivas de los Pases.
const isRetired = decodeBitset(rotation.retired, rotation.generatedCount);
const reservedItems = new Set<string>(rotation.reserved);

type OfferRow = { id: string; kind: "character" | "piece"; name: string; price_coins: number; rarity: string; items: string[]; sort_order: number; item_prices?: number[] };

/** Precio suelto de cada pieza: la base lo usa para no cobrar dos veces lo que ya es suyo. */
const itemPricesOf = (items: string[]) => items.map((id) => prices[id.split("~")[0]] ?? 0);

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
    return { id: offerId, kind: "character", name: character.name.slice(0, 120), price_coins: character.price, rarity: character.rarity, items: character.items, item_prices: itemPricesOf(character.items), sort_order: 100000 + index };
  }
  const hero = featured.find((c) => c.id === offerId);
  if (hero) {
    return { id: offerId, kind: "character", name: hero.name, price_coins: hero.price, rarity: hero.rarity, items: hero.items, item_prices: itemPricesOf(hero.items), sort_order: featured.indexOf(hero) };
  }
  const whole = /^piece:([a-z0-9_-]{1,80})$/.exec(offerId);
  if (whole) {
    const unit = prices[whole[1]];
    if (unit === undefined) return null;
    return { id: offerId, kind: "piece", name: catalog.items[whole[1]].n, price_coins: allColorsPrice(catalog, whole[1], unit), rarity: pieceRarity(unit), items: [whole[1]], sort_order: 1000 };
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

  if (!hasServiceRole) {
    console.error("[AvatarShop] Falta SUPABASE_SERVICE_ROLE_KEY en el entorno del servidor.");
    return fail("Al servidor le falta la llave de servicio de Supabase (SUPABASE_SERVICE_ROLE_KEY). No se descontaron PeakCoins.", 503);
  }

  const derived = derivedOffer(offerId);
  // Antes de registrar nada: lo retirado y lo exclusivo de los Pases no se vende.
  const genIndex = generatedIndexOf(offerId);
  if (genIndex !== null && isRetired(genIndex)) return fail("Este personaje está guardado para un evento o un pase futuro.", 410);
  if (derived && touchesReserved(derived.items, reservedItems)) return fail("Este accesorio es exclusivo del Pase de Batalla: no se vende con PeakCoins.", 403);
  // Toda oferta se registra (o actualiza) con el precio que calcula el código antes de cobrar.
  {
    if (!derived) return fail("Ese artículo no existe en el Mercado.", 404);
    const { error: upsertError } = await supabaseAdmin.from("avatar_shop_offers").upsert({ ...derived, unlock_method: "coins", is_active: true }, { onConflict: "id" });
    if (upsertError) {
      if (isNotMigrated(upsertError.code)) return fail("El Mercado todavía no está activo en la base de datos.", 503);
      console.error("[AvatarShop] Offer registration failed.", {
        code: upsertError.code,
        message: upsertError.message,
        details: upsertError.details,
        hint: upsertError.hint,
        offerId,
        price: derived.price_coins,
      });
      return fail("No se pudo preparar este artículo para la compra. No se descontaron PeakCoins.", 503);
    }
  }

  const { data, error } = await supabase.rpc("purchase_avatar_offer", { p_offer_id: offerId });

  if (error) {
    if (isNotMigrated(error.code)) return fail("El Mercado todavía no está activo en la base de datos.", 503);
    if (error.code === "P0001") return fail("No te alcanzan los PeakCoins para esta compra.", 409);
    if (error.code === "P0002") return fail("Este artículo ya no está a la venta.", 404);
    if (error.code === "P0005") return fail("Ya tienes todas sus piezas: no hay nada que comprar.", 409);
    if (error.code === "P0006") return fail("Este accesorio es exclusivo del Pase de Batalla: no se vende con PeakCoins.", 403);
    if (error.code === "P0007") return fail("Este personaje está guardado para un evento o un pase futuro.", 410);
    if (error.code === "42501") return fail("Este artículo se desbloquea con logros, no con PeakCoins.", 403);
    console.error("[AvatarShop] Purchase failed.", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
      offerId,
    });
    return fail("No se pudo completar la compra. No se descontaron PeakCoins.", 503);
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || (!row.success && !row.already_owned)) {
    console.error("[AvatarShop] Purchase RPC returned no confirmed purchase.", { offerId, data });
    return fail("La base de datos no confirmó la compra. No se descontaron PeakCoins.", 503);
  }

  // El cobro ya se confirmó. Un fallo posterior al recargar la propiedad no
  // debe convertir una compra realizada en un error ni invitar a pagar otra vez.
  let ownership: Awaited<ReturnType<typeof readAvatarOwnership>>;
  try {
    ownership = await readAvatarOwnership(supabase, user.id);
  } catch (ownershipError) {
    console.error("[AvatarShop] Purchase succeeded but ownership refresh failed.", {
      offerId,
      message: ownershipError instanceof Error ? ownershipError.message : String(ownershipError),
    });
    ownership = {
      shopReady: true,
      ownedItems: [],
      ownedOffers: [],
      coins: Number(row.new_balance ?? 0),
      infiniteCoins: false,
    };
  }

  ownership = {
    ...ownership,
    shopReady: true,
    ownedOffers: [...new Set([...ownership.ownedOffers, offerId])],
    ownedItems: [...new Set([...ownership.ownedItems, ...derived.items])],
    coins: Number(row.new_balance ?? ownership.coins),
  };

  return NextResponse.json(
    {
      success: Boolean(row?.success),
      alreadyOwned: Boolean(row?.already_owned),
      pricePaid: Number(row?.price_paid ?? 0),
      offerId,
      ...ownership,
      coins: Number(row?.new_balance ?? ownership.coins),
    },
    { headers: NO_STORE },
  );
}
