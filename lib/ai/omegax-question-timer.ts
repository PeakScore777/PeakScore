/**
 * The clock of a Saber 11 question, as three explicit phases.
 *
 * Before, one single wait sat BETWEEN the spoken announcement and the clock:
 * the teacher said "tienes un minuto y quince segundos" and only ~15 s later
 * (the reading time) did 1:15 appear in the corner. Reading now happens
 * FIRST, with its own visible countdown, and the answer clock appears the
 * instant the announcement starts.
 *
 *   reading     the question is complete on the board; its own countdown runs.
 *               Answering during it is allowed and ends the phase.
 *   announcing  the teacher says the available time while the answer clock is
 *               already visible at its full value (nothing counts down yet).
 *   answering   the announcement finished; the answer seconds run out.
 *
 * Pure logic with an injected clock (no React, no timers of its own): the
 * caller ticks it once a second. Tested in tests/omegax-board.test.mjs.
 */

/**
 * idle: no formal question. completed: answered, timed out or cancelled. A
 * conversational or comprehension question never leaves idle.
 */
export type OmegaXQuestionPhase = "idle" | "reading" | "announcing" | "answering" | "completed";

/** What the corner shows. "paused" is the class pause over the current phase. */
export type OmegaXClock = { phase: Exclude<OmegaXQuestionPhase, "idle" | "completed">; seconds: number; paused?: boolean; questionId?: string };

/** The phase as the interface reports it, with the pause layered on top. */
export type OmegaXQuestionState = OmegaXQuestionPhase | "paused";

export type QuestionTimerOptions = {
  /** Id of the formal question (its "q"); a new question is a new timer. */
  questionId?: string;
  /** Reading time for this question's text and options (questionReadingMs). */
  readingMs: number;
  /** Seconds to answer once the announcement ends (ICFES_ANSWER_SECONDS). */
  answerSeconds: number;
  /** Phase or seconds changed: render it. */
  onClock: (clock: OmegaXClock | null) => void;
  /** Reading finished: start the spoken announcement now. */
  onReadingDone: () => void;
  /** The answer seconds ran out. */
  onTimeout: () => void;
  /** True while the class is paused (the current phase holds its seconds). */
  isPaused?: () => boolean;
  /** Milliseconds since the student last typed (typing grace at 0). */
  sinceLastTyped?: () => number;
  typingGraceMs?: number;
};

export type OmegaXQuestionTimer = {
  /** Starts the reading phase (the question is fully written). */
  start: () => void;
  /** One second passed. */
  tick: () => void;
  /** The announcement finished speaking: the answer seconds start running. */
  announcementDone: () => void;
  /** The student answered, the class moved on, or it was interrupted. */
  stop: () => void;
  readonly phase: OmegaXQuestionPhase;
  /** The phase with the pause on top: what the interface reports. */
  readonly state: OmegaXQuestionState;
  readonly seconds: number;
  readonly questionId?: string;
};

export function createOmegaXQuestionTimer(options: QuestionTimerOptions): OmegaXQuestionTimer {
  const readingSeconds = Math.max(1, Math.round(options.readingMs / 1_000));
  const answerSeconds = Math.max(1, Math.round(options.answerSeconds));
  let phase: OmegaXQuestionPhase = "idle";
  let seconds = 0;
  let wasPaused = false;

  const publish = () => options.onClock(phase === "idle" || phase === "completed"
    ? null
    : { phase, seconds, ...(wasPaused ? { paused: true } : {}), ...(options.questionId ? { questionId: options.questionId } : {}) });

  /** Reading is over: the answer clock becomes visible at its full value. */
  const beginAnnouncement = () => {
    phase = "announcing";
    seconds = answerSeconds;
    publish();
    // The clock is already on screen when the sentence starts.
    options.onReadingDone();
  };

  return {
    start() {
      if (phase !== "idle") return;
      phase = "reading";
      seconds = readingSeconds;
      publish();
    },
    tick() {
      if (phase === "idle" || phase === "completed") return;
      const paused = Boolean(options.isPaused?.());
      if (paused !== wasPaused) { wasPaused = paused; publish(); }
      if (phase === "announcing" || paused) return;
      if (phase === "answering" && seconds <= 1 && (options.sinceLastTyped?.() ?? Number.POSITIVE_INFINITY) < (options.typingGraceMs ?? 0)) return;
      seconds -= 1;
      if (seconds > 0) { publish(); return; }
      if (phase === "reading") { beginAnnouncement(); return; }
      phase = "completed";
      publish();
      options.onTimeout();
    },
    announcementDone() {
      if (phase !== "announcing") return;
      phase = "answering";
      publish();
    },
    stop() {
      if (phase === "completed") return;
      phase = "completed";
      seconds = 0;
      publish();
    },
    get phase() { return phase; },
    get state() { return phase !== "idle" && phase !== "completed" && options.isPaused?.() ? "paused" : phase; },
    get questionId() { return options.questionId; },
    get seconds() { return seconds; },
  };
}

/** Clock label in the corner: "LECTURA 0:15" while reading, "1:15" to answer. */
export function formatOmegaXClock(clock: OmegaXClock): { label: string; prefix?: string; low: boolean; aria: string } {
  const minutes = Math.floor(clock.seconds / 60);
  const label = minutes + ":" + String(clock.seconds % 60).padStart(2, "0");
  if (clock.phase === "reading") {
    return { label, prefix: clock.paused ? "PAUSA · LECTURA" : "LECTURA", low: false, aria: "Tiempo de lectura: " + clock.seconds + " segundos" + (clock.paused ? ", en pausa" : "") + ". Aún no empieza el tiempo para responder." };
  }
  if (clock.paused) {
    return { label, prefix: "PAUSA", low: false, aria: "Tiempo para responder en pausa: quedan " + clock.seconds + " segundos." };
  }
  return {
    label,
    low: clock.phase === "answering" && clock.seconds <= 15,
    aria: "Tiempo para responder: " + clock.seconds + " segundos" + (clock.phase === "announcing" ? ". El tiempo empieza cuando termine el anuncio." : ""),
  };
}
