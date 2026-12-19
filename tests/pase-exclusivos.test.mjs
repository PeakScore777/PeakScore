import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GENERATED_COUNT, generatedCharacter } from "../lib/avatar/market.mjs";
import { alternativesFor, baseItemOf, decodeBitset, effectiveReward, planSeason } from "../lib/avatar/battle-pass-pool.mjs";

/**
 * Rotación del Mercado y accesorios de los Pases, sin base de datos: las
 * cantidades reales, los criterios y las reglas de temporadas.
 */
const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const rotation = read("lib/avatar/market-rotation.json");
const pool = read("lib/avatar/battle-pass-pool.json");
const pass = read("lib/avatar/battle-pass.json");
const shop = read("public/avatar-assets/lpc/shop.json");
const index = read("public/avatar-assets/lpc/market-index.json");
const catalog = read("public/avatar-assets/lpc/catalog.json");
const marketData = read("lib/avatar/market-data.json");
const isRetired = decodeBitset(rotation.retired, rotation.generatedCount);
const reserved = new Set(rotation.reserved);

test("cantidades: 150 000 al inicio, 50 000 retirados, 100 000 disponibles", () => {
  assert.equal(rotation.generatedCount, GENERATED_COUNT);
  assert.equal(rotation.stats.personajesIniciales, 150000);
  let n = 0;
  for (let i = 0; i < GENERATED_COUNT; i++) if (isRetired(i)) n++;
  assert.equal(n, 50000);
  assert.equal(rotation.retiredCount, 50000);
  assert.equal(rotation.stats.disponibles, 100000);
  // El Mercado (cliente) oculta exactamente los mismos.
  let hidden = 0;
  for (let i = 0; i < index.p.length; i++) {
    if (index.p[i] === -2) { hidden++; assert.ok(isRetired(i), `índice ${i}`); }
  }
  assert.equal(hidden, 50000);
});

test("nada se borra: los retirados siguen generándose igual (mismo número, mismo personaje)", () => {
  for (let i = 0; i < 2000; i += 37) {
    if (!isRetired(i)) continue;
    const c = generatedCharacter(catalog, marketData, i);
    assert.ok(c && c.items.length >= 3, `char:gen-${i}`);
    assert.equal(c.id, `char:gen-${i}`);
  }
});

test("ningún personaje a la venta lleva una pieza reservada (el Mercado no la vende en paquete)", () => {
  for (let i = 0; i < GENERATED_COUNT; i++) {
    if (isRetired(i)) continue;
    const c = generatedCharacter(catalog, marketData, i);
    const bad = c.items.find((it) => reserved.has(baseItemOf(it)));
    assert.equal(bad, undefined, `char:gen-${i} lleva ${bad}`);
  }
});

test("criterios: sin tocar destacados, linajes, kit inicial, gratis ni míticas; mercado variado", () => {
  const deps = new Set([...shop.free, ...Object.values(shop.starter.pieces).map((p) => p.id)]);
  for (const c of [...shop.characters, ...shop.lineages]) for (const it of c.items) deps.add(baseItemOf(it));
  for (const id of reserved) {
    assert.ok(!deps.has(id), `${id} es dependencia del Mercado`);
    assert.ok(marketData.piecePrices[id] < 500, `${id} es mítica`);
    assert.ok(!/^tool_|hijab/.test(id), id);
  }
  for (const [k, v] of Object.entries({ ...rotation.stats.porRareza, ...rotation.stats.porEstilo })) {
    assert.ok(v.quedan >= v.antes * 0.6 - 1, `${k} perdió demasiado (${v.antes} → ${v.quedan})`);
  }
  assert.equal(rotation.stats.razasDespues, rotation.stats.razasAntes);
  // El Mercado (cliente) sabe qué piezas ya no se venden.
  assert.deepEqual(shop.reserved, rotation.reserved);
});

test("temporadas: sin repetir entre pases, alternativas únicas y capacidad para muchas temporadas", () => {
  const history = new Set(pool.history["estelar-1"]);
  const alts = Object.values(pool.alternatives["estelar-1"]).flat();
  assert.equal(new Set(alts).size, alts.length, "una alternativa por casilla");
  for (const a of alts) assert.ok(!history.has(a), `${a} ya salió en el pase 1`);
  const draft = pool.draft["estelar-2"];
  assert.equal(draft.length, pool.perSeason);
  for (const d of draft) assert.ok(!history.has(d) && !alts.includes(d), `${d} repetido`);
  const byId = new Map(pool.pool.map((o) => [o.offerId, o]));
  assert.equal(new Set(draft.map((d) => byId.get(d).item)).size, draft.length, "una pieza base por temporada");
  for (const o of pool.pool) assert.ok(reserved.has(o.item), `${o.offerId} no es exclusiva`);
  assert.ok(rotation.stats.temporadasFuturasPosibles >= 20, "quedan accesorios para al menos 20 pases más");
  // Las piezas del pase actual que ya eran del Mercado no se usan como alternativa.
  const passItems = new Set(pass.levels.flatMap((l) => [l.free, l.premium]).map((r) => r.piece?.id).filter(Boolean));
  for (const a of alts) assert.ok(!passItems.has(byId.get(a).item));
});

test("planSeason y alternativesFor respetan el historial", () => {
  const p = [
    { offerId: "piece:a~1", item: "a", category: "alas", rarity: "epic" },
    { offerId: "piece:a~2", item: "a", category: "alas", rarity: "epic" },
    { offerId: "piece:b~1", item: "b", category: "alas", rarity: "epic" },
    { offerId: "piece:c~1", item: "c", category: "joyas", rarity: "epic" },
    { offerId: "piece:d~1", item: "d", category: "joyas", rarity: "rare" },
  ];
  const picked = planSeason(p, new Set(["piece:b~1"]), 3).map((o) => o.offerId);
  assert.ok(!picked.includes("piece:b~1"));
  assert.equal(new Set(picked.map((id) => id.split("~")[0])).size, picked.length);
  const alts = alternativesFor({ offerId: "piece:a~1", item: "a", category: "alas", rarity: "epic" }, p, new Set(["piece:b~1"]));
  assert.deepEqual(alts.map((o) => o.offerId), ["piece:c~1"], "misma rareza en otra categoría; nada tomado ni de la misma pieza");
});

test("catálogo personalizado: dos inventarios distintos, dos premios distintos; nunca uno repetido", () => {
  const primary = { offerId: "piece:x~red", items: ["x~red"] };
  const alts = [{ offerId: "piece:y~red", items: ["y~red"] }, { offerId: "piece:z", items: ["z"] }];
  assert.equal(effectiveReward(primary, alts, new Set(), new Set()), primary);
  assert.equal(effectiveReward(primary, alts, new Set(), new Set(["x"])).offerId, "piece:y~red", "tener x en todos los colores cuenta");
  assert.equal(effectiveReward(primary, alts, new Set(["piece:x~red", "piece:y~red"]), new Set(["x~red", "y~red"])).offerId, "piece:z");
  assert.equal(effectiveReward(primary, alts, new Set(), new Set(["x", "y", "z"])), null, "si tiene todo: compensación");
});

test("no se mezclan objetos de El Dorado ni de Batalla Práctica con los del pase", () => {
  const game = readFileSync(new URL("../lib/game/rpg/items.mjs", import.meta.url), "utf8");
  for (const o of pool.pool) assert.ok(!game.includes(`"${o.offerId}"`) && !game.includes(`"${o.item}"`), o.offerId);
  for (const o of pool.pool) assert.match(o.offerId, /^piece:[a-z0-9_-]+(~[a-z0-9_]+)?$/);
});

test("la ruta de compra rechaza retirados y exclusivos ANTES de registrar la oferta", () => {
  const route = readFileSync(new URL("../app/api/shop/avatar/purchase/route.ts", import.meta.url), "utf8");
  const guard = route.indexOf("isRetired(genIndex)");
  const reservedCheck = route.indexOf("touchesReserved(derived.items, reservedItems)");
  const upsert = route.indexOf('from("avatar_shop_offers").upsert');
  assert.ok(guard > 0 && reservedCheck > 0 && upsert > 0);
  assert.ok(guard < upsert && reservedCheck < upsert);
  assert.match(route, /P0006/);
  assert.match(route, /P0007/);
});
