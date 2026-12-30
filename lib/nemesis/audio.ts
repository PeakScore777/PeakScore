/**
 * Sound of the campaign, synthesised in the browser: no files, no licences.
 * It stays silent until the player touches something (browsers require it).
 */
export class NemesisAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private room: { gain: GainNode; stop: () => void } | null = null;
  private noise: AudioBuffer | null = null;
  private voice: GainNode | null = null;
  constructor(private volume = 0.5) {}

  /** Where her voice enters the mix: over the room, with the same volume control. */
  readonly voiceOutput = (): { ctx: AudioContext; node: AudioNode } | null => {
    if (!this.ctx || !this.master) return null;
    if (!this.voice) {
      this.voice = this.ctx.createGain();
      this.voice.gain.value = 1.7;
      this.voice.connect(this.master);
    }
    return { ctx: this.ctx, node: this.voice };
  };

  unlock() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      try {
        this.ctx = new Ctor();
      } catch {
        return;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      const n = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const d = n.getChannelData(0);
      for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
      this.noise = n;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }
  setVolume(v: number) {
    this.volume = v;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }
  suspend(on: boolean) {
    if (!this.ctx) return;
    if (on) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  private tone(freq: number, to: number, dur: number, gain: number, type: OscillatorType = "sine", delay = 0) {
    const { ctx, master } = this;
    if (!ctx || !master) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  private hiss(from: number, to: number, dur: number, gain: number, q = 1.2, delay = 0) {
    const { ctx, master, noise } = this;
    if (!ctx || !master || !noise) return;
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(master);
    s.start(t);
    s.stop(t + dur + 0.05);
  }

  tick() { this.tone(1500, 900, 0.045, 0.05, "square"); }
  confirm() { this.tone(170, 62, 0.4, 0.3); this.hiss(2600, 500, 0.28, 0.07); }
  step() { this.tone(92, 48, 0.12, 0.09); this.hiss(900, 300, 0.09, 0.025); }
  relay() { this.tone(70, 38, 0.25, 0.28); this.hiss(4200, 1200, 0.06, 0.08); }
  materialize(seconds: number) {
    this.hiss(240, 5200, seconds, 0.09, 2.4);
    this.tone(48, 164, seconds, 0.17, "sawtooth");
    for (let i = 0; i < 18; i += 1) this.tone(900 + i * 130, 1400 + i * 150, 0.07, 0.022, "square", (i / 18) * seconds);
    this.tone(220, 110, 0.9, 0.14, "sine", seconds * 0.96);
  }
  dematerialize(seconds: number) { this.hiss(5200, 260, seconds, 0.09, 2.2); this.tone(180, 44, seconds, 0.15, "sawtooth"); }
  draw() { this.hiss(3200, 4600, 0.16, 0.02, 5); }
  anger() { this.tone(58, 34, 1.4, 0.32, "sawtooth"); this.hiss(500, 120, 1.2, 0.09); }

  /** Low hum of the room: transformers, ventilation, a beating pair of tones. */
  startRoom(level = 0.16) {
    const { ctx, master, noise } = this;
    if (!ctx || !master || !noise || this.room) return;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(level, ctx.currentTime + 3);
    const nodes: AudioScheduledSourceNode[] = [];
    for (const [f, g] of [[50, 0.5], [50.6, 0.4], [100, 0.12], [151, 0.05]] as const) {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.frequency.value = f;
      og.gain.value = g;
      o.connect(og).connect(gain);
      o.start();
      nodes.push(o);
    }
    const air = ctx.createBufferSource();
    air.buffer = noise;
    air.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 340;
    const ag = ctx.createGain();
    ag.gain.value = 0.22;
    air.connect(low).connect(ag).connect(gain);
    air.start();
    nodes.push(air);
    gain.connect(master);
    this.room = { gain, stop: () => nodes.forEach((n) => n.stop()) };
  }
  stopRoom() {
    if (!this.room || !this.ctx) return;
    const { gain, stop } = this.room;
    gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
    window.setTimeout(stop, 1600);
    this.room = null;
  }
  dispose() {
    this.stopRoom();
    const ctx = this.ctx;
    this.ctx = null;
    this.voice = null;
    if (ctx) window.setTimeout(() => void ctx.close(), 1800);
  }
}
