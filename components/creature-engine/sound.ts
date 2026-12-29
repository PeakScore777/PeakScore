/** Efectos originales sintetizados en el momento: no hay archivos ni licencias que descargar. */

type Wave = OscillatorType | "noise";
interface Note {
  at?: number;
  from: number;
  to?: number;
  length: number;
  gain?: number;
  wave?: Wave;
}

const chord = (notes: number[], step: number, length: number, wave: Wave = "triangle", gain = 0.16): Note[] =>
  notes.map((from, i) => ({ at: i * step, from, length, wave, gain }));

const SOUNDS = {
  tap: [{ from: 520, to: 780, length: 0.09, wave: "sine", gain: 0.18 }],
  jump: [{ from: 260, to: 720, length: 0.2, wave: "sine", gain: 0.2 }],
  land: [{ from: 170, to: 60, length: 0.16, wave: "sine", gain: 0.34 }, { from: 900, length: 0.06, wave: "noise", gain: 0.07 }],
  pet: [{ from: 620, to: 700, length: 0.16, wave: "sine", gain: 0.09 }, { at: 0.08, from: 780, to: 880, length: 0.18, wave: "sine", gain: 0.08 }],
  grab: [{ from: 420, to: 900, length: 0.13, wave: "triangle", gain: 0.13 }],
  throw: [{ from: 1500, to: 300, length: 0.34, wave: "noise", gain: 0.13 }, { from: 900, to: 380, length: 0.4, wave: "sine", gain: 0.1 }],
  equip: [{ from: 2400, length: 0.05, wave: "noise", gain: 0.1 }, ...chord([523, 784], 0.07, 0.18)],
  crack: [{ from: 3200, length: 0.09, wave: "noise", gain: 0.26 }, { from: 1900, to: 700, length: 0.09, wave: "square", gain: 0.05 }],
  shatter: [{ from: 5200, to: 1200, length: 0.55, wave: "noise", gain: 0.32 }, ...chord([2093, 2637, 3136, 2349], 0.045, 0.3, "sine", 0.07)],
  ignite: [{ from: 300, to: 1400, length: 0.5, wave: "noise", gain: 0.2 }, ...chord([392, 523, 659, 784], 0.08, 0.36)],
  evolve: [{ from: 110, to: 440, length: 1.3, wave: "sawtooth", gain: 0.07 }, ...chord([523, 659, 784, 1047, 1319], 0.09, 0.6).map((n) => ({ ...n, at: (n.at ?? 0) + 1.35 }))],
  knock: [{ from: 220, to: 90, length: 0.12, wave: "triangle", gain: 0.34 }, { from: 1300, length: 0.045, wave: "noise", gain: 0.16 }],
  charge: [{ from: 90, to: 520, length: 1.1, wave: "sawtooth", gain: 0.06 }, { from: 600, to: 3600, length: 1.1, wave: "noise", gain: 0.05 }],
  open: [{ from: 160, to: 70, length: 0.3, wave: "triangle", gain: 0.4 }, { from: 800, to: 5000, length: 0.6, wave: "noise", gain: 0.18 }],
  fireball: [{ from: 180, to: 900, length: 0.85, wave: "noise", gain: 0.09 }, { at: 0.9, from: 1800, to: 240, length: 0.4, wave: "noise", gain: 0.2 }],
  blast: [{ from: 140, to: 45, length: 0.4, wave: "sine", gain: 0.36 }, { from: 2600, to: 300, length: 0.45, wave: "noise", gain: 0.2 }],
  shield: [...chord([330, 495, 660], 0.06, 0.8, "sine", 0.1), { from: 500, to: 1800, length: 0.5, wave: "noise", gain: 0.05 }],
  dash: [{ from: 500, to: 3400, length: 0.28, wave: "noise", gain: 0.16 }, { at: 0.6, from: 3200, to: 500, length: 0.5, wave: "noise", gain: 0.12 }],
  wind: [{ from: 300, to: 1500, length: 1.5, wave: "noise", gain: 0.12 }, { at: 1.4, from: 1500, to: 240, length: 1.3, wave: "noise", gain: 0.1 }],
  wings: [0, 0.55, 1.1, 1.65].map((at) => ({ at, from: 260, to: 700, length: 0.26, wave: "noise" as const, gain: 0.13 })),
  roar: [{ from: 95, to: 62, length: 1.2, wave: "sawtooth", gain: 0.12 }, { at: 0.75, from: 500, to: 1700, length: 1.5, wave: "noise", gain: 0.2 }],
  howl: [{ at: 0.45, from: 260, to: 520, length: 0.5, wave: "triangle", gain: 0.16 }, { at: 0.9, from: 520, to: 430, length: 1.1, wave: "triangle", gain: 0.16 }, { at: 0.9, from: 780, to: 650, length: 1.1, wave: "sine", gain: 0.05 }],
  reward: chord([659, 784, 988, 1319], 0.075, 0.4),
  epic: [...chord([392, 494, 587, 784, 988, 1175], 0.07, 0.6), ...chord([196, 294], 0, 1.1, "sawtooth", 0.05)],
  legend: [...chord([262, 330, 392, 523, 659, 784, 1047, 1319], 0.085, 0.9), ...chord([131, 196, 262], 0, 1.9, "sawtooth", 0.055)],
} as const satisfies Record<string, readonly Note[]>;
export type SoundName = keyof typeof SOUNDS;

/** Vibración breve donde el sistema lo permite. Se silencia junto con el sonido. */
const HAPTICS: Partial<Record<SoundName, number | number[]>> = {
  tap: 8, pet: 6, grab: 14, land: 18, equip: 10, crack: 22, shatter: [20, 30, 45], knock: 24, open: [15, 25, 40], blast: 35, shield: 15, dash: 20, roar: [30, 20, 60], legend: [20, 40, 20, 40, 80],
};

const KEY = "peakscore-racha-sonido";

export class SoundBoard {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private muted = false;
  /** Solo se crea audio después de un gesto del usuario. */
  private allowed = false;
  private readonly listeners = new Set<() => void>();

  constructor() {
    try {
      this.muted = window.localStorage.getItem(KEY) === "no";
    } catch {
      // Sin almacenamiento, el sonido queda activo solo en esta visita.
    }
  }

  /** Compatible con `useSyncExternalStore`. */
  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  readonly isEnabled = () => !this.muted;

  setEnabled(value: boolean) {
    this.muted = !value;
    this.listeners.forEach((listener) => listener());
    try {
      window.localStorage.setItem(KEY, value ? "si" : "no");
    } catch {
      // Preferencia no persistida: no afecta al resto.
    }
  }

  unlock() {
    this.allowed = true;
    if (this.context?.state === "suspended") void this.context.resume().catch(() => undefined);
  }

  play(name: SoundName, volume = 1) {
    if (this.muted || !this.allowed) return;
    const buzz = HAPTICS[name];
    if (buzz && matchMedia("(pointer: coarse)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches) navigator.vibrate?.(buzz);
    if (typeof AudioContext === "undefined") return;
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(this.context.destination);
      this.noise = this.context.createBuffer(1, this.context.sampleRate, this.context.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    for (const note of SOUNDS[name] as readonly Note[]) this.voice(note, volume);
  }

  dispose() {
    void this.context?.close().catch(() => undefined);
    this.context = null;
  }

  private voice({ at = 0, from, to = from, length, gain = 0.15, wave = "sine" }: Note, volume: number) {
    const { context, master } = this;
    if (!context || !master) return;
    const start = context.currentTime + at, end = start + length;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(gain * volume, start + Math.min(0.02, length * 0.3));
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    envelope.connect(master);
    if (wave === "noise") {
      const source = context.createBufferSource(), filter = context.createBiquadFilter();
      source.buffer = this.noise;
      source.loop = true;
      filter.type = "bandpass";
      filter.Q.value = 0.8;
      filter.frequency.setValueAtTime(from, start);
      filter.frequency.exponentialRampToValueAtTime(to, end);
      source.connect(filter).connect(envelope);
      source.start(start);
      source.stop(end + 0.02);
      return;
    }
    const oscillator = context.createOscillator();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, end);
    oscillator.connect(envelope);
    oscillator.start(start);
    oscillator.stop(end + 0.02);
  }
}
