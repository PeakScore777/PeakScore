import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const requestedNext = requestUrl.searchParams.get("next") ?? "/dashboard";
  const candidate = new URL(
    requestedNext.startsWith("/") ? requestedNext : "/dashboard",
    requestUrl.origin,
  );
  const nextUrl =
    candidate.origin === requestUrl.origin
      ? candidate
      : new URL("/dashboard", requestUrl.origin);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      const requestedPersona = requestUrl.searchParams.get("persona");
      const validPersona =
        requestedPersona === "student" ||
        requestedPersona === "parent" ||
        requestedPersona === "professor" ||
        requestedPersona === "other";

      if (validPersona) {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        // This is a declared signup preference, never an authorization role.
        if (user && !user.user_metadata?.signup_persona) {
          await supabase.auth.updateUser({
            data: { signup_persona: requestedPersona },
          });
        }
      }

      return NextResponse.redirect(nextUrl);
    }
  }

  return NextResponse.redirect(
    new URL("/login?auth_error=oauth", requestUrl.origin),
  );
}
