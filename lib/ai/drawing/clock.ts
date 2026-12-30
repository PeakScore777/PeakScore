import type { Beat } from "./scene";

/**
 * The hand of the tutor in time. A queue of acts (draw these strokes, change from this moment to that one) with one clock that
 * can be stopped at any instant and goes on from the same stroke: an interruption never starts a drawing again.
 */
export type Act = { kind: "draw"; id: string; beats: Beat[]; total: number } | { kind: "change"; id: string; from: number; to: number; total: number };
export type Tick = { act: Act; /** 0..1 of the act */ p: number; beats: Array<{ beat: number; p: number }>; started: boolean; ended: boolean };
export class DrawingClock {
  private acts: Act[] = []; private t = 0; private begun = false; private live = new Set<number>(); private next = 0; private done = new Set<string>();
  /** The same act twice (a repeated message, a re-render) is one act. */
  enqueue(act: Act) { if (this.done.has(act.id) || this.acts.some((a) => a.id === act.id)) return false; this.acts.push(act); return true; }
  get idle() { return this.acts.length === 0; }
  get current(): Act | undefined { return this.acts[0]; }
  get remaining() { return this.acts.reduce((s, a) => s + a.total, 0) - this.t; }
  /** Moves time forward and says exactly which strokes changed. dt = 0 while the class is paused. */
  advance(dt: number): Tick[] {
    const out: Tick[] = [];
    while (this.acts.length) {
      const act = this.acts[0], started = !this.begun; this.begun = true; this.t += dt; dt = 0;
      const beats: Tick["beats"] = [];
      if (act.kind === "draw") {
        while (this.next < act.beats.length && act.beats[this.next].at <= this.t) this.live.add(this.next++);
        for (const i of this.live) { const b = act.beats[i], p = Math.min(1, (this.t - b.at) / b.dur); beats.push({ beat: i, p }); if (p >= 1) this.live.delete(i); }
      }
      const ended = this.t >= act.total && this.live.size === 0 && (act.kind !== "draw" || this.next >= act.beats.length);
      out.push({ act, p: Math.min(1, this.t / act.total), beats, started, ended });
      if (!ended) break;
      dt = Math.max(0, this.t - act.total); this.done.add(act.id); this.acts.shift(); this.t = 0; this.begun = false; this.next = 0; this.live.clear();
    }
    return out;
  }
  /** Drops what is left (the drawing was replaced). Returns the acts that never finished, so they can be shown finished. */
  cancel(): Act[] { const left = this.acts; this.acts = []; this.t = 0; this.begun = false; this.next = 0; this.live.clear(); for (const a of left) this.done.add(a.id); return left; }
}
