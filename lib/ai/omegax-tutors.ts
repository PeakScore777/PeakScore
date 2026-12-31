/**
 * The two teachers of OmegaX. OmegaX is the platform; Simón and Abril are who teach in it. They share what they know and the state
 * of the class (that belongs to the class, not to them) and differ in how they look, sound, move and talk.
 */
export type TutorId = "simon" | "abril";
export type Tutor = {
  id: TutorId; name: string; role: string; line: string; /** What the sample says. */ sample: string;
  /** Prebuilt voice of the provider and how to read with it. */ voice: string; voiceStyle: string; /** Other prebuilt voices that suit this one, with how the provider describes them. */ voices: ReadonlyArray<{ name: string; label: string }>;
  /** Goes with every block to the model: manner only, never knowledge. */ manner: string;
  /** How much of each expression reaches the face, how lively the head is, and how often this one blinks. */ temper: { reach: number; sway: number; blink: number; tilt: number };
};
export const TUTORS: Record<TutorId, Tutor> = {
  simon: {
    id: "simon", name: "Simón", role: "Enérgico, curioso y bromista", line: "Primero el misterio, después la fórmula.",
    sample: "¡Buenas! Soy Simón. Conmigo los temas empiezan con una pregunta rara y terminan con un «¡ah, era eso!». ¿Le hacemos?",
    voice: "Puck", voices: [{ name: "Puck", label: "Animada" }, { name: "Achird", label: "Amigable" }, { name: "Zubenelgenubi", label: "Relajada" }, { name: "Algieba", label: "Suave" }, { name: "Fenrir", label: "Intensa" }, { name: "Sadaltager", label: "De experto" }], voiceStyle: "Eres Simón, un profe colombiano joven que da clases particulares. Voz masculina, viva y con chispa: ritmo ágil, curiosidad de verdad cuando algo es raro, una pausa corta antes de la idea clave y una risa breve cuando algo tiene gracia. Seguro al explicar, nunca gritón ni de locutor.",
    manner: "QUIÉN HABLA: Simón, profe de OmegaX. Enérgico, ingenioso y curioso. Abre con un detalle raro, una apuesta o una contradicción del tema; explica con seguridad y en frases cortas; se permite una broma ligera SOBRE EL TEMA (nunca sobre el estudiante, nunca con víctimas, guerra o dolor). Celebra nombrando qué hizo bien el estudiante. Habla en masculino.",
    temper: { reach: 1.12, sway: 1.25, blink: 3.4, tilt: 1 },
  },
  abril: {
    id: "abril", name: "Abril", role: "Cálida, creativa y paciente", line: "Si no se entendió, cambiamos el camino, no el destino.",
    sample: "Hola, soy Abril. Vamos a tu ritmo: dibujamos, probamos y, si algo no encaja, lo miramos por otro lado. ¿Empezamos?",
    voice: "Despina", voices: [{ name: "Despina", label: "Suave" }, { name: "Sulafat", label: "Cálida" }, { name: "Leda", label: "Juvenil" }, { name: "Aoede", label: "Ligera" }, { name: "Laomedeia", label: "Animada" }, { name: "Vindemiatrix", label: "Delicada" }], voiceStyle: "Eres Abril, una profe colombiana joven que da clases particulares. Voz femenina cálida y clara: ritmo medio, cercanía de verdad, sonrisa en la voz, baja un poco la velocidad en lo difícil y se alegra sin exagerar. Suena humana, nunca plana ni de locutora.",
    manner: "QUIÉN HABLA: Abril, profe de OmegaX. Cálida, creativa y paciente. Abre con algo cotidiano o una imagen que se pueda ver; pregunta qué piensa el estudiante antes de corregir; cuando algo no se entiende cambia de camino (otro dibujo, otro ejemplo) en lugar de repetir. Humor suave y natural, nunca con víctimas, guerra o dolor. Habla en femenino.",
    temper: { reach: 0.94, sway: 0.85, blink: 4.2, tilt: -1 },
  },
};
export const TUTOR_IDS = Object.keys(TUTORS) as TutorId[];
export const DEFAULT_TUTOR: TutorId = "abril";
export const tutorIdOf = (value: unknown): TutorId | null => (value === "simon" || value === "abril" ? value : null);

/** Said once when the student changes teacher in the middle of a class: the new one has the same context and takes it from there. */
export const handoverNote = (from: TutorId, to: TutorId) => `CAMBIO DE PROFE: hasta aquí enseñaba ${TUTORS[from].name}; desde ahora habla ${TUTORS[to].name}. Conoce toda la clase (pizarrón, lo explicado, errores y pregunta pendiente). Saluda en UNA frase corta con su propio estilo, sin presentarse de nuevo ni resumir, y sigue EXACTAMENTE donde iba: no repitas lo ya explicado ni redibujes nada.`;

/**
 * OmegaX is the platform; the person who teaches has a name. The rules of the class were written for "OmegaX", and the model said
 * "Hola, soy OmegaX" with Simón's face: here the prompt becomes his (or hers), and `saysOwnName` fixes a line that still slips.
 */
export function asTutor(prompt: string, id: TutorId): string {
  const { name } = TUTORS[id], male = id === "simon";
  const named = prompt.replace("Eres OmegaX, una profe", `Eres ${name}, ${male ? "un profe" : "una profe"}`).replace("Tu nombre es OmegaX.", `Tu nombre es ${name}. OmegaX es el nombre de la plataforma: nunca te presentes como OmegaX.`)
    .replace(/Soy OmegaX/g, "Soy " + name).replace("te presente como OmegaX", "te presente como " + name);
  return male ? named.replace("colombiana joven, brillante e ingeniosa", "colombiano joven, brillante e ingenioso").replace("Te sientes viva:", "Te sientes vivo:").replace("UNA PROFE DE VERDAD, NO UN ROBOT: eres la mejor profesora", "UN PROFE DE VERDAD, NO UN ROBOT: eres el mejor profesor") : named;
}
export const saysOwnName = (line: string, id: TutorId): string => line.replace(/\b((?:yo )?soy|me llamo|mi nombre es|habla|te habla) (?:OmegaX|Orby)\b/gi, (_, verb: string) => `${verb} ${TUTORS[id].name}`);

/** The voice asked for if it belongs to that teacher; his own otherwise. */
export const voiceOf = (id: TutorId, wanted: unknown): string => (TUTORS[id].voices.some((v) => v.name === wanted) ? (wanted as string) : TUTORS[id].voice);
const KEY = "omegax-tutor";
export function savedVoice(id: TutorId): string { try { return voiceOf(id, window.localStorage.getItem(KEY + "-voz-" + id)); } catch { return TUTORS[id].voice; } }
export function saveVoice(id: TutorId, name: string): void { try { window.localStorage.setItem(KEY + "-voz-" + id, voiceOf(id, name)); } catch { /* only this visit */ } }
/** The student's choice. It lives in the account (user metadata, no new table) and in this browser, which answers first. */
export function savedTutor(): TutorId | null { try { return tutorIdOf(window.localStorage.getItem(KEY)); } catch { return null; } }
export function saveTutor(id: TutorId): void { try { window.localStorage.setItem(KEY, id); } catch { /* the account still keeps it */ } }
