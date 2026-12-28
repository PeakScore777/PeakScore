import { optionValue } from "@/lib/ai/omegax-verify";
import { COMPETENCIES, competencyOf, curriculumFor, type CurriculumUnit } from "@/lib/ai/omegax-curriculum";
import { conceptKey, dueReviews, LADDER, type MasteryBook } from "@/lib/ai/omegax-mastery";
import type { PedagogyPhase } from "@/lib/ai/omegax-pedagogy";
import type { SaberSubject } from "@/lib/ai/omegax-resource-plan";

/**
 * The class director: one compact directive per block that ties the curriculum unit, the competency being trained, the
 * method of THAT subject and the student's level. It travels in `teaching` with every request of the real class.
 */
export const SUBJECT_METHOD: Record<Exclude<SaberSubject, "general">, string[]> = {
  matematicas: ["problema", "interpretación de datos y de lo que se pide", "estrategia", "procedimiento explicando cada operación", "gráfico o figura", "comprobación e interpretación del resultado", "práctica en otro contexto"],
  ciencias: ["fenómeno observable y pregunta", "hipótesis del estudiante", "modelo o estructura en su ilustración", "mecanismo: causa y efecto", "evidencia o datos", "predicción si cambia una condición", "aplicación e indagación"],
  sociales: ["contexto, lugar y tiempo", "actores e intereses", "fuentes y mapa", "causas de fondo y detonante", "desarrollo", "perspectivas enfrentadas, sin decirle qué opinar", "consecuencias y relación con hoy"],
  lectura: ["lectura del texto completo", "información explícita", "relación de ideas y conectores", "inferencia", "tesis y argumentos", "evaluación de intención y validez", "justificación de la respuesta con una frase del texto"],
  ingles: ["contexto o situación", "vocabulario necesario", "estructura lingüística", "comprensión del texto en inglés", "práctica comunicativa", "evaluación con el formato de una de las siete partes"],
};
const PHASE_STEP: Record<PedagogyPhase, number> = { diagnostico: 0, explicacion: 0.3, ejemplo: 0.5, guiada: 0.65, retroalimentacion: 0.65, recuperacion: 0.8, autoexplicacion: 0.8, repaso: 0.9, icfes: 1 };

/** The competency to train now: the unit's main one while learning, then the one with most weight among the unit's own. */
export function competencyForPhase(unit: CurriculumUnit, phase: PedagogyPhase) {
  const own = unit.competencies.map(competencyOf).filter((c) => c !== undefined);
  return phase === "icfes" || phase === "repaso" ? [...own].sort((a, b) => b.weight - a.weight)[0] : own[0];
}

export function classDirective(input: { topic: string; subject?: string | null; concept?: string; phase: PedagogyPhase; block: number; book: MasteryBook; now: number }): string {
  const match = curriculumFor((input.concept ?? "") + " ", input.subject) ?? curriculumFor(input.topic, input.subject);
  const subjectLabel = input.subject ?? "";
  const lines: string[] = [];
  if (match) {
    const { unit } = match;
    const competency = competencyForPhase(unit, input.phase);
    const method = SUBJECT_METHOD[unit.subject as Exclude<SaberSubject, "general">];
    // Explaining lasts several blocks: the step advances with them, but practice phases never fall back to the beginning.
    const base = Math.round(PHASE_STEP[input.phase] * (method.length - 1));
    const step = input.phase === "explicacion" ? Math.min(method.length - 3, base + Math.floor(input.block / 2)) : base;
    lines.push(`UNIDAD: ${unit.name}. Meta: ${unit.goal}. Competencia ahora: ${competency?.name} (${competency?.weight} % de la prueba); evidencia que buscas: ${competency?.evidence}.`);
    lines.push(`MÉTODO DE LA MATERIA: ${method.map((name, i) => (i === step ? "▶" + name.toUpperCase() : name)).join(" → ")}.`);
    if (input.phase === "diagnostico" || input.phase === "explicacion") lines.push(`Previos que debe tener (explica solo el que le falte, en dos frases): ${unit.prior.join("; ")}.`);
    lines.push(`Error habitual que debes prevenir o detectar: ${unit.mistake}.`);
    if (input.phase === "icfes") lines.push(`PREGUNTA POR EVIDENCIAS: contexto original (p. ej. ${unit.context}), una sola tarea que exija esa evidencia, cuatro opciones de longitud parecida, una correcta, y cada distractor nacido de un error concreto (uno de ellos, el habitual). En "skill" escribe la competencia. Al corregir, di qué error lleva a cada opción falsa.`);
  }
  const record = input.concept ? input.book[conceptKey(subjectLabel, input.concept)] : undefined;
  if (record) {
    lines.push(`DOMINIO DE «${record.concept}»: nivel ${record.level}/6 (${LADDER[record.level]}). Siguiente meta: ${LADDER[Math.min(6, record.level + 1)]}.` + (record.errors.length ? ` Falló antes en: ${[...new Set(record.errors.slice(-3).map((e) => e.skill))].join("; ")}; refuerza eso, no todo el tema.` : ""));
  }
  if (input.phase === "diagnostico" || input.phase === "repaso") {
    const due = dueReviews(input.book, subjectLabel, input.now, input.concept).slice(0, 2);
    if (due.length) lines.push(`REPASO ESPACIADO pendiente de otras clases (una pregunta corta, sin reexplicar): ${due.map((r) => r.concept).join("; ")}.`);
  }
  return lines.join("\n");
}

/** Deterministic checks on a finished question. Not a judgement of its quality: only defects that can be read from the text. */
export function questionDefects(question: { stem: string; context: string; options: Record<string, string> }): string[] {
  const options = Object.values(question.options).map((o) => o.trim());
  // Signs and symbols count: «-2» and «2» are different answers.
  const flat = options.map((o) => o.toLowerCase().replace(/−/g, "-").replace(/\s+/g, " ").replace(/\.$/, "").trim());
  const defects: string[] = [];
  if (new Set(flat).size < options.length) defects.push("opciones repetidas");
  // "1/2" and "0,5" are the same answer written twice: two right options.
  const values = options.map(optionValue);
  if (!defects.length && values.some((a, i) => a && values.some((b, j) => j > i && b && a.unit === b.unit && Math.abs(a.value - b.value) < 1e-9 * Math.max(1, Math.abs(a.value))))) defects.push("opciones repetidas");
  if (flat.some((o) => /^(todas|ninguna) (de )?las anteriores$|^(all|none) of the above$/.test(o))) defects.push("todas/ninguna de las anteriores");
  const lengths = options.map((o) => o.length).sort((a, b) => b - a);
  if (lengths[0] > 40 && lengths[0] > lengths[1] * 1.8) defects.push("una opción mucho más larga que las demás");
  return defects;
}
export const competencyTotals = () => Object.fromEntries(Object.entries(COMPETENCIES).map(([k, list]) => [k, list.reduce((n, c) => n + c.weight, 0)]));
