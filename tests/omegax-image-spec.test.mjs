import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
const { compileSpec, hexOf, personOf, pillsFromSpec, placePills, locatePills, sanitizeImageSpec, specToScene } = await import("../lib/ai/omegax-image-spec.ts");
const { loadCharacterReferences } = await import("../lib/ai/omegax-referencias-personajes.ts");
const { PERSONAJES } = await import("../lib/ai/omegax-personajes.ts");
const proto = await import("../lib/ai/omegax-stream-protocol.ts");

const RAW = {
  v: 1, moment: "Gaitán speaks from a balcony to a crowd with one fist raised",
  setting: { place: "balcony over a street of downtown Bogotá", year: "1948", time: "late afternoon", background: "republican facades and misty mountains" },
  subjects: [
    { who: "Jorge Eliécer Gaitán", role: "protagonist", position: "right foreground", pose: "torso turned three-quarters, right fist raised", action: "speaking into a 1940s microphone", expression: "intense" },
    { who: "market woman with a shawl", role: "secondary", position: "left midground", clothing: "long skirt, felt hat", action: "listening" },
    { who: "crowd of workers and farmers in ruanas", role: "crowd", position: "background below the balcony", action: "holding plain red flags" },
  ],
  props: ["1940s radio microphone on a stand", "plain red flags"],
  camera: { distance: "medium shot", angle: "slightly low angle", focus: "the speaker's face" },
  lighting: "warm low sun from the left", mood: "tense, hopeful", palette: ["umber", "slate blue", "olive", "dusty rose"], accent: "red",
};

test("la ficha se acepta solo si se puede dibujar", () => {
  assert.ok(sanitizeImageSpec(RAW));
  for (const roto of [null, "texto", {}, { ...RAW, moment: "x" }, { ...RAW, subjects: [] }, { ...RAW, setting: {} }, { ...RAW, subjects: [{ who: "a", position: "" }] }]) assert.equal(sanitizeImageSpec(roto), null);
  const dos = sanitizeImageSpec({ ...RAW, subjects: RAW.subjects.map((s) => ({ ...s, role: "protagonist" })) });
  assert.deepEqual(dos.subjects.map((s) => s.role), ["protagonist", "secondary", "secondary"], "un solo protagonista");
  assert.equal(sanitizeImageSpec({ ...RAW, subjects: Array.from({ length: 9 }, () => RAW.subjects[1]) }).subjects.length, 5);
});
test("el texto escrito nunca llega a la ficha y las llaves no rompen el JSON", () => {
  const s = sanitizeImageSpec({ ...RAW, props: ['newspaper with headline "WAR"', "street sign"], moment: "A {crowd} reads [a banner] with slogans in the street" });
  assert.doesNotMatch(JSON.stringify(s), /headline|slogans|[{}\[\]]"?\s*(?:crowd|a banner)/i);
  assert.match(s.props[0], /blank/);
});
test("los colores se convierten a hexadecimal y los desconocidos se descartan", () => {
  assert.equal(hexOf("umber"), "#8a5a3b"); assert.equal(hexOf("#ABCDEF"), "#abcdef"); assert.equal(hexOf("arcoíris"), null);
  assert.deepEqual(sanitizeImageSpec({ ...RAW, palette: ["umber", "arcoíris", "olive"] }).palette, ["umber", "olive"]);
  assert.deepEqual(sanitizeImageSpec({ ...RAW, palette: ["umber"] }).palette, [], "una paleta de un color se ignora");
});
test("el rostro lo escribe la clase; la ficha del sistema solo rellena cuando escribió muy poco", () => {
  const largo = "fleshy broad face with a strong jaw, olive-tan skin, tall forehead, thick black hair combed straight back, heavy dark eyebrows, heavy-lidded eyes";
  const propio = JSON.parse(compileSpec(sanitizeImageSpec({ ...RAW, subjects: [{ ...RAW.subjects[0], age: "48", look: largo, clothing: "grey double-breasted suit" }, ...RAW.subjects.slice(1)] }), { format: "json" }));
  assert.match(propio.subjects[0].description, /Jorge Eliécer Gaitán/); assert.match(propio.subjects[0].description, /grey double-breasted suit, aged 48, fleshy broad face/);
  assert.doesNotMatch(propio.subjects[0].description, /forty-five|pocket square/, "no se pisa lo que escribió la clase");
  const corto = JSON.parse(compileSpec(sanitizeImageSpec({ ...RAW, subjects: [{ ...RAW.subjects[0], look: "tall blond man" }, ...RAW.subjects.slice(1)] }), { format: "json" }));
  assert.match(corto.subjects[0].description, /forty-five/); assert.doesNotMatch(corto.subjects[0].description, /blond/);
  const sin = JSON.parse(compileSpec(sanitizeImageSpec(RAW), { format: "json" }));
  assert.match(sin.subjects[0].description, /lean athletic/); assert.doesNotMatch(sin.subjects[0].description, /flesh|fuller|heavyset/); assert.doesNotMatch(sin.subjects[0].description, /dark brown|broad nose|full lips/);
  assert.equal(personOf(sanitizeImageSpec(RAW).subjects[1]), undefined);
});
test("el JSON compilado sigue el esquema de FLUX.2 y no contiene negaciones", () => {
  const spec = sanitizeImageSpec(RAW), text = compileSpec(spec, { format: "json" }), out = JSON.parse(text);
  for (const k of ["scene", "subjects", "style", "color_palette", "lighting", "background", "composition", "camera"]) assert.ok(out[k], k);
  assert.ok(out.color_palette.every((c) => /^#[0-9a-f]{6}$/.test(c)) && out.color_palette.length === 5);
  assert.match(out.style, /professional hand-painted digital editorial illustration/i); assert.match(out.style, /semi-realistic animated human character design/i); assert.match(out.style, /distinct skull shapes, cheekbones, noses/i); assert.match(out.style, /richly grounded|lively but balanced historically grounded colors/i); assert.match(out.style, /gouache brushwork/i); assert.doesNotMatch(out.style, /storybook cartoon|muted desaturated colors|cinematic high-contrast|cross-hatching/); assert.equal(out.background, "republican facades and misty mountains"); assert.match(out.style, /plain|smooth|bare/i);
  assert.equal(out.subjects.filter((s) => s.type === "prop").length, 2);
  assert.ok(text.length <= 3400);
  assert.doesNotMatch(text, /\b(no|not|never|without|avoid|don't)\b/i, "FLUX.2 no tiene prompt negativo: todo se dice en positivo");
});
test("una ficha enorme nunca produce un JSON cortado", () => {
  const largo = "x".repeat(400), muchos = Array.from({ length: 5 }, (_, i) => ({ who: "figure number " + i, role: i ? "secondary" : "protagonist", position: "center", look: largo, clothing: largo, action: largo }));
  const text = compileSpec(sanitizeImageSpec({ ...RAW, subjects: muchos, props: Array.from({ length: 6 }, () => largo) }), { format: "json" });
  assert.ok(text.length <= 3400); if (text.startsWith("{")) assert.doesNotThrow(() => JSON.parse(text));
});
test("el formato en prosa dice lo mismo y cabe en el límite", () => {
  const prose = compileSpec(sanitizeImageSpec(RAW), { format: "prose" });
  assert.match(prose, /Jorge Eliécer Gaitán/); assert.match(prose, /#8a5a3b/); assert.match(prose, /1948/); assert.ok(prose.length <= 3400); assert.doesNotMatch(prose, /^\{/);
  assert.doesNotMatch(prose, /\b(no|not|never|without)\b/i);
});
test("el tercer personaje documentado se dibuja anónimo para no mezclar rostros", () => {
  const spec = sanitizeImageSpec({ ...RAW, subjects: ["Gaitán", "Bolívar", "Santander"].map((who, i) => ({ who, role: i ? "secondary" : "protagonist", position: "center" })) });
  const out = JSON.parse(compileSpec(spec, { format: "json" }));
  assert.match(out.subjects[0].description, /Gait/); assert.match(out.subjects[1].description, /Bol/); assert.match(out.subjects[2].description, /man of the period/);
});
test("con foto de referencia el sujeto remite a la imagen N", () => {
  const out = JSON.parse(compileSpec(sanitizeImageSpec(RAW), { format: "json", references: { 0: 2 } }));
  assert.match(out.subjects[0].description, /reference image 2/);
  assert.doesNotMatch(JSON.parse(compileSpec(sanitizeImageSpec(RAW), { format: "json" })).subjects[0].description, /reference image/);
});
test("la escena plana nombra a todos y conserva el año para el resto del sistema", () => {
  const scene = specToScene(sanitizeImageSpec(RAW));
  assert.match(scene, /Jorge Eliécer Gaitán/); assert.match(scene, /1948/); assert.ok(scene.length <= 950);
});
test("las fotos de referencia se reducen a menos de 512 px y una que falta se salta", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "refs-"));
  await writeFile(path.join(dir, "gaitan.jpg"), await sharp({ create: { width: 1200, height: 1800, channels: 3, background: "#888" } }).jpeg().toBuffer());
  const spec = sanitizeImageSpec({ ...RAW, subjects: [RAW.subjects[0], { who: "Bolívar", role: "secondary", position: "left" }, RAW.subjects[1]] });
  const { refs, indices } = await loadCharacterReferences(spec, 1, dir);
  assert.equal(refs.length, 1); assert.deepEqual(indices, { 0: 2 });
  const meta = await sharp(Buffer.from(refs[0].data)).metadata();
  assert.ok(meta.width < 512 && meta.height < 512, `${meta.width}x${meta.height}`); assert.equal(refs[0].mime, "image/png");
  assert.deepEqual((await loadCharacterReferences(spec, 0, path.join(dir, "no-existe"))).refs, []);
});
test("la clase acepta la ficha y la deriva a escena; un specimen no", () => {
  const a = proto.sanitizeOmegaXAction({ a: "image", id: "gai1", mode: "scene", caption: "Gaitán ante la multitud", prompt: "Gaitán en el balcón", spec: RAW });
  assert.ok(a.spec); assert.match(a.scene, /Gaitán|Gait/); assert.equal(a.mode, "scene");
  const roto = proto.sanitizeOmegaXAction({ a: "image", id: "gai2", mode: "scene", caption: "x", prompt: "Gaitán en el balcón de 1948", spec: { moment: "x" }, scene: "A man speaks from a balcony in a Bogotá street in 1948 to a crowd below." });
  assert.equal(roto.spec, undefined); assert.match(roto.scene, /balcony/);
  const cel = proto.sanitizeOmegaXAction({ a: "image", id: "cel1", mode: "specimen", caption: "Célula", prompt: "una célula animal", spec: RAW, scene: "One large animal cell drawn as a textbook cutaway with a nucleus and mitochondria." });
  assert.equal(cel.spec, undefined);
});
test("la ficha de Gaitán es la corregida y avisa que las demás no están verificadas", () => {
  assert.doesNotMatch(PERSONAJES.find((q) => q.id === "gaitan").looks, /brown skin|broad nose|full lips/);
});

test("una figura sola va sobre fondo blanco liso y una escena con fondo nebuloso", () => {
  const solo = JSON.parse(compileSpec(sanitizeImageSpec({ ...RAW, framing: "subject", subjects: [RAW.subjects[0]] }), { format: "json" }));
  assert.equal(solo.background, "plain white background"); assert.match(solo.style, /plain white background/); assert.match(solo.composition, /single figure/);
  const escena = JSON.parse(compileSpec(sanitizeImageSpec({ ...RAW, setting: { ...RAW.setting, background: undefined } }), { format: "json" }));
  assert.match(escena.background, /nebulous/); assert.match(escena.style, /hazy nebulous background/);
  assert.equal(sanitizeImageSpec({ ...RAW, framing: "otra cosa" }).framing, "scene");
});
test("el vestuario va antes que la cara en el sujeto que describe la clase", () => {
  const d = JSON.parse(compileSpec(sanitizeImageSpec({ ...RAW, subjects: [{ ...RAW.subjects[0], clothing: "grey double-breasted suit", look: "fleshy broad face with a strong jaw and heavy dark eyebrows" }] }), { format: "json" })).subjects[0].description;
  assert.ok(d.indexOf("grey double-breasted suit") < d.indexOf("fleshy broad face"));
});
test("los nombres de las personas documentadas salen fuera del dibujo, a lo sumo dos", () => {
  const spec = sanitizeImageSpec(RAW), pills = pillsFromSpec(spec);
  assert.deepEqual(pills.map(({ id, text, x }) => ({ id, text, x })), [{ id: "p1", text: "Jorge Eliécer Gaitán", x: 76 }]);
  assert.equal(pillsFromSpec(sanitizeImageSpec({ ...RAW, subjects: ["Gaitán", "Bolívar", "Santander"].map((who) => ({ who, role: "secondary", position: "left background" })) })).length, 2);
  assert.deepEqual(pillsFromSpec(sanitizeImageSpec({ ...RAW, subjects: [RAW.subjects[1]] })), []);
});
test("el nombre va por encima del dibujo y la flecha solo sale si se sabe dónde está la cabeza", () => {
  const nombre = { id: "p1", text: "Jorge Eliécer Gaitán", x: 76 };
  const [sinVer] = placePills([nombre]); assert.ok(sinVer.arrow === null, JSON.stringify(sinVer));
  for (const x of [2, 50, 98]) {
    const [p] = placePills(locatePills([nombre], [{ name: nombre.text, x, top: 22 }]));
    assert.ok(p.arrow && p.cy < 0, "el centro del nombre queda en el margen de arriba, no sobre la cara: " + JSON.stringify(p));
    assert.ok(p.cx - p.width / 2 >= 0 && p.cx + p.width / 2 <= 100, JSON.stringify(p));
  }
});
test("Rojas Pinilla tiene su ficha y las fichas de ejemplo son válidas y caben", async () => {
  const { readFile } = await import("node:fs/promises");
  assert.ok(personOf({ who: "General Gustavo Rojas Pinilla", role: "protagonist", position: "center" }));
  for (const f of ["rojas-pinilla-1953", "rojas-pinilla-retrato"]) {
    const spec = sanitizeImageSpec(JSON.parse(await readFile(new URL(`../scripts/ilustraciones/fichas/${f}.json`, import.meta.url), "utf8")));
    assert.ok(spec, f); const text = compileSpec(spec, { format: "json" }); assert.doesNotThrow(() => JSON.parse(text)); assert.ok(text.length <= 3400);
    assert.deepEqual(pillsFromSpec(spec).map((p) => p.text), ["Gustavo Rojas Pinilla"]);
  }
  assert.equal(sanitizeImageSpec(JSON.parse(await readFile(new URL("../scripts/ilustraciones/fichas/rojas-pinilla-retrato.json", import.meta.url), "utf8"))).framing, "subject");
});

test("calmer words keep a JSON prompt valid and leave out what a content filter refuses", async () => {
  const { calmPrompt } = await import("../lib/ai/omegax-image-spec.ts");
  const prompt = JSON.stringify({ scene: "Rioters with rifles before a burning streetcar", style: "medium shot, soft watercolor" });
  const calm = JSON.parse(calmPrompt(prompt));
  assert.doesNotMatch(calm.scene, /riot|rifle|burning/i); assert.equal(calm.style, "medium shot, soft watercolor");
});

test("the teacher never points at a picture that is not there", async () => {
  const talk = await import("../lib/ai/omegax-image-talk.ts");
  for (const line of ["Miren esta belleza de escena: el tranvía volcado.", "Fíjate bien en la imagen: el tranvía.", "¡Claro que sí! Vamos a ver el rostro de Gaitán.", "Vamos a ilustrar ese momento exacto.", "En esta ilustración está Gaitán."]) assert.equal(talk.pointsAtPicture(line), true, line);
  for (const line of ["Eso pasó el 9 de abril de 1948.", "Mira, nunca confundas causa y detonante.", "La escena política estaba dividida.", "Observa la diferencia entre los dos partidos."]) assert.equal(talk.pointsAtPicture(line), false, line);
  assert.match(talk.pictureFailedLine(true), /gratis/); assert.equal(talk.pointsAtPicture(talk.pictureFailedLine(false)), false);
});
