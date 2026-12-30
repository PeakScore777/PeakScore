import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const read = (p) => readFileSync(p, "utf8");
const page = read("app/aprender/sala-ia/page.tsx");
const experience = read("components/nemesis/NemesisExperience.tsx");
const stage = read("components/nemesis/three/RoomStage.tsx");
const room = read("components/nemesis/three/RoomModel.tsx");
const lobby = read("components/nemesis/Lobby.tsx");
const actor = read("lib/nemesis/three/actor.ts");
const config = read("next.config.ts");

const glb = (p) => {
  const b = readFileSync(p);
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString("utf8"));
};

test("la ruta exige sesión y entra por el lobby; el laboratorio ya no se abre sin pasar por la campaña", () => {
  assert.match(page, /auth\.getUser/);
  assert.match(page, /redirect\("\/login"\)/);
  assert.match(page, /<NemesisExperience userId=\{user\.id\}/);
  assert.match(experience, /start = "lobby"/);
  assert.match(read("app/aprender/sala-ia/laboratorio/page.tsx"), /redirect\("\/aprender\/sala-ia"\)/);
});

test("los bancos de prueba no existen en producción", () => {
  assert.match(read("app/dev/nemesis/layout.tsx"), /NODE_ENV === "production"\) notFound\(\)/);
});

test("el lobby ofrece las cuatro opciones reales y pide confirmación antes de borrar", () => {
  for (const label of ["Continuar campaña", "Nueva campaña", "Archivos", "Regresar a PeakScore"]) assert.ok(lobby.includes(label), label);
  assert.match(lobby, /if \(campaign\) \{\s*setView\("confirm"\)/);
});

test("todo el arte 3D es local: ninguna CDN externa ni URL blob: de la que dependa la sala", () => {
  for (const source of [actor, room, stage, config]) assert.doesNotMatch(source, /cdn\.mint\.gg/);
  for (const f of ["character/nemesis.glb", "room/room.glb"]) assert.equal((glb(`public/nemesis/${f}`).images ?? []).length, 0, f);
  for (const f of ["light-2k.webp", "light-1k.webp", "env.webp", "leds.json"]) assert.ok(existsSync(`public/nemesis/room/${f}`), f);
});

test("si una textura falla la sala conserva luz propia y el personaje un tono plano", () => {
  assert.match(room, /if \(!light\) m\.emissive/);
  assert.match(actor, /return flat\(\)/);
});

test("la sala usa luz horneada: solo las luces de Nemesis son dinámicas", () => {
  assert.doesNotMatch(room, /pointLight|PointLight|SpotLight|DirectionalLight/);
  assert.doesNotMatch(stage, /<(point|spot|directional)Light/);
  const g = glb("public/nemesis/room/room.glb");
  assert.ok(g.meshes.flatMap((m) => m.primitives).length <= 16, "pocas llamadas de dibujo");
  assert.ok(g.meshes.flatMap((m) => m.primitives).filter((p) => p.attributes.TEXCOORD_1 !== undefined).length >= 9, "UV de lightmap");
});

test("el tablero nace vacío y dibuja dentro de la escena, no con HTML encima", () => {
  const board = read("lib/nemesis/three/board-renderer.ts");
  // lamina y tinta son texturas del cristal, y la tinta empieza transparente
  assert.match(board, /new THREE\.DataTexture\(new Uint8Array\(width \* this\.canvas\.height \* 4\)/);
  assert.match(board, /copyTextureToTexture/);
  assert.match(stage, /new BoardRenderer/);
  assert.doesNotMatch(stage, /<Html/);
});

test("la licencia de los recursos externos queda registrada", () => {
  const doc = read("docs/NEMESIS_SALA_ROBOTICA_IMPLEMENTACION.md");
  for (const s of ["MPFB", "Mesh2Motion", "CC0", "OFL"]) assert.ok(doc.includes(s), s);
  assert.ok(readdirSync("public/nemesis/fonts").some((f) => f.startsWith("OFL")));
});
