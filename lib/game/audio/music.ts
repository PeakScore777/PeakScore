/**
 * Motor de música: una sola pista a la vez, con fundido entre pistas.
 * Solo reproduce lo que el manifiesto marca como disponible; si la pista no
 * existe o el navegador bloquea el audio, el juego sigue en silencio.
 */
import { trackFor } from "./manifest.mjs";

let current: { id: string; el: HTMLAudioElement } | null = null;
let volume = 0.7;
let enabled = false;
const FADE_MS = 900;

function fade(el: HTMLAudioElement, to: number, done?: () => void) {
  const from = el.volume;
  const start = performance.now();
  const step = (now: number) => {
    const k = Math.min(1, (now - start) / FADE_MS);
    el.volume = from + (to - from) * k;
    if (k < 1) requestAnimationFrame(step);
    else done?.();
  };
  requestAnimationFrame(step);
}

export function setMusicVolume(v: number) {
  volume = v;
  if (current) current.el.volume = enabled ? v : 0;
}

export function setMusicEnabled(on: boolean) {
  enabled = on;
  if (!on && current) { current.el.pause(); current = null; }
}

/** Pide la música de un contexto (aldea, combate, jefe…). Si no hay pista, apaga la actual. */
export function playMusic(contexto: string) {
  if (typeof window === "undefined") return;
  const track = enabled ? trackFor(contexto) : null;
  if (current && track && current.id === track.id) return; // sin duplicados
  const old = current;
  current = null;
  if (old) fade(old.el, 0, () => old.el.pause());
  if (!track?.archivo) return;
  try {
    const el = new Audio(`/audio/el-dorado/musica/${track.archivo}`);
    el.loop = track.bucle;
    el.volume = 0;
    el.addEventListener("error", () => { if (current?.el === el) current = null; }, { once: true });
    void el.play().then(() => fade(el, volume)).catch(() => { if (current?.el === el) current = null; });
    current = { id: track.id, el };
  } catch {
    current = null;
  }
}

export function currentMusic() {
  return current?.id ?? null;
}
