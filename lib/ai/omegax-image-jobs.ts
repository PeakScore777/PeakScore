/**
 * OmegaX class illustrations, in three moments:
 *  1. prefetch — the "image" action arrives in the stream and its generation
 *     starts at once, in the background, while the teacher keeps talking;
 *  2. generation — runs on its own; nothing waits for it;
 *  3. present — the sequencer reaches the action after the teacher has
 *     introduced it; the picture is shown as soon as its job settles.
 *
 * A job belongs to one class run: a restarted class drops the results of the
 * previous one (and releases their object URLs). A student interruption
 * cancels only the jobs that are not on the board yet: a picture already shown
 * is never taken away. An equivalent illustration (same scene) is generated
 * once. Pure logic, no React: tested in tests/omegax-board.test.mjs.
 */

export type ImageJobTiming = "image:requested" | "image:generated" | "image:shown" | "image:failed" | "image:cancelled" | "image:discarded";

export type ImageJob<TRequest, TResult> = {
  id: string;
  key: string;
  request: TRequest;
  controller: AbortController;
  promise: Promise<TResult>;
  run: number;
  requestedAt: number;
  generatedAt?: number;
  shown: boolean;
};

export type ImageJobRegistryOptions<TRequest, TResult> = {
  /** Stable key of the scene: equal keys are the same illustration. */
  keyOf: (request: TRequest) => string;
  /** Frees what a result holds (an object URL) when nobody will show it. */
  release: (result: TResult) => void;
  timing?: (event: ImageJobTiming, data: Record<string, string | number | boolean>) => void;
  now?: () => number;
};

export type PresentHandlers<TResult> = {
  onReady: (result: TResult, info: { sinceRequestMs: number; waitedOnBoardMs: number }) => void;
  onError: (error: unknown) => void;
};

export function createImageJobRegistry<TRequest extends { id: string }, TResult>(options: ImageJobRegistryOptions<TRequest, TResult>) {
  const jobs = new Map<string, ImageJob<TRequest, TResult>>();
  const now = options.now ?? (() => Date.now());
  const timing = options.timing ?? (() => undefined);
  let run = 0;

  const isCurrent = (job: ImageJob<TRequest, TResult>) => job.run === run && jobs.get(job.id) === job && !job.controller.signal.aborted;

  /** True when an equivalent illustration is already on the board or on its way. */
  function isDuplicate(request: TRequest): boolean {
    const key = options.keyOf(request);
    if (!key) return false;
    for (const job of jobs.values()) if (job.id !== request.id && job.key === key) return true;
    return false;
  }

  /** Moment 1: starts the generation now. Idempotent per id. */
  function prefetch(request: TRequest, generate: (request: TRequest, signal: AbortSignal) => Promise<TResult>): ImageJob<TRequest, TResult> {
    const existing = jobs.get(request.id);
    if (existing) return existing;
    const controller = new AbortController();
    const requestedAt = now();
    timing("image:requested", { id: request.id });
    const job: ImageJob<TRequest, TResult> = {
      id: request.id,
      key: options.keyOf(request),
      request,
      controller,
      run,
      requestedAt,
      shown: false,
      promise: Promise.resolve(),
    } as ImageJob<TRequest, TResult>;
    job.promise = Promise.resolve()
      .then(() => generate(request, controller.signal))
      .then((result) => {
        job.generatedAt = now();
        timing("image:generated", { id: request.id, ms: Math.round(job.generatedAt - requestedAt) });
        return result;
      });
    // Rejections are handled where the job is presented, never left unhandled.
    job.promise.catch(() => undefined);
    jobs.set(request.id, job);
    return job;
  }

  /** Moment 3: the slot is on the board; show the picture when it is ready. */
  function present(id: string, handlers: PresentHandlers<TResult>): boolean {
    const job = jobs.get(id);
    if (!job || !isCurrent(job)) return false;
    job.shown = true;
    const shownAt = now();
    job.promise.then(
      (result) => {
        if (!isCurrent(job)) {
          options.release(result);
          timing("image:discarded", { id });
          return;
        }
        const info = { sinceRequestMs: Math.round(now() - job.requestedAt), waitedOnBoardMs: Math.round(now() - shownAt) };
        timing("image:shown", { id, ...info });
        handlers.onReady(result, info);
      },
      (error) => {
        if (!isCurrent(job)) return;
        timing("image:failed", { id, ms: Math.round(now() - job.requestedAt) });
        handlers.onError(error);
      },
    );
    return true;
  }

  function drop(job: ImageJob<TRequest, TResult>) {
    job.controller.abort();
    jobs.delete(job.id);
    timing("image:cancelled", { id: job.id, shown: job.shown });
    // A picture generated for nobody is released.
    job.promise.then(options.release, () => undefined);
  }

  /** Student interruption: cancels what is not on the board; shown pictures stay. */
  function cancelUnshown(): number {
    let cancelled = 0;
    for (const job of [...jobs.values()]) if (!job.shown) { drop(job); cancelled += 1; }
    return cancelled;
  }

  /** Restart or unmount: a new run; nothing of the old one may appear. */
  function cancelAll(): void {
    run += 1;
    for (const job of [...jobs.values()]) {
      job.controller.abort();
      jobs.delete(job.id);
      if (!job.shown) job.promise.then(options.release, () => undefined);
    }
  }

  /** Before a retry: the old job of this slot is forgotten. */
  function forget(id: string): void {
    const job = jobs.get(id);
    if (!job) return;
    job.controller.abort();
    jobs.delete(id);
    if (!job.shown) job.promise.then(options.release, () => undefined);
  }

  return {
    isDuplicate,
    prefetch,
    present,
    cancelUnshown,
    cancelAll,
    forget,
    get: (id: string) => jobs.get(id),
    get size() { return jobs.size; },
    get run() { return run; },
  };
}

export type ImageJobRegistry<TRequest extends { id: string }, TResult> = ReturnType<typeof createImageJobRegistry<TRequest, TResult>>;
