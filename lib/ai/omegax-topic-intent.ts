/**
 * WHAT THE STUDENT REALLY ASKED FOR. «Guerra Mundial Z» is a zombie story, and the word «guerra» was enough to send it to the history
 * lane: period streets, institutions, an answer about governments. The intention is read ONCE, here, and everybody uses it: the
 * title, the area, the pictures, the plan and the words that travel with every block. Pure, tested.
 */
export type ScenePicture = { /** The idea it shows. */ words: RegExp; caption: string; scene: string };
export type TopicIntent = {
  /** "ficcion": a work or an invented world is the door to a real subject. "epidemia": the real thing, no fiction. */
  kind: "ficcion" | "epidemia" | "normal";
  /** The work, as it is written. */
  work: string;
  title?: string;
  subject?: "Ciencias Naturales";
  /** What it is about, in one sentence. */
  about: string;
  fiction: readonly string[];
  real: readonly string[];
  /** The learning objectives when the model sends none. */
  objectives: readonly string[];
  never: string;
};
const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const EPIDEMIC_REAL = ["agente que causa la enfermedad", "transmisión", "cadena de contagio", "incubación", "número de reproducción", "aislamiento y cuarentena", "capacidad hospitalaria", "coordinación sanitaria"] as const;
const EPIDEMIC_OBJECTIVES = ["El brote: cómo empieza un contagio", "La cadena de contagio", "Cuándo un brote se vuelve epidemia", "Cómo se frena: aislar, atender y coordinar"] as const;
const ZOMBIES = { fiction: ["los zombis", "que un muerto vuelva a moverse", "que alguien se transforme en segundos"], real: EPIDEMIC_REAL, objectives: EPIDEMIC_OBJECTIVES, subject: "Ciencias Naturales" as const };
const WORKS: ReadonlyArray<{ test: RegExp; work: string; about: string }> = [
  { test: /\bguerra mundial z\b|\bworld war z\b|\bwwz\b/, work: "Guerra Mundial Z", about: "una pandemia zombi inventada, contada como si hubiera ocurrido en todo el mundo" },
  { test: /\bthe last of us\b/, work: "The Last of Us", about: "un hongo inventado que se contagia entre personas y acaba con las ciudades" },
  { test: /\bthe walking dead\b/, work: "The Walking Dead", about: "un mundo inventado donde una infección convierte a la gente en zombi" },
  { test: /\bresident evil\b/, work: "Resident Evil", about: "un virus inventado que escapa de un laboratorio" },
  { test: /\bzomb(?:i|ie)s?\b/, work: "", about: "una epidemia zombi inventada" },
];
const EPIDEMIC = /\b(?:epidemi\w*|pandemi\w*|contagi\w*|brotes? (?:de|epidemic)\w*|cuarentena\w*|transmision de (?:una )?enfermedad\w*|propagacion de (?:una )?enfermedad\w*|numero de reproduccion)\b/;
const FICTION = /\b(?:pelicula|novela|serie de (?:tv|television|netflix)|videojuego|anime|manga|superheroe\w*|ciencia ficcion)\b/;

export function topicIntent(topic: string): TopicIntent {
  const text = plain(topic);
  const work = WORKS.find((w) => w.test.test(text));
  if (work) return {
    kind: "ficcion", work: work.work, about: work.about, ...ZOMBIES,
    title: (work.work || "Epidemia zombi") + ": así se propaga una epidemia",
    never: "No es una guerra histórica, ni una protesta, ni una clase de instituciones, ni una crisis genérica: el hilo es el CONTAGIO.",
  };
  if (EPIDEMIC.test(text)) return { kind: "epidemia", work: "", about: "cómo empieza, crece y se frena una epidemia", fiction: [], real: EPIDEMIC_REAL, objectives: EPIDEMIC_OBJECTIVES, subject: "Ciencias Naturales", never: "No la conviertas en una clase genérica de crisis o de instituciones: cada idea se explica desde el contagio." };
  return { kind: FICTION.test(text) ? "ficcion" : "normal", work: "", about: "", fiction: [], real: [], objectives: [], never: "" };
}
/** The history lane (period look, documented people) is only for things that happened. */
export const isRealHistory = (topic: string): boolean => topicIntent(topic).kind === "normal";

/** Travels with every block and is never cut. */
export function intentDirective(topic: string, title: string): string {
  const intent = topicIntent(topic);
  const base = `TEMA EXACTO QUE PIDIÓ EL ESTUDIANTE: «${topic.slice(0, 120)}»` + (title && title !== topic ? ` (título: «${title.slice(0, 80)}»)` : "") + ". Cada encabezado, cada ejemplo, cada imagen y cada pregunta se une a ESE tema con una frase explícita. Si una idea no lo explica, no va en esta clase.";
  if (intent.kind === "normal") return base;
  if (!intent.about) return base + " Parte de una obra de FICCIÓN: di siempre qué es inventado y qué es ciencia o historia real.";
  return [base,
    `Es ${intent.about}. ${intent.never}`,
    ...(intent.fiction.length ? [`FICCIÓN (dilo siempre como invento): ${intent.fiction.join("; ")}. REAL (lo que se aprende): ${intent.real.join("; ")}. Separa las dos cosas en voz y en la pizarra la primera vez que las juntes.`] : [`Conceptos reales que la sostienen: ${intent.real.join("; ")}.`]),
    `IMÁGENES: cada una muestra la idea exacta del momento y se reconoce sin leer el pie (quién está enfermo, quién no, por dónde pasa el contagio). Nunca una calle genérica con gente corriendo ni policías. El mecanismo (cadena, crecimiento, freno) va con {"a":"sim","kind":"contagio"}: r = contagios por persona, ronda, evita = % de contactos que se evitan.`,
  ].join(" ");
}

/** One picture per idea of an epidemic, written by hand: what must be recognised without reading the caption. */
const SICK = "clearly ill: grey-green skin, dark circles under the eyes, sweating, slumped shoulders";
const SCENES: readonly ScenePicture[] = [
  { words: /aisl|cuarenten|hospital|atender|frena|respuesta|coordin|medidas|vacun|sanitari/, caption: "La respuesta: atender y aislar", scene: `A hospital isolation ward. On the left a nurse in a full protective suit, mask and gloves checks one patient (${SICK}) in a bed behind a transparent plastic curtain. On the right, outside the curtain, a doctor holds a clipboard and two healthy visitors in masks wait behind a yellow floor line` },
  { words: /epidemi|pandemi|expans|crece|se extiende|ciudad|barrio|zona|mundial/, caption: "La epidemia llega a otros barrios", scene: `Bird's-eye view of a small town made of three separate neighborhoods joined by two roads and one bus. In the first neighborhood most people are ${SICK}; in the second only a few are; in the third everyone is healthy with warm colorful clothes, and one sick passenger is stepping off the bus there` },
  { words: /\bbrote|primer caso|caso cero|empieza|inicio|origen|incub|agente/, caption: "El primer caso", scene: `The waiting room of a small clinic. In the center one patient sits alone, ${SICK}, with a visible bite mark covered by a bandage on the forearm. A doctor in a white coat and mask kneels to examine the arm. Two healthy people with warm skin sit far away on the other side of the room, watching worried` },
  { words: /cadena|propag|transmi|contagi(?:o|a)\b|de persona a persona|rastre/, caption: "De una persona a las siguientes", scene: `Five people in a row in a bright school hallway. The first person on the left, ${SICK}, coughs into the air with small visible droplets reaching the second person, who already looks pale; the third is starting to look tired; the last two on the right are healthy, with warm skin and colorful clothes, standing apart` },
];
const ANCHOR = /\b(?:zombie?s?|infected|infection|sick|ill|outbreak|contagi\w+|quarantine\w*|isolation|hospital|patients?|virus|vaccin\w+|epidemic|pandemic|doctors?|nurses?)\b/i;

/**
 * The picture that an epidemic class may ask for. The scenes written here win while they have not been used: they are the ones that
 * are known to show the idea. After that the model's own scene passes only if it shows the disease. Null = it is not drawn.
 */
export function pictureFor(topic: string, wanted: { scene?: string; prompt: string; caption: string }, concept: string, used: ReadonlySet<string>): { scene: string; caption: string; own: boolean } | null {
  if (!topicIntent(topic).real.length) return { scene: wanted.scene ?? "", caption: wanted.caption, own: false };
  const find = (text: string) => SCENES.find((s) => s.words.test(plain(text)) && !used.has(s.caption));
  // The idea that is being explained decides, not the words of a request that may be off the subject.
  const ours = find(concept || wanted.caption + " " + wanted.prompt);
  if (ours) return { scene: ours.scene, caption: ours.caption, own: true };
  return ANCHOR.test(wanted.scene ?? "") ? { scene: wanted.scene ?? "", caption: wanted.caption, own: false } : null;
}

/** The diagram of the mechanism, set for the idea that is being explained. Null when this topic has none. */
export function mechanismFor(topic: string, concept: string, /** He did not understand it: this idea gets its diagram too. */ again = false): { kind: "contagio"; values: { r: number; ronda: number; evita: number } } | null {
  if (!topicIntent(topic).real.length) return null;
  const c = plain(concept);
  if (/aisl|cuarenten|frena|respuesta|medidas|vacun|atender/.test(c)) return { kind: "contagio", values: { r: 3, ronda: 4, evita: 70 } };
  if (/epidemi|pandemi|crece|expans/.test(c)) return { kind: "contagio", values: { r: 3, ronda: 4, evita: 0 } };
  // The first case is told with its scene; the diagram comes when he needs it explained in another way.
  if (/\bbrote|primer caso|caso cero|incub/.test(c)) return again ? { kind: "contagio", values: { r: 2, ronda: 1, evita: 0 } } : null;
  if (/cadena|propag|transmi|contagi/.test(c)) return { kind: "contagio", values: { r: 2, ronda: 2, evita: 0 } };
  return null;
}
