import { NextResponse } from "next/server";

import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";
import { parseLineup } from "@/lib/creature/variants";
import { CLOSET_LOCKED, MAX_TIER, bogotaDate, closetViolation, celebrateTier, openChest, parseForm, parseName, parseSets, parseTemperament, wearLook, wholeNumber } from "@/lib/streak/state";
import { readStreakState, writeStored } from "@/lib/streak/server";
import { tierIndexFor } from "@/lib/streak/tiers";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY = 6144;

function reply(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
const fail = (message: string, status: number) => reply({ error: message }, status);

async function session() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  return { supabase, user };
}

/** Enciende la llama: suma el día con la regla del servidor y guarda la mejor racha. */
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("Solicitud no permitida.", 403);
  const auth = await session();
  if (!auth) return fail("Inicia sesión para encender tu racha.", 401);

  const { error } = await auth.supabase.rpc("update_user_streak");
  if (error) return fail("No pudimos sumar tu día. Inténtalo de nuevo.", 503);
  const state = await readStreakState(auth.supabase, auth.user);
  if (!state) return fail("No pudimos leer tu racha. Inténtalo de nuevo.", 503);

  if (state.best !== auth.user.app_metadata?.racha?.best && !(await writeStored(auth.user, state))) {
    console.error("[Racha] No se pudo guardar la mejor racha.");
  }
  return reply({ state });
}

/** Lee la acción, comprueba la sesión y devuelve el estado real guardado. */
async function mutation(request: Request) {
  if (!isSameOriginMutation(request)) return fail("Solicitud no permitida.", 403);
  const auth = await session();
  if (!auth) return fail("Inicia sesión para guardar tu armario.", 401);
  const text = await readBodyWithinLimit(request, MAX_BODY);
  if (text === null) return fail("La solicitud es demasiado grande.", 413);
  let body: Record<string, unknown>;
  try {
    const raw: unknown = JSON.parse(text);
    if (typeof raw !== "object" || raw === null) throw new Error("body");
    body = raw as Record<string, unknown>;
  } catch {
    return fail("La solicitud no es válida.", 400);
  }
  const state = await readStreakState(auth.supabase, auth.user);
  if (!state) return fail("No pudimos leer tu racha. Inténtalo de nuevo.", 503);
  return { user: auth.user, body, state };
}

/** Guarda ropa, conjuntos, mascota, variantes, nombre o carácter. Lo que no sea del estudiante se descarta aquí. */
export async function PUT(request: Request) {
  const input = await mutation(request);
  if (input instanceof NextResponse) return input;
  const { user, body, state } = input;
  const form = body.form === undefined ? state.form : parseForm(body.form, state.best);
  let next = body.look === undefined ? state : wearLook(state, body.look);
  if (body.sets !== undefined) next = { ...next, sets: parseSets(body.sets, state) };
  // Con una mascota mítica elegida el armario está cerrado: no basta con deshabilitar botones, el servidor lo exige.
  if (closetViolation(form, state, next)) return fail(CLOSET_LOCKED, 409);
  if (body.form !== undefined) next = { ...next, form };
  // Se funde con lo guardado: cambiar un dragón no toca al fénix.
  if (body.lineup !== undefined) next = { ...next, lineup: { ...state.lineup, ...parseLineup(body.lineup, state.seed, state.best) } };
  if (body.name !== undefined) next = { ...next, name: parseName(body.name) };
  if (body.temperament !== undefined) next = { ...next, temperament: parseTemperament(body.temperament) };
  if (!(await writeStored(user, next))) return fail("No pudimos guardar tu armario. Inténtalo de nuevo.", 503);
  return reply({ state: next });
}

/** Abre un cofre alcanzado o anota una evolución ya celebrada. Repetir la petición no cambia nada. */
export async function PATCH(request: Request) {
  const input = await mutation(request);
  if (input instanceof NextResponse) return input;
  const { user, body, state } = input;
  if (body.tier !== undefined) {
    // Nunca se anota una etapa que la mejor racha no haya alcanzado.
    const tier = Math.min(MAX_TIER, wholeNumber(body.tier), tierIndexFor(state.best));
    if (tier <= state.celebratedTier) return reply({ state });
    const next = celebrateTier(state, tier, bogotaDate(Date.now()));
    return (await writeStored(user, next)) ? reply({ state: next }) : fail("No pudimos guardar tu evolución.", 503);
  }
  const next = openChest(state, body.open);
  if (!next) return fail("Ese cofre todavía no es tuyo.", 409);
  if (next !== state && !(await writeStored(user, next))) return fail("No pudimos abrir el cofre. Inténtalo de nuevo.", 503);
  return reply({ state: next });
}
