import test from "node:test";
import assert from "node:assert/strict";

const palettes = await import("../lib/ai/omegax-subject-palettes.ts");
const illustration = await import("../lib/ai/orby-illustration.ts");
const dir = await import("../lib/ai/omegax-art-direction.ts");

const idOf = (text) => palettes.subjectPaletteFor(text)?.id ?? null;

test("each subject finds its colour key, in Spanish and in English", () => {
  const cases = {
    "El corazón humano y sus cuatro cámaras": "heart",
    "A cutaway of a human heart showing the four chambers": "heart",
    "Diferencia entre arterias y venas": "blood-vessels",
    "Veins return oxygen-poor blood to the heart's right side, capillaries connect them": "heart",
    "Capillaries link arteries and veins": "blood-vessels",
    "Glóbulos rojos y plaquetas": "blood-vessels",
    "Una célula animal con núcleo y mitocondrias": "animal-cell",
    "A plant cell with a cell wall and chloroplasts": "plant-cell",
    "Las neuronas y la sinapsis": "neuron",
    "La doble hélice del ADN": "dna",
    "La fotosíntesis en la hoja": "photosynthesis",
    "El ciclo del agua": "water-cycle",
    "Las capas de la Tierra: corteza, manto y núcleo externo": "earth-layers",
    "El modelo atómico de Bohr": "atom",
    "Un circuito con batería y resistor": "circuit",
    "La escala de pH y los ácidos": "ph-scale",
    "A prism splitting white light into a spectrum": "light-spectrum",
    "Mapa del relieve y las cordilleras": "map-physical",
  };
  for (const [text, id] of Object.entries(cases)) assert.equal(idOf(text), id, text);
});

test("the First World War has three keys: alliance map, street scene, trench", () => {
  assert.equal(idOf("Mapa de Europa en 1914 con la Triple Entente y las Potencias Centrales"), "ww1-map");
  assert.equal(idOf("Map of Europe in 1914: the Allied powers against the Central Powers"), "ww1-map");
  assert.equal(idOf("El atentado de Sarajevo contra el archiduque en 1914"), "ww1-scene");
  assert.equal(idOf("Soldiers in a muddy trench on the Western Front"), "ww1-trench");
  const map = palettes.subjectPaletteFor("Mapa de Europa en 1914 con la Triple Entente").clause;
  assert.match(map, /Allied powers.*blue/);
  assert.match(map, /Central Powers.*red/);
});

test("the circulation key keeps the real rule: arteries red, veins blue, the pulmonary pair is the exception", () => {
  const vessels = palettes.subjectPaletteFor("arterias y venas").clause;
  assert.match(vessels, /arteries carry oxygen-rich blood in bright red/);
  assert.match(vessels, /veins carry oxygen-poor blood in blue/);
  assert.match(vessels, /pulmonary arteries blue, pulmonary veins red/);
  const heart = palettes.subjectPaletteFor("heart").clause;
  assert.match(heart, /left atrium, left ventricle, aorta, pulmonary veins\) bright red/);
  assert.match(heart, /right atrium, right ventricle, venae cavae, pulmonary arteries\) blue/);
});

test("words from other subjects do not borrow a biology or physics key", () => {
  for (const text of [
    "Teorema de Pitágoras en un triángulo",
    "La base de un triángulo y su altura",
    "El consumidor y el productor en el mercado",
    "La resistencia indígena a la conquista",
    "A nuclear power plant on the coast",
    "El Bogotazo del 9 de abril de 1948",
    "Una situación de convivencia en el colegio",
    "Los bonos y el interés compuesto",
  ]) assert.equal(idOf(text), null, text);
});

test("every palette is short enough for the prompt budget and never asks for writing", () => {
  assert.ok(palettes.SUBJECT_PALETTES.length >= 20);
  for (const palette of palettes.SUBJECT_PALETTES) {
    assert.ok(palette.clause.startsWith("Color key:"), palette.id);
    assert.ok(palette.clause.length <= 470, palette.id + " " + palette.clause.length);
    assert.doesNotMatch(palette.clause, /\b(label|caption|text|letters|words)\b/i, palette.id);
    assert.ok(Object.keys(palette.colors).length >= 3, palette.id);
    for (const hex of Object.values(palette.colors)) assert.match(hex, /^#[0-9a-f]{6}$/i, palette.id);
  }
  const ids = palettes.SUBJECT_PALETTES.map((palette) => palette.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("the class prompt carries the colour key whole, drops the house palette, and keeps the no-text clause", () => {
  const heart = illustration.buildOrbyIllustrationPrompt({
    mode: "specimen",
    scene: "A cutaway of a human heart showing the four chambers, large and centered",
    elements: [{ label: "a", region: "left", description: "right atrium receiving oxygen-poor blood" }, { label: "b", region: "right", description: "left ventricle with a thick muscular wall" }],
  }, "omegax-class");
  assert.match(heart, /Color key: oxygen-rich side/);
  assert.ok(heart.endsWith(illustration.OMEGAX_CLASS_NO_TEXT + "."));
  assert.ok(heart.length <= 1_780, String(heart.length));

  const trench = illustration.buildOrbyIllustrationPrompt({ mode: "scene", scene: "British soldiers on the fire step of a muddy trench, a periscope above the sandbag parapet, barbed wire beyond", elements: [] }, "omegax-class");
  assert.match(trench, /Color key: churned mud/);
  assert.doesNotMatch(trench, /ochre, terracotta, sage green/);
  assert.match(trench, /using exactly the colors of the color key/);
  assert.ok(trench.endsWith(illustration.OMEGAX_CLASS_NO_TEXT + "."));

  const plain = illustration.buildOrbyIllustrationPrompt({ mode: "scene", scene: "A girl hands a book to a friend in a sunny courtyard", elements: [] }, "omegax-class");
  assert.doesNotMatch(plain, /Color key:/);
  assert.match(plain, /Professional editorial illustration/);
  assert.match(plain, /neither photorealistic nor a movie still, neither a 3D or video game render nor a childish cartoon/);
});

test("a long scene is trimmed before the colour key is, and the prompt stays inside its budget", () => {
  const longScene = "Cross-section of a human heart. " + "The wall of the chamber is drawn with many careful fibres and small details, ".repeat(14);
  const prompt = illustration.buildOrbyIllustrationPrompt({ mode: "scene", scene: longScene, elements: [] }, "omegax-class");
  assert.match(prompt, /Color key: oxygen-rich side[^]*coronary vessels small red and blue branches on the surface\./);
  assert.ok(prompt.length <= 1_780, String(prompt.length));
  assert.ok(prompt.endsWith(illustration.OMEGAX_CLASS_NO_TEXT + "."));
});

test("the art brief uses the subject key as its palette", () => {
  const brief = dir.compileArtBrief({ topic: "Mapa de Europa en 1914: Triple Entente y Potencias Centrales" });
  assert.match(brief.palette, /Allied powers/);
  assert.doesNotMatch(brief.palette, /^Color key:/);
  const generic = dir.compileArtBrief({ topic: "Una situación de convivencia" });
  assert.equal(generic.palette, dir.ART_TEMPLATES["character-situation"].palette);
  assert.ok(dir.renderArtPrompt(brief).length <= 1_300);
});
