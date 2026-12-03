import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function noStore(payload: unknown, status = 200) {
  return NextResponse.json(payload, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) return noStore({ authenticated: false, profile: null }, 401);

  const { data, error } = await supabase
    .from("profiles")
    .select("id,full_name,email,avatar_url,streak,coins,selected_character")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    console.warn("[Navbar] Profile summary lookup failed.", { code: error.code });
    return noStore({ authenticated: true, profile: null, error: "PROFILE_SUMMARY_UNAVAILABLE" }, 503);
  }

  const normalizedEmail = (user.email ?? "").trim().toLowerCase();
  const profile = {
    id: data?.id ?? user.id,
    fullName: data?.full_name ?? (typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : null),
    email: data?.email ?? user.email ?? null,
    avatarUrl: data?.avatar_url ?? (typeof user.user_metadata?.avatar_url === "string" ? user.user_metadata.avatar_url : null),
    streak: Number(data?.streak ?? 0),
    coins: Number(data?.coins ?? 0),
    selectedCharacter: data?.selected_character ?? null,
    // This flag is only used to display the navigation entry. Protected pages
    // and APIs must continue to authorize administrators on the server.
    isAdmin: normalizedEmail === "aragonyostynsena07@gmail.com",
  };

  return noStore({ authenticated: true, profile });
}
