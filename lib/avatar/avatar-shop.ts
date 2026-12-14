/**
 * Tienda de avatares: tipos de `public/avatar-assets/lpc/shop.json` (generado por
 * `node scripts/avatar/build-avatar-shop.mjs`) y reglas de propiedad.
 *
 * Los precios aquí son solo para mostrar: el cobro real usa los precios de la
 * tabla avatar_shop_offers dentro de la función purchase_avatar_offer.
 */
import { LPC_BASE_URL, type AvatarConfig } from "./lpc-catalog";

export type ShopRarity = "common" | "rare" | "epic" | "legendary";

export type ShopCharacter = {
  id: string;
  name: string;
  tagline: string;
  season?: string;
  /** Hecho a mano: aparece primero en la tienda. */
  featured?: boolean;
  /** Oficio o estilo: Guerreros, Magia, Aventureros… */
  family: string;
  /** Raza: Humanos, Orcos, No muertos… */
  race: string;
  price: number;
  fullPrice: number;
  rarity: ShopRarity;
  /** Piezas que desbloquea (sin contar las gratuitas). */
  items: string[];
  preview: AvatarConfig;
};

export type AvatarShop = {
  v: number;
  free: string[];
  starter: AvatarConfig;
  piecePrices: Record<string, number>;
  characters: ShopCharacter[];
};

export const RARITY_LABELS: Record<ShopRarity, string> = {
  common: "Común",
  rare: "Rara",
  epic: "Épica",
  legendary: "Legendaria",
};

export const pieceOfferId = (itemId: string) => `piece:${itemId}`;

export function pieceRarity(price: number): ShopRarity {
  return price < 100 ? "common" : price < 200 ? "rare" : price < 300 ? "epic" : "legendary";
}

/** Piezas que el estudiante puede usar: las gratuitas más las desbloqueadas. */
export function usableItems(shop: Pick<AvatarShop, "free">, ownedItems: Iterable<string>) {
  return new Set<string>([...shop.free, ...ownedItems]);
}

/** Piezas de una configuración que todavía no son del estudiante. */
export function lockedPieces(config: AvatarConfig, usable: Set<string>) {
  return Object.values(config.pieces).filter((piece) => !usable.has(piece.id)).map((piece) => piece.id);
}

/** Súbelo cada vez que se regenere shop.json para que el navegador no use una copia vieja. */
const SHOP_VERSION = "2026121402";

let shopPromise: Promise<AvatarShop> | null = null;

export function loadShop() {
  if (!shopPromise) {
    shopPromise = fetch(`${LPC_BASE_URL}/shop.json?v=${SHOP_VERSION}`, { cache: "force-cache" }).then((res) => {
      if (!res.ok) throw new Error("No se pudo cargar la tienda.");
      return res.json() as Promise<AvatarShop>;
    });
    shopPromise.catch(() => { shopPromise = null; });
  }
  return shopPromise;
}

export type OwnershipResponse = {
  coins: number;
  ownedOffers: string[];
  ownedItems: string[];
  /** false si la base de datos de la tienda aún no está aplicada. */
  shopReady: boolean;
};

export function formatCoins(value: number) {
  return Math.max(0, Math.floor(value)).toLocaleString("es-CO");
}
