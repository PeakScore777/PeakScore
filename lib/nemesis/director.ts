/**
 * The director of the story: a pure state machine.
 *
 * It never reads a clock and never touches the scene. The stage (3D room,
 * actor, board, voice) executes the EFFECTS it returns and reports back with
 * EVENTS (an effect finished, the voice reached 40 %, he arrived). So voice,
 * movement, emotion, image and board are synchronised by what actually
 * happened, not by chained timeouts, and any scene can be paused, resumed or
 * rebuilt from a save.
 *
 *   reduce(state, event) -> { state, effects }
 */
import { INTRO_FLOOR_BEATS, INTRO_TABLE_BEATS, STORY_CHAPTERS, lineOf, nextBeatPosition } from "./story";
import type { AnchorId, GestureId, LookTarget, NemesisEmotion, StoryBeat } from "./types";

export type DirectorPhase =
  | "idle"
  | "activation"
  | "materialize"
  | "contact"
  | "dematerialize"
  | "rematerialize"
  | "approach"
  | "greet"
  | "story"
  | "task"
  | "handoff"
  | "done";

export type FxId = "activation" | "materialize-table" | "dematerialize-table" | "materialize-floor" | "handoff";

export type BeatStatus = "none" | "moving" | "pause-before" | "speaking" | "pause-after";

export type BeatList = "intro-table" | "intro-floor" | "story";

export type DirectorTask = { kind: "case"; before: number } | { kind: "debates" };

export type DirectorState = {
  phase: DirectorPhase;
  list: BeatList | null;
  /** Position in the beat list (for "story": the chapter/beat cursor). */
  chapterIndex: number;
  beatIndex: number;
  introIndex: number;
  status: BeatStatus;
  /** Monotonic id of the speech/pause being waited for, so stale events are ignored. */
  token: number;
  /** 0..1 of the current line. Drives the board and the pointing. */
  speech: number;
  paused: boolean;
  at: AnchorId;
  actor: "hidden" | "table" | "floor";
  emotion: NemesisEmotion;
  look: LookTarget;
  gesture: GestureId;
  waitingFx: FxId | null;
  currentBeatId: string | null;
  task: DirectorTask | null;
  /** Which first lines this campaign hears. */
  variant: number;
};

export type DirectorEvent =
  | { type: "START"; resume?: { introDone: boolean; chapterIndex: number; beatIndex: number; emotion?: NemesisEmotion; debates?: boolean }; variant?: number }
  | { type: "FX_DONE"; id: FxId }
  | { type: "ARRIVED"; anchor: AnchorId }
  | { type: "PAUSE_DONE"; token: number }
  | { type: "SPEECH_PROGRESS"; token: number; progress: number }
  | { type: "SPEECH_END"; token: number }
  /** The case or the debates that the stage was asked for are over. */
  | { type: "TASK_DONE" }
  | { type: "SKIP" }
  | { type: "HOLD"; on: boolean };

export type DirectorEffect =
  | { k: "phase"; phase: DirectorPhase }
  | { k: "fx"; id: FxId }
  | { k: "actor"; mode: "hidden" | "table" | "floor" }
  | { k: "place"; at: AnchorId }
  | { k: "move"; to: AnchorId }
  | { k: "step"; metres: number }
  | { k: "look"; target: LookTarget }
  | { k: "gesture"; id: GestureId }
  | { k: "emotion"; value: NemesisEmotion }
  | { k: "speak"; beat: StoryBeat; token: number }
  | { k: "cancel-speech" }
  | { k: "pause"; ms: number; token: number }
  | { k: "beat-start"; beatId: string; list: BeatList }
  | { k: "beat-done"; beatId: string; list: BeatList }
  | { k: "intro-done" }
  /** The story waits: a case before a chapter, or the debates at the end. It is the same room. */
  | { k: "task"; task: DirectorTask }
  | { k: "checkpoint"; reason: string }
  | { k: "hold"; on: boolean };

export type Step = { state: DirectorState; effects: DirectorEffect[] };

export function createDirector(): DirectorState {
  return {
    phase: "idle",
    list: null,
    chapterIndex: 0,
    beatIndex: 0,
    introIndex: 0,
    status: "none",
    token: 0,
    speech: 0,
    paused: false,
    at: "room-center",
    actor: "hidden",
    emotion: "neutral",
    look: "player",
    gesture: "none",
    waitingFx: null,
    currentBeatId: null,
    task: null,
    variant: 0,
  };
}

function listBeats(state: DirectorState): StoryBeat[] {
  if (state.list === "intro-table") return INTRO_TABLE_BEATS;
  if (state.list === "intro-floor") return INTRO_FLOOR_BEATS;
  return STORY_CHAPTERS[state.chapterIndex]?.beats ?? [];
}

function cursor(state: DirectorState): number {
  return state.list === "story" ? state.beatIndex : state.introIndex;
}

export function currentDirectorBeat(state: DirectorState): StoryBeat | undefined {
  return listBeats(state)[cursor(state)];
}

type Draft = { state: DirectorState; effects: DirectorEffect[] };

const phaseTo = (d: Draft, phase: DirectorPhase) => {
  d.state.phase = phase;
  d.effects.push({ k: "phase", phase });
};

const runFx = (d: Draft, id: FxId) => {
  d.state.waitingFx = id;
  d.effects.push({ k: "fx", id });
};

function runTask(d: Draft, task: DirectorTask): void {
  const s = d.state;
  s.task = task;
  s.status = "none";
  s.speech = 0;
  s.currentBeatId = null;
  phaseTo(d, "task");
  d.effects.push({ k: "task", task });
}

/** Starts the beat the cursor points at, or finishes the list. */
function beginBeat(d: Draft): void {
  const beat = currentDirectorBeat(d.state);
  if (!beat || !d.state.list) {
    endList(d);
    return;
  }
  const s = d.state;
  s.currentBeatId = beat.id;
  s.speech = 0;
  s.token += 1;
  d.effects.push({ k: "beat-start", beatId: beat.id, list: s.list! });
  s.emotion = beat.emotion;
  d.effects.push({ k: "emotion", value: beat.emotion });
  s.look = beat.look;
  d.effects.push({ k: "look", target: beat.look });
  s.gesture = beat.gesture;
  d.effects.push({ k: "gesture", id: beat.gesture });

  if (beat.moveTo && beat.moveTo !== s.at) {
    s.status = "moving";
    d.effects.push({ k: "move", to: beat.moveTo });
    return; // ARRIVED continues
  }
  afterArrival(d, beat);
}

function afterArrival(d: Draft, beat: StoryBeat): void {
  const s = d.state;
  if (beat.pauseBeforeMs && beat.pauseBeforeMs > 0) {
    s.status = "pause-before";
    s.token += 1;
    d.effects.push({ k: "pause", ms: beat.pauseBeforeMs, token: s.token });
    return;
  }
  startSpeech(d, beat);
}

function startSpeech(d: Draft, beat: StoryBeat): void {
  const s = d.state;
  s.status = "speaking";
  s.token += 1;
  s.speech = 0;
  if (beat.step) d.effects.push({ k: "step", metres: beat.step });
  d.effects.push({ k: "speak", beat: { ...beat, text: lineOf(beat, s.variant) }, token: s.token });
}

function finishBeat(d: Draft): void {
  const s = d.state;
  const beat = currentDirectorBeat(s);
  if (!beat || !s.list) return;
  s.status = "none";
  d.effects.push({ k: "beat-done", beatId: beat.id, list: s.list });
  if (beat.checkpoint) d.effects.push({ k: "checkpoint", reason: beat.id });
  if (s.list === "story") {
    const next = nextBeatPosition(s.chapterIndex, s.beatIndex);
    if (next) {
      const chapter = next.chapterIndex !== s.chapterIndex;
      s.chapterIndex = next.chapterIndex;
      s.beatIndex = next.beatIndex;
      if (chapter) runTask(d, { kind: "case", before: next.chapterIndex });
      else beginBeat(d);
    } else {
      endList(d);
    }
    return;
  }
  s.introIndex += 1;
  beginBeat(d);
}

function endList(d: Draft): void {
  const s = d.state;
  s.status = "none";
  s.currentBeatId = null;
  const list = s.list;
  if (list === "intro-table") {
    s.list = null;
    s.introIndex = 0;
    s.gesture = "none";
    d.effects.push({ k: "gesture", id: "none" });
    phaseTo(d, "dematerialize");
    runFx(d, "dematerialize-table");
  } else if (list === "intro-floor") {
    s.list = "story";
    s.introIndex = 0;
    d.effects.push({ k: "intro-done" }, { k: "checkpoint", reason: "intro-done" });
    runTask(d, { kind: "case", before: s.chapterIndex });
  } else if (list === "story") {
    s.list = null;
    s.actor = "floor";
    d.effects.push({ k: "checkpoint", reason: "story-complete" });
    runTask(d, { kind: "debates" });
  }
}

export function reduce(prev: DirectorState, event: DirectorEvent): Step {
  const d: Draft = { state: { ...prev }, effects: [] };
  const s = d.state;

  if (event.type === "HOLD") {
    if (s.paused === event.on) return { state: prev, effects: [] };
    s.paused = event.on;
    d.effects.push({ k: "hold", on: event.on });
    return d;
  }

  switch (event.type) {
    case "START": {
      if (s.phase !== "idle") return { state: prev, effects: [] };
      const resume = event.resume;
      s.variant = event.variant ?? 0;
      if (resume?.introDone) {
        s.chapterIndex = resume.chapterIndex;
        s.beatIndex = resume.beatIndex;
        s.list = "story";
        s.emotion = resume.emotion ?? "neutral";
        s.actor = "floor";
        s.at = "board-front";
        if (resume.debates) s.task = { kind: "debates" };
        else if (resume.beatIndex === 0) s.task = { kind: "case", before: resume.chapterIndex };
        phaseTo(d, "story");
        d.effects.push({ k: "actor", mode: "floor" }, { k: "place", at: "board-front" }, { k: "emotion", value: s.emotion });
        // He fades in where he stood; the beat starts when he is visible again.
        s.waitingFx = "materialize-floor";
        d.effects.push({ k: "fx", id: "materialize-floor" });
        return d;
      }
      s.actor = "hidden";
      phaseTo(d, "activation");
      d.effects.push({ k: "actor", mode: "hidden" });
      runFx(d, "activation");
      return d;
    }

    case "FX_DONE": {
      if (s.waitingFx !== event.id) return { state: prev, effects: [] };
      s.waitingFx = null;
      if (event.id === "activation") {
        s.actor = "table";
        s.at = "table-top";
        phaseTo(d, "materialize");
        d.effects.push({ k: "actor", mode: "table" }, { k: "place", at: "table-top" });
        runFx(d, "materialize-table");
      } else if (event.id === "materialize-table") {
        s.list = "intro-table";
        s.introIndex = 0;
        phaseTo(d, "contact");
        beginBeat(d);
      } else if (event.id === "dematerialize-table") {
        s.actor = "hidden";
        d.effects.push({ k: "actor", mode: "hidden" });
        s.actor = "floor";
        s.at = "table-side";
        phaseTo(d, "rematerialize");
        d.effects.push({ k: "actor", mode: "floor" }, { k: "place", at: "table-side" });
        runFx(d, "materialize-floor");
      } else if (event.id === "materialize-floor") {
        if (s.phase === "rematerialize") {
          phaseTo(d, "approach");
          s.status = "moving";
          d.effects.push({ k: "look", target: "player" }, { k: "move", to: "player-front" });
        } else {
          // resume: she is back on the floor; what was left open comes first
          if (s.task) runTask(d, s.task);
          else beginBeat(d);
        }
      } else if (event.id === "handoff") {
        phaseTo(d, "done");
      }
      return d;
    }

    case "TASK_DONE": {
      if (s.phase !== "task" || !s.task) return { state: prev, effects: [] };
      const over = s.task;
      s.task = null;
      if (over.kind === "debates") {
        phaseTo(d, "handoff");
        runFx(d, "handoff");
      } else {
        phaseTo(d, "story");
        beginBeat(d);
      }
      return d;
    }

    case "ARRIVED": {
      s.at = event.anchor;
      if (s.phase === "approach" && event.anchor === "player-front") {
        s.list = "intro-floor";
        s.introIndex = 0;
        s.status = "none";
        phaseTo(d, "greet");
        beginBeat(d);
        return d;
      }
      const beat = currentDirectorBeat(s);
      if (s.status === "moving" && beat && beat.moveTo === event.anchor) afterArrival(d, beat);
      else return { state: prev, effects: [] };
      return d;
    }

    case "PAUSE_DONE": {
      if (event.token !== s.token) return { state: prev, effects: [] };
      if (s.status === "pause-before") {
        const beat = currentDirectorBeat(s);
        if (beat) startSpeech(d, beat);
      } else if (s.status === "pause-after") {
        finishBeat(d);
      } else return { state: prev, effects: [] };
      return d;
    }

    case "SPEECH_PROGRESS": {
      if (s.status !== "speaking" || event.token !== s.token) return { state: prev, effects: [] };
      const progress = Math.max(s.speech, Math.min(1, event.progress)); // never goes backwards
      if (progress === s.speech) return { state: prev, effects: [] };
      s.speech = progress;
      return d;
    }

    case "SPEECH_END": {
      if (s.status !== "speaking" || event.token !== s.token) return { state: prev, effects: [] };
      s.speech = 1;
      const beat = currentDirectorBeat(s);
      if (beat?.pauseAfterMs && beat.pauseAfterMs > 0) {
        s.status = "pause-after";
        s.token += 1;
        d.effects.push({ k: "pause", ms: beat.pauseAfterMs, token: s.token });
      } else {
        finishBeat(d);
      }
      return d;
    }

    case "SKIP": {
      if (s.status === "speaking") {
        d.effects.push({ k: "cancel-speech" });
        const beat = currentDirectorBeat(s);
        s.speech = 1;
        if (beat?.pauseAfterMs) {
          s.status = "pause-after";
          s.token += 1;
          d.effects.push({ k: "pause", ms: Math.min(beat.pauseAfterMs, 300), token: s.token });
        } else finishBeat(d);
        return d;
      }
      if (s.status === "pause-before" || s.status === "pause-after") {
        s.token += 1; // invalidates the pending pause
        if (s.status === "pause-before") {
          const beat = currentDirectorBeat(s);
          if (beat) startSpeech(d, beat);
        } else finishBeat(d);
        return d;
      }
      return { state: prev, effects: [] };
    }
  }
}

/** True while the player can look around but the story must not be advanced by input. */
export function isCinematic(state: DirectorState): boolean {
  return state.phase !== "idle" && state.phase !== "done";
}

/** Every beat, in order of play (for coverage tests). */
export function allPlayedBeats(): StoryBeat[] {
  return [...INTRO_TABLE_BEATS, ...INTRO_FLOOR_BEATS, ...STORY_CHAPTERS.flatMap((c) => c.beats)];
}
