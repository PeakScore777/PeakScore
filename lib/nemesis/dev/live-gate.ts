/**
 * Who may open the Gemini Live laboratory. All of it is decided on the server.
 *
 * Google's Gemini API terms ask for users of 18 or more and forbid the API in
 * services directed to, or likely to be used by, minors. PeakScore is one. So
 * this never runs in a deployment of any kind: only `next dev`, opened from the
 * same machine, switched on by hand, and with a named adult. No variable turns
 * it on in production, because production is refused before reading them.
 */
type Env = Readonly<Record<string, string | undefined>>;
export type GateResult = { ok: true } | { ok: false; status: number; error: string };
export const LAB_MODELS = ["gemini-3.8-live", "gemini-live-2.5-flash-native-audio"] as const;

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export function liveLabGate(env: Env, host: string | null, tester: unknown): GateResult {
  if (env.NODE_ENV !== "development" || env.VERCEL || env.VERCEL_ENV || env.CI) return { ok: false, status: 404, error: "No existe." };
  if (!host || !LOCAL.test(host)) return { ok: false, status: 404, error: "El laboratorio solo se abre desde este mismo equipo (localhost)." };
  if (env.NEMESIS_LIVE_LAB !== "true") return { ok: false, status: 403, error: "Laboratorio apagado. Añade NEMESIS_LIVE_LAB=true a .env.local y reinicia next dev." };
  const adults = (env.PEAKSCORE_GEMINI_LIVE_ADULT_TESTERS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (typeof tester !== "string" || !adults.includes(tester.trim().toLowerCase())) return { ok: false, status: 403, error: "Ese correo no está en PEAKSCORE_GEMINI_LIVE_ADULT_TESTERS. Solo adultos autorizados." };
  if (!env.GEMINI_API_KEY?.trim()) return { ok: false, status: 503, error: "Falta GEMINI_API_KEY en .env.local." };
  if (env.PEAKSCORE_GEMINI_FREE_TIER_CONFIRMED !== "true") return { ok: false, status: 503, error: "Falta PEAKSCORE_GEMINI_FREE_TIER_CONFIRMED=true: confírmalo solo si la cuenta usa la cuota sin coste." };
  return { ok: true };
}
