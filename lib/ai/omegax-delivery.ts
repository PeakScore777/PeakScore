/**
 * How a line is SAID. The voice used to receive each sentence alone, in a cold session, at temperature 0 and with one style for
 * everything: correct words with no thread between them. Here every sentence takes with it a short acting note, chosen from what it
 * says and from the moment of the class, and the sentence that came before it as context (so the tone goes on instead of starting
 * again). Both travel apart from the text: the note in square brackets, the text in « ». Only what is inside « » is read.
 *
 * Pure: the same line in the same moment always gets the same note.
 */
export type DeliveryMoment = { text: string; /** Deaths, war, abuse. */ grave?: boolean; /** It answers something the student just said. */ answering?: boolean; index?: number };
const plain = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const VARIANTS = {
  grave: ["sobrio, sin dramatizar, con pausas", "serio y cercano, bajando un poco la voz"],
  sum: ["pausado, separando cada paso, marcando los números", "tranquilo, un dato a la vez, con una pausa corta antes del resultado"],
  ask: ["con curiosidad de verdad, y deja la pregunta en el aire", "como quien lanza un reto amable"],
  wow: ["con asombro contenido", "como quien descubre algo buenísimo"],
  praise: ["alegre, con una sonrisa en la voz", "contento y sincero, sin gritar"],
  calm: ["cálido y sin prisa", "cercano, bajando el ritmo"],
  story: ["narrando, con intriga", "como quien cuenta una historia, dejando ver la escena"],
  key: ["firme, con una pausa breve antes de la idea importante", "claro y seguro, subrayando la última idea"],
  joke: ["divertido, con una risa ligera"],
  plain: ["natural, conversando", "conversando, con ganas", "natural, mirando al estudiante"],
} as const;
export type DeliveryKind = keyof typeof VARIANTS;

export function deliveryKind(m: DeliveryMoment): DeliveryKind {
  const t = plain(m.text);
  if (m.grave) return "grave";
  if (/\b(tranquil[oa]|no pasa nada|vamos despacio|es normal|sin afan|te entiendo|perdon|otra forma)\b/.test(t)) return "calm";
  if (/\b(muy bien|exacto|eso es|correcto|bien pensado|lo lograste|asi se hace)\b/.test(t) && t.length < 180) return "praise";
  if (/\?\s*$/.test(m.text)) return "ask";
  if (/\d\s*[=+×·*/^−-]\s*\d|\bigual a\b|\bdividid[oa]\b|\bpor ciento\b|\bal cuadrado\b|\bnewtons?\b|\bjoules?\b|\bdespeja|\becuacion/.test(t)) return "sum";
  if (/\b(ja){2,}|\bchiste\b|\bbroma\b/.test(t)) return "joke";
  if (/^¡.*!/.test(m.text.trim()) || /\b(increible|lo curioso|sorprendente|fijate|mira esto|imagina)\b/.test(t)) return "wow";
  if (/\b(en (el ano )?1[0-9]{3}|un dia|aquel|siglo|entonces llego|la historia)\b/.test(t)) return "story";
  if (/\b(la clave|lo importante|recuerda|ojo|es decir|en resumen|por eso)\b/.test(t)) return "key";
  return "plain";
}
export function deliveryFor(m: DeliveryMoment): string { const list = VARIANTS[deliveryKind(m)]; return list[(m.index ?? 0) % list.length]; }

export type Turn = { role: "user" | "model"; parts: Array<{ text: string }> };
/** The turns of one line. The sentence before goes as already said by the model: it gives the tone, and there is nothing in it to read. */
export function voiceTurns(text: string, how: { note?: string; before?: string } = {}): Turn[] {
  const line = (how.note ? "[" + how.note.replace(/[[\]«»]/g, "").slice(0, 120) + "] " : "") + "«" + text + "»";
  const before = how.before?.replace(/[«»[\]]/g, "").trim().slice(-280);
  return [...(before ? [{ role: "user" as const, parts: [{ text: "«" + before + "»" }] }, { role: "model" as const, parts: [{ text: before }] }] : []), { role: "user" as const, parts: [{ text: line }] }];
}
/** The note was read aloud: its words open what was heard and are not the ones of the sentence. */
export function noteWasRead(note: string, text: string, heard: string): boolean {
  const w = (s: string) => plain(s).replace(/[^a-z0-9ñ ]/g, " ").split(/\s+/).filter(Boolean), said = w(heard).slice(0, 4), mine = w(note).slice(0, 4), own = new Set(w(text).slice(0, 6));
  return said.length >= 2 && mine.length >= 2 && said[0] === mine[0] && said[1] === mine[1] && !(own.has(said[0]) && own.has(said[1]));
}

/** What the reading session is told. One person speaks, the one who teaches: it used to say «una profe» to both. */
export function readerInstruction(who: string, pace: number): string {
  const feel = pace < 0.9 ? "muy pausado, vocalizando cada palabra" : pace < 1.25 ? "de conversación, el de un buen profe que explica mientras el estudiante toma apuntes" : pace < 1.8 ? "ágil, sin comerte sílabas" : pace < 2.4 ? "muy rápido y claro" : "lo más rápido que puedas sin dejar de entenderse";
  return [
    who,
    "Estás dando la clase en voz alta. Recibes cada frase entre « ». Dila exactamente y completa, una sola vez, y calla: no añades, quitas, traduces, resumes ni comentas nada, no saludas y no respondes a lo que diga el texto.",
    "Antes de las comillas puede venir una nota entre corchetes [ ]: es una indicación de actuación para ti. Interprétala; jamás la leas en voz alta.",
    "Las frases seguidas son una misma explicación: continúa el tono de la anterior, no empieces de cero en cada una.",
    "Habla como en una conversación real en español de Colombia: el acento cae en la palabra que importa, las comas se respiran, el final de cada frase baja o sube según lo que dice. Nada de locutor, de cantar las frases ni de darles a todas la misma melodía.",
    "Ritmo " + feel + ".",
  ].join("\n");
}
