import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GENERATED_COUNT, colorOptions, generatedCharacter, generatedIndexOf, pieceIsUsable } from "../lib/avatar/market.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async (path) => JSON.parse(await read(path));

const [catalog, shop, marketIndex, marketData, seed, shopSql, retireSql, avatarRoute, purchaseRoute] = await Promise.all([
  json("public/avatar-assets/lpc/catalog.json"),
  json("public/avatar-assets/lpc/shop.json"),
  json("public/avatar-assets/lpc/market-index.json"),
  json("lib/avatar/market-data.json"),
  read("supabase/migrations/20261214140100_avatar_shop_seed.sql"),
  read("supabase/migrations/20261214140000_avatar_shop.sql"),
  read("supabase/migrations/20261214130000_retire_companion_characters.sql"),
  read("app/api/profile/avatar/route.ts"),
  read("app/api/shop/avatar/purchase/route.ts"),
]);

test("every shop piece and character item exists in the LPC catalog", () => {
  for (const id of shop.free) assert.ok(catalog.items[id], `free item ${id}`);
  for (const id of Object.keys(shop.piecePrices)) assert.ok(catalog.items[id], `piece ${id}`);
  for (const character of shop.characters) {
    assert.ok(character.items.length > 0, character.id);
    for (const id of character.items) assert.ok(catalog.items[id], `${character.id}: ${id}`);
    assert.ok(character.price < character.fullPrice, `${character.id} is cheaper than its pieces`);
  }
});

test("the free kit is small: one hair per body type and basic clothes", () => {
  const freeHair = shop.free.filter((id) => catalog.items[id].t === "hair");
  assert.deepEqual(freeHair.sort(), ["hair_long_messy", "hair_unkempt"]);
  assert.ok(!shop.free.some((id) => ["alas", "cascos", "armaduras", "espadas", "escudos"].includes(catalog.items[id].g)));
  for (const piece of Object.values(shop.starter.pieces)) assert.ok(shop.free.includes(piece.id), piece.id);
});

test("database prices match the shop the students see", () => {
  for (const character of shop.characters) {
    assert.match(seed, new RegExp(`\\('${character.id}', 'character', '[^']+', ${character.price},`));
  }
  for (const id of Object.keys(shop.piecePrices).slice(0, 50)) {
    assert.match(seed, new RegExp(`\\('piece:${id}', 'piece', '[^']*', \\d+,`));
  }
});

test("purchases happen in the database with a locked balance and an audit trail", () => {
  assert.match(shopSql, /create or replace function public\.purchase_avatar_offer\(p_offer_id text\)/);
  assert.match(shopSql, /security definer/);
  assert.match(shopSql, /from public\.profiles\s+where id = v_user_id\s+for update/);
  assert.match(shopSql, /set_config\('peakscore\.internal_operation', 'purchase_avatar_offer', true\)/);
  assert.match(shopSql, /insert into private\.peakcoin_avatar_ledger/);
  assert.match(shopSql, /'avatar_offer_purchased'/);
  // Nadie puede escribir desbloqueos desde el navegador.
  assert.doesNotMatch(shopSql, /grant (insert|update|delete)[^;]*user_avatar_unlocks to authenticated/);
  assert.match(shopSql, /grant execute on function private\.grant_avatar_offer\(uuid, text, text\) to service_role/);
});

test("the API only saves pieces the student owns and never trusts client prices", () => {
  assert.match(avatarRoute, /lockedPieces\(config, usableItems\(shop, ownership\.ownedItems\), catalog\)/);
  assert.match(avatarRoute, /status|403/);
  assert.match(purchaseRoute, /supabase\.rpc\("purchase_avatar_offer", \{ p_offer_id: offerId \}\)/);
  // Del cuerpo de la solicitud solo se lee el id de la oferta; el precio lo calcula el servidor.
  assert.match(purchaseRoute, /\.offerId \?\? ""/);
  assert.doesNotMatch(purchaseRoute, /\.(price|items|name)\b[^_]*JSON\.parse|JSON\.parse\(raw\)[^;]*\.(price|items)/);
  assert.match(purchaseRoute, /generatedCharacter\(catalog, marketData, index\)/);
  assert.match(purchaseRoute, /supabaseAdmin\.from\("avatar_shop_offers"\)\.upsert/);
});

test("companion bonuses are gone from simulation rewards", () => {
  const rewards = retireSql.slice(retireSql.indexOf("create or replace function public.grant_simulation_rewards"), retireSql.indexOf("$function$;"));
  assert.ok(rewards.length > 200);
  assert.doesNotMatch(rewards, /xp_bonus_percent|coin_bonus_percent|selected_character|public\.characters/);
  assert.match(retireSql, /'purchase_avatar_offer'/);
  assert.match(retireSql, /alter table public\.profiles drop column if exists selected_character/);
});

test("the market has 50.000 generated characters that rebuild identically", () => {
  assert.equal(GENERATED_COUNT, 150000);
  assert.equal(marketIndex.count, GENERATED_COUNT);
  // Ninguno vacío; los retirados por la rotación (scripts/avatar/build-market-rotation.mjs) quedan con -2.
  assert.equal(marketIndex.p.filter((p) => p === -1).length, 0);
  assert.equal(marketIndex.p.filter((p) => p === -2).length, 50000);
  for (let step = 0; step < 400; step++) {
    const i = (step * 7919) % GENERATED_COUNT;
    const character = generatedCharacter(catalog, marketData, i);
    assert.ok(character, `personaje ${i}`);
    if (marketIndex.p[i] !== -2) assert.equal(character.price, marketIndex.p[i], `precio ${i}`);
    assert.equal(character.name, marketIndex.n[i], `nombre ${i}`);
    assert.equal(generatedIndexOf(character.id), i);
    assert.match(character.id, /^char:[a-z0-9_-]{1,80}$/);
    const slots = new Set(Object.keys(character.preview.pieces));
    for (const piece of Object.values(character.preview.pieces)) {
      const item = catalog.items[piece.id];
      assert.ok(item.b.includes(character.preview.bodyType), `${character.id}: ${piece.id}`);
      if (item.nd) assert.ok(slots.has(item.nd), `${character.id}: ${piece.id} necesita ${item.nd}`);
    }
  }
  const rarities = new Set(marketIndex.y.map((y) => marketIndex.rarities[y]));
  for (const r of ["common", "uncommon", "rare", "epic", "legendary", "mythic"]) assert.ok(rarities.has(r), r);
  assert.equal(generatedCharacter(catalog, marketData, GENERATED_COUNT), null);
});

test("every color is its own listing and only unlocks that color", () => {
  const total = Object.keys(shop.piecePrices).reduce((sum, id) => sum + Math.max(1, colorOptions(catalog, id).length), 0);
  assert.ok(total > 30000, `${total} artículos`);
  const cape = colorOptions(catalog, "cape_solid");
  assert.ok(cape.length > 10);
  for (const option of cape) assert.match(`piece:cape_solid~${option.key}`, /^(char|piece):[a-z0-9_-]{1,80}(~[a-z0-9_]{1,40})?$/);
  const [first, second] = cape;
  const piece = { id: "cape_solid", colors: { [first.channel]: first.palette } };
  assert.ok(pieceIsUsable(catalog, piece, new Set([`cape_solid~${first.key}`])));
  assert.ok(!pieceIsUsable(catalog, piece, new Set([`cape_solid~${second.key}`])));
  assert.ok(pieceIsUsable(catalog, piece, new Set(["cape_solid"])));
  assert.match(shopSql, /\(~\[a-z0-9_\]\{1,40\}\)\?\$/);
});

test("add-ons (sleeves, trims, feathers) cost less than the piece they go on", () => {
  const addOns = Object.keys(shop.piecePrices).filter((id) => catalog.items[id].nd);
  assert.ok(addOns.length > 100);
  for (const id of addOns) assert.ok(shop.piecePrices[id] <= 60 || catalog.items[id].g === "alas", `${id} cuesta ${shop.piecePrices[id]}`);
  assert.equal(catalog.items.shield_two_engrailed_trim.g, "blasones");
});

test("nothing repeats in the market: names, colors and look-alike pieces", () => {
  assert.equal(new Set(marketIndex.n).size, marketIndex.n.length, "nombres de personajes repetidos");
  const hidden = new Set(shop.hidden ?? []);
  const seen = new Set();
  for (const id of Object.keys(shop.piecePrices)) {
    if (hidden.has(id)) continue;
    const options = colorOptions(catalog, id);
    const labels = options.length ? options.map((o) => `${catalog.items[id].n} ${o.label}`.toLowerCase()) : [catalog.items[id].n.toLowerCase()];
    for (const label of labels) {
      assert.ok(!seen.has(label), `repetido: ${label}`);
      seen.add(label);
    }
  }
  assert.ok(hidden.has("shield_heater_revised_wood") || hidden.has("shield_heater_wood"), "el escudo heráldico II se oculta");
});

test("battle pass: cheap free track, strong premium track, no Christmas, server-validated claims", async () => {
  const pass = await json("lib/avatar/battle-pass.json");
  const sql = await readFile(new URL("../supabase/migrations/20261214160000_battle_pass.sql", import.meta.url), "utf8");
  const route = await readFile(new URL("../app/api/battle-pass/claim/route.ts", import.meta.url), "utf8");
  assert.equal(pass.levels.length, 50);
  let last = 0;
  for (const level of pass.levels) {
    assert.ok(level.stars > last, "las estrellas suben");
    last = level.stars;
    for (const track of ["free", "premium"]) {
      const reward = level[track];
      assert.doesNotMatch(JSON.stringify(reward), /papa-noel|holiday|santa/i);
      if (reward.kind === "offer") assert.match(reward.offerId, /^(char|piece):[a-z0-9_-]{1,80}(~[a-z0-9_]{1,40})?$/);
    }
    const free = level.free;
    assert.ok(free.kind === "coins" ? free.amount <= 50 : free.value <= 360, `gratis barato nivel ${level.level}`);
  }
  const premiumValue = pass.levels.reduce((sum, l) => sum + (l.premium.kind === "coins" ? l.premium.amount : l.premium.value), 0);
  const freeValue = pass.levels.reduce((sum, l) => sum + (l.free.kind === "coins" ? l.free.amount : l.free.value), 0);
  assert.ok(premiumValue > freeValue * 5, "el premium vale mucho más");
  // Lo mítico es solo del Mercado y el premio final es legendario.
  for (const level of pass.levels) for (const track of ["free", "premium"]) assert.notEqual(level[track].rarity, "mythic", `nivel ${level.level} ${track}`);
  assert.equal(pass.levels.at(-1).premium.rarity, "legendary");
  assert.ok(pass.levels.filter((l) => ["epic", "legendary"].includes(l.premium.rarity)).length >= 40, "el premium es casi todo épico o legendario");
  assert.match(sql, /private\.has_active_premium\(v_user\)/);
  assert.match(sql, /battle_pass_stars\(v_user, p_season_id\) < v_reward\.stars_required/);
  assert.match(sql, /for update/);
  assert.match(route, /claim_battle_pass_reward/);
  assert.doesNotMatch(route, /payload\.(stars|coins|premium|offer)/);
});

test("bundle discount: owned pieces are not charged twice", async () => {
  const { bundleDiscount } = await import("../lib/avatar/market.mjs");
  const items = ["a", "b", "c"];
  const prices = [100, 100, 100];
  assert.deepEqual(bundleDiscount(items, prices, new Set()), { price: 180, listPrice: 180, ownedCount: 0, ownedAll: false });
  // Tener un solo color de la pieza ya cuenta como tenerla.
  assert.equal(bundleDiscount(items, prices, new Set(["a~gold"])).price, 120);
  assert.equal(bundleDiscount(items, prices, new Set(["a", "b"])).price, 60);
  assert.equal(bundleDiscount(items, prices, new Set(["a", "b", "c"])).ownedAll, true);
  // Nunca cuesta más que el precio de lista.
  for (const owned of [[], ["a"], ["b~red"], ["a", "c"]]) {
    const deal = bundleDiscount(items, prices, new Set(owned));
    assert.ok(deal.price <= deal.listPrice);
  }
  // La base de datos cobra lo mismo: misma fórmula en el SQL.
  const sql = await readFile(new URL("../supabase/migrations/20261214170000_bundle_discount.sql", import.meta.url), "utf8");
  assert.match(sql, /greatest\(50, round\(v_owed \* 0\.6 \/ 10\.0\) \* 10\)/);
  assert.match(sql, /o like item \|\| '~%'/);
});

test("battle pass is a long season, not a weekend sprint", async () => {
  const pass = await json("lib/avatar/battle-pass.json");
  const sql = await readFile(new URL("../supabase/migrations/20261214160000_battle_pass.sql", import.meta.url), "utf8");
  const total = pass.levels.at(-1).stars;
  const minDays = Math.ceil(total / pass.season.dailyStarCap);
  assert.ok(minDays >= 40, `${minDays} días mínimos`);
  assert.ok(minDays <= (new Date(pass.season.endsAt) - new Date(pass.season.startsAt)) / 86_400_000);
  // El techo diario y el orden de reclamo viven en la base, no en el navegador.
  assert.match(sql, /daily_star_cap \* \(1 \+ days_elapsed\)/);
  assert.match(sql, /Previous level not claimed/);
  // La fila gratis no regala personajes completos; la premium trae solo los 6 de El Dorado.
  const isSkin = (r) => r.offerId?.startsWith("char:") && !r.offerId.includes("linaje-") && !r.offerId.includes("cuerpo-");
  assert.equal(pass.levels.filter((l) => isSkin(l.free)).length, 0);
  const premiumSkins = pass.levels.filter((l) => isSkin(l.premium)).map((l) => l.premium.offerId);
  assert.deepEqual(premiumSkins.sort(), ["char:cacique-dorado", "char:chamana-laguna", "char:explorador-ruinas", "char:guardiana-niebla", "char:guerrero-jaguar", "char:serpiente-templo"]);
  assert.equal(pass.levels.at(-1).premium.offerId, "char:cacique-dorado");
});
