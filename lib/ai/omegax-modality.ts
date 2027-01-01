import { isRealHistory, topicIntent } from "@/lib/ai/omegax-topic-intent";
import type { OmegaXAction } from "@/lib/ai/omegax-stream-protocol";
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
  // Every non-empty learning topic gets a visual anchor. Exact graphs, timelines and science recipes are selected above;
  // everything else uses a generated editorial illustration instead of silently falling back to voice + one note.
  return topic.trim() ? "illustration" : "none";
}

/** Which science recipe serves the modality when one exists (so structure and process are not freehand). */
export type ScienceKindName = "cell" | "mitosis" | "mitosis-overview" | "nucleus" | "mitochondria" | "dna" | "chromosome" | "neuron" | "membrane" | "circuit" | "wave" | "atom" | "molecule" | "vector" | "pythagoras" | "timeline" | "argument" | "history" | "trench" | "scene" | "drawing";
export function scienceKindFor(topic: string): ScienceKindName | null {
  if (/\bmitosis\b/i.test(topic)) return /\b(ciclo|resumen|todas las fases|panorama)\b/i.test(topic) ? "mitosis-overview" : "mitosis";
  if (/\b(circuito|corriente el[eé]ctrica|resistencia el[eé]ctrica|bombillo)\b/i.test(topic)) return "circuit";
  if (/\b(onda|ondas|longitud de onda|amplitud|frecuencia)\b/i.test(topic)) return "wave";
  if (/\b([aá]tomos?|at[oó]mic[oa]s?|protones?|electrones?|modelo de bohr)\b/i.test(topic)) return "atom";
  if (/\b(agua|h2o|enlace covalente|mol[eé]cula|polaridad)\b/i.test(topic) && /\b(mol[eé]cula|enlace|polar|h2o)\b/i.test(topic)) return "molecule";
  if (/\b(vectores?|resultante|componentes)\b/i.test(topic)) return "vector";
  if (/\b(pit[aá]goras|tri[aá]ngulo rect[aá]ngulo|hipotenusa|catetos?)\b/i.test(topic)) return "pythagoras";
  // History has no recipe on purpose: it is an illustration generated whole ("image" with its JSON spec), never a scene built in layers.
  if (/\b(l[ií]nea de tiempo|cronolog[ií]a|secuencia hist[oó]rica)\b/i.test(topic)) return "timeline";
  if (/\b(tesis|argumento|estructura argumentativa|premisas?)\b/i.test(topic)) return "argument";
  if (/\bneuronas?\b/i.test(topic)) return "neuron";
  if (/\bmitocondrias?\b/i.test(topic)) return "mitochondria";
  if (/\bmembrana (celular|plasm[aá]tica)\b|\bmodelo del mosaico fluido\b/i.test(topic)) return "membrane";
  if (/\bcromosomas?\b|\bcromatina\b/i.test(topic)) return "chromosome";
  if (/\b(adn|[aá]cido desoxirribonucleico|doble h[eé]lice)\b/i.test(topic)) return "dna";
  if (/\bn[uú]cleo( celular)?\b/i.test(topic) && !/\bc[eé]lula\b/i.test(topic)) return "nucleus";
  if (/\b(c[eé]lula|org[aá]nulo|n[uú]cleo|membrana)\b/i.test(topic)) return "cell";
  return null;
}

/**
 * HOW to teach a visual once it has been decided that one is needed. A teacher does not draw everything the same way:
 *  complete-guided   whole illustration first, then explained part by part (it stays on the board)      — modality A
 *  progressive-build the drawing is built layer by layer while the theory is explained                  — modality B
 *  layered-reveal    the whole piece exists from the start; layers are revealed and lit one by one      — modality C
 *  compare           two illustrations side by side at a comparable scale                               — modality D
 *  animated-process  an illustration that changes in time (the animation teaches the mechanism)         — modality E
 *  guided-solve      the drawing is made while an exercise is solved (positions and relations exact)    — modality F
 *  none              the voice and one short note are enough
 */
export type VisualStrategy = "complete-guided" | "progressive-build" | "layered-reveal" | "compare" | "animated-process" | "guided-solve" | "none";
export type StudentLevel = "basico" | "intermedio" | "avanzado";
export type PriorKnowledge = "ninguno" | "algo" | "solido";
export type StrategyInput = { topic: string; level?: StudentLevel; prior?: PriorKnowledge; /** What the student just asked for, in their words. */ request?: string };
export type StrategyPlan = {
  strategy: VisualStrategy;
  kind: ScienceKindName | null;
  /** Science action fields that carry the strategy to the engine. */
  action: { variant?: "animal" | "vegetal" | "compare"; reveal?: "build" | "layers" };
  reason: string;
  /** The teaching beats the tutor follows (explanation → visual action → annotation). */
  beats: string[];
};

/** What is told with pictures of people and places of another time. */
export const HISTORY_SCENE = /\b(bogotazo|9 de abril|gait[aá]n|sim[oó]n bol[ií]var|bol[ií]var|policarpa|rojas pinilla|napole[oó]n|independencia|batalla|guerra|trincheras?|la violencia|frente nacional|dictadura|revoluci[oó]n (francesa|industrial|rusa|mexicana|cubana)|la conquista|la colonia|virreinato|asesinato de)(?![\p{L}])/iu;
const COMPARE = /\b(frente a|versus|vs\.?|diferencias? entre|semejanzas|compar(a|ar|ando)|animal y (la )?vegetal|vegetal y (la )?animal|procariota[s]?.*eucariota|eucariota[s]?.*procariota|mitosis.*meiosis|meiosis.*mitosis|longitudinal.*transversal|transversal.*longitudinal|uniforme.*acelerado|acelerado.*uniforme)\b/i;
const SOLVE = /\b(resuelv\w+|resolver|ejercicio|problema|calcul\w+|halla\w*|construy\w+ la gr[aá]fica|dibuja un tri[aá]ngulo|suma de vectores|diagrama de fuerzas|esquematiz\w+ las fuerzas)\b/i;
const BY_PARTS = /\b(por partes|desde cero|paso a paso|constru[iy]\w+|dib[uú]jal[ao] (poco a poco|por etapas)|ar(m|mo)al[ao]|c[oó]mo se forma)\b/i;
const WHOLE_FIRST = /\b(completa|entera|todo (junto)?|vista general|primero (la )?(imagen|ilustraci[oó]n)|mu[eé]strame (la|el) (c[eé]lula|neurona|mitocondria))\b/i;
const INSIDE = /\b(por dentro|en su interior|contenido|internos?|capas|niveles)\b/i;

export function planVisualStrategy(input: StrategyInput): StrategyPlan {
  const text = input.topic + " " + (input.request ?? "");
  const kind = scienceKindFor(input.topic);
  const modality = chooseModality(input.topic);
  const none = (reason: string): StrategyPlan => ({ strategy: "none", kind: null, action: {}, reason, beats: ["explica con la voz", "una nota corta en el pizarrón", "pregunta de comprobación si procede"] });

  if (topicIntent(input.topic).real.length) {
    return { strategy: "animated-process", kind: null, action: {}, reason: "Una epidemia es un proceso: la escena (image) muestra a quién le pasa y el diagrama (sim contagio) muestra por dónde pasa.", beats: ["la escena del momento exacto (primer caso, cadena, epidemia o respuesta)", "el mecanismo en la simulación, señalando quién contagió a quién", "nota con la relación causa → consecuencia"] };
  }
  if (COMPARE.test(text)) {
    const cells = /\b(animal|vegetal)\b/i.test(text);
    return { strategy: "compare", kind: cells ? "cell" : kind, action: cells ? { variant: "compare" } : {}, reason: "El concepto se entiende por contraste: dos piezas a escala comparable y puntos que iluminan la misma estructura en ambas.", beats: ["presenta las dos piezas juntas", "señala lo que comparten (point ilumina ambas)", "señala lo que solo tiene una", "formula una pregunta de contraste"] };
  }
  if (SOLVE.test(text) && (kind === "vector" || kind === "pythagoras" || modality === "graph")) {
    return { strategy: "guided-solve", kind, action: {}, reason: "El estudiante resuelve un ejercicio: el dibujo se hace al ritmo del cálculo y cada posición y relación debe ser exacta.", beats: ["plantea los datos", "dibuja un elemento y calcula con él", "anota el resultado", "verifica y pide al estudiante el siguiente paso"] };
  }
  if (kind === "mitosis" || kind === "mitosis-overview" || kind === "circuit" || kind === "wave" || /\b(replicaci[oó]n|impulso nervioso|reacci[oó]n qu[ií]mica|movimiento)\b/i.test(text)) {
    return { strategy: "animated-process", kind, action: {}, reason: "Algo cambia en el tiempo: la animación enseña el mecanismo, etapa por etapa, y la voz señala el elemento que se mueve.", beats: ["muestra el estado inicial completo", "anima una transformación a la vez", "señala el elemento que se mueve mientras lo nombras", "resume la secuencia y comprueba comprensión"] };
  }
  if (kind === "pythagoras") {
    return { strategy: "progressive-build", kind, action: {}, reason: "Es una construcción: cada elemento aparece cuando el razonamiento lo necesita.", beats: ["triángulo", "cuadrados sobre los catetos", "cuadrado sobre la hipotenusa", "relación entre áreas"] };
  }
  if (kind === null && isRealHistory(input.topic) && HISTORY_SCENE.test(text)) {
    return { strategy: "complete-guided", kind: null, action: {}, reason: "Un hecho histórico se enseña con ilustraciones completas, una por momento, pedidas con \"image\" y su ficha \"spec\".", beats: ["la escena del momento que se está contando (image con spec)", "contexto y causas en notas cortas", "otra escena para el siguiente momento", "consecuencias en un diagram o una timeline", "pregunta"] };
  }
  if (kind === "cell" || kind === "neuron" || kind === "mitochondria") {
    const prior = input.prior ?? "algo";
    const level = input.level ?? "intermedio";
    if (BY_PARTS.test(text) && !WHOLE_FIRST.test(text)) return structurePlan("progressive-build", kind, "El estudiante pidió verla armarse por partes.");
    if (WHOLE_FIRST.test(text)) return structurePlan("complete-guided", kind, "El estudiante pidió ver primero la ilustración completa.");
    if (INSIDE.test(text) || level === "avanzado") return structurePlan("layered-reveal", kind, "La pieza completa existe desde el inicio y sus capas se descubren y se iluminan una a una; la composición no cambia.");
    // A cell is understood from its parts: unless the student is known to master it, it is built while it is explained.
    if (kind === "cell" && input.prior === undefined && level === "intermedio") return structurePlan("progressive-build", kind, "Una célula se entiende desde sus componentes: cada estructura se dibuja cuando se explica y al final se ve el conjunto.");
    if (prior === "ninguno" || level === "basico") return structurePlan("progressive-build", kind, "Sin conocimientos previos el estudiante necesita ver cómo se forma: cada estructura entra cuando se explica.");
    return structurePlan("complete-guided", kind, "Con conocimientos previos basta una visión completa y luego explicar cada parte sobre la misma ilustración.");
  }
  if (kind === "dna" || kind === "nucleus" || kind === "chromosome" || kind === "membrane") {
    return { strategy: "complete-guided", kind, action: {}, reason: "Estructura que se reconoce: primero la imagen completa y después acercamientos a sus componentes.", beats: ["muestra la estructura completa", "explica una parte con point", "acerca esa parte", "vuelve a la vista general"] };
  }
  if (modality === "timeline") return { strategy: "complete-guided", kind, action: {}, reason: "Contexto y secuencia: image con spec para la escena o lugar, más una línea de tiempo exacta construida en el tablero.", beats: ["presenta una ilustración del contexto", "ubica lugares y fechas", "construye la línea de tiempo con hitos verificables", "explica las relaciones entre los hitos"] };
  if (modality === "graph") return { strategy: "guided-solve", kind, action: {}, reason: "Representación matemática exacta: usa plot, table o incline con datos calculados; no delegues ejes, coordenadas ni curvas a una imagen generada.", beats: ["escribe los datos y la relación", "construye la gráfica exacta", "señala los puntos relevantes", "explica cómo se lee y se aplica"] };
  if (modality === "diagram") return { strategy: "complete-guided", kind, action: {}, reason: "Relaciones conceptuales: construye un diagram SVG con nodos y flechas etiquetados desde el frontend; cada conexión debe representar una relación explicada.", beats: ["identifica de tres a cinco conceptos", "conecta cada par con un verbo preciso", "explica cada relación", "resume el mecanismo completo"] };
  if (modality === "illustration") return { strategy: "complete-guided", kind: null, action: {}, reason: "Anclaje visual obligatorio: genera una ilustración editorial pertinente con image y spec para este concepto; no uses un icono genérico ni dejes la pizarra solo con voz y una nota.", beats: ["genera una ilustración completa que represente el concepto exacto", "colócala junto a la explicación", "señala las partes relevantes con anotaciones del tablero", "conecta la imagen con un ejemplo concreto"] };
  return none("El tema está vacío; solicita el concepto antes de planificar recursos visuales.");
}

function structurePlan(strategy: VisualStrategy, kind: ScienceKindName, reason: string): StrategyPlan {
  const reveal = strategy === "progressive-build" ? "build" : strategy === "layered-reveal" ? "layers" : undefined;
  const beats = strategy === "progressive-build"
    ? ["contorno", "cada estructura entra cuando se explica (step avanza)", "pregunta de comprobación a mitad", "ilustración completa al final"]
    : strategy === "layered-reveal"
      ? ["pieza completa con las capas siguientes atenuadas", "ilumina la capa y explícala (step avanza)", "acerca una estructura con zoom", "vuelve a la vista general"]
      : ["ilustración completa", "point + explicación de cada parte", "zoom a la estructura clave y vuelta a la vista general", "pregunta de comprobación"];
  return { strategy, kind, action: reveal ? { reveal } : {}, reason, beats };
}

export type StudentVisualIntent = { intent: "show-complete" | "build-by-parts" | "next-stage" | "zoom" | "overview" | "explain-again"; part?: string };
const PART_WORDS: ReadonlyArray<[RegExp, string]> = [
  [/nucl[eé]olo/i, "nucleolo"], [/n[uú]cleo/i, "nucleo"], [/cresta/i, "crestas"], [/mitocondri/i, "mitocondria"], [/matriz/i, "matriz"], [/golgi/i, "golgi"],
  [/ret[ií]culo/i, "reticulo-rugoso"], [/ribosoma/i, "ribosomas"], [/lisosoma/i, "lisosoma"], [/membrana/i, "membrana"], [/citoplasma/i, "citoplasma"],
  [/vacuola/i, "vacuola"], [/cloroplasto/i, "cloroplasto"], [/pared/i, "pared"], [/dendrita/i, "dendritas"], [/ax[oó]n/i, "axon"], [/mielina/i, "mielina"],
  [/ranvier/i, "nodo-ranvier"], [/cromosoma/i, "cromosomas"], [/cinetocoro/i, "cinetocoros"], [/huso/i, "huso"], [/centrosoma/i, "centrosomas"],
];
/** The six things a student can ask of the board. The tutor still decides how to answer; this keeps the mapping deterministic and testable. */
export function interpretStudentVisualRequest(text: string): StudentVisualIntent | null {
  const part = PART_WORDS.find(([test]) => test.test(text))?.[1];
  if (/\b(vuelve|volver|regresa|regresar)\b.*\b(vista general|ilustraci[oó]n completa|general|todo)\b|\bvista general\b/i.test(text)) return { intent: "overview" };
  if (/\b(ac[eé]rca\w*|zoom|ampl[ií]a\w*|m[aá]s de cerca|de cerca)\b/i.test(text)) return part ? { intent: "zoom", part } : { intent: "zoom" };
  if (/\b(siguiente|sigue|contin[uú]a|la otra parte|avanza)\b.*\b(etapa|parte|paso|fase|capa)\b|\bsiguiente\b/i.test(text)) return { intent: "next-stage" };
  if (/\b(expl[ií]ca\w*|repite|rep[ií]telo|dilo)\b.*\b(otra vez|de nuevo|nuevamente)\b|\bno entend[ií]\b/i.test(text)) return part ? { intent: "explain-again", part } : { intent: "explain-again" };
  if (/\b(por partes|desde cero|poco a poco|por etapas|dib[uú]jal[ao]|construy[eé]l[ao])\b/i.test(text)) return { intent: "build-by-parts" };
  if (/\b(completa|entera|ver (la )?ilustraci[oó]n|mu[eé]stram[ea] (la|el) )\b/i.test(text)) return { intent: "show-complete" };
  return null;
}

/** Table injected in the tutor prompt so the model picks the modality the same way the code does. */
export const OMEGAX_MODALITY_PROMPT = [
  "POLÍTICA VISUAL OBLIGATORIA (no dibujes solo porque haya espacio, pero tampoco dejes una clase sin anclaje visual): cada concepto nuevo debe tener un anclaje visual pertinente. Personas, lugares, hechos históricos, situaciones, objetos, ejemplos cotidianos y conceptos que se entienden por una escena → image con spec (PNG/WebP editorial, sin texto dentro de la imagen). Modelos científicos especializados que ya existen (célula animal/vegetal, organelos, mitosis y otros science kinds validados) → conserva su motor actual; no los conviertas en imágenes planas. Relaciones exactas → diagram SVG; funciones, datos, fuerzas y coordenadas → plot/incline/table; cronologías → timeline exacta más imagen contextual cuando aporte. No uses 'sin dibujo' como salida por defecto. No generes una imagen decorativa: debe representar exactamente lo que se enseña.",
,
  "CÓMO ENSEÑAR LO QUE DIBUJAS (no todo se dibuja igual; elige antes de empezar según concepto, nivel y conocimientos previos): (A) ilustración completa y luego explicación guiada = una estructura que se reconoce y el estudiante ya conoce algo: dibuja la pieza entera y recórrela con point (la ilustración se queda en el pizarrón, no la reconstruyas); (B) construcción progresiva = el estudiante parte de cero o pide verla por partes, o es una construcción matemática: {\"a\":\"science\",\"id\":\"c\",\"kind\":\"cell\",\"reveal\":\"build\",\"step\":1} y vuelve a enviar el MISMO id con step 2, 3… cuando la explicación llegue a esa estructura (la capa se traza mientras dices su frase: envía el step JUNTO a la frase que la explica, y no adelantes lo que aún no explicas); (C) revelación por capas = la pieza completa desde el inicio y sus capas atenuadas: \"reveal\":\"layers\" con step creciente; (D) comparación = {\"a\":\"science\",\"id\":\"cmp\",\"kind\":\"cell\",\"variant\":\"compare\"} muestra célula animal y vegetal a la vez; un point ilumina la misma estructura en las dos; (E) proceso animado = mitosis, circuito, onda: una transformación por vez, nombrando el elemento que se mueve; (F) resolución guiada = el dibujo avanza con el cálculo, con posiciones y relaciones exactas. Acercar: {\"a\":\"point\",\"target\":\"c\",\"part\":\"nucleo\",\"zoom\":true}; volver: {\"a\":\"point\",\"target\":\"c\",\"part\":\"vista-general\"}. Si el estudiante pide ver la ilustración completa, dibujarla por partes, la siguiente etapa, acercar una estructura, volver a la vista general o repetir una explicación, hazlo con esas acciones sobre el MISMO dibujo, sin borrarlo ni redibujarlo. No uses construcción progresiva para todo, ni muestres una imagen completa sin explicarla cuando el estudiante necesita entender cómo se forma o funciona; no hagas una pregunta en cada oración.",
].join(" ");
// ───────────────────────── The planner is the authority ─────────────────────────

/** The directive that travels with every tutor request: the model teaches inside this plan, it does not choose its own. */
export function visualPlanDirective(plan: StrategyPlan): string {
  if (plan.strategy === "none") return "ESTRATEGIA VISUAL (decidida por el sistema, obligatoria): sin dibujo nuevo; basta la voz y una nota corta.";
  const how = plan.action.variant === "compare" ? ' con "variant":"compare"' : plan.action.reveal ? ' con "reveal":"' + plan.action.reveal + '"' : "";
  if (plan.kind === null && (/"spec"|sim contagio/.test(plan.reason) || plan.reason.includes("image con spec"))) return "ESTRATEGIA VISUAL (decidida por el sistema, obligatoria): " + plan.reason + " Secuencia: " + plan.beats.join(" → ") + ". Pide image con spec antes de narrar la escena; las etiquetas se hacen fuera de la imagen."; 
  if (plan.kind === null && plan.strategy === "guided-solve") return "ESTRATEGIA VISUAL (decidida por el sistema, obligatoria): " + plan.reason + " Secuencia: " + plan.beats.join(" → ") + ". Usa plot/table/incline con valores exactos del ejercicio.";
  if (plan.kind === null && /diagram SVG/.test(plan.reason)) return "ESTRATEGIA VISUAL (decidida por el sistema, obligatoria): " + plan.reason + " Secuencia: " + plan.beats.join(" → ") + ". Usa la acción diagram; no sustituyas las relaciones por una imagen genérica.";
  const carrier = plan.kind ? " con science kind \"" + plan.kind + "\"" + how : "";
  return "ESTRATEGIA VISUAL (decidida por el sistema, obligatoria): " + plan.strategy + carrier + ". " + plan.reason + " Secuencia: " + plan.beats.join(" → ") + ". No sustituyas el recurso validado por sketch ni image; el sistema corrige lo que no cumpla.";
}

export type PlanEnforcementState = { lastStep: Map<string, number>; /** The picture that replaces a layered history scene, or null. */ paint?: (kind: string, items?: readonly string[]) => { key: string; caption: string; scene: string } | null };
export const createPlanEnforcementState = (): PlanEnforcementState => ({ lastStep: new Map() });
export type Enforced = { action: OmegaXAction; adapted?: string };

/** The old layered history scenes (Plaza de Bolívar, trench, Sarajevo…). The heart is the only "scene" that is still a drawing of the board. */
export const isHistoryPlate = (science: { kind: string; items?: readonly string[] }): boolean => science.kind === "history" || science.kind === "trench" || (science.kind === "scene" && science.items?.[0] !== "corazon");
const CHAIN_OF_1914 = ["28 jun 1914 [detonante]: Asesinato en Sarajevo", "28 jul 1914 [guerra]: Austria-Hungría declara la guerra a Serbia", "1 ago 1914 [guerra]: Alemania declara la guerra a Rusia", "3 ago 1914 [guerra]: Alemania declara la guerra a Francia", "4 ago 1914 [guerra]: Alemania invade Bélgica y entra el Reino Unido"] as const;

const STRUCTURES = new Set<ScienceKindName>(["cell", "neuron", "mitochondria", "history", "trench", "scene"]);
/**
 * Raster images are the default for non-3D editorial subjects. Only keep these
 * established native renderers: the existing biology models and visuals whose
 * geometry must be exact (circuit/wave/vector/Pythagoras). A matching keyword
 * such as "atom" or "molecule" must not silently downgrade a requested PNG to
 * a generic primitive SVG.
 */
const NATIVE_VISUAL_KINDS = new Set<ScienceKindName>([
  "cell", "mitosis", "mitosis-overview", "nucleus", "mitochondria", "dna",
  "chromosome", "neuron", "membrane", "circuit", "wave", "vector", "pythagoras",
]);
function textOf(action: OmegaXAction): string {
  if (action.a === "sketch") return action.title + " " + action.parts.map((part) => part.label ?? "").join(" ");
  if (action.a === "image") return action.caption + " " + action.prompt;
  return "";
}

/**
 * Every visual action goes through here before the board sees it. The model may ASK for something; the plan decides what is drawn:
 *  - a freehand sketch or generated image of something that has a validated recipe becomes that recipe (never improvised geometry);
 *  - a comparison is always the compare scene; a build/layers plan fixes `reveal`; a complete-guided plan never hides layers;
 *  - a progressive reveal advances one layer at a time (no jumping ahead of the explanation).
 */
export function enforceVisualPlan(plan: StrategyPlan, action: OmegaXAction, state: PlanEnforcementState): Enforced {
  if (action.a === "sketch" || action.a === "image") {
    // The heart is one of the board's own plates: it is never improvised nor asked for as a picture.
    if (/\b(coraz[oó]n (humano|por dentro|en corte)|aur[ií]culas?|ventr[ií]culos? (del coraz|izq|der))|\bhuman heart\b/i.test(textOf(action))) return { action: { a: "science", id: action.id, kind: "scene", items: ["corazon"] }, adapted: action.a + "→scene:corazon" };
    const own = scienceKindFor(textOf(action));
    // Only an established biology model or a geometry-exact diagram may replace a raster image.
    // Everything else remains the requested PNG/WebP illustration; matching a keyword is not enough.
    if (own && NATIVE_VISUAL_KINDS.has(own)) {
      const variant = own === "cell" && /\bvegetal\b/i.test(textOf(action)) ? "vegetal" as const : own === "cell" ? "animal" as const : undefined;
      return { action: { a: "science", id: action.id, kind: own, ...(variant ? { variant } : {}), step: 1 }, adapted: action.a + "→science:" + own };
    }
    return { action };
  }
  if (action.a !== "science") return { action };
  if (isHistoryPlate(action)) {
    // The chain of 1914 is a sequence of dated facts: the timeline tells it. Every other plate is a scene: it is painted whole.
    if (action.items?.[0] === "domino") return { action: { a: "science", id: action.id, kind: "timeline", items: [...CHAIN_OF_1914] }, adapted: "science:domino→timeline" };
    const picture = state.paint?.(action.kind, action.items);
    if (picture) return { action: { a: "image", id: action.id, mode: "scene", caption: picture.caption, prompt: picture.caption, scene: picture.scene }, adapted: "science→image:" + picture.key };
  }
  const next = { ...action };
  const notes: string[] = [];
  const sameFamily = plan.kind === next.kind || (plan.kind !== null && STRUCTURES.has(plan.kind) && STRUCTURES.has(next.kind as ScienceKindName));
  if (sameFamily && plan.strategy === "compare" && next.kind === "cell" && next.variant !== "compare") { next.variant = "compare"; delete next.reveal; notes.push("compare"); }
  else if (sameFamily && STRUCTURES.has(next.kind as ScienceKindName) && next.variant !== "compare") {
    const want = plan.action.reveal;
    if (want && next.reveal !== want) { next.reveal = want; notes.push("reveal:" + want); }
    // A scene may also be built plane by plane if the tutor chooses it: nothing is hidden for good, each plane has its sentence.
    if (!want && next.reveal && next.kind !== "history" && next.kind !== "trench" && next.kind !== "scene") { delete next.reveal; notes.push("complete"); }
  }
  if (next.reveal && next.step !== undefined) {
    const last = state.lastStep.get(next.id) ?? 0;
    const allowed = last + 1;
    if (next.step > allowed) { next.step = allowed; notes.push("step:" + allowed); }
    state.lastStep.set(next.id, next.step);
  }
  return notes.length ? { action: next, adapted: notes.join(",") } : { action };
}

/** Deterministic board reactions to what the student asks for (the tutor can still explain on top of them). */
export type BoardArt = { id: string; step: number; reveal?: "build" | "layers"; kind: ScienceKindName };
export function actionsForStudentIntent(intent: StudentVisualIntent, art: BoardArt | null, maxStep = 10): OmegaXAction[] {
  if (!art) return [];
  const base = { a: "science" as const, id: art.id, kind: art.kind };
  switch (intent.intent) {
    case "overview": return [{ a: "point", target: art.id, part: "vista-general" }];
    case "zoom": return intent.part ? [{ a: "point", target: art.id, part: intent.part, zoom: true }] : [];
    case "explain-again": return intent.part ? [{ a: "point", target: art.id, part: intent.part }] : [];
    case "next-stage": return [{ ...base, step: Math.min(maxStep, art.step + 1), ...(art.reveal ? { reveal: art.reveal } : {}) }];
    case "show-complete": return [{ a: "point", target: art.id, part: "vista-general" }, { ...base, step: maxStep }];
    case "build-by-parts": return [{ ...base, reveal: "build", step: 1 }];
    default: return [];
  }
}

const NARRATION_ART_PARTS: ReadonlyArray<[RegExp, string]> = [
  [/\bnucl[eé]olo\b/i, "nucleolo"], [/\bn[uú]cleo\b/i, "nucleo"], [/\bcrestas?\b/i, "crestas"], [/\bmitocondrias?\b/i, "mitocondria"], [/\bgolgi\b/i, "golgi"],
  [/\bret[ií]culo\b/i, "reticulo-rugoso"], [/\bribosomas?\b/i, "ribosomas"], [/\blisosomas?\b/i, "lisosoma"], [/\bpared( celular)?\b/i, "pared"], [/\bvacuola\b/i, "vacuola"],
  [/\bcloroplastos?\b/i, "cloroplasto"], [/\bmembrana\b/i, "membrana"], [/\bcitoplasma\b/i, "citoplasma"], [/\baxón\b/i, "axon"], [/\bmielina\b/i, "mielina"],
  [/\bcinetocoros?\b/i, "cinetocoros"], [/\bcromosomas?\b/i, "cromosomas"], [/\bhuso\b/i, "huso"],
  [/\bcapitolio\b/i, "capitolio"], [/\bcatedral\b/i, "catedral"], [/\btranv[ií]as?\b/i, "tranvia"], [/\bmultitud\b/i, "multitud"], [/\bhumo\b/i, "humo"],
  [/\bplaza de bol[ií]var\b/i, "estatua"], [/\bincendi\w+/i, "edificios"], [/\balambr\w+( de p[uú]as)?\b/i, "alambre"], [/\bsacos?( de arena)?\b/i, "sacos"], [/\bperiscopio\b/i, "periscopio"], [/\bescal[oó]n\b/i, "escalon"], [/\brefugio\b/i, "refugio"], [/\bfusil(es)?\b/i, "fusiles"], [/\btablas\b/i, "tablas"], [/\btierra de nadie\b/i, "tierra-de-nadie"], [/\bsoldados?\b/i, "soldados"], [/\binterruptor\b/i, "interruptor"], [/\bbombillo\b/i, "bombillo"], [/\bresistencia\b/i, "resistencia"], [/\bpila\b/i, "pila"], [/\bcorriente\b/i, "corriente"], [/\belectrones\b/i, "electrones"], [/\bcentrosomas?\b/i, "centrosomas"], [/\bcrom[aá]tidas\b/i, "cromatidas"], [/\bsurco\b/i, "surco"], [/\bplaca celular\b/i, "placa-celular"], [/\bdendritas\b/i, "dendritas"], [/\bsoma\b/i, "soma"], [/\bterminales\b/i, "terminales"], [/\bnodos? de ranvier\b/i, "nodo-ranvier"], [/\bmatriz\b/i, "matriz"],
  [/\bvenas? cavas?\b/i, "vena-cava"], [/\baur[ií]cula derecha\b/i, "auricula-derecha"], [/\baur[ií]cula izquierda\b/i, "auricula-izquierda"], [/\bventr[ií]culo derecho\b/i, "ventriculo-derecho"], [/\bventr[ií]culo izquierdo\b/i, "ventriculo-izquierdo"], [/\barterias? pulmonar(es)?\b/i, "arteria-pulmonar"], [/\bvenas? pulmonar(es)?\b/i, "venas-pulmonares"], [/\baorta\b/i, "aorta"], [/\bv[aá]lvulas?\b/i, "valvulas"], [/\bmiocardio\b/i, "miocardio"],
  [/\b(francisco fernando|archiduque)\b/i, "archiduque"], [/\bsof[ií]a\b/i, "sofia"], [/\bprincip\b/i, "atacante"], [/\bautom[oó]vil\b/i, "automovil"], [/\bpuente\b/i, "puente"], [/\bparapeto\b/i, "parapeto"], [/\btrincheras? de comunicaci[oó]n\b/i, "comunicacion"], [/\bprimera l[ií]nea\b/i, "primera-linea"], [/\bsegunda l[ií]nea\b/i, "segunda-linea"], [/\bescaleras?\b/i, "escalera"],
  [/\bgait[aá]n\b/i, "gaitan"], [/\bmicr[oó]fono\b/i, "microfono"], [/\bprotest\w+/i, "protesta"], [/\bruinas\b/i, "ruinas"], [/\bcruces\b/i, "cruces"], [/\biglesia\b/i, "iglesia"], [/\bamapolas?\b/i, "amapolas"], [/\bregres(?:a|an|o)\b/i, "regreso"], [/\bescombros\b/i, "escombros"], [/\brieles\b/i, "rieles"], [/\bhabitantes\b/i, "sobrevivientes"],
  [/\bincendios?\b/i, "incendio"], [/\bcerros\b/i, "cerros"], [/\bretrato\b/i, "retrato"], [/\bconferencia panamericana\b/i, "hito-conferencia"],
  [/\bla violencia\b/i, "hito-violencia"], [/\bfrente nacional\b/i, "hito-frente"],
];
/**
 * Narration → drawing: the part a spoken sentence names becomes a `point` on the drawing in the same segment ("Observa el núcleo" lights the
 * nucleus; "Ahora regresemos a la célula completa" restores the overview). `validParts` are the ids the piece really has.
 */
export function visualCueForNarration(text: string, artId: string, validParts: readonly string[]): OmegaXAction | null {
  if (/\b(regres\w+|volv\w+|vuelve)\b.*\b(c[eé]lula completa|escena completa|vista general|ilustraci[oó]n completa|todo|general)\b|\bvista general\b/i.test(text)) return { a: "point", target: artId, part: "vista-general" };
  // The structure named FIRST in the sentence is the one the student should look at.
  const hit = NARRATION_ART_PARTS.filter(([test, part]) => test.test(text) && validParts.includes(part)).sort((a, b) => text.search(a[0]) - text.search(b[0]))[0];
  if (!hit) return null;
  return { a: "point", target: artId, part: hit[1], ...(/\b(ac[eé]r[cq]\w+|zoom|de cerca|ampl[ií]\w+)\b/i.test(text) ? { zoom: true } : {}) };
}
