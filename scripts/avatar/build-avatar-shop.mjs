#!/usr/bin/env node
/**
 * Genera la tienda de avatares a partir de scripts/avatar/avatar-shop-data.mjs:
 *
 *   public/avatar-assets/lpc/shop.json                       -> datos para la interfaz y la API
 *   supabase/migrations/20261214140100_avatar_shop_seed.sql  -> precios en la base de datos
 *
 * Falla si un personaje usa una pieza inexistente, una complexión que la pieza
 * no tiene, dos piezas en la misma ranura, un color fuera de su paleta o una
 * pieza que requiere otra que no viene en el paquete.
 *
 * Uso: node scripts/avatar/build-avatar-shop.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CHARACTERS, CHARACTER_DISCOUNT, FREE_ITEMS, GROUP_PRICES, STARTER_AVATAR } from "./avatar-shop-data.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "public/avatar-assets/lpc/catalog.json"), "utf8"));
const { items, paletteSets } = catalog;
const errors = [];

const round10 = (n) => Math.round(n / 10) * 10;
const pieceRarity = (price) => (price < 100 ? "common" : price < 200 ? "rare" : price < 300 ? "epic" : "legendary");
const characterRarity = (price) => (price < 700 ? "rare" : price < 1100 ? "epic" : "legendary");

for (const id of FREE_ITEMS) if (!items[id]) errors.push(`Pieza gratuita inexistente: ${id}`);

// Precio de cada pieza suelta
const piecePrices = {};
for (const [id, item] of Object.entries(items)) {
  if (FREE_ITEMS.includes(id)) continue;
  const price = GROUP_PRICES[item.g];
  if (price === undefined) errors.push(`Sin precio para la sección ${item.g} (${id})`);
  else piecePrices[id] = price;
}

function validColor(item, key, palette, context) {
  const channel = item.ch?.find((ch) => ch.k === key && !ch.g);
  if (!channel) { errors.push(`${context}: ${key} no es un canal de color propio`); return false; }
  if (!paletteSets[channel.o].includes(palette)) { errors.push(`${context}: la paleta ${palette} no aplica a ${key}`); return false; }
  return true;
}

function buildPieces(bodyType, entries, context) {
  const pieces = {};
  const tags = new Set();
  for (const [id, colors, variantWord] of entries) {
    const item = items[id];
    if (!item) { errors.push(`${context}: no existe ${id}`); continue; }
    if (!item.b.includes(bodyType)) errors.push(`${context}: ${id} no tiene versión ${bodyType}`);
    if (pieces[item.t]) errors.push(`${context}: ${id} choca con ${pieces[item.t].id} en la ranura ${item.t}`);
    const piece = { id };
    if (item.v) {
      const match = variantWord ? item.v.find((v) => v.id.split(/[ _]/).includes(variantWord)) : null;
      if (variantWord && !match) errors.push(`${context}: ${id} no tiene variante "${variantWord}" (${item.v.slice(0, 8).map((v) => v.id).join(", ")}…)`);
      piece.variant = (match ?? item.v[0]).id;
    }
    if (colors) {
      for (const [key, palette] of Object.entries(colors)) if (validColor(item, key, palette, `${context} ${id}`)) {
        piece.colors = { ...(piece.colors ?? {}), [key]: palette };
      }
    }
    pieces[item.t] = piece;
    for (const tag of item.tg ?? []) tags.add(tag);
  }
  for (const piece of Object.values(pieces)) {
    for (const tag of items[piece.id]?.rq ?? []) if (!tags.has(tag)) errors.push(`${context}: ${piece.id} requiere "${tag}"`);
  }
  return { pieces, tags };
}

// Personajes
const characters = CHARACTERS.map((character, index) => {
  const context = `Personaje ${character.id}`;
  const { pieces, tags } = buildPieces(character.bodyType, character.pieces, context);
  const own = Object.values(pieces).map((p) => p.id);
  // Base visible del personaje en la vista previa (no forma parte de lo que se vende).
  const preview = {
    v: 1,
    bodyType: character.bodyType,
    skin: character.skin ?? "body.ulpc.light",
    eyes: character.eyes ?? "eye.ulpc.brown",
    animation: "idle",
    pieces: {
      shadow: { id: "shadow" },
      ...(pieces.body ? {} : { body: { id: "body" } }),
      ...(tags.has("human") && !pieces.expression ? { expression: { id: "face_neutral" } } : {}),
      ...pieces,
    },
  };
  const items_ = own.filter((id) => !FREE_ITEMS.includes(id));
  const full = items_.reduce((sum, id) => sum + (piecePrices[id] ?? 0), 0);
  const price = Math.max(300, round10(full * CHARACTER_DISCOUNT));
  return {
    id: `char:${character.id}`,
    name: character.name,
    tagline: character.tagline,
    ...(character.season ? { season: character.season } : {}),
    price,
    fullPrice: full,
    rarity: characterRarity(price),
    items: items_,
    preview,
    order: index,
  };
});

// Kit inicial
const starter = buildPieces(STARTER_AVATAR.bodyType, Object.values(STARTER_AVATAR.pieces).map((p) => [p.id, p.colors]), "Kit inicial");
for (const piece of Object.values(starter.pieces)) if (!FREE_ITEMS.includes(piece.id)) errors.push(`Kit inicial: ${piece.id} no es gratuito`);

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

const shop = {
  v: 1,
  free: FREE_ITEMS,
  starter: { v: 1, animation: "idle", ...STARTER_AVATAR, pieces: starter.pieces },
  piecePrices,
  characters,
};
fs.writeFileSync(path.join(ROOT, "public/avatar-assets/lpc/shop.json"), JSON.stringify(shop));

// Semilla SQL
const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
const arr = (list) => `array[${list.map(q).join(",")}]::text[]`;
const rows = [
  ...characters.map((c) => `(${q(c.id)}, 'character', ${q(c.name)}, ${c.price}, ${q(c.rarity)}, 'coins', ${arr(c.items)}, ${c.order})`),
  ...Object.entries(piecePrices).map(([id, price], i) =>
    `(${q(`piece:${id}`)}, 'piece', ${q(items[id].n)}, ${price}, ${q(pieceRarity(price))}, 'coins', ${arr([id])}, ${1000 + i})`),
];
const sql = `-- Generado por scripts/avatar/build-avatar-shop.mjs. No editar a mano.
-- Precios de la tienda de avatares (PeakCoins). ${characters.length} personajes y ${Object.keys(piecePrices).length} piezas.

insert into public.avatar_shop_offers (id, kind, name, price_coins, rarity, unlock_method, items, sort_order)
values
${rows.join(",\n")}
on conflict (id) do update set
  kind = excluded.kind,
  name = excluded.name,
  price_coins = excluded.price_coins,
  rarity = excluded.rarity,
  items = excluded.items,
  sort_order = excluded.sort_order,
  is_active = true;

-- Ofertas que ya no existen en el catálogo se desactivan (quien las compró las conserva).
update public.avatar_shop_offers
set is_active = false
where unlock_method = 'coins'
  and id <> all(${arr([...characters.map((c) => c.id), ...Object.keys(piecePrices).map((id) => `piece:${id}`)])});
`;
fs.writeFileSync(path.join(ROOT, "supabase/migrations/20261214140100_avatar_shop_seed.sql"), sql);

console.log(`Gratis: ${FREE_ITEMS.length} piezas`);
console.log(`Piezas a la venta: ${Object.keys(piecePrices).length}`);
for (const c of characters) console.log(`  ${c.name}: ${c.price} PeakCoins (${c.items.length} piezas, valen ${c.fullPrice} sueltas)`);
