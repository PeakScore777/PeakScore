/**
 * Rotación del Mercado y accesorios exclusivos de los Pases.
 *
 * - Bitset de personajes generados retirados (guardados para eventos y
 *   pases; no se borran: el número N sigue dando el mismo personaje).
 * - Piezas reservadas: salen del Mercado y solo llegan por los Pases.
 * - Plan de temporadas: accesorios que nunca se repiten entre pases y
 *   alternativas de la misma categoría/rareza para quien ya los tenga.
 *
 * El mismo código lo usan el generador (scripts/avatar/build-market-rotation.mjs),
 * la ruta de compra (servidor) y las pruebas.
 */

/** Bitset base64 → función idx → retirado. Bit i = byte i>>3, bit i&7 (igual que get_bit de Postgres). */
export function decodeBitset(base64, count) {
  const bytes = typeof Buffer !== "undefined" ? Buffer.from(base64, "base64") : Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return (index) => Number.isInteger(index) && index >= 0 && index < count && (bytes[index >> 3] & (1 << (index & 7))) !== 0;
}

export function encodeBitset(indices, count) {
  const bytes = new Uint8Array(Math.ceil(count / 8));
  for (const i of indices) bytes[i >> 3] |= 1 << (i & 7);
  return Buffer.from(bytes).toString("base64");
}

/** Pieza base de un id de oferta o de ítem ("piece:wings_pixie~sky" o "wings_pixie~sky" → "wings_pixie"). */
export function baseItemOf(id) {
  return String(id).replace(/^piece:/, "").split("~")[0];
}

/** ¿Algún ítem de la lista es una pieza reservada para los pases? */
export function touchesReserved(items, reserved) {
  return items.some((id) => reserved.has(baseItemOf(id)));
}

/** ¿Ya posee el ítem? (la pieza en todos sus colores o ese color exacto). */
export function ownsItem(itemId, ownedItems) {
  const base = baseItemOf(itemId);
  return ownedItems.has(itemId) || ownedItems.has(base);
}

/**
 * Elige los accesorios de una temporada nueva.
 * pool: [{ offerId, item, category, rarity }]; history: Set de offerIds ya ofrecidos.
 * Reparte por categoría (ronda) y nunca repite nada del historial.
 */
export function planSeason(pool, history, count, { rarities } = {}) {
  const fresh = pool.filter((o) => !history.has(o.offerId) && (!rarities || rarities.includes(o.rarity)));
  const byCategory = new Map();
  for (const o of fresh) {
    if (!byCategory.has(o.category)) byCategory.set(o.category, []);
    byCategory.get(o.category).push(o);
  }
  // Una sola oferta por pieza base en la misma temporada (no tres colores de las mismas alas).
  const usedItems = new Set();
  const picked = [];
  const queues = [...byCategory.values()];
  let progress = true;
  while (picked.length < count && progress) {
    progress = false;
    for (const q of queues) {
      while (q.length && usedItems.has(q[0].item)) q.shift();
      const next = q.shift();
      if (!next) continue;
      picked.push(next);
      usedItems.add(next.item);
      progress = true;
      if (picked.length >= count) break;
    }
  }
  return picked;
}

/**
 * Alternativas personalizadas para una casilla: misma categoría y rareza
 * primero, luego misma rareza, luego misma categoría. Nunca del historial de
 * otras temporadas ni repetidas dentro de la temporada.
 */
export function alternativesFor(offer, pool, taken, max = 3) {
  const ok = (o) => o.offerId !== offer.offerId && o.item !== offer.item && !taken.has(o.offerId);
  const tiers = [
    pool.filter((o) => ok(o) && o.category === offer.category && o.rarity === offer.rarity),
    pool.filter((o) => ok(o) && o.rarity === offer.rarity && o.category !== offer.category),
    pool.filter((o) => ok(o) && o.category === offer.category && o.rarity !== offer.rarity),
  ];
  const out = [];
  const items = new Set();
  for (const tier of tiers) {
    for (const o of tier) {
      if (out.length >= max) return out;
      if (items.has(o.item)) continue;
      out.push(o);
      items.add(o.item);
    }
  }
  return out;
}

/**
 * Lo que de verdad recibe un jugador en una casilla: el premio si no lo
 * tiene; si ya lo tiene, la primera alternativa que no tenga; si tiene todas,
 * null (el servidor compensa con PeakCoins). Espejo de
 * private.battle_pass_effective_offer.
 */
export function effectiveReward(primary, alternatives, ownedOffers, ownedItems) {
  const owns = (o) => ownedOffers.has(o.offerId) || o.items.every((it) => ownsItem(it, ownedItems));
  if (!owns(primary)) return primary;
  return alternatives.find((o) => !owns(o)) ?? null;
}
