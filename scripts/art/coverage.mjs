// Writes docs/OMEGAX-COVERAGE-SABER11.md from what the engine would really do.
//   node --import ./tests/helpers/register-aliases.mjs scripts/art/coverage.mjs
import { writeFile } from "node:fs/promises";
const { coverageInventory, curriculumInventory } = await import("../../lib/ai/omegax-coverage.ts");
const rows = coverageInventory();
const levels = ["curada", "calculada", "diagrama", "esquema", "generada", "texto", "sin-recurso"];
const count = (level) => rows.filter((row) => row.level === level).length;
const out = [
  "# OmegaX — inventario de cobertura Saber 11",
  "",
  "Generado por `scripts/art/coverage.mjs` desde el código (no a mano). Un tema NO está cubierto porque exista una receta genérica: el nivel dice lo que el motor haría de verdad.",
  "",
  "| Nivel | Significa | Temas |", "|---|---|---|",
  `| curada | ilustración con procedencia y licencia | ${count("curada")} |`,
  `| calculada | diagrama, gráfica o tabla con datos exactos | ${count("calculada")} |`,
  `| diagrama | relaciones con texto real (causas, instituciones, etapas) | ${count("diagrama")} |`,
  `| esquema | dibujo procedural por código, sin calidad de ilustración | ${count("esquema")} |`,
  `| generada | imagen que el modelo de difusión pinta en la clase, sin revisión por tema | ${count("generada")} |`,
  `| texto | texto real marcado en la pizarra | ${count("texto")} |`,
  `| sin-recurso | solo voz y notas | ${count("sin-recurso")} |`,
  "",
  `Total de temas medidos: ${rows.length}. Con animación real: ${rows.filter((row) => row.animated).length}. Necesitan ilustración nueva: ${rows.filter((row) => row.needsArt).length}.`,
  "",
];
let current = "";
for (const row of rows) {
  if (row.subject !== current) { current = row.subject; out.push("", "## " + current, "", "| Familia | Tema | Nivel | Animación | Necesita arte | Nota |", "|---|---|---|---|---|---|"); }
  out.push(`| ${row.family} | ${row.topic} | ${row.level} | ${row.animated ? "sí" : "no"} | ${row.needsArt ? "sí" : "no"} | ${row.note} |`);
}
const { CURRICULUM, COMPETENCIES, competencyOf } = await import("../../lib/ai/omegax-curriculum.ts");
const { SUBJECT_METHOD } = await import("../../lib/ai/omegax-class-director.ts");
const inventory = curriculumInventory();
const NAMES = { matematicas: "Matemáticas", lectura: "Lectura Crítica", sociales: "Sociales y Ciudadanas", ciencias: "Ciencias Naturales", ingles: "Inglés" };
const STATES = { 1: "No cubierto", 2: "Explicación textual", 3: "Esquema básico", 4: "Recurso visual adecuado", 5: "Ilustración validada", 6: "Con animación o interacción", 7: "Secuencia pedagógica guionizada", 8: "Validado en clase completa con el tutor real" };
out.push("", "# Matriz curricular de las cinco pruebas", "", "Competencias y porcentajes: [Guía de orientación Saber 11 2026-2, Icfes](https://www.icfes.gov.co/wp-content/uploads/2026/12/guia-orientacion-saber-11-2026-2.pdf). Las unidades, temas, metas, previos y errores habituales son un catálogo propio y amplio: **no son un temario oficial**. Meta, previos, error, método y contexto se definen por unidad; el estado, por tema.", "", "| Estado | Temas |", "|---|---:|");
for (const [k, name] of Object.entries(STATES)) out.push(`| ${k}. ${name} | ${inventory.filter((r) => r.status === Number(k)).length} |`);
out.push("", `Unidades: ${CURRICULUM.length}. Temas y sinónimos catalogados: ${inventory.length}.`);
for (const [subject, name] of Object.entries(NAMES)) {
  out.push("", `## ${name}`, "", "| Competencia | Peso | Evidencia que busca OmegaX |", "|---|---:|---|", ...COMPETENCIES[subject].map((c) => `| ${c.name} | ${c.weight} % | ${c.evidence} |`), "", "Método: " + SUBJECT_METHOD[subject].join(" → ") + ".");
  for (const unit of CURRICULUM.filter((u) => u.subject === subject)) {
    out.push("", `### ${unit.component} · ${unit.name}`, "", `- Meta: ${unit.goal}.`, `- Competencias: ${unit.competencies.map((c) => competencyOf(c).name).join("; ")}.`, `- Previos: ${unit.prior.join("; ")}.`, `- Error habitual: ${unit.mistake}.`, `- Contexto para la pregunta: ${unit.context}.`, "", "| Tema | Estado | Recurso |", "|---|---:|---|", ...inventory.filter((r) => r.unit === unit).map((r) => `| ${r.topic} | ${r.status} | ${r.resource} |`));
  }
}
await writeFile(new URL("../../docs/OMEGAX-COVERAGE-SABER11.md", import.meta.url), out.join("\n") + "\n");
console.log(Object.fromEntries(levels.map((level) => [level, count(level)])), "total", rows.length);
