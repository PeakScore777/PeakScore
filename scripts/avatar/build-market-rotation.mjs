#!/usr/bin/env node
/**
 * Rotación del Mercado y reserva de accesorios para los Pases de Batalla.
 *
 * Qué hace (sin borrar nada):
 * 1. Recorre los 150 000 personajes generados (el número N siempre da el mismo).
 * 2. Elige accesorios llamativos para reservarlos a los Pases: dejan de
 *    venderse en el Mercado, en todos sus colores. Nunca reserva piezas de los
 *    personajes destacados, linajes, kit inicial ni gratis (dependencias del
 *    Mercado), ni míticas (esas se quedan en el Mercado), ni más del 45 % de
 *    una ranura (el Mercado sigue teniendo de todo).
 * 3. Retira (archiva) ~50 000 personajes: primero los que llevan accesorios
 *    reservados (si no, el Mercado los vendería en el paquete); luego, para
 *    completar, copias exactas y los más repetidos de los grupos más llenos
 *    (estilo + raza + rareza), para que el Mercado quede variado.
 * 4. Registra el historial del Pase Estelar 1 y prepara alternativas por
 *    casilla (misma categoría/rareza) para quien ya tenga el premio.
 *
 * Escribe:
 *   lib/avatar/market-rotation.json        bitset de retirados + piezas reservadas (servidor)
 *   lib/avatar/battle-pass-pool.json       reserva de accesorios, historial y alternativas
 *   public/avatar-assets/lpc/market-index.json  p[i] = -2 para los retirados (el Mercado los oculta)
 *   public/avatar-assets/lpc/shop.json     reserved: piezas que ya no se venden
 *   supabase/migrations/20261218090000_pase_exclusivos_rotacion_datos.sql
 *
 * Uso: node scripts/avatar/build-market-rotation.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GENERATED_COUNT, colorOptions, generatedCharacter, pieceRarity } from "../../lib/avatar/market.mjs";
import { alternativesFor, baseItemOf, encodeBitset, planSeason } from "../../lib/avatar/battle-pass-pool.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const catalog = read("public/avatar-assets/lpc/catalog.json");
const shop = read("public/avatar-assets/lpc/shop.json");
const marketData = read("lib/avatar/market-data.json");
const pass = read("lib/avatar/battle-pass.json");
const duplicates = read("scripts/avatar/duplicates.json").pieces;

const TARGET_RETIRED = 50_000;
/** Como mucho esta parte de los retiros sale de los accesorios reservados; el resto, de copias y grupos llenos. */
const RESERVE_BUDGET = 44_000;
const SLOT_CAP = 0.45;
/** Ninguna rareza ni estilo pierde más de esta parte de sus personajes (el Mercado no se vacía de lo bueno). */
const BUCKET_CAP = 0.4;

const CATEGORY = {
  wings: "alas", wings_edge: "alas", wings_dots: "alas",
  tail: "colas",
  horns: "cuernos", furry_ears: "cuernos", fins: "cuernos", ears: "cuernos",
  hat: "sombreros", visor: "sombreros", accessory: "sombreros", bandana: "sombreros", headcover: "sombreros",
  charm: "joyas", necklace: "joyas", earrings: "joyas", neck: "joyas",
  cape: "capas", shoulders: "capas", bauldron: "capas",
  backpack: "mochilas", quiver: "mochilas",
  facial_eyes: "rostro", facial_mask: "rostro", facial_left: "rostro", facial_right: "rostro",
  wrists: "brazos", bracers: "brazos", gloves: "brazos", arms: "brazos",
  weapon: "armas",
  shield: "escudos",
};
/** Cuánto quiere la gente cada categoría (se reservan primero las más deseadas). */
const DESIRE = { alas: 1.8, colas: 1.5, cuernos: 1.4, capas: 1.3, sombreros: 1.2, armas: 1.2, joyas: 1.05, mochilas: 1, rostro: 1, escudos: 0.9, brazos: 0.8 };

// ---------------------------------------------------------------- Dependencias
const deps = new Set([...shop.free, ...Object.values(shop.starter.pieces).map((p) => p.id)]);
for (const c of [...shop.characters, ...(shop.lineages ?? [])]) for (const it of c.items) deps.add(baseItemOf(it));
// Gemelas visuales: reservar una exige reservar su gemela (si no, "está en la tienda").
const twins = new Map();
for (const [a, b] of Object.entries(duplicates)) {
  for (const [x, y] of [[a, b], [b, a]]) {
    if (!twins.has(x)) twins.set(x, new Set());
    twins.get(x).add(y);
  }
}
const groupOf = (id) => [id, ...(twins.get(id) ?? [])];

// ---------------------------------------------------------------- Personajes
const started = Date.now();
const chars = new Array(GENERATED_COUNT);
const holders = new Map(); // pieza → índices de personajes que la llevan
for (let i = 0; i < GENERATED_COUNT; i++) {
  const c = generatedCharacter(catalog, marketData, i);
  if (!c) { chars[i] = null; continue; }
  const items = c.items.map(baseItemOf);
  chars[i] = { items, family: c.family, race: c.race, rarity: c.rarity, price: c.price };
  for (const it of items) {
    if (!holders.has(it)) holders.set(it, []);
    holders.get(it).push(i);
  }
}
const initialActive = chars.filter(Boolean).length;

// ---------------------------------------------------------------- Candidatas a reserva
const slotTotals = new Map();
for (const id of Object.keys(marketData.piecePrices)) {
  const t = catalog.items[id]?.t;
  if (t) slotTotals.set(t, (slotTotals.get(t) ?? 0) + 1);
}
const candidates = [];
for (const [id, unit] of Object.entries(marketData.piecePrices)) {
  const item = catalog.items[id];
  const category = item && CATEGORY[item.t];
  if (!category || item.nd) continue;
  if (pieceRarity(unit) === "mythic" || unit < 40) continue;
  // Herramientas de trabajo no son un premio que la gente persiga, y prendas
  // religiosas o culturales no se vuelven exclusivas de pago.
  if (/^tool_/.test(id) || /hijab|turban|kippah|kufi/.test(id)) continue;
  const group = groupOf(id).filter((g) => marketData.piecePrices[g] !== undefined);
  if (group.some((g) => deps.has(g))) continue;
  const cost = new Set(group.flatMap((g) => holders.get(g) ?? [])).size;
  candidates.push({ id, group, category, slot: item.t, unit, cost, score: (unit * DESIRE[category]) / Math.sqrt(1 + cost) });
}
candidates.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));

const reserved = new Set();
const retired = new Set();
const bucketTotals = new Map();
const bucketRetired = new Map();
const bucketsOf = (i) => [`r:${chars[i].rarity}`, `f:${chars[i].family}`];
for (let i = 0; i < GENERATED_COUNT; i++) if (chars[i]) for (const b of bucketsOf(i)) bucketTotals.set(b, (bucketTotals.get(b) ?? 0) + 1);
const fitsBuckets = (indices) => {
  const extra = new Map();
  for (const i of indices) for (const b of bucketsOf(i)) extra.set(b, (extra.get(b) ?? 0) + 1);
  for (const [b, n] of extra) if ((bucketRetired.get(b) ?? 0) + n > bucketTotals.get(b) * BUCKET_CAP) return false;
  return true;
};
const retire = (i) => {
  retired.add(i);
  for (const b of bucketsOf(i)) bucketRetired.set(b, (bucketRetired.get(b) ?? 0) + 1);
};
const reasons = { accesorio_reservado: 0, copia_exacta: 0, grupo_saturado: 0 };
const slotReserved = new Map();
for (const c of candidates) {
  if (c.group.some((g) => reserved.has(g))) continue;
  const cap = Math.max(0, Math.min(Math.floor((slotTotals.get(c.slot) ?? 0) * SLOT_CAP), (slotTotals.get(c.slot) ?? 0) - 2));
  if ((slotReserved.get(c.slot) ?? 0) + c.group.length > cap) continue;
  const newly = new Set();
  for (const g of c.group) for (const i of holders.get(g) ?? []) if (!retired.has(i)) newly.add(i);
  if (retired.size + newly.size > RESERVE_BUDGET || !fitsBuckets(newly)) continue;
  for (const g of c.group) reserved.add(g);
  slotReserved.set(c.slot, (slotReserved.get(c.slot) ?? 0) + c.group.length);
  for (const i of newly) retire(i);
}
reasons.accesorio_reservado = retired.size;

// ---------------------------------------------------------------- Completar con copias y grupos llenos
const bySignature = new Map();
for (let i = 0; i < GENERATED_COUNT; i++) {
  const c = chars[i];
  if (!c || retired.has(i)) continue;
  const sig = [...c.items].sort().join(",");
  if (bySignature.has(sig)) {
    if (retired.size < TARGET_RETIRED && fitsBuckets([i])) { retire(i); reasons.copia_exacta++; }
  } else bySignature.set(sig, i);
}
if (retired.size < TARGET_RETIRED) {
  const groups = new Map();
  for (let i = 0; i < GENERATED_COUNT; i++) {
    const c = chars[i];
    if (!c || retired.has(i)) continue;
    const key = `${c.family}|${c.race}|${c.rarity}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(i);
  }
  // Dentro de cada grupo, primero los de menos piezas (menos vistosos) y luego por número.
  for (const list of groups.values()) list.sort((a, b) => chars[a].items.length - chars[b].items.length || a - b);
  // Siempre del grupo más lleno: así ningún estilo/raza/rareza desaparece y los muy repetidos bajan.
  const heap = [...groups.entries()].map(([key, list]) => ({ key, list, at: 0 }));
  while (retired.size < TARGET_RETIRED) {
    heap.sort((a, b) => (b.list.length - b.at) - (a.list.length - a.at));
    const top = heap.find((h) => h.list.length - h.at > 1 && fitsBuckets([h.list[h.at]]));
    if (!top) break;
    retire(top.list[top.at++]);
    reasons.grupo_saturado++;
  }
}

// ---------------------------------------------------------------- Reserva de accesorios para los pases
const pool = [];
for (const id of [...reserved].sort()) {
  const item = catalog.items[id];
  const unit = marketData.piecePrices[id];
  const rarity = pieceRarity(unit);
  const options = colorOptions(catalog, id);
  const list = options.length ? options : [null];
  for (const o of list) {
    pool.push({
      offerId: o ? `piece:${id}~${o.key}` : `piece:${id}`,
      item: id,
      items: [o ? `${id}~${o.key}` : id],
      name: (o ? `${item.n} ${o.label.toLocaleLowerCase("es")}` : item.n).slice(0, 120),
      category: CATEGORY[item.t],
      rarity,
      unit,
      piece: { id, ...(o?.variant ? { variant: o.variant } : o?.palette ? { colors: { [o.channel]: o.palette } } : item.v ? { variant: item.v[0].id } : {}) },
    });
  }
}
// Orden estable pero mezclado (para que cada temporada no saque todos los colores seguidos de lo mismo).
const hash = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h; };
pool.sort((a, b) => hash(a.offerId) - hash(b.offerId));

// Historial: lo que ya dio el Pase Estelar 1 (piezas y personajes).
const SEASON = pass.season.id;
const seasonOffers = [];
for (const l of pass.levels) for (const track of ["free", "premium"]) {
  const r = l[track];
  if (r.kind === "offer") seasonOffers.push({ level: l.level, track, offerId: r.offerId, item: r.piece?.id ?? null, rarity: r.rarity });
}
const history = new Set(seasonOffers.map((o) => o.offerId));
// Las piezas del pase 1 no vuelven como alternativa (ni otros colores de la misma pieza en la misma temporada).
const seasonItems = new Set(seasonOffers.map((o) => o.item).filter(Boolean));

// Alternativas por casilla del Pase 1: solo para premios que son piezas.
const alternatives = {};
const taken = new Set(history);
for (const o of seasonOffers) {
  if (!o.item) continue;
  const item = catalog.items[o.item];
  const target = { offerId: o.offerId, item: o.item, category: CATEGORY[item?.t] ?? "otros", rarity: o.rarity };
  const alts = alternativesFor(target, pool.filter((p) => !seasonItems.has(p.item)), taken, 3);
  alternatives[`${o.level}:${o.track}`] = alts.map((a) => a.offerId);
  for (const a of alts) taken.add(a.offerId);
}

// Capacidad: cuántas temporadas futuras caben con lo que queda (30 accesorios por pase, sin repetir).
const PER_SEASON = 30;
const remaining = pool.filter((p) => !taken.has(p.offerId));
let seasons = 0;
{
  const used = new Set(taken);
  for (;;) {
    const picked = planSeason(remaining, used, PER_SEASON);
    if (picked.length < PER_SEASON) break;
    for (const p of picked) used.add(p.offerId);
    seasons++;
    if (seasons > 500) break;
  }
}
const draftNext = planSeason(remaining, taken, PER_SEASON).map((p) => p.offerId);

// ---------------------------------------------------------------- Salidas
const retiredList = [...retired].sort((a, b) => a - b);
const bitset = encodeBitset(retiredList, GENERATED_COUNT);
const byBucket = (pick) => {
  const out = {};
  for (let i = 0; i < GENERATED_COUNT; i++) {
    const c = chars[i];
    if (!c) continue;
    const k = pick(c);
    out[k] ??= { antes: 0, retirados: 0, quedan: 0 };
    out[k].antes++;
    if (retired.has(i)) out[k].retirados++; else out[k].quedan++;
  }
  return out;
};
const stats = {
  personajesIniciales: initialActive,
  retirados: retired.size,
  disponibles: initialActive - retired.size,
  motivos: reasons,
  piezasReservadas: reserved.size,
  ofertasExclusivas: pool.length,
  temporadasFuturasPosibles: seasons,
  porEstilo: byBucket((c) => c.family),
  porRareza: byBucket((c) => c.rarity),
  razasAntes: new Set(chars.filter(Boolean).map((c) => c.race)).size,
  razasDespues: new Set(chars.filter((c, i) => c && !retired.has(i)).map((c) => c.race)).size,
};

fs.writeFileSync(path.join(ROOT, "lib/avatar/market-rotation.json"), `${JSON.stringify({
  version: 1,
  createdAt: "2026-12-18",
  generatedCount: GENERATED_COUNT,
  retiredCount: retired.size,
  retired: bitset,
  reserved: [...reserved].sort(),
  criteria: {
    targetRetired: TARGET_RETIRED,
    reserveBudget: RESERVE_BUDGET,
    slotCap: SLOT_CAP,
    excluded: "piezas de personajes destacados, linajes, kit inicial y gratis; míticas; complementos (nd); precio < 40; herramientas; prendas religiosas",
  },
  stats,
})}\n`);

fs.writeFileSync(path.join(ROOT, "lib/avatar/battle-pass-pool.json"), `${JSON.stringify({
  version: 1,
  perSeason: PER_SEASON,
  pool,
  history: { [SEASON]: [...history] },
  alternatives: { [SEASON]: alternatives },
  draft: { "estelar-2": draftNext },
})}\n`);

// Mercado (cliente): los retirados quedan con p = -2 (se ocultan, siguen existiendo).
const indexPath = path.join(ROOT, "public/avatar-assets/lpc/market-index.json");
const index = JSON.parse(fs.readFileSync(indexPath, "utf8"));
for (let i = 0; i < index.p.length; i++) if (index.p[i] === -2) index.p[i] = chars[i] ? chars[i].price : -1;
for (const i of retiredList) if (index.p[i] >= 0) index.p[i] = -2;
fs.writeFileSync(indexPath, JSON.stringify(index));
const shopPath = path.join(ROOT, "public/avatar-assets/lpc/shop.json");
fs.writeFileSync(shopPath, JSON.stringify({ ...shop, reserved: [...reserved].sort() }));

// ---------------------------------------------------------------- SQL (datos)
const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
const hex = Buffer.from(bitset, "base64").toString("hex");
const poolById = new Map(pool.map((p) => [p.offerId, p]));
const altRows = [];
for (const [slot, ids] of Object.entries(alternatives)) {
  const [level, track] = slot.split(":");
  ids.forEach((id, i) => altRows.push(`  (${q(SEASON)}, ${level}, ${q(track)}, ${q(id)}, ${i + 1})`));
}
const altOffers = [...new Set(Object.values(alternatives).flat())].map((id) => poolById.get(id));
const sql = `-- Generado por scripts/avatar/build-market-rotation.mjs. No editar a mano.
-- Datos de la rotación del Mercado y de los accesorios exclusivos de los Pases.
-- Requiere 20261218080000_pase_exclusivos_rotacion.sql (estructura y reglas).
--
-- ${stats.personajesIniciales} personajes generados: ${stats.retirados} retirados (archivados), ${stats.disponibles} disponibles.
-- ${reserved.size} piezas reservadas para los Pases (${pool.length} ofertas por color).

insert into private.market_rotation (id, version, generated_count, retired_count, retired)
values (1, 1, ${GENERATED_COUNT}, ${retired.size}, decode('${hex}', 'hex'))
on conflict (id) do update set version = excluded.version, generated_count = excluded.generated_count,
  retired_count = excluded.retired_count, retired = excluded.retired, updated_at = now();

insert into private.pass_reserved_items (item_id, category)
values
${[...reserved].sort().map((id) => `  (${q(id)}, ${q(CATEGORY[catalog.items[id].t])})`).join(",\n")}
on conflict (item_id) do nothing;

-- Historial: lo que ya entregó el Pase Estelar 1 (no se vuelve a ofrecer en otro pase).
insert into public.battle_pass_offer_history (offer_id, season_id, level, track, role)
select r.offer_id, r.season_id, r.level, r.track, 'premio'
from public.battle_pass_rewards r
where r.season_id = ${q(SEASON)} and r.reward_kind = 'offer'
on conflict do nothing;

-- Alternativas: ofertas exclusivas (no se venden con PeakCoins).
insert into public.avatar_shop_offers (id, kind, name, price_coins, rarity, unlock_method, items, sort_order, is_active)
values
${altOffers.map((o, i) => `  (${q(o.offerId)}, 'piece', ${q(o.name)}, ${o.unit}, ${q(o.rarity)}, 'achievement', array[${q(o.items[0])}]::text[], ${9000 + i}, false)`).join(",\n")}
on conflict (id) do update set unlock_method = 'achievement', is_active = false;

insert into public.battle_pass_reward_alternatives (season_id, level, track, offer_id, priority)
values
${altRows.join(",\n")}
on conflict (season_id, level, track, offer_id) do update set priority = excluded.priority;
`;
fs.writeFileSync(path.join(ROOT, "supabase/migrations/20261218090000_pase_exclusivos_rotacion_datos.sql"), sql);

console.log(`Personajes: ${stats.personajesIniciales} → retirados ${stats.retirados}, disponibles ${stats.disponibles} (${Date.now() - started} ms)`);
console.log("Motivos:", reasons);
console.log(`Piezas reservadas: ${reserved.size} (${pool.length} ofertas exclusivas, ${seasons} temporadas futuras de ${PER_SEASON})`);
console.log("Por categoría:", Object.fromEntries(Object.entries([...reserved].reduce((a, id) => { const k = CATEGORY[catalog.items[id].t]; a[k] = (a[k] ?? 0) + 1; return a; }, {}))));
console.log(`Razas: ${stats.razasAntes} → ${stats.razasDespues}`);
console.log("Por rareza:", Object.fromEntries(Object.entries(stats.porRareza).map(([k, v]) => [k, `${v.antes}→${v.quedan}`])));
console.log("Por estilo:", Object.fromEntries(Object.entries(stats.porEstilo).map(([k, v]) => [k, `${v.antes}→${v.quedan}`])));
