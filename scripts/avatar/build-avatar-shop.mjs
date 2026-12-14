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
import { ARCHETYPES, generateCharacters } from "./character-generator.mjs";
import { CHARACTERS, CHARACTER_DISCOUNT, FREE_ITEMS, GROUP_PRICES, STARTER_AVATAR } from "./avatar-shop-data.mjs";

const GENERATED_TARGET = 1000;
const TAGLINES = {
  caballero: ["Acero pulido y juramento firme", "Defiende la muralla hasta el amanecer", "Escudo al frente, siempre"],
  barbaro: ["Fuerza bruta y cero paciencia", "Viene de las tierras sin mapa"],
  vikingo: ["Remo, hacha y canciones de guerra", "Cruzó el mar helado para llegar aquí"],
  legionario: ["Formación cerrada, paso firme", "Disciplina de las legiones antiguas"],
  samurai: ["Calma antes del primer corte", "Honor en cada paso"],
  pirata: ["Mapa robado y sonrisa torcida", "Navega donde no hay ley", "Busca el tesoro que nadie encontró"],
  mosquetero: ["Uno para todos y espada para cada uno", "Duelos al amanecer"],
  mago: ["Conoce más hechizos que fórmulas", "Su bastón brilla cuando acierta", "Lee estrellas y apuntes por igual"],
  druida: ["Habla con los árboles del valle", "Guardián del bosque viejo"],
  nigromante: ["Estudia lo que otros temen", "Sus apuntes están escritos en sombra"],
  arquero: ["Nunca falla el primer disparo", "Ojo de halcón, pulso tranquilo"],
  cazador: ["Sigue huellas que nadie ve", "Paciencia de sobra"],
  explorador: ["Siempre hay otro mapa por llenar", "Mochila lista desde ayer"],
  asesino: ["Silencioso como una página en blanco", "Llega sin que lo escuches"],
  guardia: ["Nadie pasa sin contraseña", "Turno de noche en la puerta norte"],
  gladiador: ["La arena es su escenario", "Gana con el público de su lado"],
  minero: ["Encuentra oro donde otros ven piedra", "Pico al hombro y lámpara encendida"],
  granjero: ["Cosecha lo que siembra", "Madruga más que el gallo"],
  herrero: ["Forja cada pieza a mano", "Martillo y yunque, sin descanso"],
  lenador: ["Tala, carga y vuelve a empezar", "Huele a pino recién cortado"],
  noble: ["Modales impecables y bolsillos llenos", "Siempre bien vestido para la ocasión"],
  monarca: ["Gobierna con corona y calma", "Su palabra es ley en el reino"],
  bardo: ["Convierte cada derrota en canción", "Afina el laúd antes del duelo"],
  monje: ["Medita entre examen y examen", "Disciplina tranquila"],
  marinero: ["Huele a sal y a viaje largo", "Conoce cada nudo del barco"],
  estudiante: ["Rumbo al puntaje perfecto", "Simulacro hecho, café servido", "Apuntes al día y mochila lista"],
  nomada: ["Cruza dunas sin perder el rumbo", "Su casa es el camino"],
  hada: ["Deja polvo brillante por donde pasa", "Pequeña, rápida y traviesa"],
  angel: ["Alas blancas y voluntad de acero", "Vigila desde lo alto"],
  jinete: ["Vuela sobre las nubes del reino", "Domó al dragón más terco"],
  demonio: ["Cuernos, cola y cero miedo", "Viene del fuego de abajo"],
  espacial: ["Despega con el propulsor encendido", "Llegó de otra galaxia a estudiar"],
  espantapajaros: ["Asusta cuervos y también rivales", "Paja por dentro, valor por fuera"],
  navidad: ["Reparte regalos en diciembre", "Taller abierto toda la temporada"],
};
let taglineCounter = 0;
function taglineFor(def) {
  const list = TAGLINES[def.archetype] ?? ["Listo para la aventura"];
  return list[taglineCounter++ % list.length];
}
const FEATURED_FAMILY = { caballero: "Guerreros", vikingo: "Guerreros", legionario: "Guerreros", samurai: "Guerreros", orco: "Guerreros", minotauro: "Guerreros",
  pirata: "Aventureros", arquera: "Aventureros", minero: "Oficios", archimago: "Magia", hechicera: "Magia", hada: "Fantasía", draconido: "Fantasía", visitante: "Fantasía",
  zombi: "Temporada", esqueleto: "Temporada", vampiro: "Temporada", licantropo: "Temporada", calabaza: "Temporada", "papa-noel": "Temporada" };
const FEATURED_RACE = { orco: "Orcos", zombi: "No muertos", esqueleto: "No muertos", vampiro: "No muertos", licantropo: "Licántropos", minotauro: "Minotauros",
  draconido: "Dracónidos", visitante: "Alienígenas", calabaza: "Monstruos", hada: "Humanos" };
void ARCHETYPES;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "public/avatar-assets/lpc/catalog.json"), "utf8"));
const { items, paletteSets } = catalog;
const errors = [];
const globalErrors = errors;

const round10 = (n) => Math.round(n / 10) * 10;
const pieceRarity = (price) => (price < 100 ? "common" : price < 200 ? "rare" : price < 300 ? "epic" : "legendary");
const characterRarity = (price) => (price < 700 ? "rare" : price < 1100 ? "epic" : "legendary");

for (const id of FREE_ITEMS) if (!items[id]) errors.push(`Pieza gratuita inexistente: ${id}`);

// Precio de cada pieza suelta según su tamaño visible (scripts/avatar/piece-metrics.json):
// dentro de una sección, una pieza grande cuesta más que una pequeña, y los
// complementos (ribetes, mangas, cuellos...) cuestan poco.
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

function validColor(item, key, palette, context) {
  const channel = item.ch?.find((ch) => ch.k === key && !ch.g);
  if (!channel) { errors.push(`${context}: ${key} no es un canal de color propio`); return false; }
  if (!paletteSets[channel.o].includes(palette)) { errors.push(`${context}: la paleta ${palette} no aplica a ${key}`); return false; }
  return true;
}

function buildPieces(bodyType, entries, context, errors = globalErrors) {
  const pieces = {};
  const tags = new Set();
  for (const [id, colors, variantWord, exactVariant] of entries) {
    const item = items[id];
    if (!item) { errors.push(`${context}: no existe ${id}`); continue; }
    if (!item.b.includes(bodyType)) errors.push(`${context}: ${id} no tiene versión ${bodyType}`);
    if (pieces[item.t]) errors.push(`${context}: ${id} choca con ${pieces[item.t].id} en la ranura ${item.t}`);
    const piece = { id };
    if (item.v) {
      const match = exactVariant ? item.v.find((v) => v.id === exactVariant) : variantWord ? item.v.find((v) => v.id.split(/[ _]/).includes(variantWord)) : null;
      if ((variantWord || exactVariant) && !match) errors.push(`${context}: ${id} no tiene variante "${variantWord}" (${item.v.slice(0, 8).map((v) => v.id).join(", ")}…)`);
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
    const base = items[piece.id]?.nd;
    if (base && !pieces[base]) errors.push(`${context}: ${piece.id} va sobre ${base} y no lo lleva`);
  }
  return { pieces, tags };
}

// Personajes: 20 hechos a mano (destacados) y el resto generados por arquetipo y raza.
const takenNames = new Set(CHARACTERS.map((c) => c.name));
const takenKeys = new Set();
const generated = generateCharacters({
  catalog,
  target: GENERATED_TARGET,
  takenNames,
  takenKeys,
  isValid: (def) => {
    const errs = [];
    const { pieces } = buildPieces(def.bodyType, def.pieces, def.name ?? "gen", errs);
    const paid = Object.values(pieces).filter((piece) => !FREE_ITEMS.includes(piece.id)).length;
    return errs.length === 0 && paid >= 3;
  },
});
const allDefs = [
  ...CHARACTERS.map((c) => ({ ...c, featured: true })),
  ...generated.map((g) => ({ ...g, tagline: taglineFor(g) })),
];

const characters = allDefs.map((character, index) => {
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
    ...(character.featured ? { featured: true } : {}),
    family: character.family ?? FEATURED_FAMILY[character.id] ?? "Leyendas",
    race: character.raceLabel ?? FEATURED_RACE[character.id] ?? "Humanos",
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
// El servidor solo necesita saber qué piezas son gratis; así no carga los 1.000 personajes.
fs.writeFileSync(path.join(ROOT, "lib/avatar/free-items.json"), `${JSON.stringify({ free: FREE_ITEMS }, null, 2)}\n`);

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
console.log(`Personajes: ${characters.length} (${CHARACTERS.length} destacados, ${generated.length} generados)`);
for (const c of characters.slice(0, 40)) console.log(`  ${c.name}: ${c.price} PeakCoins (${c.items.length} piezas, valen ${c.fullPrice} sueltas)`);
const byFamily = {}; const byRace = {};
for (const c of characters) { byFamily[c.family] = (byFamily[c.family] ?? 0) + 1; byRace[c.race] = (byRace[c.race] ?? 0) + 1; }
console.log(byFamily, byRace);
