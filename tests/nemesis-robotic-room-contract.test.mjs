import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const component = readFileSync("components/nemesis/NemesisRoboticRoom.tsx", "utf8");
const route = readFileSync("app/aprender/sala-ia/page.tsx", "utf8");
const roomRoute = readFileSync("app/aprender/sala-ia/laboratorio/page.tsx", "utf8");
const css = readFileSync("components/nemesis/NemesisRoboticRoom.module.css", "utf8");
const hologram = readFileSync("components/nemesis/NemesisHologram.tsx", "utf8");
const menu = readFileSync("components/nemesis/NemesisCampaignMenu.tsx", "utf8");
const menuCss = readFileSync("components/nemesis/NemesisCampaignMenu.module.css", "utf8");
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

test("la primera ruta muestra el menú de campaña autenticado", () => {
  assert.match(route, /createClient/);
  assert.match(route, /auth\.getUser/);
  assert.match(route, /redirect\("\/login"\)/);
  assert.match(route, /NemesisCampaignMenu/);
  assert.doesNotMatch(route, /NemesisRoboticRoom/);
});

test("el laboratorio 3D vive en una ruta separada y autenticada", () => {
  assert.match(roomRoute, /createClient/);
  assert.match(roomRoute, /auth\.getUser/);
  assert.match(roomRoute, /redirect\("\/login"\)/);
  assert.match(roomRoute, /NemesisRoboticRoom/);
});

test("el menú cinematográfico usa el mismo holograma 3D y entra al laboratorio", () => {
  assert.match(menu, /<Canvas/);
  assert.match(menu, /<NemesisHologram/);
  assert.match(menu, /href="\/aprender\/sala-ia\/laboratorio"/);
  assert.match(menu, /href="\/aprender"/);
  assert.match(menu, /INICIAR PROTOCOLO/);
  assert.match(menuCss, /heroCanvas/);
  assert.match(menuCss, /@media \(max-width: 700px\)/);
});

test("la sala conserva una vista inmersiva y contempla safe areas y mobile", () => {
  assert.match(css, /position:\s*fixed/);
  assert.match(css, /env\(safe-area-inset/);
  assert.match(css, /max-width:\s*700px/);
});

test("el tablero mural inicia completamente vacío para el futuro motor OmegaX", () => {
  assert.match(component, /function WallBoard\(\)/);
  assert.doesNotMatch(component, /createWallDisplayTexture|gridHelper|boardTexture/);
  assert.match(component, /color="#080f14"/);
});

test("la mesa mide 1,40 m de alto y mantiene una huella más compacta", () => {
  assert.match(component, /scale=\{\[0\.72, 0\.85, 0\.72\]\}/);
  assert.match(component, /5\.72, 0\.24, 4\.5/);
  assert.match(component, /5\.39, 0\.055, 4\.17/);
  assert.doesNotMatch(component, /torusGeometry args=\{\[2\.72/);
});

test("Nemesis mide 1,69 m y queda junto al borde delantero de la mesa", () => {
  assert.match(hologram, /const targetHeight = 1\.69/);
  assert.match(component, /NemesisHologram position=\{\[2\.55, 0, 1\.05\]\}/);
  assert.match(hologram, /useGLTF/);
  assert.match(hologram, /SkeletonUtils\.clone/);
  assert.match(hologram, /AnimationMixer/);
  assert.match(hologram, /idle-subtle/);
  assert.match(hologram, /preferredClip = walking \? "walk"/);
  assert.match(hologram, /onBeforeCompile/);
  assert.match(hologram, /uNemesisColor/);
  assert.doesNotMatch(hologram, /latheGeometry|capsuleGeometry|TORSO_PROFILE/);
});

test("la CSP permite el CDN del modelo y las texturas embebidas en blob URLs", () => {
  assert.match(nextConfig, /https:\/\/cdn\.mint\.gg/);
  assert.match(nextConfig, /"img-src 'self' data: blob:"/);
  assert.match(nextConfig, /"connect-src",[\s\S]*?"blob:"/);
});

test("el holograma conserva circuito, Fresnel y escaneo de señal", () => {
  assert.match(hologram, /nemesisFresnel/);
  assert.match(hologram, /nemesisScan/);
  assert.match(hologram, /nemesisCircuit/);
  assert.match(hologram, /peakscore-nemesis-hologram-v3/);
});
