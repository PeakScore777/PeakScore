import "server-only";

import { createClient } from "@/lib/supabase/server";

/**
 * Checks the authenticated session against the immutable platform Founder
 * singleton. Never derive authority from the mutable public profile role.
 */
export async function verifyCommunityFounder(userId: string): Promise<boolean> {
  if (!userId) return false;

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.id !== userId) return false;

  const { data, error } = await supabase.rpc("is_current_platform_admin");
  return !error && data === true;
}
