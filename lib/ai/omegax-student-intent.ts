/**
 * What did the student actually say? Decided by code, before the model sees it,
 * so a heard instruction ("dibuja la metafase") is never taken for the answer
 * to a pending multiple-choice question ("la B"), and a doubtful transcript is
 * confirmed instead of graded.
 */
import { isOmegaXDrawRequest } from "./omegax-stream-protocol";

export type OmegaXStudentIntent =
  | "draw"
  | "answer"
  | "confusion"
  | "why"
  | "zoom"
  | "example"
  | "compare"
  | "quiz"
  | "review"
  | "interrupt"
  | "confirm"
  | "question"
  | "noise";

const plain = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[¿?¡!.,;:]/g, " ").replace(/\s+/g, " ").trim();

export function classifyOmegaXStudentIntent(message: string, pending?: { options?: boolean }): OmegaXStudentIntent {
  const value = plain(message);
  if (value.replace(/[^a-z0-9]/g, "").length < 2) return "noise";
  // An instruction wins over an answer: "dibuja la metafase" is not "la B".
  if (isOmegaXDrawRequest(message)) return "draw";
  if (/\b(no entend\w*|no capt\w*|no comprend\w*|no le? ?entiendo|explic\w+ (?:otra vez|de nuevo|mejor|mas)|otra vez|mas despacio|repite)\b/.test(value)) return "confusion";
  if (/\b(?:acerca\w* (?:esta|ese|esa|el|la)|zoom|mas grande|amplia\w*)\b/.test(value)) return "zoom";
  if (/\b(?:muestrame|dame|ponme|dime) (?:un |otro )?ejemplo\b|\bun ejemplo\b/.test(value)) return "example";
  if (/\b(?:comparalo|comparala|compara\w*|diferencia entre|en que se diferencia)\b/.test(value)) return "compare";
  if (/\b(?:hazme|ponme|hacerme) (?:una )?pregunta\b|\bpreguntame\b|\bponme a prueba\b/.test(value)) return "quiz";
  if (/\b(?:repasemos|repasar|repaso|resumen|resume)\b/.test(value)) return "review";
  if (/^(?:y )?(?:por ?que|como asi|y eso|para que)\b/.test(value) && value.split(" ").length <= 5) return "why";
  if (/^(?:espera|para|alto|pausa|un momento|un segundo|calla|callate|detente)\b/.test(value)) return "interrupt";
  if (pending?.options && /\b(?:la|el|opcion|respuesta|letra|literal)\s+[abcd]\b|^\s*[abcd]\s*(?:$|[.,:;)]|porque|por que)/.test(value)) return "answer";
  if (/^(?:si|sii+|ok|vale|listo|dale|claro|aja|ajá|entendido|continua|sigue|de una|perfecto|bueno)\b/.test(value) && value.split(" ").length <= 4) return "confirm";
  if (message.includes("?") || /^(?:que|quien|cual|cuales|cuando|donde|cuanto|como|por que|porque|se puede|puedes|podrias)\b/.test(value)) return "question";
  return pending ? "answer" : "question";
}

/** Prompt line for the turn: tells the model what the system understood. */
export function omegaXIntentLine(intent: OmegaXStudentIntent, pending: boolean): string {
  switch (intent) {
    case "draw":
      return "INTENCIÓN DETECTADA: INSTRUCCIÓN DE DIBUJO. NO es la respuesta a la pregunta pendiente" + (pending ? " (déjala abierta, luego la retomas)" : "") + ". No califiques ni digas qué letra eligió.";
    case "confusion":
      return "INTENCIÓN DETECTADA: NO ENTENDIÓ. Reformula con OTRA explicación y otra analogía distinta a las ya usadas, apoyándote en el dibujo que ya está en el tablero; no repitas la clase entera.";
    case "zoom":
      return "INTENCIÓN DETECTADA: PIDE ACERCAR UNA PARTE. Usa el 'zoom' del dibujo que ya está en el tablero sobre esa parte y explícala con una sola idea; no dibujes otro.";
    case "example":
      return "INTENCIÓN DETECTADA: PIDE UN EJEMPLO. Da UN ejemplo concreto y cotidiano (no una definición más) y, si cabe, un segundo caso distinto para que transfiera la idea.";
    case "compare":
      return "INTENCIÓN DETECTADA: PIDE COMPARAR. Compara en 2 o 3 criterios (qué es igual, qué cambia) con una tabla corta o dos dibujos lado a lado, sin repetir la clase.";
    case "quiz":
      return "INTENCIÓN DETECTADA: PIDE QUE LE PREGUNTES. Hazle UNA sola pregunta de recuperación sobre lo último visto, sin mirar el tablero, y espera su respuesta.";
    case "review":
      return "INTENCIÓN DETECTADA: PIDE REPASAR. Haz un repaso breve (3 ideas) apoyado en lo que ya está en el tablero y cierra con una pregunta de recuperación.";
    case "why":
      return "INTENCIÓN DETECTADA: PIDE EL PORQUÉ de lo último que explicaste. Responde con la causa, sin reiniciar el tema.";
    case "interrupt":
      return "INTENCIÓN DETECTADA: INTERRUPCIÓN. Para, escúchalo y pregúntale qué necesita en una frase.";
    case "confirm":
      return "INTENCIÓN DETECTADA: CONFIRMACIÓN. Avanza al siguiente paso; no la trates como respuesta a una pregunta de opción múltiple.";
    case "noise":
      return "INTENCIÓN DETECTADA: AUDIO CONFUSO O DE BAJA CONFIANZA. No inventes qué dijo ni lo califiques: pídele en una frase que lo repita.";
    case "question":
      return "INTENCIÓN DETECTADA: PREGUNTA NUEVA. Respóndela con el contexto de la clase; no la confundas con la respuesta pendiente.";
    default:
      return "INTENCIÓN DETECTADA: RESPUESTA a tu última pregunta. Evalúala solo con lo que dijo, sin inventar nada que no dijo.";
  }
}
