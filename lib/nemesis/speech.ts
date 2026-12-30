/**
 * The voice of Nemesis, by order of preference:
 *
 *  1. recorded: the fixed lines, with the instant of every sound (recorded.ts).
 *  2. browser: the Spanish voices of the device, for lines written on the spot.
 *     Its `boundary` events say which word is being spoken.
 *  3. text: no sound; the line advances on a reading clock.
 *
 * `source` says which one is speaking, and the interface shows it. Whatever the
 * source, the same progress moves the mouth, the subtitle and the board.
 */
import { sampleVisemes, unitsAtChar, visemeTrack, type Viseme, type VisemeTrack } from "./lipsync";
import type { RecordedVoice } from "./recorded";
import { estimateSpeechSeconds } from "./story";
import type { NemesisEmotion } from "./types";

export type SpeechMode = "voice" | "text";
export type VoiceSource = "recorded" | "browser" | "text";
export type SpeakOptions = { emotion?: NemesisEmotion; rate: number; pitch: number; volume: number; onProgress: (p: number, char: number) => void; onEnd: () => void };

type Line = {
  text: string;
  track: VisemeTrack;
  opts: SpeakOptions;
  seconds: number;
  elapsed: number;
  /** Last word the engine announced, and when. */
  anchorChar: number;
  anchorAt: number;
  units: number;
  voiced: boolean;
  started: boolean;
  ended: boolean;
  utterance: SpeechSynthesisUtterance | null;
  /** null: not recorded. false: still decoding. true: sounding. */
  recorded: boolean | null;
};

const norm = (s: string) => s.toLowerCase().replace("_", "-");

export function pickVoice(voices: Array<Pick<SpeechSynthesisVoice, "lang" | "name" | "localService">>): number {
  let best = -1;
  let score = -1;
  voices.forEach((v, i) => {
    if (!norm(v.lang).startsWith("es")) return;
    let s = 1;
    const lang = norm(v.lang);
    if (lang === "es-co") s += 5;
    else if (/es-(mx|us|419|ar|cl|pe)/.test(lang)) s += 4;
    if (/natural|neural|premium|enhanced|mejorad/i.test(v.name)) s += 6;
    if (/(salom|paulina|m[oó]nica|dalia|sabina|elena|helena|laura|luciana|female|mujer|soledad|ang[eé]lica|marisol|google espa)/i.test(v.name)) s += 3;
    if (/(jorge|diego|pablo|ra[uú]l|gonzalo|juan|carlos|male|hombre)/i.test(v.name)) s -= 3;
    if (s > score) {
      score = s;
      best = i;
    }
  });
  return best;
}

export class SpeechEngine {
  mode: SpeechMode;
  private line: Line | null = null;
  private paused = false;
  private voices: SpeechSynthesisVoice[] = [];
  private readonly synth: SpeechSynthesis | null;
  private readonly refresh = () => {
    this.voices = this.synth?.getVoices() ?? [];
  };

  constructor(mode: SpeechMode = "voice", synth: SpeechSynthesis | null = typeof window !== "undefined" ? (window.speechSynthesis ?? null) : null, private readonly recordings: RecordedVoice | null = null) {
    this.mode = mode;
    this.synth = synth;
    this.refresh();
    this.synth?.addEventListener?.("voiceschanged", this.refresh);
  }

  setMode(mode: SpeechMode) {
    this.mode = mode;
  }

  /** Is there a Spanish voice in this device? */
  get available(): boolean {
    return Boolean(this.recordings?.ready) || pickVoice(this.voices) >= 0;
  }
  /** What the line in course sounds with (or what the last one did). */
  source: VoiceSource = "text";
  /** Has the lines that come next ready, so that they start without a gap. */
  prepare(texts: string[]) {
    if (this.mode === "voice") for (const t of texts) void this.recordings?.prepare(t);
  }
  get speaking(): boolean {
    return Boolean(this.line && !this.line.ended);
  }

  speak(text: string, opts: SpeakOptions) {
    this.cancel();
    const seconds = estimateSpeechSeconds(text) / Math.max(0.6, opts.rate);
    const line: Line = { text, track: visemeTrack(text), opts, seconds, elapsed: 0, anchorChar: 0, anchorAt: 0, units: 0, voiced: false, started: false, ended: false, utterance: null, recorded: null };
    this.line = line;
    this.source = "text";
    if (this.mode !== "voice") return;
    if (this.recordings?.has(text)) {
      line.recorded = false;
      this.source = "recorded";
      void this.recordings.play(text, opts.volume, opts.emotion ?? "neutral", () => this.line === line && line.recorded === false).then((ok) => {
        if (this.line !== line || line.recorded !== false) return;
        if (ok) line.recorded = true;
        else {
          line.recorded = null;
          this.browser(line);
        }
      });
      return;
    }
    this.browser(line);
  }

  private browser(line: Line) {
    const { text, opts } = line;
    const i = pickVoice(this.voices);
    line.elapsed = 0;
    this.source = "text";
    if (!this.synth || i < 0) return;
    this.source = "browser";
    const u = new SpeechSynthesisUtterance(text);
    u.voice = this.voices[i];
    u.lang = this.voices[i].lang;
    u.rate = Math.max(0.7, Math.min(1.25, opts.rate));
    u.pitch = opts.pitch;
    u.volume = opts.volume;
    u.onstart = () => {
      line.started = true;
      line.elapsed = 0;
    };
    u.onboundary = (e) => {
      if (this.line !== line || typeof e.charIndex !== "number") return;
      line.anchorChar = e.charIndex;
      line.anchorAt = line.elapsed;
    };
    u.onend = () => this.finish(line);
    u.onerror = (e) => {
      // the engine refused (no gesture yet, no audio device): the line continues on the reading clock
      if (e.error === "canceled" || e.error === "interrupted") return;
      line.voiced = false;
      this.source = "text";
      line.elapsed = Math.max(line.elapsed, 0);
    };
    line.voiced = true;
    line.utterance = u;
    this.synth.speak(u);
  }

  private finish(line: Line) {
    if (line.ended || this.line !== line) return;
    line.ended = true;
    this.line = null;
    line.opts.onProgress(1, line.text.length);
    line.opts.onEnd();
  }

  /** Called every frame. Writes the mouth weights and reports progress. */
  update(dt: number, mouth: Partial<Record<Viseme, number>>) {
    const line = this.line;
    if (!line || this.paused) {
      sampleVisemes({ spans: [], length: 1, charAt: [] }, 0, mouth);
      return;
    }
    line.elapsed += dt;
    if (line.recorded !== null && this.recordings) {
      if (!line.recorded) {
        // a slow network must not leave her silent: after a moment the line goes on without the recording
        if (line.elapsed > 3.5) {
          line.recorded = null;
          this.browser(line);
        }
        return;
      }
      const p = Math.min(1, this.recordings.time / this.recordings.seconds);
      this.recordings.mouth(mouth);
      line.units = Math.max(line.units, p * line.track.length);
      line.opts.onProgress(Math.min(p, 0.999), Math.round(p * line.text.length));
      if (p >= 1) {
        this.recordings.stop();
        this.finish(line);
      }
      return;
    }
    // a voice that never starts (some mobile browsers) must not freeze the scene
    if (line.voiced && !line.started && line.elapsed > 2.5) {
      line.voiced = false;
      line.elapsed = 0;
      line.utterance = null;
      this.synth?.cancel();
    }
    if (line.voiced && !line.started) return;
    const rate = line.track.length / line.seconds;
    let units: number;
    if (line.voiced && line.anchorChar > 0) units = unitsAtChar(line.track, line.anchorChar) + (line.elapsed - line.anchorAt) * rate;
    else units = line.elapsed * rate;
    line.units = Math.max(line.units, Math.min(units, line.track.length)); // never goes back
    sampleVisemes(line.track, line.units, mouth);
    const p = Math.min(1, line.units / line.track.length);
    line.opts.onProgress(line.voiced ? Math.min(p, 0.995) : p, Math.round(p * line.text.length));
    if (!line.voiced && line.elapsed >= line.seconds) this.finish(line);
    else if (line.voiced && line.elapsed > line.seconds * 2.2 + 6 && !this.synth?.speaking) this.finish(line);
  }

  cancel() {
    const had = this.line;
    this.line = null;
    if (had) had.ended = true;
    if (had?.voiced) this.synth?.cancel();
    if (had && had.recorded !== null) this.recordings?.stop();
  }
  pause(on: boolean) {
    if (this.paused === on) return;
    this.paused = on;
    if (on) this.synth?.pause();
    else this.synth?.resume();
  }
  dispose() {
    this.cancel();
    this.synth?.removeEventListener?.("voiceschanged", this.refresh);
  }
}
