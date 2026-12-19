#!/usr/bin/env node
/**
 * Genera el Mercado de avatares:
 *
 *   public/avatar-assets/lpc/shop.json          -> piezas gratis, kit inicial, precios y personajes destacados
 *   public/avatar-assets/lpc/market-index.json  -> nombre, estilo, raza, rareza y precio de los personajes generados
 *   lib/avatar/market-data.json                 -> lo que el servidor necesita para cobrar (gratis y precios)
 *   supabase/migrations/20261214140100_avatar_shop_seed.sql -> ofertas fijas (destacados y piezas en todos los colores)
 *
 * Los personajes generados y los colores sueltos no van en la base de datos: el
 * servidor los rehace con lib/avatar/market.mjs al momento de comprar.
 *
 * Uso: node scripts/avatar/build-avatar-shop.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BASE_BODY_TYPES,
  GENERATED_COUNT,
  bodyTypeItem,
  lineages,
  RARITIES,
  allColorsPrice,
  bundlePrice,
  buildPieces,
  characterRarity,
  colorOptions,
  generatedCharacter,
  pieceRarity,
  previewConfig,
} from "../../lib/avatar/market.mjs";
import { CHARACTERS, FREE_ITEMS, GROUP_PRICES, STARTER_AVATAR } from "./avatar-shop-data.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "public/avatar-assets/lpc/catalog.json"), "utf8"));
const { items } = catalog;
const errors = [];

const FEATURED_FAMILY = { "cacique-dorado": "El Dorado", "guerrero-jaguar": "El Dorado", "chamana-laguna": "El Dorado", "guardiana-niebla": "El Dorado", "serpiente-templo": "El Dorado", "explorador-ruinas": "El Dorado",
  caballero: "Guerreros", vikingo: "Guerreros", legionario: "Guerreros", samurai: "Guerreros", orco: "Guerreros", minotauro: "Guerreros",
  pirata: "Aventureros", arquera: "Aventureros", minero: "Oficios", archimago: "Magia", hechicera: "Magia", hada: "Fantasía", draconido: "Fantasía", visitante: "Fantasía",
  zombi: "Temporada", esqueleto: "Temporada", vampiro: "Temporada", licantropo: "Temporada", calabaza: "Temporada", "papa-noel": "Temporada" };
const FEATURED_RACE = { "serpiente-templo": "Reptilianos", orco: "Orcos", zombi: "No muertos", esqueleto: "No muertos", vampiro: "No muertos", licantropo: "Licántropos", minotauro: "Minotauros",
  draconido: "Dracónidos", visitante: "Alienígenas", calabaza: "Monstruos", hada: "Humanos" };

for (const id of FREE_ITEMS) if (!items[id]) errors.push(`Pieza gratuita inexistente: ${id}`);

// Precio de cada pieza (un color) según su tamaño visible: dentro de una sección,
// una pieza grande cuesta más que una pequeña y los complementos cuestan poco.
const metrics = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/avatar/piece-metrics.json"), "utf8"));
const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const medianArea = {};
for (const group of new Set(Object.values(items).map((it) => it.g))) {
  const areas = Object.entries(items)
    .filter(([id, it]) => it.g === group && !it.nd && metrics[id] > 0)
    .map(([id]) => metrics[id])
    .sort((a, b) => a - b);
  medianArea[group] = areas.length ? areas[Math.floor(areas.length / 2)] : 1;
}
const piecePrices = {};
for (const [id, item] of Object.entries(items)) {
  if (FREE_ITEMS.includes(id)) continue;
  const base = GROUP_PRICES[item.g];
  if (base === undefined) { errors.push(`Sin precio para la sección ${item.g} (${id})`); continue; }
  const ratio = (metrics[id] ?? medianArea[item.g]) / medianArea[item.g];
  piecePrices[id] = item.nd
    ? round5(clamp(base * 0.3 * Math.sqrt(ratio), 10, base * 0.45))
    : round5(base * clamp(ratio ** 0.7, 0.35, 1.5));
}
const data = { free: FREE_ITEMS, piecePrices };

// Personajes destacados (hechos a mano)
const featured = CHARACTERS.map((character, index) => {
  const built = buildPieces(catalog, character.bodyType, character.pieces);
  for (const error of built.errors) errors.push(`Personaje ${character.id}: ${error}`);
  const own = Object.values(built.pieces).map((p) => p.id).filter((id) => !FREE_ITEMS.includes(id));
  const { full, price } = bundlePrice(own, piecePrices);
  if (!BASE_BODY_TYPES.includes(character.bodyType)) own.push(bodyTypeItem(character.bodyType));
  return {
    id: `char:${character.id}`,
    name: character.name,
    tagline: character.tagline,
    ...(character.season ? { season: character.season } : {}),
    featured: true,
    family: FEATURED_FAMILY[character.id] ?? "Leyendas",
    race: FEATURED_RACE[character.id] ?? "Humanos",
    price: Math.max(300, price),
    fullPrice: full,
    rarity: characterRarity(Math.max(300, price)),
    items: own,
    preview: previewConfig(character, built.pieces, built.tags),
    order: index,
  };
});

// Kit inicial
const starter = buildPieces(catalog, STARTER_AVATAR.bodyType, Object.values(STARTER_AVATAR.pieces).map((p) => [p.id, p.colors]));
for (const error of starter.errors) errors.push(`Kit inicial: ${error}`);
for (const piece of Object.values(starter.pieces)) if (!FREE_ITEMS.includes(piece.id)) errors.push(`Kit inicial: ${piece.id} no es gratuito`);

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

// Personajes generados: solo el índice para listar y filtrar; el resto se rehace al vuelo.
const started = Date.now();
const families = [];
const races = [];
const index = { count: GENERATED_COUNT, families, races, rarities: RARITIES, n: [], f: [], r: [], y: [], p: [] };
const slot = (list, value) => { let i = list.indexOf(value); if (i < 0) { i = list.length; list.push(value); } return i; };
let missing = 0;
// Primera pasada: nombres repetidos reciben "II", "III"… para que ningún nombre se repita.
{
  const seen = new Map();
  const numerals = ["II", "III", "IV", "V", "VI"];
  data.renames = {};
  for (let i = 0; i < GENERATED_COUNT; i++) {
    const character = generatedCharacter(catalog, { ...data, renames: {} }, i);
    if (!character) continue;
    const count = seen.get(character.name) ?? 0;
    if (count > 0) data.renames[i] = numerals[count - 1];
    seen.set(character.name, count + 1);
  }
}
for (let i = 0; i < GENERATED_COUNT; i++) {
  const character = generatedCharacter(catalog, data, i);
  if (!character) { missing++; index.n.push(""); index.f.push(0); index.r.push(0); index.y.push(0); index.p.push(-1); continue; }
  index.n.push(character.name);
  index.f.push(slot(families, character.family));
  index.r.push(slot(races, character.race));
  index.y.push(RARITIES.indexOf(character.rarity));
  index.p.push(character.price);
}

// Rotación vigente (scripts/avatar/build-market-rotation.mjs): retirados con p = -2.
const rotationPath = path.join(ROOT, "lib/avatar/market-rotation.json");
const rotation = fs.existsSync(rotationPath) ? JSON.parse(fs.readFileSync(rotationPath, "utf8")) : null;
if (rotation) {
  const bytes = Buffer.from(rotation.retired, "base64");
  for (let i = 0; i < index.p.length; i++) if (index.p[i] >= 0 && (bytes[i >> 3] & (1 << (i & 7)))) index.p[i] = -2;
}
fs.writeFileSync(path.join(ROOT, "public/avatar-assets/lpc/market-index.json"), JSON.stringify(index));
fs.writeFileSync(path.join(ROOT, "public/avatar-assets/lpc/shop.json"), JSON.stringify({
  v: 2,
  free: FREE_ITEMS,
  starter: { v: 1, animation: "idle", ...STARTER_AVATAR, pieces: starter.pieces },
  piecePrices,
  characters: featured,
  lineages: lineages(catalog, data, { pieces: starter.pieces }),
  generatedCount: GENERATED_COUNT,
  // Piezas que se ven igual a otra: no se listan solas en el Mercado (scripts/avatar/duplicates.json).
  hidden: Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/avatar/duplicates.json"), "utf8")).pieces).filter((id) => piecePrices[id] !== undefined),
  // Exclusivas de los Pases de Batalla (no se venden con PeakCoins).
  ...(rotation ? { reserved: rotation.reserved } : {}),
}));
fs.writeFileSync(path.join(ROOT, "lib/avatar/market-data.json"), `${JSON.stringify(data)}\n`);
fs.rmSync(path.join(ROOT, "lib/avatar/free-items.json"), { force: true });

// Semilla SQL: destacados y piezas en todos sus colores.
const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
const arr = (list) => `array[${list.map(q).join(",")}]::text[]`;
const pieceRows = Object.entries(piecePrices).map(([id, unit], i) => {
  const price = allColorsPrice(catalog, id, unit);
  return `(${q(`piece:${id}`)}, 'piece', ${q(items[id].n)}, ${price}, ${q(pieceRarity(unit))}, 'coins', ${arr([id])}, ${1000 + i})`;
});
const rows = [
  ...featured.map((c) => `(${q(c.id)}, 'character', ${q(c.name)}, ${c.price}, ${q(c.rarity)}, 'coins', ${arr(c.items)}, ${c.order})`),
  ...pieceRows,
];
const fixedIds = [...featured.map((c) => c.id), ...Object.keys(piecePrices).map((id) => `piece:${id}`)];
const sql = `-- Generado por scripts/avatar/build-avatar-shop.mjs. No editar a mano.
-- Ofertas fijas del Mercado: ${featured.length} personajes destacados y ${pieceRows.length} piezas en todos sus colores.
-- Los ${GENERATED_COUNT} personajes generados y cada color suelto los registra el servidor al comprarlos.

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

-- Ofertas fijas que ya no existen se desactivan (quien las compró las conserva).
update public.avatar_shop_offers
set is_active = false
where unlock_method = 'coins'
  and id !~ '^(char:gen-|piece:[^~]+~)'
  and id <> all(${arr(fixedIds)});
`;
fs.writeFileSync(path.join(ROOT, "supabase/migrations/20261214140100_avatar_shop_seed.sql"), sql);

const hiddenSet = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/avatar/duplicates.json"), "utf8")).pieces));
const colorListings = Object.keys(piecePrices).filter((id) => !hiddenSet.has(id)).reduce((sum, id) => sum + Math.max(1, colorOptions(catalog, id).length), 0);
const counts = {};
for (const y of index.y) counts[RARITIES[y]] = (counts[RARITIES[y]] ?? 0) + 1;
console.log(`Gratis: ${FREE_ITEMS.length} piezas`);
console.log(`Piezas: ${Object.keys(piecePrices).length} (artículos por color: ${colorListings})`);
console.log(`Personajes: ${featured.length} destacados + ${GENERATED_COUNT - missing} generados (${missing} vacíos) en ${Date.now() - started} ms`);
console.log("Rarezas:", counts, "Estilos:", families.length, "Razas:", races.length);
