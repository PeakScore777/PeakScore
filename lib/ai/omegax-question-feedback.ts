/** What the teacher corrects a Saber 11 answer from. The grade was already decided by the program, against the stored key. */
export type FormalResult = { id: string; chosen: string | null; answer: string; skill?: string; why?: string; chosenText?: string; answerText?: string; stem?: string; difficulty?: string; concept?: string };

/** The evaluation the teacher corrects from: seven moves, starting with what HE chose. */
export function feedbackDirective(result: Omit<FormalResult, "id">, timedOut = false): string {
  const skill = result.skill ? " (competencia: " + result.skill + ")" : "";
  // Time ran out: it is solved with him, whole. Something was said and no letter can be read: it is asked, without giving the key away.
  if (!result.chosen) return timedOut
    ? "no alcanzó a responder; la correcta es " + result.answer + skill + "." + (result.why ? " Justificación registrada: " + result.why : "") + " Resuélvela paso a paso: la evidencia del texto, por qué se sostiene la correcta y por qué cae cada distractor."
    : "no se reconoce una letra en su respuesta; la correcta es " + result.answer + skill + ", pero NO se la reveles: pídele la letra en una frase.";
  const right = result.chosen === result.answer;
  return [
    "eligió " + result.chosen + (result.chosenText ? " («" + result.chosenText + "»)" : "") + ("; la correcta es " + result.answer + skill + (!right && result.answerText ? " («" + result.answerText + "»)" : "") + (right ? ": ACERTÓ." : ": FALLÓ.")),
    result.stem ? "Enunciado: «" + result.stem + "»." : "",
    result.why ? "Justificación registrada: " + result.why : "",
    result.difficulty ? "Nivel: " + result.difficulty + "." : "",
    "ORDEN DE LA CORRECCIÓN: (1) recibe su respuesta nombrando lo que eligió; (2) di claramente si acertó; (3) muestra la evidencia del texto que sostiene la correcta;",
    right ? "(4) comprueba que no fue suerte: nombra el distractor más tentador y por qué falla;" : "(4) analiza SU distractor: qué lo hace parecer cierto y en qué palabra o paso se rompe;",
    right ? "(5) nombra la estrategia que funcionó;" : "(5) corrige la idea equivocada que hay detrás, no solo la letra;",
    "(6) conéctalo con " + (result.concept ? "«" + result.concept + "»" : "el concepto que venían estudiando") + "; (7) sigue la clase en el mismo bloque, sin despedidas ni pausas.",
  ].filter(Boolean).join(" ");
}
