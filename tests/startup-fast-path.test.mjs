import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const pkg = JSON.parse(read("package.json"));
const layout = read("app/layout.tsx");
const css = read("app/globals.css");
const qpdfCheck = read("scripts/ensure-qpdf-compress.mjs");

test("Next dev/build do not run automatic dependency-install lifecycle hooks", () => {
  assert.equal(pkg.scripts.dev, "next dev");
  assert.doesNotMatch(pkg.scripts["dev:clean"], /--webpack/);
  for (const hook of ["predev", "predev:clean", "prebuild"]) {
    assert.equal(pkg.scripts[hook], undefined, hook + " must not block startup/build");
  }
});

test("the root layout does not fetch Google Fonts during compilation", () => {
  assert.doesNotMatch(layout, /next\/font\/google/);
  assert.doesNotMatch(layout, /Press_Start_2P|Silkscreen|Kalam|Caveat|FontResumeRecovery/);
});

test("no component downloads fonts from Google during compilation", () => {
  for (const path of ["components/Hero.tsx", "components/perfil/tu-rango/RankCard.tsx", "components/perfil/tu-rango/TuRango.tsx"]) {
    assert.doesNotMatch(read(path), /next\/font\/google/, path);
  }
  assert.match(css, /font-family: "Press Start 2P";[^}]*url\("\.\/fonts\//);
  assert.match(css, /font-family: "Silkscreen";[^}]*url\("\.\/fonts\//);
});

test("font variables resolve through local system stacks", () => {
  const variables = [
    "--font-geist-sans", "--font-geist-mono", "--font-press-start", "--font-silkscreen",
    "--font-handwriting", "--font-omx-hand",
    "--font-name-classic", "--font-name-tempo", "--font-name-sakura", "--font-name-jellybean",
    "--font-name-modern", "--font-name-medieval", "--font-name-premium", "--font-name-pixel",
    "--font-name-vampyre", "--font-name-monkey", "--font-name-mainframe", "--font-name-headbang",
    "--font-name-display", "--font-name-editorial", "--font-name-elegant", "--font-name-geometric",
    "--font-name-retro", "--font-name-handwritten", "--font-name-signature", "--font-name-techno",
    "--font-name-rounded", "--font-name-stencil", "--font-name-discord-display", "--font-name-creator-sans",
    "--font-name-stream-mono", "--font-name-street-block", "--font-name-action-condensed",
    "--font-name-cyber-racer", "--font-name-epic-rpg",
  ];
  for (const variable of variables) {
    assert.ok(css.includes(variable + ":"), variable);
  }});

test("the qpdf preflight is local and never installs packages or clears Next cache", () => {
  assert.doesNotMatch(qpdfCheck, /spawnSync|npm\s+install|rmSync|fetch\s*\(/);
  assert.match(qpdfCheck, /process\.exit\(0\)/);
});
