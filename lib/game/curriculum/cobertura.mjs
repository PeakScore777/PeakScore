// @ts-check
/**
 * Cobertura curricular verificable: cuenta conceptos y preguntas reales del
 * banco por tema, componente, competencia y prueba. Un tema sin contenido
 * aparece como pendiente; no se simula cobertura.
 */
import { SABER11 } from "./saber11.mjs";
import { competenciaOf, topicOf } from "./mapa.mjs";

/**
 * @param {{ id: string; tema: string }[]} conceptos
 * @param {{ id: string; conceptos: string[]; competencia?: string }[]} aplicar
 */
export function coverage(conceptos, aplicar) {
  /** @type {Map<string, { conceptos: number; preguntas: number; aplicar: number }>} */
  const byTopic = new Map();
  const byComp = new Map();
  const temaDe = new Map();
  const sinClasificar = [];
  /** @param {Map<string, { conceptos: number; preguntas: number; aplicar: number }>} m @param {string} k @param {"conceptos" | "preguntas" | "aplicar"} field */
  const bump = (m, k, field, n = 1) => {
    const cur = m.get(k) ?? { conceptos: 0, preguntas: 0, aplicar: 0 };
    cur[field] += n;
    m.set(k, cur);
  };
  for (const c of conceptos) {
    const topic = topicOf(c.id, c.tema);
    if (!topic) { sinClasificar.push(c.id); continue; }
    temaDe.set(c.id, topic);
    bump(byTopic, topic, "conceptos");
    // Cada concepto genera dos preguntas: reconocer y definir.
    bump(byTopic, topic, "preguntas", 2);
    const comp = competenciaOf(topic, "reconocer", c.id);
    if (comp) bump(byComp, comp, "preguntas", 2);
  }
  for (const a of aplicar) {
    const topic = temaDe.get(a.conceptos[0]);
    if (!topic) continue;
    bump(byTopic, topic, "aplicar");
    bump(byTopic, topic, "preguntas");
    const comp = a.competencia ?? competenciaOf(topic, "aplicar", a.conceptos[0]);
    if (comp) bump(byComp, comp, "preguntas");
  }

  const pruebas = SABER11.map((p) => {
    const temas = p.componentes.flatMap((c) => c.temas.map((t) => ({ id: t.id, nombre: t.nombre, componente: c.id, ...(byTopic.get(t.id) ?? { conceptos: 0, preguntas: 0, aplicar: 0 }) })));
    const competencias = p.competencias.map((c) => ({ id: c.id, nombre: c.nombre, preguntas: byComp.get(c.id)?.preguntas ?? 0 }));
    const cubiertos = temas.filter((t) => t.conceptos > 0).length;
    return {
      id: p.id,
      nombre: p.nombre,
      temas,
      competencias,
      temasCubiertos: cubiertos,
      temasTotales: temas.length,
      pendientes: temas.filter((t) => t.conceptos === 0).map((t) => t.nombre),
      competenciasSinContenido: competencias.filter((c) => c.preguntas === 0).map((c) => c.nombre),
    };
  });
  return { pruebas, sinClasificar };
}
