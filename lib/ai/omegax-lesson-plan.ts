/**
 * OmegaX lesson plan 2.0: the class is decided BEFORE anyone speaks.
 *
 * A plan is data: topic, objective, prerequisites, concepts, an ordered list of
 * segments (each with spoken text, written text, one visual action and its
 * start/end conditions) and mastery criteria. The runtime walks the segments;
 * it can skip, expand or swap them from what the student shows, but it never
 * improvises a class with no plan.
 *
 * What this module does NOT claim: it does not make the tutor's voice better
 * or validate Gemini Live. It is the pure model the class engine can run on
 * and the tests can drive with a simulated student.
 */
import { planResource, subjectOf, type ResourcePlan } from "./omegax-resource-plan";

export type SegmentOp = "narrate" | "write" | "draw" | "show" | "highlight" | "zoom" | "animate" | "ask" | "assess" | "re-explain";

export type SegmentState = "pending" | "speaking" | "interrupted" | "done" | "skipped";

export type LessonSegment = {
  id: string;
  op: SegmentOp;
  concept: string;
  objective: string;
  spoken: string;
  written?: string;
  /** Visual action: `reuse` points at something already on the board and never draws it again. */
  visual?: { kind: "create" | "reuse" | "highlight" | "zoom" | "animate" | "compare"; target: string; resource?: ResourcePlan };
  /** Board element this segment affects (idempotency key: the same id is never applied twice). */
  element?: string;
  startsWhen: string;
  endsWhen: string;
  /** Voice may be cut here? A question being timed is not interruptible. */
  interruptible: boolean;
  /** What to do if the segment was cut: re-say it, resume after the cut sentence, or just continue. */
  recovery: "repeat-sentence" | "resume-visual" | "continue";
  state: SegmentState;
};

export type LessonPlan = {
  topic: string;
  subject: string;
  objective: string;
  prerequisites: string[];
  concepts: string[];
  examples: Array<{ kind: "guiado" | "asistido" | "independiente" | "contextual-saber11"; prompt: string }>;
  checks: string[];
  icfesApplication: string;
  mastery: string[];
  segments: LessonSegment[];
};

export type PlanInput = {
  topic: string;
  subject?: string;
  concepts?: string[];
  prerequisites?: string[];
  objective?: string;
  icfes?: string;
};

const slug = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "tema";

function seg(partial: Omit<LessonSegment, "state" | "interruptible" | "recovery"> & Partial<Pick<LessonSegment, "interruptible" | "recovery">>): LessonSegment {
  return { interruptible: true, recovery: "repeat-sentence", ...partial, state: "pending" };
}

/**
 * Builds the plan. Concepts come from the caller (the class planner or the
 * curriculum table); when none are given the plan has a single concept so it
 * never invents subject matter it was not told.
 */
export function buildLessonPlan(input: PlanInput): LessonPlan {
  const subject = subjectOf(input.topic, input.subject);
  const concepts = (input.concepts?.length ? input.concepts : [input.topic]).slice(0, 5);
  const objective = input.objective?.trim() || `Que el estudiante pueda explicar ${input.topic} con sus palabras y aplicarlo en una pregunta tipo Saber 11.`;
  const segments: LessonSegment[] = [];
  const resource = planResource({ topic: input.topic, subject });
  segments.push(seg({ id: "s-frame", op: "narrate", concept: concepts[0], objective: "Dar el marco: qué vamos a entender y para qué sirve", spoken: `Hoy vamos a entender ${input.topic}.`, written: input.topic, startsWhen: "al abrir la clase", endsWhen: "el título está escrito y la idea general dicha" }));
  concepts.forEach((concept, index) => {
    const key = slug(concept);
    if (index === 0 && resource.format !== "text") {
      segments.push(seg({ id: `s-draw-${key}`, op: "draw", concept, objective: `Ver ${concept}`, spoken: `Miremos ${concept} en un dibujo.`, visual: { kind: "create", target: key, resource }, element: `el-${key}`, startsWhen: "el marco está dicho", endsWhen: "el dibujo terminó de dibujarse", recovery: "resume-visual" }));
    } else if (resource.format !== "text") {
      // A later concept points at the same drawing: mention is not redraw.
      segments.push(seg({ id: `s-point-${key}`, op: "highlight", concept, objective: `Señalar ${concept} en lo que ya está`, spoken: `Fíjate en ${concept}.`, visual: { kind: "highlight", target: key }, element: `el-${slug(concepts[0])}`, startsWhen: "el concepto anterior quedó claro", endsWhen: "la parte quedó señalada", recovery: "resume-visual" }));
    }
    segments.push(seg({ id: `s-write-${key}`, op: "write", concept, objective: `Dejar escrito ${concept}`, spoken: `Anotemos lo esencial de ${concept}.`, written: concept, element: `note-${key}`, startsWhen: "la parte fue mostrada", endsWhen: "la nota está escrita" }));
    if (index < concepts.length - 1 || concepts.length === 1) {
      segments.push(seg({ id: `s-check-${key}`, op: "ask", concept, objective: `Comprobar ${concept} con una pregunta corta`, spoken: `A ver, con tus palabras: ¿qué pasa con ${concept}?`, startsWhen: "la nota está escrita", endsWhen: "el estudiante respondió o pidió ayuda", interruptible: false, recovery: "continue" }));
    }
  });
  segments.push(seg({ id: "s-practice", op: "ask", concept: concepts[concepts.length - 1], objective: "Pregunta tipo Saber 11 con contexto", spoken: "Ahora una pregunta como las del examen.", startsWhen: "todos los conceptos fueron vistos", endsWhen: "el estudiante respondió", interruptible: false, recovery: "continue" }));
  segments.push(seg({ id: "s-assess", op: "assess", concept: concepts[concepts.length - 1], objective: "Dar retroalimentación específica", spoken: "Veamos tu respuesta.", startsWhen: "el estudiante respondió", endsWhen: "la retroalimentación fue dada" }));
  return {
    topic: input.topic,
    subject,
    objective,
    prerequisites: input.prerequisites ?? [],
    concepts,
    examples: [
      { kind: "guiado", prompt: `Resolvemos juntos un caso de ${input.topic}.` },
      { kind: "asistido", prompt: `Tú lo intentas y yo te doy pistas sobre ${input.topic}.` },
      { kind: "independiente", prompt: `Un caso de ${input.topic} que resuelves solo.` },
      { kind: "contextual-saber11", prompt: input.icfes?.trim() || `Una situación con texto y datos sobre ${input.topic}, como en el Saber 11.` },
    ],
    checks: concepts.map((concept) => `Explica ${concept} con tus palabras`),
    icfesApplication: input.icfes?.trim() || `Preguntas del componente de ${subject} que usan ${input.topic} en un contexto.`,
    mastery: [
      "explica el concepto sin repetir la frase del tutor",
      "resuelve el caso asistido con a lo sumo una pista",
      "responde la pregunta contextual con una justificación",
    ],
    segments,
  };
}

/** Next segment still to do (pending or interrupted), in order. */
export function nextSegment(plan: LessonPlan): LessonSegment | undefined {
  return plan.segments.find((item) => item.state === "pending" || item.state === "interrupted");
}

export type Mastery = "none" | "partial" | "solid";

/**
 * Adapts the rest of the plan to what the student showed. A solid answer skips
 * the next check; a missing one adds a re-explanation first. Never one check
 * after every sentence: the check segments that remain are the plan's own.
 */
export function adaptPlan(plan: LessonPlan, signal: { concept: string; mastery: Mastery }): LessonPlan {
  const segments = plan.segments.map((item) => ({ ...item }));
  const index = segments.findIndex((item) => item.state === "pending" && item.concept === signal.concept && item.op === "ask" && item.id.startsWith("s-check-"));
  if (signal.mastery === "solid" && index >= 0) segments[index].state = "skipped";
  if (signal.mastery === "none" && index >= 0) {
    segments.splice(index, 0, {
      id: "s-re-" + slug(signal.concept) + "-" + segments.filter((item) => item.op === "re-explain").length,
      op: "re-explain", concept: signal.concept, objective: `Explicar ${signal.concept} con un enfoque distinto`, spoken: "", startsWhen: "el estudiante no logró explicarlo", endsWhen: "el enfoque nuevo fue dicho y dibujado", interruptible: true, recovery: "repeat-sentence", state: "pending",
    });
  }
  return { ...plan, segments };
}
