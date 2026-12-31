import type { User } from "@supabase/supabase-js";

/**
 * Who is asking, telling apart two failures that used to look the same: "there is no valid session" (401, permanent until he
 * signs in) and "the sign-in service could not be reached" (503, transient). Reading every error of getUser() as the first one
 * turned a slow network into "Inicia sesión": the class lost its engine and its saving although the student was signed in.
 */
export type UserCheck =
  | { user: User; failure: null }
  | { user: null; failure: { status: 401 | 503; reason: "UNAUTHENTICATED" | "AUTH_UNREACHABLE"; transient: boolean } };

type AuthClient = { auth: { getUser: () => Promise<{ data: { user: User | null }; error: unknown }> } };

const TIMEOUT_MS = 4_000;
const SIGNED_OUT = { status: 401, reason: "UNAUTHENTICATED", transient: false } as const;
const UNREACHABLE = { status: 503, reason: "AUTH_UNREACHABLE", transient: true } as const;

/** True when the error says nothing about the session: no answer, a timeout, a 5xx or a rate limit. */
export function isAuthOutage(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { name, status } = error as { name?: unknown; status?: unknown };
  if (name === "AuthRetryableFetchError" || name === "TimeoutError" || name === "AbortError") return true;
  if (typeof status === "number") return status === 0 || status === 429 || status >= 500;
  return error instanceof TypeError; // fetch's own "failed to fetch"
}

export async function requireUser(client: AuthClient, options: { timeoutMs?: number; attempts?: number } = {}): Promise<UserCheck> {
  const { timeoutMs = TIMEOUT_MS, attempts = 2 } = options;
  for (let attempt = 1; ; attempt += 1) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let outage = false;
    try {
      const late = new Promise<"late">((resolve) => { timer = setTimeout(() => resolve("late"), timeoutMs); });
      const asked = client.auth.getUser();
      asked.catch(() => undefined); // it may still fail after the timeout won
      const answer = await Promise.race([asked, late]);
      if (answer === "late") outage = true;
      else if (answer.data.user && !answer.error) return { user: answer.data.user, failure: null };
      else outage = isAuthOutage(answer.error);
    } catch (error) {
      outage = isAuthOutage(error);
    } finally {
      clearTimeout(timer);
    }
    if (!outage) return { user: null, failure: SIGNED_OUT };
    if (attempt >= attempts) return { user: null, failure: UNREACHABLE };
  }
}

/** What the student may read; the reason code is for the program. */
export const authMessage = (failure: { transient: boolean }, signIn: string): string => failure.transient ? "Se cortó la conexión un momento. Reintentando…" : signIn;
