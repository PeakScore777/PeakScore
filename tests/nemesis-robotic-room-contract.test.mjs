import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const component = readFileSync("components/nemesis/NemesisRoboticRoom.tsx", "utf8");
const route = readFileSync("app/aprender/sala-ia/page.tsx", "utf8");
const css = readFileSync("components/nemesis/NemesisRoboticRoom.module.css", "utf8");
const hologram = readFileSync("components/nemesis/NemesisHologram.tsx", "utf8");
const nextConfig = readFileSync("next.config.ts", "utf8");

test("la sala usa el motor 3D que ya existe en PeakScore", () => {
  assert.match(component, /@react-three\/fiber/);
  assert.match(component, /@react-three\/drei/);
  assert.match(component, /three/);
});

test("la sala contiene la distribución técnica solicitada", () => {
  assert.match(component, /function ServerRack/);
  assert.match(component, /function ProjectionTable/);
  assert.match(component, /function WallBoard/);
  assert.match(component, /function CoolantVessel/);
  assert.match(component, /function CeilingAssembly/);
  assert.match(component, /function RearWallModules/);
  assert.match(component, /castShadow/);
  assert.match(component, /receiveShadow/);
});

test("la ruta de trabajo conserva autenticación y no añade un lobby", () => {
  assert.match(route, /createClient/);
  assert.match(route, /auth\.getUser/);
  assert.match(route, /redirect\("\/login"\)/);
  assert.doesNotMatch(route, /LearningCatalog|CampaignLobby/);
});

test("la vista es inmersiva y contempla safe areas y mobile", () => {
  assert.match(css, /position:\s*fixed/);
  assert.match(css, /env\(safe-area-inset/);
  assert.match(css, /max-width:\s*700px/);
});

test("el tablero mural inicia completamente vacío para el futuro motor OmegaX", () => {
  assert.match(component, /function WallBoard\(\)/);
  assert.doesNotMatch(component, /createWallDisplayTexture|gridHelper|boardTexture/);
  assert.match(component, /color="#080f14"/);
});

test("la mesa es una plataforma rectangular física, no una retícula circular flotante", () => {
  assert.match(component, /5\.72, 0\.24, 4\.5/);
  assert.match(component, /5\.39, 0\.055, 4\.17/);
  assert.doesNotMatch(component, /torusGeometry args=\{\[2\.72/);
});

test("Nemesis utiliza un humanoide real con esqueleto y animación GLB, no geometría procedural", () => {
  assert.match(component, /NemesisHologram position=/);
  assert.match(hologram, /useGLTF/);
  assert.match(hologram, /SkeletonUtils\.clone/);
  assert.match(hologram, /AnimationMixer/);
  assert.match(hologram, /idle-subtle/);
  assert.match(hologram, /preferredClip = walking \? "walk"/);
  assert.match(hologram, /onBeforeCompile/);
  assert.match(hologram, /uNemesisColor/);
  assert.doesNotMatch(hologram, /latheGeometry|capsuleGeometry|TORSO_PROFILE/);
});

test("la CSP permite cargar el GLB holográfico desde su CDN explícito", () => {
  assert.match(nextConfig, /https:\/\/cdn\.mint\.gg/);
});


test("la CSP permite que GLTFLoader/ImageBitmapLoader lea las texturas embebidas como blob URLs", () => {
  assert.match(nextConfig, /"img-src 'self' data: blob:"/);
  assert.match(nextConfig, /"connect-src",[\s\S]*?"blob:"/);
});

test("Nemesis usa altura humana de 1,69 metros y una proyección IA holográfica", () => {
  assert.match(hologram, /const targetHeight = 1\.69/);
  assert.match(hologram, /nemesisFresnel/);
  assert.match(hologram, /nemesisScan/);
  assert.match(hologram, /nemesisCircuit/);
  assert.match(hologram, /peakscore-nemesis-hologram-v3/);
  assert.match(hologram, /uNemesisColor/);
});
