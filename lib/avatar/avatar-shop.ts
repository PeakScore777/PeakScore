/**
 * Tienda de avatares: tipos de `public/avatar-assets/lpc/shop.json` (generado por
 * `node scripts/avatar/build-avatar-shop.mjs`) y reglas de propiedad.
 *
 * Los precios aquí son solo para mostrar: el cobro real usa los precios de la
 * tabla avatar_shop_offers dentro de la función purchase_avatar_offer.
 */
import { LPC_BASE_URL, type AvatarConfig, type LpcCatalog } from "./lpc-catalog";
import * as market from "./market.mjs";

export type ShopRarity = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";
export const RARITIES: ShopRarity[] = ["common", "uncommon", "rare", "epic", "legendary", "mythic"];

export type ShopCharacter = {
  id: string;
  name: string;
  tagline: string;
  season?: string;
  /** Raza o complexión (categoría Linajes). */
  lineage?: boolean;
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
  /** Solo los destacados; los generados se arman con market.generatedCharacter. */
  characters: ShopCharacter[];
  /** Razas y complexiones (categoría Linajes del Mercado). */
  lineages: ShopCharacter[];
  generatedCount: number;
  /** Piezas repetidas visualmente: no se listan solas. */
  hidden?: string[];
  /** Exclusivas de los Pases de Batalla: no se venden con PeakCoins (quien ya las tiene las conserva). */
  reserved?: string[];
};

export const RARITY_LABELS = market.RARITY_LABELS as Record<ShopRarity, string>;

export const pieceOfferId = (itemId: string) => `piece:${itemId}`;

export const colorOfferId = (itemId: string, key: string) => `piece:${itemId}~${key}`;

export function pieceRarity(price: number): ShopRarity {
  return market.pieceRarity(price) as ShopRarity;
}

export type ColorOption = { key: string; label: string; variant?: string; palette?: string; channel?: string };

/** Colores que se venden por separado de una pieza. */
export function colorOptions(catalog: LpcCatalog, itemId: string): ColorOption[] {
  return market.colorOptions(catalog, itemId) as ColorOption[];
}

/** Precio de la pieza en todos sus colores. */
export function allColorsPrice(catalog: LpcCatalog, itemId: string, unitPrice: number): number {
  return market.allColorsPrice(catalog, itemId, unitPrice) as number;
}

/** Personaje generado número `index` (o null). */
export function generatedCharacter(catalog: LpcCatalog, shop: Pick<AvatarShop, "free" | "piecePrices">, index: number): ShopCharacter | null {
  return market.generatedCharacter(catalog, shop, index) as ShopCharacter | null;
}

export type BundleDiscount = { price: number; listPrice: number; ownedCount: number; ownedAll: boolean };

/** Rebaja de un personaje por las piezas que el estudiante ya tiene. */
export function bundleDiscount(character: ShopCharacter, shop: Pick<AvatarShop, "piecePrices">, usable: Set<string>): BundleDiscount {
  const itemPrices = character.items.map((id) => shop.piecePrices[id.split("~")[0]] ?? 0);
  return market.bundleDiscount(character.items, itemPrices, usable) as BundleDiscount;
}

export const bodyTypeItem = (bodyType: string) => market.bodyTypeItem(bodyType) as string;
export const bodyTypeUsable = (bodyType: string, usable: Set<string>) => market.bodyTypeUsable(bodyType, usable) as boolean;

export const generatedIndexOf = (offerId: string) => market.generatedIndexOf(offerId) as number | null;

/** Piezas que el estudiante puede usar: las gratuitas más las desbloqueadas. */
export function usableItems(shop: Pick<AvatarShop, "free">, ownedItems: Iterable<string>) {
  return new Set<string>([...shop.free, ...ownedItems]);
}

/** Piezas (o colores) de una configuración que todavía no son del estudiante. */
export function lockedPieces(config: AvatarConfig, usable: Set<string>, catalog: LpcCatalog) {
  return Object.values(config.pieces).filter((piece) => !market.pieceIsUsable(catalog, piece, usable)).map((piece) => piece.id);
}

/** Índice compacto de los personajes generados (public/avatar-assets/lpc/market-index.json). */
export type MarketIndex = {
  count: number;
  families: string[];
  races: string[];
  rarities: ShopRarity[];
  n: string[];
  f: number[];
  r: number[];
  y: number[];
  p: number[];
};

let indexPromise: Promise<MarketIndex> | null = null;

export function loadMarketIndex() {
  if (!indexPromise) {
    indexPromise = fetch(`${LPC_BASE_URL}/market-index.json?v=${SHOP_VERSION}`, { cache: "force-cache" }).then((res) => {
      if (!res.ok) throw new Error("No se pudo cargar el mercado.");
      return res.json() as Promise<MarketIndex>;
    });
    indexPromise.catch(() => { indexPromise = null; });
  }
  return indexPromise;
}

/** Súbelo cada vez que se regenere shop.json para que el navegador no use una copia vieja. */
const SHOP_VERSION = "2026121411";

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
  /** Solo el fundador inmutable puede comprar sin límite de PeakCoins. */
  infiniteCoins: boolean;
  /** false si la base de datos de la tienda aún no está aplicada. */
  shopReady: boolean;
};

export function formatCoins(value: number) {
  return Math.max(0, Math.floor(value)).toLocaleString("es-CO");
}
