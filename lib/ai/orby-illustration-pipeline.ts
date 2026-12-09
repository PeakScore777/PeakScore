/**
 * The illustration pipeline as separate, individually failing stages:
 *
 *   generate (server: brief + FLUX) → decode → show locally → store (optional)
 *
 * - A transient generation failure gets ONE controlled retry; an exhausted
 *   free quota gets none (and no other provider is ever called).
 * - Once an image is decoded it is shown, whatever happens next: storage runs
 *   apart and a storage failure never destroys a valid illustration.
 * - Every failure carries the stage it happened in, so the board can say what
 *   went wrong and offer a retry instead of silently swapping in a note.
 *
 * Pure (no DOM): the browser supplies the stage functions, tests fake them.
 */

export type OrbyIllustrationStage = "brief" | "generate" | "decode" | "compress" | "storage";

export class OrbyIllustrationError extends Error {
  readonly stage: OrbyIllustrationStage;
  readonly transient: boolean;
  readonly quota: boolean;
  readonly correlationId?: string;

  constructor(message: string, stage: OrbyIllustrationStage, options: { transient?: boolean; quota?: boolean; correlationId?: string } = {}) {
    super(message);
    this.name = "OrbyIllustrationError";
    this.stage = stage;
    this.transient = options.transient === true && options.quota !== true;
    this.quota = options.quota === true;
    this.correlationId = options.correlationId;
  }
}

/** Maps the generate-image route's JSON error to a typed failure. */
export function illustrationErrorFromResponse(status: number, payload: { error?: unknown; code?: unknown; stage?: unknown; transient?: unknown; correlationId?: unknown }): OrbyIllustrationError {
  const code = typeof payload.code === "string" ? payload.code : "";
  const quota = code === "FREE_QUOTA_EXCEEDED";
  const stage: OrbyIllustrationStage = payload.stage === "brief" ? "brief" : "generate";
  // Without an explicit flag only network-ish statuses are transient; 4xx
  // validation errors are not retried.
  const transient = !quota && (typeof payload.transient === "boolean" ? payload.transient : status >= 500 || status === 0);
  return new OrbyIllustrationError(
    typeof payload.error === "string" ? payload.error : "No se pudo generar la ilustración.",
    stage,
    { transient, quota, correlationId: typeof payload.correlationId === "string" ? payload.correlationId : undefined },
  );
}

export type OrbyPipelineSteps<Raw, Decoded> = {
  generate: () => Promise<Raw>;
  decode: (raw: Raw) => Promise<Decoded>;
  /** Makes a displayable URL right away (object URL in the browser). */
  show: (decoded: Decoded) => Promise<string>;
  /** Compresses and uploads; resolves to the durable path. */
  store?: (decoded: Decoded) => Promise<string>;
  /** Releases decoder resources once nothing needs them any more. */
  release?: (decoded: Decoded) => void;
  wait?: (ms: number) => Promise<void>;
  signal?: AbortSignal;
};

export type OrbyPipelineResult = {
  imagePath: string;
  attempts: number;
  /** Settles after the background store: the durable path, or the storage failure. */
  stored: Promise<{ path: string } | { error: OrbyIllustrationError }> | null;
};

export const ORBY_ILLUSTRATION_RETRY_DELAY_MS = 1_200;

function asStageError(error: unknown, stage: OrbyIllustrationStage): OrbyIllustrationError {
  if (error instanceof OrbyIllustrationError) return error;
  if (error instanceof Error && error.name === "AbortError") throw error;
  return new OrbyIllustrationError(error instanceof Error ? error.message : String(error), stage, { transient: stage === "generate" });
}

export async function runOrbyIllustrationPipeline<Raw, Decoded>(steps: OrbyPipelineSteps<Raw, Decoded>): Promise<OrbyPipelineResult> {
  const wait = steps.wait ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  let raw: Raw | undefined;
  let attempts = 0;
  for (;;) {
    attempts += 1;
    try {
      raw = await steps.generate();
      break;
    } catch (error) {
      const failure = asStageError(error, "generate");
      if (attempts >= 2 || !failure.transient || steps.signal?.aborted) throw failure;
      await wait(ORBY_ILLUSTRATION_RETRY_DELAY_MS);
      if (steps.signal?.aborted) throw new DOMException("Aborted", "AbortError");
    }
  }
  let decoded: Decoded;
  try {
    decoded = await steps.decode(raw as Raw);
  } catch (error) {
    throw asStageError(error, "decode");
  }
  let imagePath: string;
  try {
    imagePath = await steps.show(decoded);
  } catch (error) {
    steps.release?.(decoded);
    throw asStageError(error, "compress");
  }
  if (!steps.store) {
    steps.release?.(decoded);
    return { imagePath, attempts, stored: null };
  }
  const store = steps.store;
  const stored = (async () => {
    try {
      return { path: await store(decoded) };
    } catch (error) {
      const failure = error instanceof OrbyIllustrationError ? error : new OrbyIllustrationError(error instanceof Error ? error.message : String(error), "storage");
      return { error: failure };
    } finally {
      steps.release?.(decoded);
    }
  })();
  return { imagePath, attempts, stored };
}
