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

export type OmegaXQuestionPhase = "reading" | "announcing" | "answering" | "done";

export type OmegaXClock = { phase: OmegaXQuestionPhase; seconds: number };

export type QuestionTimerOptions = {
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
  readonly seconds: number;
};

export function createOmegaXQuestionTimer(options: QuestionTimerOptions): OmegaXQuestionTimer {
  const readingSeconds = Math.max(1, Math.round(options.readingMs / 1_000));
  const answerSeconds = Math.max(1, Math.round(options.answerSeconds));
  let phase: OmegaXQuestionPhase = "done";
  let seconds = 0;

  const publish = () => options.onClock(phase === "done" ? null : { phase, seconds });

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
      phase = "reading";
      seconds = readingSeconds;
      publish();
    },
    tick() {
      if (phase === "done" || phase === "announcing") return;
      if (options.isPaused?.()) return;
      if (phase === "answering" && seconds <= 1 && (options.sinceLastTyped?.() ?? Number.POSITIVE_INFINITY) < (options.typingGraceMs ?? 0)) return;
      seconds -= 1;
      if (seconds > 0) { publish(); return; }
      if (phase === "reading") { beginAnnouncement(); return; }
      phase = "done";
      publish();
      options.onTimeout();
    },
    announcementDone() {
      if (phase !== "announcing") return;
      phase = "answering";
      publish();
    },
    stop() {
      phase = "done";
      seconds = 0;
      publish();
    },
    get phase() { return phase; },
    get seconds() { return seconds; },
  };
}

/** Clock label in the corner: "LECTURA 0:15" while reading, "1:15" to answer. */
export function formatOmegaXClock(clock: OmegaXClock): { label: string; prefix?: string; low: boolean; aria: string } {
  const minutes = Math.floor(clock.seconds / 60);
  const label = minutes + ":" + String(clock.seconds % 60).padStart(2, "0");
  if (clock.phase === "reading") {
    return { label, prefix: "LECTURA", low: false, aria: "Tiempo de lectura: " + clock.seconds + " segundos. Aún no empieza el tiempo para responder." };
  }
  return {
    label,
    low: clock.phase === "answering" && clock.seconds <= 15,
    aria: "Tiempo para responder: " + clock.seconds + " segundos" + (clock.phase === "announcing" ? ". El tiempo empieza cuando termine el anuncio." : ""),
  };
}
