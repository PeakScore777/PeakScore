/** Short reactions of Nemesis during a case. Which one is heard depends on the case and on what has already been said, so none repeats back to back. */
import type { CaseFile } from "./cases";
import type { NemesisEmotion } from "./types";

type Line = { text: string; emotion: NemesisEmotion };
const L = (emotion: NemesisEmotion, text: string): Line => ({ text, emotion });

export const CASE_LINES = {
  es: {
    right: [
      L("neutral", "Has leído antes de contestar. Me ahorras una conversación desagradable."),
      L("neutral", "Esa es. No sonrías: acertar es la parte barata."),
      L("neutral", "De acuerdo con la opción. Con la razón, ya veremos."),
      L("neutral", "Esperaba que cayeras en otra. Sigue."),
    ],
    wrong: [
      L("angry", "Qué conveniente. Has encontrado una conclusión antes de examinar los datos."),
      L("neutral", "Vuelve a la pizarra. La respuesta no está en tu memoria, está ahí."),
      L("angry", "Contestaste lo que esperabas leer. Léelo otra vez."),
      L("neutral", "No. Y lo curioso es que la pista la tenías delante."),
    ],
    strong: [
      L("remorse", "No esperaba que encontraras esa grieta. Déjame un momento con ella."),
      L("neutral", "Me contradijiste con mis propios datos. Eso no se me olvida."),
    ],
    fair: [
      L("neutral", "Se sostiene, con una pata más corta que las otras. Ya sabes cuál es."),
      L("neutral", "No confundas una explicación con una justificación. Hoy trajiste casi las dos."),
    ],
    weak: [
      L("sad", "Tenías las piezas y no las juntaste. Conozco esa sensación."),
      L("angry", "Esto es lo que hacen siempre: deciden primero y piensan después. Tú todavía puedes cambiar el orden."),
    ],
    missing: [L("neutral", "Una imagen no llegó. Trabajaremos con lo que hay, que es lo que hace todo el mundo.")],
  },
  en: {
    right: [L("neutral", "You read the whole thing. That already makes you unusual.")],
    wrong: [L("angry", "You answered what you expected to read. Look at the board again.")],
    strong: [L("neutral", "You found the word that mattered. I will not insult you with a compliment.")],
    fair: [L("neutral", "Close. One small word was still laughing at you.")],
    weak: [L("sad", "They were not warned, and neither were you. Read slower next time.")],
    missing: [L("neutral", "A picture did not arrive. We will work with what we have.")],
  },
} as const satisfies Record<"es" | "en", Record<string, readonly Line[]>>;

export type LineKind = keyof (typeof CASE_LINES)["es"];

export function caseLine(c: CaseFile, kind: LineKind, turn: number): Line {
  const list: readonly Line[] = CASE_LINES[c.lang === "en" ? "en" : "es"][kind];
  const seed = [...c.id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 9973, 7);
  return list[(seed + turn) % list.length];
}
