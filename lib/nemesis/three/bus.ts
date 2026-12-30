import type { DirectorEffect, DirectorEvent, DirectorState } from "../director";
import { createDirector, reduce } from "../director";

/** Runs the pure director and hands its effects, in order, to whoever stages them. */
export class DirectorRunner {
  state: DirectorState = createDirector();
  private queue: DirectorEvent[] = [];
  private busy = false;
  constructor(private readonly onEffect: (effect: DirectorEffect, state: DirectorState) => void) {}
  send(event: DirectorEvent) {
    this.queue.push(event);
    if (this.busy) return;
    this.busy = true;
    try {
      while (this.queue.length) {
        const step = reduce(this.state, this.queue.shift() as DirectorEvent);
        this.state = step.state;
        for (const e of step.effects) this.onEffect(e, this.state);
      }
    } finally {
      this.busy = false;
    }
  }
}
