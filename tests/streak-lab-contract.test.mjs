import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

const engine = read("app/dev/streak-lab/flame-engine.ts");
const page = read("app/dev/streak-lab/page.tsx");
const mascot = read("app/dev/streak-lab/StreakMascot.tsx");
const catalog = read("app/dev/streak-lab/streak-catalog.ts");

function blockBetween(source, startToken, endToken) {
  const start = source.indexOf(startToken);
  const end = source.indexOf(endToken, start + startToken.length);
  assert.ok(start >= 0 && end > start, `No se encontró el bloque: ${startToken}`);
  return source.slice(start, end);
}

test("the mascot has five monotonic evolution milestones", () => {
  const tiers = blockBetween(engine, "export const TIERS = [", "] as const;");
  for (const [days, name] of [[0, "Chispa"], [7, "Llama"], [30, "Hoguera"], [100, "Volcán"], [365, "Leyenda"]]) {
    assert.match(tiers, new RegExp(`from: ${days}, name: "${name}"`));
  }
  assert.match(engine, /export function tierIndexFor\(streak: number\)/);
  assert.match(engine, /if \(streak >= tier\.from\) index = i/);
});

test("the wardrobe has 28 items in seven slots and validates every equipped item", () => {
  const wardrobe = blockBetween(catalog, "export const WARDROBE:", "];");
  assert.equal((wardrobe.match(/item\("/g) ?? []).length, 28);
  for (const slot of ["color", "hat", "face", "top", "neck", "back", "feet"]) {
    assert.match(catalog, new RegExp(`id: "${slot}", label:`));
  }
  assert.match(catalog, /export function allowedLook\(look: Look, streak: number\)/);
  assert.match(catalog, /isUnlocked\(entry, streak\)/);
  assert.match(catalog, /export const nextReward/);
});

test("the day count exists only during celebration, never in the persistent active view", () => {
  const celebration = blockBetween(page, "{phase === \"celebrating\" && (", "</motion.div>");
  assert.match(celebration, /<RollingNumber value=\{days\}/);
  assert.match(page, /"¡Tu llama sigue encendida!"/);
  assert.doesNotMatch(page, /phase === "active"[\s\S]{0,500}RollingNumber/);
  assert.match(page, /currentStreak = phase === "frozen" \? 0 : days/);
});

test("the mascot uses one disposable canvas engine and propagates reduced-motion changes", () => {
  assert.match(mascot, /new FlameEngine\(canvas/);
  assert.match(mascot, /engine\.dispose\(\)/);
  assert.match(mascot, /engineRef\.current\?\.setReducedMotion\(reducedMotion\)/);
  assert.match(engine, /requestAnimationFrame\(loop\)/);
  assert.match(engine, /cancelAnimationFrame\(this\.raf\)/);
});

test("the laboratory is isolated from production persistence and global navigation", () => {
  assert.doesNotMatch(page, /createClient|supabase|localStorage|sessionStorage/);
  assert.doesNotMatch(page, /<GlobalNavbar|<Navbar/);
  assert.match(page, /\/dev\/streak-lab/);
});
