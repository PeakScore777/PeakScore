import { isPicture } from "@/lib/ai/drawing/painted";
import { personajesEn } from "@/lib/ai/omegax-personajes";
import { chooseModality, scienceKindFor, type ScienceKindName } from "@/lib/ai/omegax-modality";

/**
 * WHICH TECHNOLOGY a visual needs, decided before anything is drawn (OmegaX Visual Engine 2.0, phase 4).
 *
 *  raster   a painted picture (a historical scene, a city, an animal, an ecosystem): richness an SVG made of shapes cannot give
 *  svg      exact geometry (graphs, vectors, circuits, coordinates): computed, never painted
 *  hybrid   a painted picture with SVG callouts, arrows and selectable regions on top
 *  text     the real text stays text; the board marks phrases on it
 *
 * The planner (lib/ai/omegax-modality) decides HOW to teach; this decides WHAT KIND OF RESOURCE carries it. The model may
 * ask for another one, but `enforceVisualPlan` only lets through what this plan allows.
 */
export type SaberSubject = "matematicas" | "ciencias" | "sociales" | "lectura" | "ingles" | "general";
export type VisualFamily =
  | "escena-ilustrada" | "ilustracion-cientifica" | "construccion-progresiva" | "acercamientos" | "comparacion"
  | "diagrama-tecnico" | "mapa" | "matematica" | "proceso-animado" | "analisis-texto" | "ninguna";
export type ResourceFormat = "raster" | "svg" | "hybrid" | "text";
/** The engine that produces it: curated assets first, generated art second, code-built diagrams for what must be exact. */
export type ResourceEngine = "raster-asset" | "hand-drawn" | "runtime-image" | "painted-art" | "science-recipe" | "plot" | "chart" | "map" | "incline" | "diagram" | "sketch" | "table" | "text-notes" | "none";

export type ResourcePlan = {
  subject: SaberSubject;
  family: VisualFamily;
  format: ResourceFormat;
  engine: ResourceEngine;
  /** A picture may be generated or loaded for this (false: it must be computed or stay as text). */
  rasterAllowed: boolean;
  /** What is shown when the preferred resource cannot be (no image quota, generation failed). */
  fallbackKind?: ScienceKindName;
  reason: string;
};

const HISTORY_EVENT = /\b(bogotazo|9 de abril|gait[aá]n|independencia|batalla de boyac[aá]|guerra de los mil d[ií]as|separaci[oó]n de panam[aá]|regeneraci[oó]n|hegemon[ií]a|rep[uú]blica liberal|la violencia|frente nacional|constituci[oó]n de 1991|conflicto armado|proceso de paz|revoluci[oó]n (francesa|industrial|rusa)|primera guerra mundial|segunda guerra mundial|guerra fr[ií]a|descolonizaci[oó]n|imperialismo|edad media|renacimiento|grecia|roma\b|civilizaci[oó]n)/i;
const GEOGRAPHY = /\b(mapa|relieve|clima|regi[oó]n|regiones|frontera|coordenadas|escala|migraci[oó]n|urbanizaci[oó]n|geopol[ií]tic\w*)\b/i;
const MATH_EXACT = /\b(funci[oó]n|gr[aá]fic[ao]|plano cartesiano|par[aá]bola|ecuaci[oó]n|inecuaci[oó]n|pendiente|dominio|rango|histograma|diagrama de barras|diagrama circular|media|mediana|moda|probabilidad|tabla de valores|regla de tres|porcentaje|fracci[oó]n|recta num[eé]rica|[aá]rea|per[ií]metro|volumen|trigonometr[ií]a|seno|coseno)\b/i;
const STATISTICS = /\b(histogramas?|diagramas? (de barras|circular(es)?)|media|mediana|moda|promedio|percentil(es)?|varianza|estad[ií]stica|fracci[oó]n(es)?|porcentajes?|recta num[eé]rica|dispersi[oó]n|correlaci[oó]n)(?![\p{L}\d])/iu;
const GEOMETRY = /\b(tri[aá]ngulo|cuadril[aá]tero|pol[ií]gono|circunferencia|pit[aá]goras|semejanza|congruencia)\b/i;
const TEXT_ANALYSIS = /\b(tesis|argumento|inferencia|ironía|ironia|conectores?|idea principal|intenci[oó]n del autor|hecho y opini[oó]n|lectura cr[ií]tica|texto argumentativo|fragmento)\b/i;
const ENGLISH_SCENE = /\b(preposition\w*|prepositions? of place|vocabulary|food|supermarket|restaurant|at the|in the|on the|under the|next to|between)\b/i;
const ENGLISH_GRAMMAR = /\b(tenses?|verb|present perfect|past simple|conditionals?|modal|conjugaci[oó]n|comparatives?|superlatives?|connectors?)\b/i;
const ANATOMY_OR_NATURE = /\b(animal|ecosistema|cadena alimentaria|red tr[oó]fica|coraz[oó]n|pulm[oó]n|sistema (digestivo|circulatorio|respiratorio|nervioso)|organismo|bacteria|virus|paisaje|bioma)\b/i;

/** The Saber 11 test a topic belongs to, when the caller does not say. */
export function subjectOf(topic: string, hint?: string): SaberSubject {
  const h = (hint ?? "").toLowerCase();
  if (/mat/.test(h)) return "matematicas";
  if (/social|ciudad|histor|geograf/.test(h)) return "sociales";
  if (/ciencia|biolog|qu[ií]mic|f[ií]sic/.test(h)) return "ciencias";
  if (/lectura|cr[ií]tica/.test(h)) return "lectura";
  if (/ingl/.test(h)) return "ingles";
  if (HISTORY_EVENT.test(topic) || GEOGRAPHY.test(topic)) return "sociales";
  if (TEXT_ANALYSIS.test(topic)) return "lectura";
  if (MATH_EXACT.test(topic) || GEOMETRY.test(topic)) return "matematicas";
  if (scienceKindFor(topic) || ANATOMY_OR_NATURE.test(topic)) return "ciencias";
  return "general";
}

export function planResource(input: { topic: string; subject?: string; request?: string }): ResourcePlan {
  const text = input.topic + " " + (input.request ?? "");
  const subject = subjectOf(text, input.subject);
  const kind = scienceKindFor(input.topic);
  const make = (family: VisualFamily, format: ResourceFormat, engine: ResourceEngine, reason: string, extra: Partial<ResourcePlan> = {}): ResourcePlan => ({ subject, family, format, engine, rasterAllowed: format === "raster" || format === "hybrid", reason, ...extra });

  if (subject === "lectura") return make("analisis-texto", "text", "text-notes", "Lectura crítica: el texto original se conserva tal cual y la pizarra marca frases (subrayado, color discreto); nunca se sustituye por una imagen.");
  if (subject === "ingles") {
    if (ENGLISH_GRAMMAR.test(text) && !ENGLISH_SCENE.test(text.replace(/\b(connectors?)\b/gi, ""))) return make("diagrama-tecnico", "svg", "table", "Gramática: tabla con texto real; una escena no añade nada a una conjugación.");
    if (ENGLISH_SCENE.test(text)) return make("escena-ilustrada", "hybrid", "runtime-image", "Vocabulario y preposiciones se aprenden en una escena reconocible; las palabras van en capas de texto, no dentro de la imagen.");
    return make("analisis-texto", "text", "text-notes", "Comprensión lectora: el texto real permanece legible y se anota.");
  }
  if (subject === "matematicas") {
    if (kind === "pythagoras") return make("diagrama-tecnico", "svg", "science-recipe", "Geometría exacta: medidas y construcciones calculadas, nunca raster.");
    if (GEOMETRY.test(text)) return make("diagrama-tecnico", "svg", "sketch", "Figura geométrica con medidas: se construye con sketch (formas y medidas exactas), nunca raster.");
    if (STATISTICS.test(text)) return make("matematica", "svg", "chart", "Datos: barras, histograma, sectores o recta con valores exactos y estadísticos calculados.");
    return make("matematica", "svg", "plot", "Gráficas y datos con valores exactos: se calculan desde la expresión o la tabla, no se pintan.");
  }
  if (subject === "sociales") {
    if (GEOGRAPHY.test(text) && !HISTORY_EVENT.test(text)) return make("mapa", "svg", "map", "Un mapa enseña con datos espaciales reales, escala, norte y leyenda: no se pinta ni se dibuja a ojo.");
    const own = kind === "history" ? "bogota-1948" : kind === "trench" ? "trench-1916" : null;
    if (own && isPicture(own)) return make("escena-ilustrada", "svg", "painted-art", "La pizarra tiene su propia escena de este hecho: la dibuja, la señala y la explica; fechas y causas van en notas y en una línea de tiempo.", { rasterAllowed: false });
    if (own || HISTORY_EVENT.test(text) || personajesEn(text).length) return make("escena-ilustrada", "raster", "runtime-image", "La historia se cuenta con escenas ilustradas: una por momento, con su personaje, su época y su lugar; fechas y causas van en notas y en una línea de tiempo, y el territorio en un mapa.", kind ? { fallbackKind: kind } : {});
    return make("diagrama-tecnico", "svg", "diagram", "Instituciones, poderes, causas y consecuencias son relaciones: diagrama con texto real (no una imagen decorativa).");
  }
  if (subject === "ciencias") {
    if (kind === "circuit" || kind === "vector" || kind === "wave" || kind === "atom" || kind === "molecule") return make("diagrama-tecnico", "svg", "science-recipe", "Esquema técnico preciso (símbolos, sentidos, valores): SVG construido por código.");
    if (kind === "mitosis" || kind === "mitosis-overview") return make("proceso-animado", "svg", "science-recipe", "Proceso que cambia en el tiempo: secuencia de etapas validadas y animación de sus componentes.");
    if (kind === "cell" || kind === "neuron" || kind === "mitochondria") return make("ilustracion-cientifica", "hybrid", "painted-art", "Estructura reconocible con ilustración validada (por capas y con regiones seleccionables).");
    if (kind) return make("ilustracion-cientifica", "svg", "science-recipe", "Estructura con receta propia (esquema, no ilustración pintada).");
    if (ANATOMY_OR_NATURE.test(text)) return make("ilustracion-cientifica", "svg", "hand-drawn", "Anatomía, organismos y ecosistemas se dibujan en la pizarra por partes, con lo que se pueda trazar con corrección; lo demás se explica.");
    if (/\b(plano inclinado|fuerzas?|fricci[oó]n|newton)\b/i.test(text)) return make("diagrama-tecnico", "svg", "incline", "Fuerzas sobre un plano: diagrama con vectores calculados.");
    const m = chooseModality(input.topic);
    if (m === "graph") return make("matematica", "svg", "plot", "Magnitud en función de otra: gráfica calculada.");
    if (m === "process") return make("proceso-animado", "svg", "diagram", "Proceso por etapas: diagrama de etapas con texto real; todavía no tiene animación propia.");
    if (m === "diagram") return make("diagrama-tecnico", "svg", "diagram", "Relaciones entre ideas: diagrama con texto real.");
    if (m === "illustration") return make("ilustracion-cientifica", "svg", "hand-drawn", "Estructura o material que se reconoce: se dibuja en la pizarra, por partes y con etiquetas.");
  }
  return make("ninguna", "text", "none", "Basta la voz y una nota corta.", { rasterAllowed: false });
}

/** What the model is told: the resource decided by the system, in one line. */
export function resourceDirective(plan: ResourcePlan): string {
  if (plan.engine === "none") return "";
  const how: Record<ResourceEngine, string> = {
    "runtime-image": 'una ilustración con "image" (mode scene o specimen), sin texto dentro de la imagen; los nombres van como "labels" vectoriales. En historia, "scene" va en inglés y nombra al personaje principal con su nombre completo, qué hace, dónde y en qué año',
    "hand-drawn": 'un dibujo tuyo con "draw": pocos trazos grandes y correctos, por partes, con "in" y "label"; si no lo puedes dibujar bien, explícalo sin dibujo',
    "painted-art": 'el dibujo propio de la pizarra con "science" (no la sustituyas por "image" ni "sketch")',
    "science-recipe": 'un esquema construido por código con "science"',
    chart: 'una gráfica de datos con "chart" (el sistema calcula barras, sectores, intervalos y estadísticos; nunca una imagen)',
    map: 'un mapa real con "map" (Natural Earth: tú nombras lugares, el sistema los ubica); nunca un mapa dibujado con "image" o "sketch"',
    plot: 'una gráfica calculada con "plot" (la expresión matemática, nunca una imagen)',
    incline: 'un "incline" con los vectores de fuerza calculados',
    diagram: 'un "diagram" de relaciones con texto real (no una imagen que finja serlo)',
    sketch: 'un "sketch" con formas y medidas exactas, nunca una imagen',
    table: 'una "table" con texto real',
    "text-notes": 'el texto original COMPLETO y literal con "write" style "quote" (otros estilos lo recortan a su primera oración) y "highlight"/"underline" con "words" copiadas tal cual del fragmento; nunca una imagen que lo reemplace',
    "raster-asset": "la ilustración curada del catálogo",
    none: "",
  };
  return "RECURSO (decidido por el sistema): " + plan.family + " → " + how[plan.engine] + ". " + plan.reason;
}
