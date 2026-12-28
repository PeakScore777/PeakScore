import { CURRICULUM, type CurriculumUnit } from "@/lib/ai/omegax-curriculum";
import { scienceKindFor, type ScienceKindName } from "@/lib/ai/omegax-modality";
import { artKeyFor, type ArtKey } from "@/lib/ai/omegax-art";
import { RASTER_ART } from "@/lib/ai/omegax-raster-art";
import { planResource, type SaberSubject } from "@/lib/ai/omegax-resource-plan";

/**
 * Honest coverage inventory of the Saber 11 families (OmegaX Visual Engine 2.0, phase 11).
 *
 * A topic is NOT "covered" because a generic recipe exists. The level is read from what the engine would really do:
 *   curada       a validated painted illustration (vector art with provenance, or a curated PNG/WebP)
 *   calculada    a diagram or graph built from exact data (circuit, vectors, a function, a table)
 *   diagrama     boxes and arrows with real text: the right tool for relations (causes, institutions, stages), not an illustration
 *   esquema      a procedural schematic drawn by code (recognisable, not illustration-grade)
 *   generada     the class asks a diffusion model for a picture: quality is not guaranteed or reviewed per topic
 *   texto        the real text, marked on the board (reading and English comprehension)
 *   sin-recurso  nothing specific: voice and notes only
 * Animation is declared only for the kinds that really animate.
 */
export type CoverageLevel = "curada" | "calculada" | "diagrama" | "esquema" | "generada" | "texto" | "sin-recurso";
export type CoverageRow = { subject: SaberSubject; family: string; topic: string; level: CoverageLevel; asset?: ArtKey; kind: ScienceKindName | null; animated: boolean; needsArt: boolean; note: string };

/** Topic phrases written as a student or the model would say them, by Saber 11 test and content family. */
export const COVERAGE_TOPICS: ReadonlyArray<{ subject: SaberSubject; hint: string; family: string; topics: string[] }> = [
  { subject: "matematicas", hint: "Matemáticas", family: "Pensamiento numérico", topics: ["fracciones y porcentajes", "regla de tres y proporciones", "potencias y notación científica", "la recta numérica"] },
  { subject: "matematicas", hint: "Matemáticas", family: "Álgebra y funciones", topics: ["la función lineal y su pendiente", "la parábola de la función cuadrática", "la función exponencial", "ecuaciones y sistemas de ecuaciones"] },
  { subject: "matematicas", hint: "Matemáticas", family: "Geometría y medición", topics: ["el teorema de Pitágoras", "triángulos y semejanza", "área y perímetro", "volumen de sólidos", "trigonometría: seno y coseno"] },
  { subject: "matematicas", hint: "Matemáticas", family: "Estadística y probabilidad", topics: ["media, mediana y moda", "histograma y diagrama de barras", "probabilidad de un evento"] },
  { subject: "ciencias", hint: "Ciencias Naturales", family: "Biología", topics: ["la célula animal", "la célula vegetal", "la mitocondria", "la neurona", "las fases de la mitosis", "la meiosis", "el ADN y la doble hélice", "la fotosíntesis", "la cadena alimentaria de un ecosistema", "el corazón y la circulación", "selección natural y evolución"] },
  { subject: "ciencias", hint: "Ciencias Naturales", family: "Química", topics: ["la estructura atómica", "el enlace covalente en la molécula de agua", "la tabla periódica", "balanceo de reacciones químicas", "ácidos, bases y pH", "los cambios de estado de la materia"] },
  { subject: "ciencias", hint: "Ciencias Naturales", family: "Física", topics: ["la suma de vectores", "el circuito eléctrico con un bombillo", "las ondas y su longitud de onda", "el plano inclinado y las fuerzas", "la caída libre y la aceleración", "la presión y la densidad de los fluidos"] },
  { subject: "ciencias", hint: "Ciencias Naturales", family: "Indagación científica", topics: ["variables y grupo de control de un experimento", "interpretación de resultados experimentales"] },
  { subject: "sociales", hint: "Ciencias Sociales", family: "Historia de Colombia", topics: ["El Bogotazo", "la independencia de Colombia", "la Guerra de los Mil Días", "el Frente Nacional", "la Constitución de 1991"] },
  { subject: "sociales", hint: "Ciencias Sociales", family: "Historia mundial", topics: ["la Primera Guerra Mundial", "la revolución francesa", "la Guerra Fría", "la revolución industrial"] },
  { subject: "sociales", hint: "Ciencias Sociales", family: "Geografía", topics: ["el mapa de relieve de Colombia", "las regiones naturales", "las coordenadas y la escala de un mapa"] },
  { subject: "sociales", hint: "Ciencias Sociales", family: "Política y ciudadanía", topics: ["las ramas del poder público", "los mecanismos de participación ciudadana", "la oferta y la demanda"] },
  { subject: "lectura", hint: "Lectura Crítica", family: "Lectura crítica", topics: ["identificar la tesis y los argumentos del texto", "diferenciar hechos y opiniones", "los conectores y las relaciones lógicas"] },
  { subject: "ingles", hint: "Inglés", family: "Inglés", topics: ["prepositions of place: on, under, next to", "vocabulary of food at the supermarket", "present perfect and past simple tenses", "reading comprehension of a notice"] },
];

const ANIMATED = new Set<ScienceKindName>(["mitosis", "mitosis-overview", "circuit", "wave"]);
const EXACT = new Set<ScienceKindName>(["circuit", "vector", "pythagoras", "wave"]);

export function coverageOf(subject: SaberSubject, hint: string, family: string, topic: string): CoverageRow {
  const resource = planResource({ topic, subject: hint });
  const kind = scienceKindFor(topic);
  const row = (level: CoverageLevel, note: string, extra: Partial<CoverageRow> = {}): CoverageRow => ({ subject, family, topic, level, kind, animated: false, needsArt: false, note, ...extra });
  if (resource.engine === "text-notes") return row("texto", "El texto original se marca en la pizarra; no hay imagen que lo sustituya.");
  if (resource.engine === "table") return row("calculada", "Tabla con texto real.");
  if (resource.engine === "map") return row("calculada", "Mapa con geografía real (Natural Earth, dominio público), escala, norte y leyenda.");
  if (resource.engine === "chart") return row("calculada", "Gráfica de datos exacta con estadísticos calculados (OmegaXChart).");
  if (resource.engine === "plot") return row("calculada", "Gráfica calculada desde la expresión (OmegaXPlot) o tabla de datos.");
  if (resource.engine === "incline") return row("calculada", "Plano inclinado con vectores de fuerza calculados (OmegaXIncline).");
  if (resource.engine === "diagram") return row("diagrama", "Diagrama de relaciones con texto real; no hay ilustración ni animación propias.", { animated: false });
  if (resource.engine === "sketch") return row("diagrama", "Figura con formas y medidas exactas (sketch); sin construcción animada.");
  const key = kind ? artKeyFor({ kind, variant: /vegetal/i.test(topic) ? "vegetal" : "animal", stage: /metafase/i.test(topic) ? "metafase" : undefined }) : undefined;
  if (key && key !== "bogota-1948") return row("curada", "Ilustración con procedencia y licencia (omegax-assets).", { asset: key, animated: key === "metaphase", needsArt: false });
  if (kind === "history") return row(RASTER_ART["bogota-1948"] ? "curada" : "generada", "Escena generada en clase con anotaciones vectoriales; respaldo esquemático declarado. Falta una ilustración curada.", { asset: "bogota-1948", needsArt: !RASTER_ART["bogota-1948"] });
  if (kind && EXACT.has(kind)) return row("calculada", "Diagrama preciso construido por código.", { animated: ANIMATED.has(kind) });
  if (kind) return row("esquema", "Esquema procedural: reconocible pero no es una ilustración pintada.", { animated: ANIMATED.has(kind), needsArt: true });
  if (resource.engine === "runtime-image") return row("generada", "Imagen generada en la clase (no curada ni revisada por tema).", { needsArt: true });
  return row("sin-recurso", "Solo voz y notas; no hay recurso visual específico.", { needsArt: true });
}

export function coverageInventory(): CoverageRow[] {
  return COVERAGE_TOPICS.flatMap((group) => group.topics.map((topic) => coverageOf(group.subject, group.hint, group.family, topic)));
}

/**
 * Status of each catalogued topic (docs/OMEGAX-COVERAGE-SABER11.md). Read from the engine, never declared by hand:
 * 2 only voice and notes · 3 basic schematic or box diagram · 4 the right exact resource · 5 validated illustration · 6 that also animates.
 * 7 (class sequence) is given only to the scripted demonstrations. 8 (validated in a full class with the real tutor) is given to none.
 */
export const DEMO_TOPICS: Record<string, string> = { "función lineal": "mat", "función cuadrática": "mat", parábola: "mat", mediana: "est", media: "est", "célula animal": "A", mitosis: "mit", "estructura atómica": "qui", "enlace covalente": "qui", circuitos: "fis", "movimiento uniformemente acelerado": "mov", "regiones naturales": "geo", tesis: "lec", argumentos: "lec", notices: "ing", avisos: "ing" };
export type InventoryRow = { unit: CurriculumUnit; topic: string; status: 2 | 3 | 4 | 5 | 6 | 7; resource: string };
const LABEL: Record<SaberSubject, string> = { matematicas: "Matemáticas", ciencias: "Ciencias Naturales", sociales: "Ciencias Sociales", lectura: "Lectura Crítica", ingles: "Inglés", general: "" };
export function curriculumInventory(): InventoryRow[] {
  return CURRICULUM.flatMap((unit) => unit.topics.map((topic): InventoryRow => {
    if (DEMO_TOPICS[topic]) return { unit, topic, status: 7, resource: "clase guionizada `" + DEMO_TOPICS[topic] + "` en el motor real" };
    const row = coverageOf(unit.subject, LABEL[unit.subject], unit.component, topic);
    const own = (status: InventoryRow["status"], resource: string): InventoryRow => ({ unit, topic, status, resource });
    if (row.level === "curada") return own(row.animated ? 6 : 5, row.note);
    if (unit.visual === "texto" && row.level === "texto") return own(4, "Texto original marcado en la pizarra");
    if (unit.visual === "grafica" && row.level === "calculada") return own(4, "Gráfica calculada desde la expresión");
    if (unit.visual === "datos" && unit.subject === "matematicas") return own(4, "Recta, barras o tabla con datos exactos");
    if (unit.visual === "tabla") return own(4, "Tabla con texto exacto");
    if (row.kind && row.level === "calculada") return own(row.animated ? 6 : 4, row.note);
    // A map exists for a place, not for an idea: only the physical and political views are ready.
    if (unit.id === "soc.geografia-fisica" && /^(mapas?|hidrografía|regiones|escalas|coordenadas geográficas)/.test(topic)) return own(4, "Mapa real con ríos, escala y norte");
    if (topic === "Primera Guerra Mundial") return own(4, "Mapa de bloques, causas y cronología; falta la escena ilustrada");
    if (row.level === "diagrama" || row.level === "esquema" || unit.visual === "tecnico" || unit.visual === "relaciones") return own(3, "Esquema o diagrama de relaciones");
    return own(2, unit.visual === "raster" || row.level === "generada" ? "Voz y notas: la ilustración depende del generador, sin validar" : "Voz y notas; falta recurso propio");
  }));
}
