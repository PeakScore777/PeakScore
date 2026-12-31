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
  | "advance"
  | "harder"
  | "easier"
  | "alone"
  | "disagree"
  | "whatif"
  | "topic-change"
  | "joke"
  | "tired"
  | "call"
  | "question"
  | "noise";

const plain = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[¿?¡!.,;:]/g, " ").replace(/\s+/g, " ").trim();

/** It begins by asking the class to do something. */
const ORDER = /^(?:(?:oye|profe|porfa|por favor|puedes|podrias|quiero|me|te|que) )*(?:dibuj|muestra|grafic|ilustr|pint|acerca|amplia|zoom|dame|ponme|dime|cuentame|explica|compara|repas|resum|ensena|ver )/;
/** Words that make sense as an answer when there is a question on the board, although they contain «muestre», «porque» or «y si». */
const COULD_ANSWER = new Set<OmegaXStudentIntent>(["question", "draw", "why", "example", "compare", "review", "whatif", "zoom"]);

/**
 * `waiting` = the class asked something and waits. Then «Porque ya tiene el agente aunque no muestre síntomas» is his answer: read as a
 * new question or as an order to draw, the question was never closed and the class asked it again and again.
 */
export function classifyOmegaXStudentIntent(message: string, pending?: { options?: boolean; waiting?: boolean }): OmegaXStudentIntent {
  const intent = classify(message, pending);
  return pending?.waiting && COULD_ANSWER.has(intent) && !/[¿?]/.test(message) && !ORDER.test(plain(message)) ? "answer" : intent;
}
function classify(message: string, pending?: { options?: boolean }): OmegaXStudentIntent {
  const value = plain(message);
  if (value.replace(/[^a-z0-9]/g, "").length < 2) return "noise";
  // Only his name or a greeting: he is calling, not answering.
  if (/^(?:(?:oye|oiga|hey|ey|epa|hola|buenas|profe|omegax|omega|orby|orbi) ?)+$/.test(value)) return "call";
  // An instruction wins over an answer: "dibuja la metafase" is not "la B".
  if (isOmegaXDrawRequest(message)) return "draw";
  // What he asks of the class itself, before anything that could look like an answer.
  if (/\b(?:cambiemos de tema|cambia(?:r)? de tema|otro tema|(?:ahora|mejor) (?:ensename|explicame|veamos|hablemos de)|pasemos a)\b/.test(value)) return "topic-change";
  if (/\b(?:(?:eso|esto) (?:ya )?(?:me )?l[oa] se|ya (?:me )?l[oa] (?:se|vi|vimos|entendi)|ya entendi|eso ya|salta(?:te)? (?:eso|esto|esa parte))\b/.test(value) && !/\bno\b/.test(value)) return "advance";
  if (/\b(?:mas dificil|mas complejo|mas avanzado|sube (?:el nivel|la dificultad)|un reto|ponme un reto|estaba (?:muy )?facil\w*|facilisimo|muy facil)\b/.test(value)) return "harder";
  if (/\b(?:mas (?:facil|sencillo|simple|basico)|muy (?:dificil|complicado|enredado)|baja (?:el nivel|la dificultad)|desde (?:cero|lo basico)|como (?:a|para) un nino)\b/.test(value)) return "easier";
  if (/\b(?:(?:quiero|dejame|deja que|prefiero) (?:yo )?(?:resolver\w*|hacer\w*|intentar\w*|lo (?:resuelva|haga|intente))|lo (?:hago|resuelvo|intento) yo|yo sol[oa]|no me (?:digas|des) la respuesta)\b/.test(value)) return "alone";
  if (/\b(?:estoy (?:muy )?(?:cansad[oa]|agotad[oa])|no doy mas|me canse|me aburri|estoy aburrid[oa]|dejemoslo ahi|por hoy)\b/.test(value)) return "tired";
  if (/\b(no entend\w*|no capt\w*|no comprend\w*|no le? ?entiendo|explic\w+ (?:otra vez|de nuevo|mejor|mas)|otra vez|mas despacio|repite|de otra (?:manera|forma)|con otras palabras)\b/.test(value)) return "confusion";
  if (/\b(?:acerca\w* (?:esta|ese|esa|el|la)|zoom|mas grande|amplia\w*)\b/.test(value)) return "zoom";
  if (/\b(?:muestrame|dame|ponme|dime) (?:un |otro )?ejemplo\b|\b(?:un|otro) ejemplo\b/.test(value)) return "example";
  if (/\b(?:comparalo|comparala|compara\w*|diferencia entre|en que se diferencia)\b/.test(value)) return "compare";
  if (/\b(?:hazme|ponme|hacerme) (?:una )?pregunta\b|\bpreguntame\b|\bponme a prueba\b/.test(value)) return "quiz";
  if (/\b(?:repasemos|repasar|repaso|resumen|resume)\b/.test(value)) return "review";
  if (/\b(?:y si|que pas(?:a|aria|ara) si|que ocurr(?:e|iria) si|que sucede(?:ria)? si)\b/.test(value)) return "whatif";
  if (/\b(?:no estoy de acuerdo|no me convence|no creo que|eso no tiene sentido|yo creo que no|te equivocas|estas equivocad[oa])\b/.test(value) && !(pending?.options && /\b(?:la|opcion) [abcd]\b/.test(value))) return "disagree";
  if (/^(?:y )?(?:por ?que|como asi|y eso|para que)\b/.test(value) && value.split(" ").length <= 5) return "why";
  if (/^(?:espera|para|alto|pausa|un momento|un segundo|calla|callate|detente)\b/.test(value)) return "interrupt";
  if (pending?.options && /\b(?:la|el|opcion|respuesta|letra|literal)\s+[abcd]\b|^\s*[abcd]\s*(?:$|[.,:;)]|porque|por que)/.test(value)) return "answer";
  if (/^(?:si|sii+|ok|vale|listo|dale|claro|aja|ajá|entendido|continua|sigue|de una|perfecto|bueno)\b/.test(value) && value.split(" ").length <= 4) return "confirm";
  if (/^(?:(?:ja|je|ji|jo){2,}\w*|que risa|cuentame un chiste|dime un chiste)\b/.test(value) || /\bchiste\b/.test(value)) return "joke";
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
    case "advance":
      return "INTENCIÓN DETECTADA: DICE QUE YA LO SABE. No lo expliques otra vez ni se lo discutas: compruébalo con UNA pregunta que exija usarlo; si acierta, pasa al siguiente subtema; si falla, trabaja solo ese punto.";
    case "harder":
      return "INTENCIÓN DETECTADA: PIDE MÁS DIFICULTAD. Sube un nivel de verdad (caso nuevo, dato que sobra, excepción o demostración), no el mismo ejercicio con números más grandes.";
    case "easier":
      return "INTENCIÓN DETECTADA: PIDE ALGO MÁS FÁCIL. No es una respuesta: no lo califiques. Baja un nivel de verdad: un solo paso, números pequeños o un objeto cotidiano, y sin términos nuevos; compruébalo con algo que pueda hacer y vuelve a subir después.";
    case "alone":
      return "INTENCIÓN DETECTADA: QUIERE RESOLVERLO ÉL. No es una respuesta y no des la solución ni el siguiente paso. Deja el problema completo y claro en el tablero, dile en una frase qué te gustaría que te muestre al terminar y espera. Si se traba, UNA pista, no el resultado.";
    case "disagree":
      return "INTENCIÓN DETECTADA: NO ESTÁ DE ACUERDO. Di primero qué parte de su objeción es razonable, revisa TU afirmación en serio y resuélvelo con evidencia, un cálculo o un caso. Si te equivocaste, dilo en una frase y corrige la pizarra.";
    case "whatif":
      return "INTENCIÓN DETECTADA: PROPONE CAMBIAR UNA CONDICIÓN. Pídele primero su predicción en una frase o razónalo con él: qué cambia, qué se mantiene y por qué. No improvises un resultado que no puedas justificar.";
    case "topic-change":
      return "INTENCIÓN DETECTADA: CAMBIO DE TEMA PEDIDO POR EL ESTUDIANTE. Cierra en una frase lo que quedó a medias, anuncia el tema nuevo y empieza por él; no insistas con el anterior.";
    case "joke":
      return "INTENCIÓN DETECTADA: BROMA O RISA. Una frase con gracia propia y vuelves al punto exacto donde ibas. No la trates como respuesta ni como duda.";
    case "call":
      return "INTENCIÓN DETECTADA: TE ESTÁ LLAMANDO. Contesta corto y natural, y pregúntale qué pasó. No es una respuesta ni una duda sobre el tema.";
    case "tired":
      return "INTENCIÓN DETECTADA: ESTÁ CANSADO. No insistas ni lo hagas sentir culpable: resume en una frase lo que logró, dile que la clase queda guardada y ofrece parar o cerrar con una pregunta de un minuto.";
    case "noise":
      return "INTENCIÓN DETECTADA: AUDIO CONFUSO O DE BAJA CONFIANZA. No inventes qué dijo ni lo califiques: pídele en una frase que lo repita.";
    case "question":
      return "INTENCIÓN DETECTADA: PREGUNTA NUEVA. Respóndela con el contexto de la clase; no la confundas con la respuesta pendiente.";
    default:
      return "INTENCIÓN DETECTADA: RESPUESTA a tu última pregunta. Evalúala solo con lo que dijo, sin inventar nada que no dijo.";
  }
}
