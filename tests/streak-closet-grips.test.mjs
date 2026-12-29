import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { createJiti } from "jiti";

// Lógica real (TypeScript), no copias.
const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const { CLOSET_LOCKED, closetLocked, closetViolation, parseForm } = await jiti.import("../lib/streak/state.ts");
const { SLOTS, WARDROBE } = await jiti.import("../lib/streak/catalog.ts");
const { LEVEL_ARM, canGrip, carryFor, gripOf } = await jiti.import("../lib/creature/grips.ts");
const { FORMS } = await jiti.import("../lib/creature/forms.ts");

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const look = (extra = {}) => ({ ...Object.fromEntries(SLOTS.map(({ id }) => [id, ""])), ...extra });

test("el texto del bloqueo es exactamente el pedido", () => {
  assert.equal(CLOSET_LOCKED, "El armario pertenece a tu llama de racha. Vuelve a tu mascota original para personalizarla.");
});

test("solo las seis míticas bloquean el armario; la llama no", () => {
  assert.equal(closetLocked(null), false);
  assert.equal(FORMS.length, 6);
  for (const form of FORMS) assert.equal(closetLocked(form.id), true, form.id);
});

test("el servidor rechaza cambiar ropa o conjuntos con una mítica elegida", () => {
  const hat = WARDROBE.find((item) => item.slot === "hat")?.id;
  assert.ok(hat, "hay al menos un sombrero en el catálogo");
  const before = { look: look(), sets: [] };
  for (const form of FORMS.map((f) => f.id)) {
    assert.equal(closetViolation(form, before, { look: look({ hat }), sets: [] }), true, `${form}: ropa`);
    assert.equal(closetViolation(form, before, { look: look(), sets: [{ name: "a" }] }), true, `${form}: conjuntos`);
    assert.equal(closetViolation(form, before, { look: look(), sets: [] }), false, `${form}: sin cambios`);
  }
});

test("con la llama normal el armario sigue libre", () => {
  const hat = WARDROBE.find((item) => item.slot === "hat").id;
  assert.equal(closetViolation(null, { look: look(), sets: [] }, { look: look({ hat }), sets: [{ name: "a" }] }), false);
});

test("cambiar de especie no toca la ropa guardada", () => {
  const hat = WARDROBE.find((item) => item.slot === "hat").id;
  const saved = { look: look({ hat }), sets: [{ name: "a" }] };
  // Pasar a una mítica y volver deja el mismo look y los mismos conjuntos: el guardado de la especie no los modifica.
  assert.equal(closetViolation("dragon", saved, saved), false);
  assert.equal(closetViolation(null, saved, saved), false);
  assert.equal(parseForm("dragon", 0), null, "una especie sin desbloquear nunca se guarda");
});

test("la interfaz, el estado y la API comparten la misma regla", () => {
  const route = read("app/api/streak/route.ts");
  assert.match(route, /closetViolation\(form, state, next\)\) return fail\(CLOSET_LOCKED, 409\)/);
  const studio = read("components/racha/RachaStudio.tsx");
  assert.match(studio, /Volver a mi llama/);
  assert.match(studio, /canEquip=\{!locked\}/);
  assert.match(studio, /closetLocked\(form\)/);
});

test("los agarres: la palma sostiene lo que se apoya y el puño lo que tiene mango", () => {
  for (const id of ["laptop", "parcel", "globe", "book", "notebook", "clapper", "fut_ball"]) {
    assert.notEqual(gripOf(id), "handle", id);
    assert.deepEqual(carryFor(id).arm, LEVEL_ARM, `${id}: palma horizontal`);
    assert.ok(carryFor(id).fist > 0 && carryFor(id).fist < 1, `${id}: los dedos suben por el borde sin cerrarse`);
  }
  for (const id of ["gavel", "wrench", "microphone", "staff", "racket", "lyre"]) {
    assert.equal(gripOf(id), "handle", id);
    assert.deepEqual([carryFor(id).arm, carryFor(id).fist], [null, 1], id);
  }
  for (const id of [undefined, "", "race_gloves", "captain"]) assert.equal(carryFor(id), null, String(id));
});

test("todo lo que se apoya en la palma se construye con ella, y lo empuñado con el puño", () => {
  const source = read("components/creature-engine/garments/details.ts") + read("components/creature-engine/garments/worlds.ts");
  const built = [...source.matchAll(/^ {2}([a-z_]+): (palmHeld|held|ball)\(/gm)];
  assert.ok(built.length > 35);
  for (const [, id, how] of built) assert.equal(gripOf(id) === "handle", how === "held", id);
});

test("la anatomía declara la incompatibilidad: las míticas no sostienen objetos", () => {
  assert.equal(canGrip(null), true);
  for (const form of FORMS) assert.equal(canGrip(form.id), false, form.id);
});

test("las plegadas de alas quedan dentro del espacio que el cofre reserva", () => {
  const space = read("components/creature-engine/chest-pet.ts");
  assert.match(space, /PET_SPACE/);
  assert.match(space, /CHEST_KEEP/);
});

const { STAGE_NAMES, stageFor, stageName } = await jiti.import("../lib/creature/stages.ts");

test("cinco etapas por especie con los mismos tramos de días que la llama", () => {
  assert.deepEqual(["dragon", "fenix", "kitsune", "leon", "lobo", "salamandra"].map((id) => STAGE_NAMES[id].length), [5, 5, 5, 5, 5, 5]);
  assert.deepEqual([0, 6, 7, 29, 30, 99, 100, 364, 365, 900].map(stageFor), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  assert.deepEqual(STAGE_NAMES.dragon, ["Cría", "Joven", "Crecido", "Ancestral", "Imperial"]);
  assert.deepEqual(STAGE_NAMES.fenix.filter((_, i) => i !== 2), ["Polluelo", "Joven", "Solar", "Imperial"]);
  assert.deepEqual(STAGE_NAMES.kitsune, ["Zorrito", "Zorro ígneo", "de Tres Colas", "de Cinco Colas", "de Nueve Colas"]);
  assert.equal(stageName("lobo", 4), "Alfa");
  assert.equal(stageName("salamandra", 0), "Larva");
});

test("el tamaño de una mítica no depende de la etapa", () => {
  const engine = read("components/creature-engine/mascot-engine.ts");
  assert.match(engine, /return this\.pet \? 1 : TIERS\[this\.tier\]\.scale/);
  assert.equal(/TIERS\[this\.tier\]\.scale \*/.test(engine), false, "ningún cálculo de escala usa la etapa directamente");
});

const { EMOTES, FEELINGS, PET_POSES, RESTING, TIRED, WAKES, feelingsFor, petPose, wakeAt } = await jiti.import("../lib/creature/acting.ts");

test("el estudio solo ofrece lo que cada anatomía sabe hacer", () => {
  assert.equal(FEELINGS.length, 13);
  assert.equal(feelingsFor(null).length, 13);
  for (const { id } of FORMS) {
    const ids = feelingsFor(id).map(([feeling]) => feeling);
    assert.equal(ids.includes("wink"), id !== "fenix" && id !== "salamandra", `${id}: guiño`);
    assert.equal(ids.length, id === "fenix" || id === "salamandra" ? 12 : 13, id);
    assert.ok(PET_POSES[id].length >= 6 && PET_POSES[id][0].id === "libre", id);
  }
  // Un ave no mueve orejas ni patas delanteras; quien no tiene alas no las abre.
  const uses = (id) => new Set([...Object.values(EMOTES[id]), ...PET_POSES[id].map((pose) => pose.act)].flatMap(Object.keys));
  for (const key of ["ear", "droop", "frontR", "frontL"]) assert.equal(uses("fenix").has(key), false, `fénix: ${key}`);
  for (const id of ["kitsune", "leon", "lobo", "salamandra"]) for (const key of ["open", "shut", "wing"]) assert.equal(uses(id).has(key), false, `${id}: ${key}`);
});

test("dos especies nunca comparten una pose ni una emoción calcadas", () => {
  for (const [feeling] of FEELINGS) {
    const all = FORMS.map(({ id }) => EMOTES[id][feeling]).filter(Boolean).map((act) => JSON.stringify(act));
    assert.equal(new Set(all).size, all.length, feeling);
  }
  const wakes = FORMS.map(({ id }) => JSON.stringify([WAKES[id].flow, WAKES[id].frames]));
  assert.equal(new Set(wakes).size, 6);
  for (const table of [TIRED, RESTING]) assert.equal(new Set(FORMS.map(({ id }) => JSON.stringify(table[id]))).size, 6);
});

test("la reactivación empieza en reposo y termina sin residuos", () => {
  for (const { id } of FORMS) {
    assert.deepEqual(wakeAt(WAKES[id], 1), {}, id);
    assert.ok(Object.keys(wakeAt(WAKES[id], 0)).length > 0, id);
  }
  assert.equal(petPose("dragon", "inventada").id, "libre");
});

const { evolutionOf } = await jiti.import("../lib/streak/tiers.ts");
const { energyFor } = await jiti.import("../lib/creature/energy.ts");
const { chargeAt } = await jiti.import("../lib/creature/acting.ts");

test("la evolución depende de la mejor racha y nunca retrocede", () => {
  // Mejor racha 365, racha actual 0: Leyenda en reposo.
  assert.deepEqual(evolutionOf({ best: 365, todayStreak: 1, celebratedTier: 4 }), { reached: 4, shown: 4, pending: null });
  assert.equal(energyFor({ litToday: false, streak: 0, nextStreak: 1 }), "DORMANT");
  // Reactivarla no cambia la etapa.
  assert.equal(evolutionOf({ best: 365, todayStreak: 2, celebratedTier: 4 }).shown, 4);
  // Etapa ganada en el pasado que nunca se celebró: se ve igual y no se anuncia como nueva.
  assert.deepEqual(evolutionOf({ best: 150, todayStreak: 3, celebratedTier: 0 }), { reached: 3, shown: 3, pending: null });
  // Etapa que se alcanza hoy: se ve la anterior hasta celebrarla.
  assert.deepEqual(evolutionOf({ best: 29, todayStreak: 30, celebratedTier: 1 }), { reached: 2, shown: 1, pending: 2 });
  for (let best = 0; best <= 400; best += 1) for (const today of [1, 5, 40]) assert.ok(evolutionOf({ best, todayStreak: today, celebratedTier: 4 }).shown >= stageFor(best));
});

test("la energía recuperada va de 0 a 100 y nunca se pasa", () => {
  assert.deepEqual([-1, 0, 0.5, 1, 1.15, 9].map(chargeAt), [0, 0, 50, 100, 100, 100]);
});
