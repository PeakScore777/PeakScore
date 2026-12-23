/**
 * Moderación y límites del chat del lobby. El chat viaja por Realtime
 * (efímero, no se guarda): aquí se filtra lo que se envía y lo que se recibe,
 * y se limita la frecuencia en el navegador. Los eventos nunca dan recompensas.
 */
export const CHAT_MAX = 120;
export const CHAT_MIN_MS = 1200;
export const CHAT_RAFAGA = 4;
export const CHAT_VENTANA_MS = 10_000;

// Raíces de insultos y vulgaridades frecuentes en español (se compara sin tildes ni símbolos).
const RAICES = ["puta", "puto", "mierd", "gonorrea", "malparid", "hijueput", "hdp", "marica", "maricon", "pendej", "cabron", "verga", "culo", "chinga", "coño", "cono ", "joder", "zorra", "idiota", "imbecil", "estupid", "nazi", "violar", "suicid", "matate"];

const SUSTITUCION: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "!": "i" };

export function normalizar(texto: string) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[0134578@$!]/g, (c) => SUSTITUCION[c] ?? c)
    .replace(/[^a-z ]/g, "")
    .replace(/(.)\1{2,}/g, "$1$1");
}

export function esOfensivo(texto: string) {
  const n = ` ${normalizar(texto)} `;
  const pegado = n.replace(/ /g, "");
  return RAICES.some((r) => n.includes(r.trim()) || pegado.includes(r.trim()));
}

/** Limpia un mensaje: sin caracteres de control, espacios colapsados, largo acotado, sin enlaces. */
export function limpiarMensaje(entrada: unknown): string | null {
  if (typeof entrada !== "string") return null;
  const t = entrada.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e]/g, "").replace(/\s+/g, " ").trim().slice(0, CHAT_MAX);
  if (!t) return null;
  if (/(https?:\/\/|www\.|\.com\b|\.co\b|\.net\b|discord\.gg)/i.test(t)) return null;
  return t;
}

/** Mensaje listo para mostrar: las palabras ofensivas se tapan con asteriscos. */
export function moderar(entrada: unknown): string | null {
  const t = limpiarMensaje(entrada);
  if (!t) return null;
  if (!esOfensivo(t)) return t;
  return t.split(" ").map((p) => (esOfensivo(p) ? "*".repeat(Math.min(6, p.length)) : p)).join(" ");
}

/** Limitador de ráfagas: devuelve milisegundos de espera (0 = puede enviar). */
export function crearLimitador(minMs = CHAT_MIN_MS, rafaga = CHAT_RAFAGA, ventanaMs = CHAT_VENTANA_MS) {
  const marcas: number[] = [];
  return {
    intentar(ahora = Date.now()) {
      while (marcas.length && ahora - marcas[0] > ventanaMs) marcas.shift();
      const ultimo = marcas[marcas.length - 1];
      if (ultimo !== undefined && ahora - ultimo < minMs) return minMs - (ahora - ultimo);
      if (marcas.length >= rafaga) return ventanaMs - (ahora - marcas[0]);
      marcas.push(ahora);
      return 0;
    },
  };
}
