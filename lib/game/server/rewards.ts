import "server-only";

import { createClient } from "@/lib/supabase/server";
import { hasServiceRole, supabaseAdmin } from "@/lib/supabase/admin";
import { isNotMigrated } from "@/lib/avatar/avatar-ownership";
import { allColorsPrice, pieceRarity } from "@/lib/avatar/avatar-shop";
import type { LpcCatalog } from "@/lib/avatar/lpc-catalog";
import catalogJson from "@/public/avatar-assets/lpc/catalog.json";
import marketData from "@/lib/avatar/market-data.json";
import type { QuestionTipo } from "./bank";

/**
 * Recompensas del juego. Las da siempre el servidor, después de revisar la
 * respuesta: el navegador nunca dice cuánto gana. Si la base todavía no tiene
 * las funciones (migración sin aplicar) o no hay sesión, se juega igual, sin
 * PeakCoins.
 */

const catalog = catalogJson as unknown as LpcCatalog;
const prices = marketData.piecePrices as Record<string, number>;

export type Jefe = "cueva" | "templo";
export const JEFES: Record<Jefe, { offer: string; nombre: string }> = {
  cueva: { offer: "piece:neck_amulet_dangle", nombre: "Amuleto de hueso" },
  templo: { offer: "piece:hat_formal_crown", nombre: "Corona de El Dorado" },
};

export function isJefe(value: unknown): value is Jefe {
  return value === "cueva" || value === "templo";
}

export async function currentUserId(): Promise<string | null> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

export type HitReward = { monedas: number; saldo: number } | null;

/**
 * Registra una respuesta ya revisada (correcta o no) y devuelve las PeakCoins
 * que ganó. Solo el primer intento del día en cada carta puede pagar.
 */
export async function rewardAnswer(userId: string | null, cardId: string, tipo: QuestionTipo, correcta: boolean): Promise<HitReward | "error"> {
  if (!userId || !hasServiceRole) return null;
  const { data, error } = await supabaseAdmin.rpc("juego_registrar_respuesta", { p_user: userId, p_card: cardId, p_tipo: tipo, p_correcta: correcta });
  if (error) {
    if (isNotMigrated(error.code)) return null;
    console.error("[Juego] Hit reward failed.", { code: error.code });
    return "error";
  }
  const row = (Array.isArray(data) ? data[0] : data) as { monedas?: number; saldo?: number } | null;
  return row ? { monedas: Number(row.monedas ?? 0), saldo: Number(row.saldo ?? 0) } : null;
}

/**
 * Registra la pista antes de entregarla. Devuelve las dos opciones guardadas
 * (la primera pista del día en esa carta), null si la migración aún no está
 * aplicada, o "error" si la base falló: en ese caso la pista no se entrega.
 */
export async function markHint(userId: string, cardId: string, descartar: string[]): Promise<string[] | null | "error"> {
  if (!hasServiceRole) return null;
  const { data, error } = await supabaseAdmin.rpc("juego_marcar_pista", { p_user: userId, p_card: cardId, p_descartar: descartar });
  if (error) {
    if (isNotMigrated(error.code)) return null;
    console.error("[Juego] Hint mark failed.", { code: error.code });
    return "error";
  }
  return Array.isArray(data) && data.length === 2 && data.every((x) => typeof x === "string") ? (data as string[]) : "error";
}

/** La oferta del botín tiene que existir en el Mercado antes de entregarla. */
async function ensureOffer(offerId: string, active = true) {
  // Las ofertas de color se identifican como item~variant, pero el catálogo
  // y la tabla de precios guardan el artículo base sin el sufijo.
  const itemKey = offerId.replace(/^piece:/, "");
  const itemId = itemKey.split("~", 1)[0];
  const unit = prices[itemId];
  const item = catalog.items[itemId];
  if (unit === undefined || !item) throw new Error("Botín sin precio en el Mercado.");
  const { error } = await supabaseAdmin.from("avatar_shop_offers").upsert(
    { id: offerId, kind: "piece", name: item.n.slice(0, 120), price_coins: allColorsPrice(catalog, itemId, unit), rarity: pieceRarity(unit), items: [itemKey], sort_order: 1000, unlock_method: "coins", is_active: active },
    { onConflict: "id", ignoreDuplicates: true },
  );
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
}

/** Garantiza que una recompensa cosmética del pase exista como oferta antes de reclamarla. */
export async function ensurePvpPassOffer(offerId: string): Promise<void> {
  // Las piezas del pase existen como ofertas inactivas: el vínculo sirve para
  // el inventario, pero no deben aparecer como artículos comprables en la tienda.
  await ensureOffer(offerId, false);
}

export type BossReward =
  | { estado: "sin-sesion" | "no-disponible" }
  | { estado: "otorgado" | "ya-tenia" | "faltan"; offer: string; nombre: string; monedas: number; saldo: number; faltan: number };

export async function rewardBoss(userId: string | null, jefe: Jefe): Promise<BossReward> {
  if (!userId) return { estado: "sin-sesion" };
  if (!hasServiceRole) return { estado: "no-disponible" };
  try {
    await ensureOffer(JEFES[jefe].offer);
    const { data, error } = await supabaseAdmin.rpc("juego_reclamar_jefe", { p_user: userId, p_jefe: jefe });
    if (error) throw Object.assign(new Error(error.message), { code: error.code });
    const row = (Array.isArray(data) ? data[0] : data) as { otorgado: boolean; offer_id: string; monedas: number; saldo: number; faltan: number };
    const estado = row.otorgado ? "otorgado" : row.faltan > 0 ? "faltan" : "ya-tenia";
    return { estado, offer: row.offer_id, nombre: JEFES[jefe].nombre, monedas: Number(row.monedas), saldo: Number(row.saldo), faltan: Number(row.faltan) };
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (!isNotMigrated(code)) console.error("[Juego] Boss reward failed.", { code });
    return { estado: "no-disponible" };
  }
}
