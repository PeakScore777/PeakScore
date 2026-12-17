/**
 * Sonidos del juego hechos con WebAudio: sin archivos, sin descargas.
 * Si el navegador no tiene audio o lo bloquea, simplemente no suenan.
 */
type Sound = "acierto" | "fallo" | "golpe" | "critico" | "destello" | "click" | "voltear" | "curar" | "victoria" | "derrota" | "paso";

let audio: AudioContext | null = null;
let enabled = false;
/** Volumen de los canales del mezclador que usan estos sonidos. */
const mix = { efectos: 0.9, interfaz: 0.7 };
let channel: keyof typeof mix = "efectos";

export function setSfxMix(next: { efectos: number; interfaz: number }) {
  mix.efectos = next.efectos;
  mix.interfaz = next.interfaz;
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
  if (on && !audio && typeof window !== "undefined") {
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      audio = Ctor ? new Ctor() : null;
    } catch {
      audio = null;
    }
  }
  if (on && audio?.state === "suspended") audio.resume().catch(() => undefined);
}

export function soundEnabled() {
  return enabled;
}

function tone(freq: number, at: number, dur: number, type: OscillatorType, gain: number, slideTo?: number) {
  if (!audio) return;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain * mix[channel]), at + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(amp).connect(audio.destination);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

function noise(at: number, dur: number, gain: number) {
  if (!audio) return;
  const length = Math.max(1, Math.floor(audio.sampleRate * dur));
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const src = audio.createBufferSource();
  const amp = audio.createGain();
  src.buffer = buffer;
  amp.gain.value = gain * mix[channel];
  src.connect(amp).connect(audio.destination);
  src.start(at);
}

export function sfx(sound: Sound) {
  if (!enabled || !audio) return;
  channel = sound === "click" || sound === "voltear" ? "interfaz" : "efectos";
  if (mix[channel] <= 0) return;
  try {
    const t = audio.currentTime;
    switch (sound) {
      case "acierto": tone(660, t, 0.09, "square", 0.05); tone(990, t + 0.08, 0.14, "square", 0.05); break;
      case "fallo": tone(220, t, 0.25, "sawtooth", 0.05, 110); break;
      case "golpe": noise(t, 0.12, 0.18); tone(140, t, 0.12, "square", 0.06, 70); break;
      case "critico": noise(t, 0.18, 0.25); tone(880, t, 0.08, "square", 0.05); tone(1320, t + 0.06, 0.18, "square", 0.05); break;
      case "destello": [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.06, 0.2, "triangle", 0.06)); break;
      case "click": tone(1200, t, 0.03, "square", 0.025); break;
      case "voltear": tone(500, t, 0.08, "triangle", 0.04, 900); break;
      case "curar": [392, 523, 659].forEach((f, i) => tone(f, t + i * 0.08, 0.22, "sine", 0.06)); break;
      case "victoria": [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, t + i * 0.11, 0.2, "square", 0.045)); break;
      case "derrota": [392, 330, 262, 196].forEach((f, i) => tone(f, t + i * 0.18, 0.3, "triangle", 0.06)); break;
      case "paso": tone(90, t, 0.05, "square", 0.02); break;
    }
  } catch {
    /* el audio nunca debe tumbar el juego */
  }
}
