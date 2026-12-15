import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Códigos con los que Supabase indica que la tabla o función aún no existe. */
const NOT_MIGRATED = new Set(["42P01", "42883", "PGRST202", "PGRST205"]);

export function isNotMigrated(code: string | undefined) {
  return Boolean(code && NOT_MIGRATED.has(code));
}

/** Piezas, ofertas y PeakCoins del usuario con sesión. */
export async function readAvatarOwnership(supabase: SupabaseClient, userId: string) {
  const [itemsResult, offersResult, profileResult, founderResult] = await Promise.all([
    supabase.rpc("get_my_avatar_unlocked_items"),
    supabase.from("user_avatar_unlocks").select("offer_id").eq("user_id", userId),
    supabase.from("profiles").select("coins").eq("id", userId).maybeSingle(),
    // Solo la identidad inmutable del fundador puede recibir monedas infinitas.
    supabase.rpc("is_my_avatar_shop_founder"),
  ]);

  const shopReady = !itemsResult.error && !offersResult.error;
  if (itemsResult.error && !isNotMigrated(itemsResult.error.code)) {
    console.error("[AvatarShop] Ownership read failed.", { code: itemsResult.error.code });
  }

  return {
    shopReady,
    ownedItems: shopReady && Array.isArray(itemsResult.data) ? (itemsResult.data as string[]) : [],
    ownedOffers: shopReady ? (offersResult.data ?? []).map((row) => row.offer_id as string) : [],
    coins: Number(profileResult.data?.coins ?? 0),
    infiniteCoins: !founderResult.error && founderResult.data === true,
  };
}
