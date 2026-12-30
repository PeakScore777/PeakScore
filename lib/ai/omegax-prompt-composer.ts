/**
 * Modular system prompt. OMEGAX_STREAM_SYSTEM_PROMPT grew to 58,000 characters and travelled WHOLE with every block: a
 * reading class paid for the mitosis recipes and a biology class for the seven parts of the English test. That spends the free
 * quota, delays the first line and dilutes the instructions that matter.
 *
 * Here the prompt is a set of modules. The core (output contract, voice, board, honesty) always travels; every specialist
 * module (biology drawings, exact graphs, maps, exam material, each test's structure…) travels only with the area that uses it
 * or when the student's own words call for it. There are no agents talking to each other: one orchestrator, one model call.
 *
 * Safe by default: a line that no rule names is ALWAYS kept, so a new instruction can never be lost by accident.
 */
import type { IcfesClassSubject } from "@/lib/ai/icfes-subject";
import { simPrompt } from "@/lib/ai/omegax-simulations";

export type PromptContext = { subject: IcfesClassSubject | null; topic?: string; message?: string };
type Area = "mat" | "lec" | "soc" | "cie" | "ing" | "gen";
const AREA: Record<IcfesClassSubject, Area> = { "Matemáticas": "mat", "Lectura Crítica": "lec", "Sociales y Ciudadanas": "soc", "Ciencias Naturales": "cie", "Inglés": "ing", "Saber 11 general": "gen" };
const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

type Module = { name: string; /** Start of the lines it owns (trimmed). */ starts: string[]; areas: Area[]; /** Words of the topic or of the student that bring it in from any area. */ words?: RegExp; /** What is left in its place when it does not travel. */ short?: string };

/** Specialist modules. Order does not matter; a line belongs to the first module that names it. */
export const PROMPT_MODULES: readonly Module[] = [
  { name: "material-de-examen", starts: ['{"a":"image","id":"cu1"', "CUADERNILLO, HOJA"], areas: ["gen"], words: /cuadernillo|hoja de respuestas|pupitre|salon de examen/ },
  { name: "grafica-exacta", starts: ['{"a":"plot"', "plot (motor SVG"], areas: ["mat", "cie", "gen"], words: /funcion|grafic|parabola|recta|pendiente/ },
  { name: "plano-inclinado", starts: ['{"a":"incline"', "incline (motor SVG"], areas: ["cie"], words: /plano inclinado|fuerza|friccion/ },
  { name: "mapas", starts: ['{"a":"map"', "map (geografía REAL"], areas: ["soc", "gen"], words: /\bmapa|region|frontera|continente|trinchera|guerra mundial/ },
  { name: "dibujo-biologico", starts: ["ILUSTRACIONES RECONOCIBLES", "DIVISIÓN CELULAR", "· CÉLULA ANIMAL", "· FECUNDACIÓN", "· FOTOSÍNTESIS", "· CORAZÓN", "· MITOSIS", "· CICLO CELULAR", "- CONCEPTOS VECINOS SIN MEZCLAR"], areas: ["cie"], words: /celul|mitosis|adn|corazon|fotosintesis|cromosom|fecundacion/ },
  { name: "dibujo-fisico", starts: ["· LEYES DE NEWTON"], areas: ["cie"], words: /newton|fuerza/ },
  { name: "prueba-lectura", starts: ["· LECTURA CRÍTICA:"], areas: ["lec", "gen"] },
  { name: "prueba-matematicas", starts: ["· MATEMÁTICAS:"], areas: ["mat", "gen"] },
  { name: "prueba-ciencias", starts: ["· CIENCIAS NATURALES:"], areas: ["cie", "gen"] },
  { name: "prueba-sociales", starts: ["· SOCIALES Y CIUDADANAS:"], areas: ["soc", "gen"] },
  { name: "prueba-ingles", starts: ["· INGLÉS:"], areas: ["ing", "gen"] },
  { name: "varias-preguntas-un-texto", starts: ["- CONJUNTO DE PREGUNTAS SOBRE UN MISMO TEXTO"], areas: ["lec", "ing", "gen"] },
  { name: "recetas-de-dibujo", starts: ["- RECETAS DE DIBUJO CORRECTO"], areas: ["cie"], words: /celul|mitosis|corazon|fotosintesis|newton/ },
];

/** The scientific engine is one long line; each area receives only the kinds it teaches with. */
const SCIENCE_KINDS: Record<Exclude<Area, "cie">, string> = {
  mat: '  science: DIAGRAMA EXACTO HECHO POR CÓDIGO. {"a":"science","id":"pi","kind":"pythagoras","step":3}. Para esta materia: kind "pythagoras" (triángulo rectángulo con sus cuadrados) y "vector" (suma de vectores y componentes). Reenvía el MISMO id con otro "step" para avanzar sin redibujar.',
  lec: '  science: DIAGRAMA EXACTO HECHO POR CÓDIGO. {"a":"science","id":"ar","kind":"argument","items":["tesis","apoyo 1","apoyo 2"]}. Para esta materia: kind "argument" (2 a 5 frases cortas, la primera es la tesis) y "timeline" si el texto narra hechos fechados.',
  soc: '  science: DIAGRAMA EXACTO HECHO POR CÓDIGO. {"a":"science","id":"lt","kind":"timeline","items":["28 jun 1914 [detonante]: Asesinato en Sarajevo","11 nov 1918 [armisticio]: Armisticio de Alemania"]}. kind "timeline": hasta 18 hechos con fecha real; con día, mes y año el sistema los ubica a escala. Tipos opcionales entre corchetes: detonante, guerra, neutral, frente, revolucion, salida, armisticio, tratado. kind "argument" para la tesis y los apoyos de una fuente. Un acontecimiento que se debe VER va en "image", no en "timeline". kind "history" (el Bogotazo, Plaza de Bolívar en 1948; point: cerros, catedral, capitolio, estatua, tranvia, multitud, edificios, humo) y kind "trench" (trinchera de la Primera Guerra Mundial; point: tierra-de-nadie, alambre, sacos, periscopio, escalon, refugio, fusiles, tablas, soldados) son ESCENAS ORIGINALES que la pizarra dibuja trazo a trazo: {"a":"science","id":"esc","kind":"trench"}. HAY MÁS ESCENAS por nombre, {"a":"science","id":"sar","kind":"scene","items":["sarajevo"]}: "sarajevo" (point: archiduque, sofia, automovil, atacante, puente, ciudad); "domino" (la cadena de 1914: reenvía el MISMO id con items ["domino", pieza] y las fichas caen hasta esa pieza, mientras la explicas: sarajevo, austria-serbia, rusia, alemania, francia, belgica, reino-unido); "corte" (sistema de trincheras por dentro; point: tierra-de-nadie, alambre, parapeto, primera-linea, escalera, comunicacion, refugio, segunda-linea, soldados); "gaitan" (en el balcón, ante la multitud; point: gaitan, multitud, microfono, calle); "septima" (carrera Séptima el 9 de abril; point: tranvia, edificios, incendio, humo, protesta); "ruinas" (el centro después; point: ruinas, escombros, rieles, sobrevivientes), "posguerra" (el campo después de 1918: consecuencias humanas; point: cruces, iglesia, amapolas, regreso). Usa ids distintos y repártelas: Primera Guerra Mundial = sarajevo → domino → map → trench o corte → cronología y tratados → posguerra (consecuencias); Bogotazo = gaitan → history → septima → ruinas → consecuencias. Nunca dos seguidas sin una idea nueva entre ellas. Al presentar "domino" aclara que es una metáfora: cada gobierno decidió, no fue inevitable. Preséntalas como reconstrucción ilustrativa, nunca como fotografía. Con "reveal":"build" y step creciente se arman por planos.',
  ing: '  science: en inglés no se usa; el recurso es la "table", el texto en una nota "quote" y, si el lugar importa, una "image" sin texto.',
  gen: '  science: DIAGRAMA EXACTO HECHO POR CÓDIGO. kind "timeline" (hechos con fecha), "argument" (tesis y apoyos), "cell", "mitosis", "circuit", "atom", "molecule", "wave", "vector", "pythagoras". Reenvía el MISMO id con otro "step" para avanzar.',
};
/** Areas taught mostly with exact text and graphs keep the contract of `image` and drop its long art direction. */
const IMAGE_SHORT = '  image = ILUSTRACIÓN SIN NINGÚN TEXTO, solo cuando un lugar, un objeto o una situación REAL ayude a entender. "mode":"scene". "scene" va en INGLÉS (80 a 120 palabras: sujeto y acción, planos, época, luz, encuadre; sin nombres propios ni letreros). "caption": etiqueta corta en español para el estudiante, nunca la instrucción interna. Fórmulas, datos, palabras y opciones van en table, plot, chart o notas, JAMÁS en una imagen.';
const ILLUSTRATE_SHORT = '- DIBUJA SOLO CUANDO ENSEÑA: aquí el recurso principal es exacto (table, chart, plot, diagram, texto marcado). Antes de crear uno nuevo reutiliza el que ya está con "point" o "highlight". Debes poder decir qué concepto representa y qué vas a señalar; si no puedes, no lo pongas. Una sola analogía por concepto, sostenida con la misma correspondencia, di dónde deja de servir y termina en el término real.';

export const areaOf = (subject: IcfesClassSubject | null): Area => (subject ? AREA[subject] : "gen");

export function composeOmegaXSystemPrompt(full: string, context: PromptContext): { prompt: string; dropped: string[] } {
  const area = areaOf(context.subject);
  const said = plain((context.topic ?? "") + " " + (context.message ?? ""));
  const dropped = new Set<string>();
  const wanted = (module: Module) => module.areas.includes(area) || Boolean(module.words?.test(said));
  const textual = area === "mat" || area === "lec" || area === "ing";
  const lines = full.split("\n").flatMap((line) => {
    const start = line.trimStart();
    // The interactive simulations of this area enter next to the exact graph's neighbours (one place, one catalogue).
    if (start.startsWith('{"a":"table"')) { const sims = simPrompt(area); return sims ? [sims, line] : [line]; }
    if (start.startsWith("science: DIAGRAMA CIENTÍFICO")) {
      if (area === "cie" || PROMPT_MODULES.find((m) => m.name === "dibujo-biologico")?.words?.test(said)) return [line];
      dropped.add("motor-cientifico-completo");
      return [SCIENCE_KINDS[area as Exclude<Area, "cie">]];
    }
    if (textual && start.startsWith("image = ILUSTRACIÓN DIBUJADA")) { dropped.add("direccion-de-arte"); return [IMAGE_SHORT]; }
    if (textual && start.startsWith("- ILUSTRAS CUANDO LA IMAGEN ENSEÑA")) { dropped.add("ilustracion-extensa"); return [ILLUSTRATE_SHORT]; }
    if (textual && (start.startsWith('{"a":"image","id":"cel1"') || start.startsWith("- ROTULA LO QUE VAS A EXPLICAR"))) { dropped.add("lamina-rotulada"); return []; }
    const owner = PROMPT_MODULES.find((m) => m.starts.some((s) => start.startsWith(s)));
    if (!owner || wanted(owner)) return [line];
    dropped.add(owner.name);
    return owner.short ? [owner.short] : [];
  });
  return { prompt: lines.join("\n"), dropped: [...dropped] };
}
