/**
 * "Más despacio", "repite", "tengo una pregunta": orders about HOW the class sounds. The class obeys them itself, at once and
 * without a model call: changing the pace or saying again the sentence that was cut never needed a new explanation.
 * Anything with content of its own ("repite lo de la mitocondria", "explícame de otra manera") still goes to the tutor.
 */
export type VoiceCommand = "slower" | "faster" | "repeat" | "listen";
const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9ñ]+/g, " ").trim();
const EXTRA = "(?: (?:por favor|porfa|profe|omegax|please|un poco|un poquito))*";
const RULES: Array<[VoiceCommand, RegExp]> = [
  ["slower", new RegExp("^(?:habla |ve |vas |mas |un poco |explica )*(?:mas )?(?:despacio|lento|lenta|suave)" + EXTRA + "$|^(?:vas|hablas) (?:muy|demasiado) rapido" + EXTRA + "$")],
  ["faster", new RegExp("^(?:habla |ve |un poco )*(?:mas )?rapido" + EXTRA + "$|^(?:vas|hablas) (?:muy|demasiado) (?:lento|despacio)" + EXTRA + "$")],
  ["repeat", new RegExp("^(?:me )?(?:repite|repiteme|repitelo|repites|puedes repetir|otra vez|dilo otra vez|como dijiste|que dijiste|no te (?:oi|escuche))(?: (?:eso|es[ao] (?:ultim[ao] )?(?:frase|parte)?|lo (?:ultimo|que dijiste)|la ultima (?:frase|parte)|la frase))?" + EXTRA + "$")],
  ["listen", new RegExp("^(?:oye |espera |profe )*(?:tengo una (?:pregunta|duda)|puedo preguntar(?:te)?(?: algo)?|una pregunta|una duda)" + EXTRA + "$")],
];
export function resolveVoiceCommand(message: string): VoiceCommand | null {
  const said = plain(message);
  return RULES.find(([, rule]) => rule.test(said))?.[0] ?? null;
}

/** Called by another name: played with once, then more briefly, and never in the middle of something serious. */
export const saysOldName = (message: string) => /\borb[iy]\b/.test(plain(message));
export function nameLine(times: number, serious: boolean, name = "OmegaX"): string {
  if (serious) return "TE LLAMÓ «ORBY» (tu nombre es " + name + "): acláralo en tres palabras, sin broma, porque el tema es delicado. ";
  if (times <= 1) return "TE LLAMÓ «ORBY», tu nombre viejo: ríete con gracia en UNA frase inventada por ti, di que ahora eres " + name + " y atiende lo que quiere. ";
  if (times <= 3) return "TE LLAMÓ «ORBY» OTRA VEZ (" + times + " veces): insiste en tu nombre con una broma corta DISTINTA a la anterior y sigue. ";
  return "SIGUE LLAMÁNDOTE «ORBY»: ya es costumbre; no lo corrijas más, atiende lo que quiere. ";
}
