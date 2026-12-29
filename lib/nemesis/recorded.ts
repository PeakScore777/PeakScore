/**
 * The recorded voice of Nemesis: one MP3 per fixed line, made offline with an
 * open model (scripts/nemesis/voice/render.py), and the instant at which every
 * sound of it happens. The mouth follows those instants and the real level of
 * the audio, so it opens with the voice and closes with its pauses.
 */
import type { Viseme } from "./lipsync";
import { voiceKey } from "./voice-key";

const BASE = "/nemesis/voice/";
/** key -> [seconds, one letter per mouth shape, start of each in centiseconds] */
export type VoiceIndex = Record<string, [number, string, number[]]>;

const SHAPE: Record<string, [Viseme, number]> = {
  P: ["viseme_PP", 1], F: ["viseme_FF", 0.9], T: ["viseme_TH", 0.8], D: ["viseme_DD", 0.7], K: ["viseme_kk", 0.65], C: ["viseme_CH", 0.85], S: ["viseme_SS", 0.7], N: ["viseme_nn", 0.7], R: ["viseme_RR", 0.75],
  a: ["viseme_aa", 1], e: ["viseme_E", 0.95], i: ["viseme_I", 0.9], o: ["viseme_O", 1], u: ["viseme_U", 1],
};
/** The lips prepare a sound before it is heard. */
const LEAD = 0.045;
const BLEND = 0.055;

const clear = (out: Partial<Record<Viseme, number>>) => {
  for (const k of Object.keys(out) as Viseme[]) out[k] = 0;
};

/** Mouth at `t` seconds of a recorded line. `level`: loudness of the audio right now, 0..1. */
export function sampleRecorded(track: VoiceIndex[string], t: number, level: number, out: Partial<Record<Viseme, number>>) {
  clear(out);
  const [, letters, starts] = track;
  const at = (t + LEAD) * 100;
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= at) lo = mid;
    else hi = mid - 1;
  }
  const add = (i: number, w: number) => {
    const shape = SHAPE[letters[i] ?? "_"];
    if (!shape || w <= 0) return;
    // vowels open as much as the voice sounds; the lips of a P close whatever the volume
    const open = "aeiou".includes(letters[i]) ? 0.4 + 0.6 * level : 1;
    out[shape[0]] = Math.max(out[shape[0]] ?? 0, w * shape[1] * open);
  };
  const next = starts[lo + 1] ?? Infinity;
  const toNext = Math.max(0, 1 - (next - at) / (BLEND * 100));
  const fromPrev = Math.max(0, 1 - (at - starts[lo]) / (BLEND * 100));
  add(lo, 1 - toNext * 0.5 - fromPrev * 0.25);
  add(lo + 1, toNext * 0.75);
  add(lo - 1, fromPrev * 0.5);
}

/** Mouth for a voice that comes with no timings (Gemini Live): openness and vowel are read from the spectrum. */
export function sampleSpectrum(bins: Uint8Array, hz: number, out: Partial<Record<Viseme, number>>) {
  clear(out);
  const band = (from: number, to: number) => {
    let s = 0;
    const a = Math.floor(from / hz);
    const b = Math.max(a + 1, Math.ceil(to / hz));
    for (let i = a; i < b && i < bins.length; i += 1) s += bins[i];
    return s / (b - a) / 255;
  };
  const low = band(120, 420);
  const mid = band(550, 1100);
  const high = band(1600, 2800);
  const hiss = band(4500, 7500);
  const level = Math.min(1, Math.max(low, mid) * 1.7);
  if (level < 0.12 && hiss < 0.12) return;
  if (hiss > Math.max(mid, low) * 0.95) {
    out.viseme_SS = Math.min(1, hiss * 2);
    return;
  }
  const sum = low + mid + high + 1e-4;
  out.viseme_aa = level * Math.min(1, (mid / sum) * 2.1);
  out.viseme_E = level * Math.min(1, (high / sum) * 1.9);
  out.viseme_O = level * Math.max(0, (low / sum) * 1.9 - (high / sum) * 1.2);
}

export class RecordedVoice {
  private index: VoiceIndex | null = null;
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private playing: { source: AudioBufferSourceNode; startedAt: number; track: VoiceIndex[string] } | null = null;
  private analyser: AnalyserNode | null = null;
  private wave: Uint8Array<ArrayBuffer> | null = null;

  /** `output`: where the voice enters the mix, once the browser has allowed sound. */
  constructor(private readonly output: () => { ctx: AudioContext; node: AudioNode } | null) {
    if (typeof window === "undefined") return;
    fetch(`${BASE}index.json`)
      .then((r) => (r.ok ? (r.json() as Promise<VoiceIndex>) : null))
      .then((index) => {
        this.index = index;
      })
      .catch(() => undefined);
  }

  has(text: string): boolean {
    return Boolean(this.index?.[voiceKey(text)]);
  }
  get ready(): boolean {
    return Boolean(this.index);
  }

  /** Decodes a line in advance. */
  prepare(text: string): Promise<AudioBuffer | null> {
    const key = voiceKey(text);
    const known = this.buffers.get(key);
    if (known) return known;
    const out = this.output();
    if (!this.index?.[key] || !out) return Promise.resolve(null);
    const job = fetch(`${BASE}${key}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => out.ctx.decodeAudioData(data))
      .catch(() => {
        this.buffers.delete(key);
        return null;
      });
    this.buffers.set(key, job);
    // a few lines are enough: the rest of the story is on disk
    if (this.buffers.size > 8) this.buffers.delete(this.buffers.keys().next().value as string);
    return job;
  }

  /** Resolves false when the line cannot sound: the caller goes on without it. */
  async play(text: string, volume: number, wanted: () => boolean): Promise<boolean> {
    const track = this.index?.[voiceKey(text)];
    const buffer = track ? await this.prepare(text) : null;
    const out = this.output();
    if (!track || !buffer || !out || out.ctx.state === "closed" || !wanted()) return false;
    this.stop();
    const { ctx, node } = out;
    if (!this.analyser || this.analyser.context !== ctx) {
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.wave = new Uint8Array(this.analyser.fftSize);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(node);
    gain.connect(this.analyser);
    source.start();
    this.playing = { source, startedAt: ctx.currentTime, track };
    return true;
  }

  /** Seconds into the line. The clock is that of the audio itself: a pause freezes the mouth and the drawing. */
  get time(): number {
    const ctx = this.output()?.ctx;
    return this.playing && ctx ? Math.max(0, ctx.currentTime - this.playing.startedAt) : 0;
  }
  get seconds(): number {
    return this.playing?.track[0] ?? 1;
  }
  mouth(out: Partial<Record<Viseme, number>>) {
    if (!this.playing) return clear(out);
    let level = 0.7;
    if (this.analyser && this.wave) {
      this.analyser.getByteTimeDomainData(this.wave);
      let peak = 0;
      for (const v of this.wave) peak = Math.max(peak, Math.abs(v - 128));
      level = Math.min(1, (peak / 128) * 2.4);
    }
    sampleRecorded(this.playing.track, this.time, level, out);
  }

  stop() {
    const p = this.playing;
    this.playing = null;
    if (!p) return;
    try {
      p.source.stop();
    } catch {
      // it had already finished
    }
    p.source.disconnect();
  }
}
