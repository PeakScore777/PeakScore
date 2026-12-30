/**
 * "Acércate al núcleo", "vuelve al dibujo completo", "¿dónde está el Golgi?". The student is talking about something that is
 * ALREADY on the board, so code resolves it at once: no waiting for the model and no second copy of the drawing. The model is
 * told what was done and only explains it.
 */
export type BoardVisual = { id: string; title: string; parts: Array<{ id: string; label: string }>; /** Can it be enlarged on a part? */ zoomable: boolean; /** Can it be drawn again, stroke by stroke? */ builds?: boolean };
export type VisualCommand = { target: string; part: string; zoom: boolean; label: string };

const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9ñ]+/g, " ").trim();
const singular = (w: string) => w.replace(/(?<=[aeiou])s$/, "").replace(/(?<=[lnrd])es$/, "");
const STOP = new Set("de del la el los las un una y con en su al por lo que es".split(" "));
const tokens = (s: string) => plain(s).split(" ").filter((w) => w.length > 2 && !STOP.has(w)).map(singular);

const BACK = /\b(?:vuelve|volvamos|regresa|regresemos|aleja|alejate|muestra\w*|ver|quiero ver)\b.*\b(?:completo|completa|entero|entera|general|todo el dibujo|toda la)\b|\b(?:quita|quitar) el (?:zoom|acercamiento)\b|\balejate\b/;
const AGAIN = /\b(?:otra vez|de nuevo|nuevamente|repite|repiteme|repetir)\b.*\b(?:se (?:forma|dibuja|arma|construye|hace|divide)|el dibujo|la construccion|dibuja\w*)\b|\b(?:dibujal[oa]|constru\w+|armal[oa]) (?:otra vez|de nuevo|nuevamente)\b|\bcomo se (?:forma|dibuja|arma|construye) (?:otra vez|de nuevo)\b/;
const NEAR = /\b(?:acerca\w*|zoom|amplia\w*|agranda\w*|mas grande|de cerca|mas cerca)\b/;
const WHERE = /\b(?:donde (?:esta|queda|ocurre|se ve)|senala\w*|muestrame|cual es|indica\w*)\b/;

/** `last` is the drawing being taught (the newest wins); `pointed` is the part pointed at last, for "amplía esa parte". */
export function resolveVisualCommand(message: string, visuals: readonly BoardVisual[], pointed?: { target: string; part: string }): VisualCommand | null {
  if (!visuals.length) return null;
  const said = plain(message);
  if (/\b(?:dibuja\w*|crea\w*|haz(?:me)?|genera\w*) (?:un|una|otro|otra)\b/.test(said)) return null;
  const newest = [...visuals].reverse();
  // "Muéstrame otra vez cómo se forma": the same drawing is built again, from the part he names or from the first stroke.
  if (AGAIN.test(said)) {
    const v = (pointed ? newest.find((item) => item.id === pointed.target && item.builds) : undefined) ?? newest.find((item) => item.builds);
    if (v) { const words = new Set(tokens(message)), part = v.parts.find((p) => tokens(p.label).some((w) => words.has(w))); return { target: v.id, part: part ? "otra-vez:" + part.id : "otra-vez", zoom: false, label: part ? part.label : "el dibujo desde el comienzo" }; }
  }
  if (BACK.test(said)) {
    const at = pointed ? newest.find((v) => v.id === pointed.target) : undefined;
    const v = at ?? newest[0];
    return { target: v.id, part: "vista-general", zoom: false, label: "vista completa" };
  }
  const near = NEAR.test(said), where = WHERE.test(said);
  if (!near && !where) return null;
  const words = new Set(tokens(message));
  let best: { v: BoardVisual; part: BoardVisual["parts"][number]; score: number } | null = null;
  for (const [age, v] of newest.entries()) for (const part of v.parts) {
    const own = [...new Set([...tokens(part.label), ...tokens(part.id)])];
    const hit = own.filter((w) => words.has(w)).length;
    if (!hit) continue;
    // Every word of a short name beats one word of a long one ("núcleo" is not "nucléolo", nor "aparato de Golgi" is "aparato").
    const score = hit * 10 + (hit / own.length) * 6 - age * 0.5;
    if (!best || score > best.score) best = { v, part, score };
  }
  if (best) return { target: best.v.id, part: best.part.id, zoom: near && best.v.zoomable, label: best.part.label };
  if ((near || where) && pointed && /\b(?:es[eao]s?|est[eao]s?|ahi|alli|parte)\b/.test(said)) {
    const v = newest.find((item) => item.id === pointed.target);
    const part = v?.parts.find((p) => p.id === pointed.part);
    if (v && part) return { target: v.id, part: part.id, zoom: near && v.zoomable, label: part.label };
  }
  return null;
}
export const visualCommandLine = (c: VisualCommand) => c.part.startsWith("otra-vez")
  ? `YA HECHO POR EL SISTEMA: el dibujo «${c.target}» se está trazando otra vez ante el estudiante (${c.label}). No lo dibujes de nuevo: cuenta en dos o tres frases cómo se va formando, en ese orden, con otras palabras.`
  : c.part === "vista-general"
  ? "YA HECHO POR EL SISTEMA: el dibujo volvió a su vista completa. No lo dibujes otra vez ni anuncies que lo harás: conecta lo que se vio de cerca con el conjunto, en dos frases."
  : `YA HECHO POR EL SISTEMA: en el dibujo «${c.target}» está ${c.zoom ? "ampliada" : "señalada"} la parte «${c.part}» (${c.label}). No crees otro dibujo ni repitas la orden "point": explica qué es, qué hace y con qué se conecta, con lo que se ve.`;
