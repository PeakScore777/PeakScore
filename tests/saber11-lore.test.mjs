import { test } from "node:test";
import assert from "node:assert/strict";
import { narrarConceptoSaber11, rutaNarrativaSaber11 } from "../lib/game/server/saber11-lore.mjs";
import { SABER11_CONCEPTOS } from "../lib/game/server/saber11-extension.mjs";
import { SABER11_AMPLIACION_CONCEPTOS } from "../lib/game/server/saber11-ampliacion.mjs";
import { SABER11_PROFUNDIDAD_CONCEPTOS } from "../lib/game/server/saber11-profundidad.mjs";
import { SABER11_EXTREMO_CONCEPTOS } from "../lib/game/server/saber11-extremo.mjs";

const conceptos = [
  ...SABER11_CONCEPTOS,
  ...SABER11_AMPLIACION_CONCEPTOS,
  ...SABER11_PROFUNDIDAD_CONCEPTOS,
  ...SABER11_EXTREMO_CONCEPTOS,
];

test("cada concepto activo conserva su explicación y recibe una escena de El Dorado", () => {
  assert.ok(conceptos.length >= 200, "el banco Saber 11 debe conservar sus cuatro capas");
  for (const concepto of conceptos) {
    const reverso = narrarConceptoSaber11(concepto);
    const ruta = rutaNarrativaSaber11(concepto);
    assert.ok(reverso.includes(concepto.reverso), `se perdió la explicación original de ${concepto.id}`);
    assert.ok(reverso.includes("Prueba de campo"), `falta transferencia para ${concepto.id}`);
    assert.ok(ruta.ruta && ruta.lugar && ruta.personaje, `falta contexto narrativo para ${concepto.id}`);
    assert.notEqual(ruta.ruta, "Esquirla de la Ciudad del Saber", `área sin asignar para ${concepto.id}`);
  }
});

test("las siete áreas de Saber 11 tienen una ruta narrativa propia", () => {
  const areas = [
    "s11-matematicas",
    "s11-fisica",
    "s11-quimica",
    "s11-biologia",
    "s11-lectura",
    "s11-sociales",
    "s11-ingles",
  ];
  for (const area of areas) {
    const concepto = conceptos.find((item) => item.tema === area);
    assert.ok(concepto, `falta contenido activo para ${area}`);
    const ruta = rutaNarrativaSaber11(concepto);
    assert.ok(ruta.personaje && ruta.lugar, `falta personaje o lugar para ${area}`);
  }
});

test("la dificultad curricular cambia el rango narrativo de la esquirla", () => {
  const base = { tema: "s11-matematicas", frente: "Prueba de ruta", reverso: "Regla intacta" };
  assert.equal(rutaNarrativaSaber11({ ...base, prioridad: 2 }).sello, "Esquirla de la Primera Ruta");
  assert.equal(rutaNarrativaSaber11({ ...base, prioridad: 3 }).sello, "Sello de las Ruinas");
  assert.equal(rutaNarrativaSaber11({ ...base, prioridad: 4 }).sello, "Núcleo del Umbral");
});

test("la mecánica del mundo se enseña desde la guardia de los caminos", () => {
  const concepto = { tema: "s11-fisica", id: "s11-fis-mruv", frente: "Movimiento uniformemente variado", reverso: "La aceleración es constante.", prioridad: 3 };
  const ruta = rutaNarrativaSaber11(concepto);
  const reverso = narrarConceptoSaber11(concepto);
  assert.match(ruta.personaje, /Sargento Abril/);
  assert.match(ruta.lugar, /Caminos de la expedición/);
  assert.match(reverso, /fuerzas externas/);
  assert.match(reverso, /aceleración/);
});
