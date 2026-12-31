/**
 * What the class does when something behind it fails. One place decides whether a failure is permanent (never asked again) or
 * transient (asked again, each time later), so a hiccup of one second never costs a whole class. Pure, tested.
 */

// ── Which engine teaches ──
export type EngineProbe = { available: boolean; reason: string; status: number };
export type EngineDecision = { engine: "studdy-stream" | "lesson-tutor-fallback" | "sign-in"; reason: string; status: number };

/** Reasons the server gives only when it really answered that the main engine cannot be used. */
const NOT_CONFIGURED = new Set(["CLOUDFLARE_NOT_CONFIGURED", "NO_PROVIDER"]);

/**
 * The turn-based class replaces the main one only when the main one CANNOT work. A probe that timed out proves nothing: the main
 * engine opens and retries by itself, with the topic and everything he chose.
 */
export function decideEngine(probe: EngineProbe): EngineDecision {
  const as = (engine: EngineDecision["engine"]): EngineDecision => ({ engine, reason: probe.reason, status: probe.status });
  if (probe.available) return as("studdy-stream");
  if (probe.status === 401) return as("sign-in");
  if (NOT_CONFIGURED.has(probe.reason) || probe.status === 403 || probe.status === 404) return as("lesson-tutor-fallback");
  return as("studdy-stream");
}

// ── Asking for the next part of the class ──
export type RequestFailure = "signed-out" | "refused" | "transient";
/** 4xx other than "too many" is the request itself: sending it again gives the same answer. */
export const requestFailure = (status: number): RequestFailure => status === 401 ? "signed-out" : status >= 400 && status < 500 && status !== 408 && status !== 429 ? "refused" : "transient";
/** Wait before attempt n+1 (n from 1). After the sixth it keeps trying, slowly: the connection may come back in the middle of a class. */
export const retryDelayMs = (attempt: number): number => attempt > 6 ? 30_000 : Math.min(15_000, 1_500 * 2 ** (attempt - 1));

// ── Keeping the class in the account ──
export type CloudState = { off: "" | "no-table" | "signed-out" | "refused" | "local"; failures: number; retryAt: number };
export const cloudReady = (): CloudState => ({ off: "", failures: 0, retryAt: 0 });
export const cloudOff = (reason: Exclude<CloudState["off"], "">): CloudState => ({ off: reason, failures: 0, retryAt: 0 });
/** `status` 0 = there was no answer. */
export function cloudAfter(state: CloudState, answer: { status: number; error?: string }, now: number): CloudState {
  if (state.off) return state;
  if (answer.status >= 200 && answer.status < 300) return cloudReady();
  if (answer.error === "NO_TABLE") return cloudOff("no-table");
  if (answer.status === 401) return cloudOff("signed-out");
  if (answer.status === 403) return cloudOff("refused");
  const failures = state.failures + 1;
  return { off: "", failures, retryAt: now + Math.min(300_000, 10_000 * 2 ** (failures - 1)) };
}
export const cloudMay = (state: CloudState, now: number): boolean => !state.off && now >= state.retryAt;
