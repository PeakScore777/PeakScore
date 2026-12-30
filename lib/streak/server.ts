import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";

import { hasServiceRole, supabaseAdmin } from "@/lib/supabase/admin";
import { seedFrom } from "@/lib/creature/variants";
import { packStored, projectStreak, unpackStored, wholeNumber, type StoredStreak, type StreakState } from "./state";

/**
 * El progreso se guarda en `app_metadata.racha` de la cuenta: solo el servidor
 * puede escribirlo, así que ni la mejor racha ni los cofres se pueden falsear,
 * y no hace falta ninguna tabla nueva.
 */
export async function writeStored(user: User, stored: StoredStreak): Promise<boolean> {
  if (!hasServiceRole) return false;
  const { error } = await supabaseAdmin.auth.admin.updateUserById(user.id, { app_metadata: { racha: packStored(stored) } });
  return !error;
}

export async function readStreakState(supabase: SupabaseClient, user: User): Promise<StreakState | null> {
  const { data, error } = await supabase.from("profiles").select("streak,last_login_date").eq("id", user.id).maybeSingle();
  if (error || !data) return null;
  const streak = wholeNumber(data.streak);
  const lastDate = typeof data.last_login_date === "string" ? data.last_login_date : null;
  const seed = seedFrom(user.id);
  return { streak, seed, ...projectStreak(streak, lastDate, Date.now()), ...unpackStored(user.app_metadata?.racha, streak, seed) };
}
