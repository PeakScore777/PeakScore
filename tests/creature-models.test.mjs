import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import test from "node:test";

import { createJiti } from "jiti";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

/**
 * Lee los modelos publicados (no una lista escrita a mano) y comprueba lo que promete la evolución:
 * piezas nuevas de verdad en cada etapa, tamaño bloqueado en las míticas y etapas de la llama intercambiables.
 */
globalThis.self ??= globalThis;
const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const { VARIANTS } = await jiti.import("../lib/creature/variants.ts");
const { ENVELOPE, STAGE_NAMES, TAILS_BY_STAGE, partVisible } = await jiti.import("../lib/creature/stages.ts");
const { TIERS } = await jiti.import("../lib/streak/tiers.ts");
const { BONES, anchorsFor, restPositions } = await jiti.import("../components/creature-engine/body.ts");

const url = (asset) => new URL(`../public/creatures/${asset}.glb`, import.meta.url);
async function read(asset) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const data = readFileSync(url(asset));
  const { scene } = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), "");
  scene.updateMatrixWorld(true);
  const meshes = [];
  scene.traverse((node) => {
    if (!node.isSkinnedMesh) return;
    node.geometry.computeBoundingBox();
    meshes.push({ name: node.name.replace(/^[a-z]+_/, ""), box: node.geometry.boundingBox, faces: node.geometry.index.count / 3, skeleton: node.skeleton });
  });
  return meshes;
}
const union = (parts) => parts.reduce((all, { box }) => all.union(box), parts[0].box.clone());
const SPECIES = Object.keys(STAGE_NAMES);
const models = Object.fromEntries(await Promise.all(SPECIES.map(async (id) => [id, (await Promise.all([read(`${id}_v04`), read(`${id}_joven_v04`), read(`${id}_adulto_v04`)])).flat()])));
const seen = (species, variant, stage) => models[species].filter(({ name }) => partVisible(name, variant.parts, stage));

test("ninguna etapa ni variante sale de la envolvente de su especie", () => {
  for (const species of SPECIES) for (const variant of VARIANTS.filter((v) => v.species === species)) for (let stage = 0; stage < 5; stage += 1) {
    const { min, max } = union(seen(species, variant, stage)), { half, top, back, front } = ENVELOPE[species], at = `${species}/${variant.id}/${stage}`;
    assert.ok(Math.max(-min.x, max.x) <= half, `${at}: ancho ${Math.max(-min.x, max.x)}`);
    assert.ok(max.y <= top, `${at}: alto ${max.y}`);
    assert.ok(-min.z <= back && max.z <= front, `${at}: fondo ${min.z}..${max.z}`);
  }
});

test("el cuerpo es el mismo en las cinco etapas: evolucionar no es crecer", () => {
  for (const species of SPECIES) {
    const variant = VARIANTS.find((v) => v.species === species);
    const bodies = [0, 1, 2, 3, 4].map((stage) => seen(species, variant, stage).filter(({ name }) => /^(body|jaw|eyes|beak|nose)$/.test(name)).map(({ name }) => name).join());
    assert.equal(new Set(bodies).size, 1, species);
  }
});

test("cada etapa estrena geometría propia en todas las variantes", () => {
  for (const species of SPECIES) for (const variant of VARIANTS.filter((v) => v.species === species)) for (let stage = 1; stage < 5; stage += 1) {
    const before = new Set(seen(species, variant, stage - 1).map(({ name }) => name)), fresh = seen(species, variant, stage).filter(({ name }) => !before.has(name));
    assert.ok(fresh.reduce((sum, { faces }) => sum + faces, 0) >= 300, `${species}/${variant.id}: la etapa ${stage} no añade piezas`);
  }
});

test("el kitsune lleva 1, 1, 3, 5 y 9 colas", () => {
  assert.deepEqual([...TAILS_BY_STAGE], [1, 1, 3, 5, 9]);
  const variant = VARIANTS.find((v) => v.species === "kitsune");
  assert.deepEqual([0, 1, 2, 3, 4].map((stage) => seen("kitsune", variant, stage).filter(({ name }) => /^(tail\d|cub--s0)$/.test(name)).length), [1, 1, 3, 5, 9]);
});

test("cambiar de linaje no cambia la etapa y viceversa", () => {
  for (const species of SPECIES) {
    const [a, b] = VARIANTS.filter((v) => v.species === species);
    for (let stage = 0; stage < 5; stage += 1) {
      const shared = (variant) => seen(species, variant, stage).filter(({ name }) => !/^\w+-[a-z]/.test(name)).map(({ name }) => name).join();
      assert.equal(shared(a), shared(b), `${species}/${stage}`);
    }
  }
});

test("los modelos caben en su presupuesto de descarga", () => {
  for (const species of SPECIES) for (const part of ["", "_joven", "_adulto"]) assert.ok(statSync(url(`${species}${part}_v04`)).size < 450_000, species + part);
});

test("cada etapa de la llama cumple el contrato que permite sustituir su modelo", async () => {
  let last = 0;
  for (const [index, tier] of TIERS.entries()) {
    const meshes = await read(`${tier.asset}_v02`), names = meshes.map(({ name }) => name).join(" ");
    for (const part of ["covered", "face"]) assert.match(names, new RegExp(part), `${tier.asset}: falta ${part}`);
    assert.equal(meshes.length >= 3, true, `${tier.asset}: piel, piel cubierta y cara`);
    // La ropa se calcula sobre anatomy.json: si los huesos no coinciden, las prendas no encajarían.
    const rest = restPositions(anchorsFor(index)), bones = new Map(meshes[0].skeleton.bones.map((bone) => [bone.name, bone]));
    for (const name of BONES) {
      const at = bones.get(name)?.getWorldPosition(meshes[0].box.min.clone());
      assert.ok(at, `${tier.asset}: falta el hueso ${name}`);
      assert.ok(Math.hypot(at.x - rest[name][0], at.y - rest[name][1], at.z - rest[name][2]) < 0.02, `${tier.asset}: ${name} no coincide con anatomy.json`);
    }
    // La llama sí crece, y sus reglas no son las de las míticas.
    const height = union(meshes).max.y * tier.scale;
    assert.ok(height > last * 0.97, `${tier.asset}: alto ${height}`);
    last = height;
  }
  assert.ok(last < 2, "la Leyenda crece con moderación");
});
