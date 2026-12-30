/**
 * Answering by voice. The microphone is only asked for when the student
 * presses the button, the browser shows its own permission dialog, and writing
 * is always available. The recognised text goes into the box, where it can be
 * corrected before it is sent.
 */
type Result = { isFinal: boolean; 0: { transcript: string } };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<Result> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type Ctor = new () => Recognition;

const ctor = (): Ctor | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
export const dictationAvailable = () => ctor() !== null;

const MESSAGE: Record<string, string> = {
  "not-allowed": "El navegador no tiene permiso para usar el micrófono. Puedes activarlo en la configuración del sitio o escribir tu respuesta.",
  "service-not-allowed": "El dictado está bloqueado en este dispositivo. Escribe tu respuesta.",
  "audio-capture": "No se encontró un micrófono. Escribe tu respuesta.",
  network: "El dictado necesita conexión. Escribe tu respuesta.",
};

export function startDictation(handlers: { onText: (finalText: string, partial: string) => void; onEnd: (message: string | null) => void }): { stop: () => void } | null {
  const C = ctor();
  if (!C) return null;
  const r = new C();
  let message: string | null = null;
  r.lang = "es-CO";
  r.continuous = true;
  r.interimResults = true;
  r.onresult = (e) => {
    let done = "";
    let partial = "";
    for (let i = e.resultIndex; i < e.results.length; i += 1) {
      const x = e.results[i];
      if (x.isFinal) done += x[0].transcript;
      else partial += x[0].transcript;
    }
    handlers.onText(done, partial);
  };
  r.onerror = (e) => {
    if (e.error !== "no-speech" && e.error !== "aborted") message = MESSAGE[e.error] ?? "El dictado se interrumpió. Puedes escribir tu respuesta.";
  };
  r.onend = () => handlers.onEnd(message);
  try {
    r.start();
  } catch {
    handlers.onEnd("No se pudo iniciar el dictado. Escribe tu respuesta.");
    return null;
  }
  return { stop: () => r.stop() };
}
