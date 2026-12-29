import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import test from "node:test";

import { createJiti } from "jiti";

// Se ejecuta la lógica real (TypeScript), no una copia ni su texto.
const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const { CHESTS, COLLECTIONS, OUTFITS, RARITY_ORDER, SLOTS, WARDROBE, allowedLook, chestStatus, findItem, outfitDays, owns, readyChests } = await jiti.import("../lib/streak/catalog.ts");
const { MAX_SETS, bogotaDate, celebrateTier, openChest, outfitCode, packStored, parseForm, parseLook, parseName, parseSets, projectStreak, unpackStored, wearLook } = await jiti.import("../lib/streak/state.ts");
const { TIERS, tierIndexFor } = await jiti.import("../lib/streak/tiers.ts");
const { FORMS } = await jiti.import("../lib/creature/forms.ts");
const { SEEDS, TAILS, VARIANTS, chosenVariant, lineageFor, parseLineup, seedFrom, tailsFor, variantOwned } = await jiti.import("../lib/creature/variants.ts");
const { energyFor } = await jiti.import("../lib/creature/energy.ts");
const { CAREER_AREAS, areaOf } = await jiti.import("../lib/streak/careers.ts");
const { POWERS, powerOwned } = await jiti.import("../lib/creature/powers.ts");
const { equip, findConflict, regionsOf, synergyFor } = await jiti.import("../lib/creature/equipment.ts");
const { CREATURE_ASSETS } = await jiti.import("../lib/creature/assets.ts");

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8").replace(/\r\n?/g, "\n");
const folder = "components/racha/";
const studio = read(folder + "RachaStudio.tsx");
const mascot = read(folder + "StreakMascot.tsx");
const core = "components/creature-engine/";
const engine = read(core + "mascot-engine.ts");
const runtime = read(core + "runtime.ts");
const chestEngine = read(core + "chest-engine.ts");
const api = read("app/api/streak/route.ts");
const server = read("lib/streak/server.ts");
const page = read("app/perfil/racha/page.tsx") + read("app/perfil/racha/RachaClient.tsx");
const lab = read("app/dev/streak-lab/page.tsx");
const everything = { best: 365, opened: CHESTS.map((chest) => chest.day) };
const fresh = (best, opened = []) => ({ ...unpackStored({}, best), opened });

test("the mascot keeps its five evolution milestones", () => {
  assert.deepEqual(TIERS.map((tier) => [tier.from, tier.name]), [[0, "Chispa"], [7, "Llama"], [30, "Hoguera"], [100, "Volcán"], [365, "Leyenda"]]);
  assert.deepEqual([0, 6, 7, 29, 30, 99, 100, 364, 365].map(tierIndexFor), [0, 0, 1, 1, 2, 2, 3, 3, 4]);
});

test("every wardrobe item is unique, described and has its own 3D builder", async () => {
  const keys = WARDROBE.map((entry) => `${entry.slot}:${entry.id}`);
  assert.equal(new Set(keys).size, keys.length);
  const alias = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
  // Los constructores crean telas en un lienzo al cargarse: basta un documento mínimo.
  const context = new Proxy({}, { get: (_, key) => (key === "canvas" ? { width: 1024, height: 448 } : () => ({ addColorStop() {} })), set: () => true });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => context }), createElementNS: () => ({}) };
  const { GARMENTS } = await alias.import("../components/creature-engine/garments/index.ts");
  const { FLAME_COLORS } = await alias.import("../components/creature-engine/fire.ts");
  const { anchorsFor } = await alias.import("../components/creature-engine/body.ts");
  for (const entry of WARDROBE) {
    assert.ok(entry.days >= 1 && entry.name && entry.text && COLLECTIONS[entry.collection] && RARITY_ORDER.includes(entry.rarity), entry.id);
    if (entry.slot === "color") assert.ok(FLAME_COLORS[entry.id], entry.id);
    else assert.equal(typeof GARMENTS[entry.slot][entry.id], "function", `${entry.slot}:${entry.id}`);
  }
  for (const [slot, list] of Object.entries(GARMENTS)) for (const id of Object.keys(list)) assert.ok(findItem(slot, id), `${slot}:${id} sin catálogo`);
  // Cascos y sombreros tapan la llama en las cinco etapas; por coronas, vinchas y auriculares sale fuego.
  for (let tier = 0; tier < 5; tier += 1) {
    for (const id of ["race_helmet", "moto_helmet", "vueltiao", "space_helmet"]) assert.ok(GARMENTS.hat[id](anchorsFor(tier)).hides.includes("flame"), id);
    for (const id of ["fut_band", "headphones", "laurel", "crown", "champion_crown"]) assert.ok(!GARMENTS.hat[id](anchorsFor(tier)).hides.includes("flame"), id);
  }
});

test("no previously published reward was removed or made harder to reach", () => {
  const before = {
    "color:mint": 5, "color:ocean": 14, "color:gum": 21, "color:night": 75, "color:gold": 150, "color:rainbow": 365,
    "hat:cap": 3, "hat:beanie": 10, "hat:grad": 30, "hat:vueltiao": 60, "hat:crown": 100,
    "face:round": 5, "face:shades": 14, "face:hearts": 45, "face:visor": 120,
    "top:tee": 1, "top:hoodie": 21, "top:suit": 45, "top:hero": 100, "neck:scarf": 7, "neck:bow": 25, "neck:medal": 50,
    "back:bag": 14, "back:cape": 75, "back:jetpack": 200, "feet:sneakers": 2, "feet:boots": 40, "feet:skates": 90,
  };
  for (const [key, days] of Object.entries(before)) {
    const [slot, id] = key.split(":");
    assert.ok((findItem(slot, id)?.days ?? Infinity) <= days, key);
  }
});

test("outfits are combinations of real items and every requested collection has several", () => {
  assert.equal(new Set(OUTFITS.map((outfit) => outfit.id)).size, OUTFITS.length);
  for (const outfit of OUTFITS) {
    for (const [slot, id] of Object.entries(outfit.look)) assert.ok(findItem(slot, id), `${outfit.id}/${slot}:${id}`);
    assert.deepEqual(allowedLook(outfit.look, everything), Object.fromEntries(SLOTS.flatMap(({ id }) => (outfit.look[id] ? [[id, outfit.look[id]]] : []))));
    assert.ok(outfitDays(outfit) <= 365);
  }
  const count = (collection) => OUTFITS.filter((outfit) => outfit.collection === collection).length;
  assert.ok(count("futbol") >= 10 && count("profesiones") >= 25 && count("fantasia") >= 4 && count("deportes") >= 4 && count("pista") >= 5 && count("colombia") >= 4);
});

test("chests are fixed rewards: every item is in exactly one and nothing is random", () => {
  assert.deepEqual(CHESTS.flatMap((chest) => chest.items).length, WARDROBE.length);
  assert.equal(new Set(CHESTS.map((chest) => chest.day)).size, CHESTS.length);
  for (const id of RARITY_ORDER) assert.ok(CHESTS.some((chest) => chest.rarity === id), id);
  for (const file of ["lib/streak/catalog.ts", "lib/streak/state.ts", "lib/streak/server.ts", "app/api/streak/route.ts"]) assert.doesNotMatch(read(file), /Math\.random/);
});

test("a chest opens once, only when its day was reached, and repeating it changes nothing", () => {
  const state = fresh(9);
  assert.equal(chestStatus(9, state), "ready");
  assert.equal(chestStatus(10, state), "locked");
  for (const bad of [10, 365, 0, -1, 4.5, "9", null, undefined, Number.NaN]) assert.equal(openChest(state, bad), null, String(bad));
  const once = openChest(state, 9);
  assert.deepEqual(once.opened, [9]);
  assert.equal(openChest(once, 9), once);
  assert.deepEqual(openChest(once, 3).opened, [3, 9]);
  assert.equal(readyChests(once).length, readyChests(state).length - 1);
  // Alcanzar el día no basta: la prenda es suya al abrir el cofre, y sigue siéndolo si la racha se pierde.
  assert.equal(owns(findItem("hat", "fut_band"), state), false);
  assert.equal(owns(findItem("hat", "fut_band"), once), true);
  assert.deepEqual(unpackStored(packStored(once), 0).opened, [9]);
});

test("the saved progress is rebuilt from known, earned values only", () => {
  assert.deepEqual(parseLook({ hat: "laurel", top: "tee", face: "nope", evil: "x" }, { best: 10, opened: [1, 300] }), { top: "tee" });
  assert.deepEqual(parseLook("tee", everything), {});
  const own = { best: 10, opened: [1] };
  const sets = parseSets(Array.from({ length: 9 }, () => ({ name: "x".repeat(80), look: { top: "tee" } })), own);
  assert.equal(sets.length, MAX_SETS);
  assert.ok(sets.every((set) => set.name.length <= 24));
  assert.deepEqual(parseSets([{ name: "vacío", look: { hat: "crown" } }], own), []);
  const forged = unpackStored({ best: 5, o: "1.a.rr.zz.-3", t: 99, c: "piloto.nada", look: { hat: "crown" } }, 5);
  assert.deepEqual([forged.opened, forged.celebratedTier, forged.outfits, forged.look], [[1], 4, ["piloto"], {}]);
});

test("saved outfits use stable codes that never collide and old saves still load", () => {
  assert.equal(new Set(OUTFITS.map((outfit) => outfitCode(outfit.id))).size, OUTFITS.length);
  assert.ok(OUTFITS.every((outfit) => !OUTFITS.some((other) => other.id === outfitCode(outfit.id))));
  assert.deepEqual(unpackStored({ c: "piloto.kart.piloto" }, 1).outfits, ["piloto", "kart"]);
  assert.deepEqual(unpackStored(packStored({ ...fresh(9), outfits: ["mago", "piloto"] }), 9).outfits, ["mago", "piloto"]);
});

test("a completed outfit is celebrated only the first time", () => {
  const state = { ...fresh(365, everything.opened) };
  const look = OUTFITS.find((outfit) => outfit.id === "fut_local").look;
  const first = wearLook(state, look);
  assert.deepEqual(first.outfits, ["fut_local"]);
  assert.equal(wearLook(first, look).outfits, first.outfits);
});

test("the stored progress stays small because it travels inside the session cookie", () => {
  const longest = OUTFITS.reduce((a, b) => (JSON.stringify(a.look).length > JSON.stringify(b.look).length ? a : b)).look;
  const packed = packStored({ ...fresh(365, everything.opened), form: "dragon", lineup: Object.fromEntries(FORMS.map((form) => [form.id, "llamarada"])), name: "x".repeat(16), temperament: "curiosidad", dates: Array(5).fill("2026-08-15"), celebratedTier: 4, outfits: OUTFITS.map((outfit) => outfit.id), look: longest, sets: Array.from({ length: MAX_SETS }, () => ({ name: "x".repeat(24), look: longest })) });
  assert.ok(JSON.stringify(packed).length < 2300, String(JSON.stringify(packed).length));
});

test("the projected day matches update_user_streak in Bogotá time", () => {
  const now = Date.parse("2026-12-29T03:00:00Z"); // 22:00 del día 28 en Bogotá
  assert.equal(bogotaDate(now), "2026-12-28");
  assert.deepEqual(projectStreak(6, "2026-12-28", now), { litToday: true, todayStreak: 6 });
  assert.deepEqual(projectStreak(6, "2026-12-27", now), { litToday: false, todayStreak: 7 });
  assert.deepEqual(projectStreak(6, "2026-12-26", now), { litToday: false, todayStreak: 1 });
  assert.deepEqual(projectStreak(0, null, now), { litToday: false, todayStreak: 1 });
});

test("the day count is always readable and rolls large only while celebrating", () => {
  const start = studio.indexOf('{phase === "celebrating" && (');
  const count = studio.slice(start, studio.indexOf("</motion.div>", start));
  assert.match(count, /<RollingNumber value=\{days\}/);
  assert.equal(studio.match(/<RollingNumber/g).length, 1);
  // Antes de encender se lee la racha guardada, no la que tendría.
  assert.match(studio, /<b>\{lit \? days : Math\.max\(0, days - 1\)\}<\/b>/);
  assert.match(studio, /"¡Tu llama sigue encendida!"/);
});

test("forms, name and temperament are checked by the server rules", () => {
  assert.equal(parseForm("fenix", 44), null);
  assert.equal(parseForm("fenix", 45), "fenix");
  assert.equal(parseForm("dragon", 119), null);
  assert.equal(parseForm("lobo", 59), null);
  assert.equal(parseForm("tigre", 999), null);
  assert.equal(parseName("  <b>Can\u0000dela</b>  del   río y más allá "), "bCandelab del rí");
  assert.equal(parseName({}), "");
  assert.equal(unpackStored({ f: "dragon", m: "nada", n: 3, d: "ayer.2026-13" }, 10).form, null);
  const full = { ...fresh(130), form: "dragon", name: "Candela", temperament: "alegria", dates: ["", "2026-08-15"] };
  const back = unpackStored(packStored(full), 0);
  assert.deepEqual([back.form, back.name, back.temperament, back.dates], ["dragon", "Candela", "alegria", ["", "2026-08-15"]]);
  assert.match(api, /parseForm\(body\.form, state\.best\)/);
});

test("every student has a stable lineage made only of reviewed variants", () => {
  assert.equal(new Set(VARIANTS.map((entry) => `${entry.species}:${entry.id}`)).size, VARIANTS.length);
  assert.equal(seedFrom("11111111-1111-4111-8111-111111111111"), seedFrom("11111111-1111-4111-8111-111111111111"));
  const firsts = new Set();
  for (let seed = 0; seed < SEEDS; seed += 97) for (const form of FORMS) {
    const steps = lineageFor(form.id, seed);
    // Mismas variantes para todos, sin repetir, y la primera llega con la especie.
    assert.deepEqual(steps.map((step) => step.variant.id).sort(), VARIANTS.filter((entry) => entry.species === form.id).map((entry) => entry.id).sort());
    assert.equal(steps[0].from, form.from);
    assert.ok(steps.every((step, i) => i === 0 || step.from > steps[i - 1].from) && steps.at(-1).from <= 365);
    if (form.id === "dragon") { firsts.add(steps[0].variant.id); assert.equal(steps.at(-1).variant.id, "imperial"); }
  }
  assert.ok(firsts.size >= 4, "los dragones iniciales se reparten");
});

test("a variant that was not earned is never stored, and an earned one is kept when the streak is lost", () => {
  const seed = 2026, [first, second] = lineageFor("dragon", seed);
  assert.deepEqual(parseLineup({ dragon: second.variant.id, fenix: "inventado", evil: "x" }, seed, second.from - 1), {});
  assert.deepEqual(parseLineup({ dragon: second.variant.id }, seed, second.from), { dragon: second.variant.id });
  assert.equal(chosenVariant("dragon", second.variant.id, seed, second.from - 1).id, first.variant.id);
  assert.equal(variantOwned(second, second.from), true);
  const kept = unpackStored(packStored({ ...fresh(second.from), lineup: { dragon: second.variant.id }, form: "dragon" }), 0, seed);
  assert.deepEqual([kept.form, kept.lineup], ["dragon", { dragon: second.variant.id }]);
  assert.match(api, /parseLineup\(body\.lineup, state\.seed, state\.best\)/);
  assert.match(server, /seedFrom\(user\.id\)/);
});

test("the kitsune grows its tails in pairs until nine", () => {
  assert.deepEqual(TAILS.map((step) => step.count), [1, 3, 5, 7, 9]);
  assert.deepEqual([0, 30, 55, 199, 200, 365].map(tailsFor), [1, 1, 3, 5, 7, 9]);
});

test("the energy state comes from the real streak", () => {
  assert.equal(energyFor({ litToday: true, streak: 9, nextStreak: 9 }), "ACTIVE");
  assert.equal(energyFor({ litToday: false, streak: 9, nextStreak: 10 }), "LOW_ENERGY");
  assert.equal(energyFor({ litToday: false, streak: 9, nextStreak: 1 }), "DORMANT");
  assert.equal(energyFor({ litToday: false, streak: 0, nextStreak: 1 }), "DORMANT");
  assert.equal(energyFor({ litToday: false, streak: 9, nextStreak: 10, reigniting: true }), "REIGNITING");
});

test("the career map only points to outfits that exist and covers every profession outfit", () => {
  const listed = CAREER_AREAS.flatMap((area) => area.careers.flatMap((career) => career.outfit ?? []));
  for (const id of listed) assert.ok(OUTFITS.some((outfit) => outfit.id === id && outfit.collection === "profesiones"), id);
  assert.deepEqual(OUTFITS.filter((outfit) => outfit.collection === "profesiones" && !areaOf(outfit.id)).map((outfit) => outfit.id), []);
});

test("the date of each evolution is written once", () => {
  const once = celebrateTier({ ...fresh(40), celebratedTier: 1, dates: ["", "2026-08-15"] }, 2, "2026-09-07");
  assert.deepEqual(once.dates, ["", "2026-08-15", "2026-09-07"]);
  assert.equal(celebrateTier(once, 2, "2026-10-01"), once);
});

test("powers unlock with the best streak, always end and always recover", () => {
  assert.equal(new Set(POWERS.map((power) => power.id)).size, POWERS.length);
  for (const power of POWERS) {
    assert.ok(power.seconds > 0 && power.cooldown > 0, power.id);
    if (power.form) assert.ok(power.from >= FORMS.find((form) => form.id === power.form).from, power.id);
  }
  assert.deepEqual(POWERS.filter((power) => powerOwned(power, 10)).map((power) => power.id), ["bola", "escudo"]);
});

test("equipment that cannot coexist is resolved with a reason and an alternative", () => {
  const seen = equip({ face: "round" }, "hat", "race_helmet");
  assert.deepEqual([seen.look.hat, seen.look.face, seen.conflict.drop], ["race_helmet", undefined, "face"]);
  assert.ok(seen.conflict.reason && seen.conflict.alternativeLabel);
  assert.equal(findConflict(seen.conflict.alternative, "hat"), null);
  // La última elección manda: ponerse gafas quita el casco.
  assert.equal(equip({ hat: "race_helmet" }, "face", "round").conflict.drop, "hat");
  assert.equal(equip({ face: "sport" }, "hat", "aero_helmet").conflict, null);
  assert.ok(regionsOf("hat", "space_helmet").includes("Face"));
  for (const outfit of OUTFITS) assert.equal(findConflict(outfit.look, "hat"), null, outfit.id);
  assert.equal(synergyFor(OUTFITS.find((outfit) => outfit.id === "piloto").look).id, "salida");
  assert.equal(synergyFor({ hat: "vueltiao", top: "ruana", back: "mochila" }).id, "fiesta");
  assert.equal(synergyFor({ color: "gold", hat: "crown", back: "wings_gold" }).id, "solar");
  assert.equal(synergyFor({}), null);
});

test("every 3D asset has a record, stays light and carries no brand", () => {
  const files = readdirSync(new URL("../public/creatures", import.meta.url)).sort();
  assert.deepEqual(CREATURE_ASSETS.map((asset) => asset.file.split("/").pop()).sort(), files);
  for (const asset of CREATURE_ASSETS) {
    const url = new URL("../" + asset.file, import.meta.url);
    assert.ok(statSync(url).size < 450_000, asset.id);
    assert.doesNotMatch(readFileSync(url).toString("latin1") + JSON.stringify(asset), /peak/i, asset.id);
    for (const path of [asset.source, asset.script]) assert.ok(statSync(new URL("../" + path, import.meta.url)).size > 0, path);
  }
  for (const file of ["garments/worlds.ts", "garments/tops.ts", "garments/heads.ts", "garments/details.ts", "kit.ts", "chest-model.ts"]) assert.doesNotMatch(read(core + file), /peak\s?score|"PEAK/i, file);
  assert.doesNotMatch(JSON.stringify(WARDROBE), /peak/i);
});

test("the page follows the global theme and has no brown stage", () => {
  const css = read(folder + "racha.module.css");
  for (const name of ["surface", "surface-secondary", "border", "text", "text-muted"]) assert.match(css, new RegExp(`var\\(--app-${name}\\)`));
  assert.match(read(folder + "useDarkTheme.ts"), /dataset\.theme/);
  assert.doesNotMatch(css, /#17100e|#201714|#2c201b|#140d0b/);
  assert.doesNotMatch(engine + chestEngine, /Podium/);
});

test("progress is written only by the server and every mutation is guarded", () => {
  assert.match(server, /import "server-only"/);
  assert.match(server, /app_metadata: \{ racha: packStored\(stored\) \}/);
  assert.doesNotMatch(server + api, /user_metadata/);
  assert.match(api, /rpc\("update_user_streak"\)/);
  // POST se protege solo; PUT y PATCH comparten la misma comprobación.
  assert.equal(api.match(/isSameOriginMutation\(request\)/g).length, 2);
  assert.equal(api.match(/await mutation\(request\)/g).length, 2);
  assert.match(api, /readBodyWithinLimit\(request, MAX_BODY\)/);
  assert.match(api, /tierIndexFor\(state\.best\)/);
});

test("the chest lid waits for the server before opening", () => {
  assert.match(chestEngine, /else if \(this\.granted && k >= 1\) this\.burst\(\)/);
  assert.match(chestEngine, /if \(this\.granted === false\)/);
});

test("the 3D engine loads on demand, stops off screen, survives a lost context and cleans up", () => {
  for (const file of ["RachaStudio.tsx", "StreakMascot.tsx", "ChestOpening.tsx", "Thumbnail.tsx"]) {
    assert.doesNotMatch(read(folder + file), /^import (?!type)[^\n]*(from "three"|creature-engine\/(mascot|chest)-engine|creature-engine\/thumbs)/m, file);
  }
  assert.match(mascot, /import\("@\/components\/creature-engine\/mascot-engine"\)/);
  assert.match(mascot, /created\?\.dispose\(\)/);
  assert.match(mascot, /setStatus\("failed"\)/);
  assert.match(runtime, /cancelAnimationFrame\(this\.frame\)/);
  assert.match(runtime, /webglcontextlost/);
  assert.match(runtime, /document\.hidden/);
  assert.match(engine, /setReducedMotion/);
});

test("production and laboratory mount the same experience, and the laboratory never touches accounts", () => {
  assert.match(page, /<RachaStudio/);
  assert.match(lab, /<RachaStudio/);
  assert.doesNotMatch(lab, /supabase|fetch\(|localStorage|sessionStorage/);
  assert.doesNotMatch(page, /streak-lab/);
  assert.match(read("components/perfil/PerfilSidebar.tsx"), /href: "\/perfil\/racha"/);
  assert.match(read("components/layout/GlobalNavbar.tsx"), /href="\/perfil\/racha"/);
});
