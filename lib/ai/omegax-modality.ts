/**
 * Which kind of visual a segment needs. The board does not draw because there is
 * room: it draws when the picture teaches something the words cannot.
 *
 *  A illustration       a structure to recognise (a cell, an organ, a landscape)
 *  B animated process   something that changes in time (mitosis, the water cycle)
 *  C explanatory diagram relationships between ideas (food chain, causes)
 *  D graph / maths       functions, data, forces, equations
 *  E map / timeline      places and dates
 *  F free drawing        a quick sketch while the student works out loud
 *  none                  definitions, reasoning, reading: the voice and one short note are enough
 */
export type Modality = "illustration" | "process" | "diagram" | "graph" | "timeline" | "free" | "none";

const RULES: ReadonlyArray<{ modality: Modality; test: RegExp }> = [
  { modality: "timeline", test: /\b(mapa|l[ií]nea de tiempo|cronolog[ií]a|siglo|a[ñn]o\s+\d{3,4}|independencia|regi[oó]n|frontera|ubicaci[oó]n)\b/i },
  { modality: "graph", test: /\b(gr[aá]fic[ao]|funci[oó]n|ecuaci[oó]n|pendiente|par[aá]bola|velocidad|aceleraci[oó]n|fuerza|plano inclinado|tabla de datos|probabilidad|porcentaje|[aá]rea|per[ií]metro)\b/i },
  { modality: "process", test: /\b(mitosis|meiosis|fotos[ií]ntesis|respiraci[oó]n celular|ciclo|proceso|etapas?|fases?|replicaci[oó]n|transcripci[oó]n|traducci[oó]n|digesti[oó]n|circulaci[oó]n)\b/i },
  { modality: "illustration", test: /\b(c[eé]lula|n[uú]cleo|org[aá]nulo|membrana|[oó]rgano|neurona|coraz[oó]n|ADN|cromosoma|[aá]tomo|mol[eé]cula|estructura|partes? de)\b/i },
  { modality: "diagram", test: /\b(cadena|red tr[oó]fica|causas?|consecuencias?|clasificaci[oó]n|comparar|relaci[oó]n|esquema)\b/i },
  { modality: "free", test: /\b(dibuja|haz un dibujo|otro dibujo|bosquejo|trazo)\b/i },
];

/** Deterministic first choice; the model can still override it with a reason, but it never draws "just to fill space". */
export function chooseModality(topic: string): Modality {
  for (const rule of RULES) if (rule.test.test(topic)) return rule.modality;
  return "none";
}

/** Which science recipe serves the modality when one exists (so structure and process are not freehand). */
export function scienceKindFor(topic: string): "cell" | "mitosis" | "mitosis-overview" | null {
  if (/\bmitosis\b/i.test(topic)) return /\b(ciclo|resumen|todas las fases|panorama)\b/i.test(topic) ? "mitosis-overview" : "mitosis";
  if (/\b(c[eé]lula|org[aá]nulo|n[uú]cleo|mitocondria|membrana)\b/i.test(topic)) return "cell";
  return null;
}

/** Table injected in the tutor prompt so the model picks the modality the same way the code does. */
export const OMEGAX_MODALITY_PROMPT = [
  "CUÁNDO DIBUJAR (no dibujes solo porque haya espacio): una estructura que se reconoce → ilustración (science kind cell, o sketch si no existe receta); algo que cambia en el tiempo → proceso animado por pasos (science mitosis…); relaciones entre ideas → diagrama; funciones, datos o fuerzas → plot/incline/table; lugares y fechas → mapa o línea de tiempo; una definición, un razonamiento o una lectura → sin dibujo: la voz y una nota corta bastan.",
].join(" ");
