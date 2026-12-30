import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { CATALOGO, instruccion } from "../scripts/ilustraciones/catalogo.mjs";
import { W, H, borde, capas, ficha, leerRevision } from "../scripts/ilustraciones/lamina.mjs";
import { MODELOS, leerEnv, neuronas, pintar } from "../scripts/omegax-ilustraciones.mjs";
const { liveLayers, LIBRARY_KEYS } = await import("../lib/ai/drawing/library.ts");
const { usablePictures } = await import("../lib/ai/drawing/painted.ts");

test("cada escena usa las mismas capas y partes que la pizarra", () => {
  for (const [k, e] of Object.entries(CATALOGO)) {
    assert.ok(LIBRARY_KEYS.includes(k), k); assert.deepEqual(e.capas, liveLayers(k, { kind: "scene" }).map((l) => [...l.parts]), k);
    for (const p of Object.keys(e.partes)) assert.ok(e.capas.flat().includes(p), k + ": " + p);
    for (const p of e.debe) assert.ok(e.partes[p], k + ": " + p);
    assert.match(instruccion(e), /watercolor/); assert.match(instruccion(e), /different individual/);
  }
  assert.equal(CATALOGO["gaitan-1948"].aprobar, true);
});
test("solo se acepta lo que la revisión ve; lo imprescindible que falta se dice", () => {
  const e = CATALOGO["septima-1948"], r = leerRevision(JSON.stringify({ parts: [{ id: "tranvia", visible: false, box_2d: [1, 1, 500, 500] }, { id: "humo", visible: true, box_2d: [0, 100, 300, 900] }, { id: "inventado", visible: true, box_2d: [0, 0, 500, 500] }, { id: "incendio", visible: true, box_2d: [0, 0, 2000, 9] }], repeated_people: true }), e);
  assert.deepEqual(r.cajas, { humo: [[150, 0, 1200, 270]] }); assert.deepEqual(r.faltan, ["tranvia", "incendio", "protesta"]); assert.deepEqual(r.avisos, ["hay personas repetidas"]); assert.equal(leerRevision("nada", e), null);
});
test("las capas: tinta, color por zonas y la escena completa, sin rectángulo en los bordes", async () => {
  const img = await sharp({ create: { width: 760, height: 456, channels: 3, background: "#b06030" } }).png().toBuffer(), e = CATALOGO["septima-1948"], cajas = { tranvia: [[500, 400, 300, 200]] }, c = await capas(img, e, cajas);
  assert.equal(c.length, e.capas.length); assert.equal(c[2], null); assert.ok(c[1].caja[2] < 600 && c[1].caja[0] > 400);
  assert.equal(borde(0, 400), 0); assert.equal(borde(W / 2, H / 2), 1); assert.ok(c[3].caja[2] > W * 0.9);
  const f = ficha("septima-1948", e, c, cajas, { modelo: "prueba" }); assert.deepEqual(f.anclas.tranvia, [650, 568]); assert.equal(f.pasos[2], null); assert.match(f.pasos[0].f, /^\/omegax\/ilustraciones\//);
});
test("la petición a Cloudflare: Klein 9B, multipart, sin clave en los errores y cerrada sin plan gratuito confirmado", async () => {
  const env = { CLOUDFLARE_ACCOUNT_ID: "a".repeat(32), CLOUDFLARE_API_TOKEN: "secreto-x", PEAKSCORE_CLOUDFLARE_FREE_TIER_CONFIRMED: "true" }, base = { env, modelo: "klein9b", prompt: "p", semilla: 1 }; let visto;
  assert.equal((await pintar({ ...base, pedir: async (u, o) => { visto = [u, o]; return Response.json({ result: { image: Buffer.from("ok").toString("base64") } }); } })).toString(), "ok");
  assert.ok(visto[0].endsWith(MODELOS.klein9b)); assert.equal(visto[1].body.get("seed"), "1");
  await assert.rejects(pintar({ ...base, pedir: async () => Response.json({ errors: [{ message: "quota" }] }, { status: 429 }) }), (x) => /429: quota/.test(x.message) && !x.message.includes("secreto"));
  await assert.rejects(pintar({ ...base, env: { ...env, PEAKSCORE_CLOUDFLARE_FREE_TIER_CONFIRMED: "false" }, pedir: () => assert.fail("no debe pedir") }), /Workers Free/);
  assert.ok(neuronas("klein9b", 0) * 5 < 10_000); assert.equal(leerEnv(['A="b" ', "C=d # x"]).C, "d");
});
test("un retrato sin aprobar no llega a la clase", () => { assert.deepEqual(Object.keys(usablePictures({ a: { aprobada: false }, b: { aprobada: true }, c: {} })), ["b", "c"]); });

// ── la clase pinta la historia ──
const per = await import("../lib/ai/omegax-personajes.ts"), ill = await import("../lib/ai/orby-illustration.ts"), plan = await import("../lib/ai/omegax-resource-plan.ts"), mod = await import("../lib/ai/omegax-modality.ts"), { paintHistory } = await import("../lib/ai/omegax-historia.ts");
const { ESTILO } = await import("../scripts/ilustraciones/catalogo.mjs");
test("Bolívar llega al modelo con su nombre y sus rasgos, en el estilo de historia, y nunca recortado", () => {
  const long = "Simón Bolívar at thirty-six leads his soldiers over a frozen mountain pass in 1819, " + "tired soldiers in torn cloaks, mules and mist, ".repeat(16);
  const out = ill.buildOrbyIllustrationPrompt({ scene: long.slice(0, 940), elements: [], mode: "scene" }, "omegax-class");
  assert.ok(out.length <= 1800, String(out.length)); assert.match(out, /^Simón Bolívar, historical figure drawn true to his documented portraits/); assert.match(out, /receding curly black hair/); assert.match(out, /soft digital watercolor/i); assert.match(out, /no signatures/);
  assert.equal(ESTILO, per.OMEGAX_HISTORY_STYLE + ".");
  assert.deepEqual(per.personajesEn("the crowd in Plaza de Bolívar in 1948"), []); assert.equal(per.personajesEn("Bolívar")[0].id, "bolivar");
  assert.match(per.personajesClause(per.personajesEn("Policarpa")), /her documented/); assert.match(per.personajesCredit(per.personajesEn("Policarpa")), /imaginado/); assert.equal(per.personajesCredit([]), "");
  assert.doesNotMatch(ill.buildOrbyIllustrationPrompt({ scene: "A large animal cell cut open, pink membrane", elements: [], mode: "specimen" }, "omegax-class"), /animated-film artist/);
});
test("cualquier tema de historia pide ilustración; el mapa, la matemática y la célula siguen con lo suyo", () => {
  const e = (topic, subject = "Ciencias Sociales") => plan.planResource({ topic, subject }).engine;
  for (const t of ["La vida de Simón Bolívar", "La batalla de Boyacá", "El Bogotazo", "La Revolución Francesa", "Policarpa Salavarrieta"]) assert.equal(e(t), "runtime-image", t);
  assert.equal(e("El relieve de Colombia"), "map"); assert.equal(e("la función cuadrática", "Matemáticas"), "plot"); assert.equal(e("la célula animal", "Ciencias Naturales"), "painted-art");
});
test("una escena de historia se pinta completa siempre: la escena por capas no vuelve ni de respaldo", () => {
  const state = { ...mod.createPlanEnforcementState(), paint: paintHistory }, p = mod.planVisualStrategy({ topic: "El Bogotazo" }), sc = { a: "science", id: "g", kind: "scene", items: ["sarajevo"] };
  const r = mod.enforceVisualPlan(p, sc, state); assert.equal(r.action.a, "image"); assert.match(r.action.scene, /Sarajevo/); assert.equal(paintHistory("scene", ["gaitan"]).key, "gaitan-1948", "sin dibujo hecho a mano: se genera completa"); assert.ok(r.action.scene.length <= 1000); assert.equal(r.fallback, undefined);
  for (const old of [{ kind: "history" }, { kind: "trench" }, { kind: "scene", items: ["corte"] }, { kind: "scene", items: ["gaitan"] }, { kind: "scene", items: ["posguerra"] }]) assert.equal(mod.enforceVisualPlan(p, { a: "science", id: "h", ...old }, state).action.a, "image", JSON.stringify(old));
  assert.equal(mod.enforceVisualPlan(p, { a: "science", id: "d", kind: "scene", items: ["domino"] }, state).action.kind, "timeline"); assert.equal(mod.enforceVisualPlan(p, { a: "science", id: "k", kind: "scene", items: ["corazon"] }, state).action.kind, "scene", "el corazón sí es un dibujo de la pizarra");
  const ficha = { a: "image", id: "g1", mode: "scene", caption: "Gaitán", prompt: "asesinato de Gaitán en el Bogotazo", spec: { v: 1 } }; assert.equal(mod.enforceVisualPlan(p, ficha, state).action, ficha, "la ficha de Gemini pasa tal cual");
  assert.equal(mod.enforceVisualPlan(p, { a: "science", id: "c", kind: "cell" }, state).action.a, "science");
});
