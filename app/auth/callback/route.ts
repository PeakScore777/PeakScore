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

      let onboarding: Record<string, unknown> | null = null;
      const rawOnboarding = requestUrl.searchParams.get("onboarding");
      if (rawOnboarding && rawOnboarding.length <= 6000) {
        try {
          const parsed: unknown = JSON.parse(rawOnboarding);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            const input = parsed as Record<string, unknown>;
            const schoolGrades = ["sexto", "septimo", "octavo", "noveno", "decimo", "undecimo", "graduado", "otro"];
            const experiences = [
              "principiante",
              "simulacros",
              "presentado_una_vez",
              "presentado_varias_veces",
            ];
            const learningGoals = ["fundamentos", "reforzar_debilidades", "mejorar_puntaje", "practicar"];
            const mathLevels = ["baja", "media", "alta", "no_seguro"];
            const minutes = Number(input.dailyMinutes);
            const score = Number(input.targetScore);

            onboarding = {
              persona: validPersona ? requestedPersona : "student",
              referralSource: typeof input.referralSource === "string" ? input.referralSource.slice(0, 40) : "",
              displayName: typeof input.displayName === "string" ? input.displayName.trim().slice(0, 80) : "",
              currentNeed: typeof input.currentNeed === "string" ? input.currentNeed.slice(0, 60) : "",
              examDate: typeof input.examDate === "string" ? input.examDate.slice(0, 40) : "",
              examDateType: typeof input.examDateType === "string" ? input.examDateType.slice(0, 30) : "",
              dailyMinutes: Number.isInteger(minutes) && minutes >= 5 && minutes <= 600 ? minutes : 30,
              targetScore: Number.isInteger(score) && score >= 0 && score <= 500 ? score : 350,
              concern: typeof input.concern === "string" ? input.concern.slice(0, 60) : "",
              learningGoal: learningGoals.includes(String(input.learningGoal)) ? input.learningGoal : "fundamentos",
              educationLevel: typeof input.educationLevel === "string" ? input.educationLevel.slice(0, 30) : "",
              schoolGrade: schoolGrades.includes(String(input.schoolGrade)) ? input.schoolGrade : "otro",
              icfesExperience: experiences.includes(String(input.icfesExperience)) ? input.icfesExperience : "principiante",
              mathConfidence: mathLevels.includes(String(input.mathConfidence)) ? input.mathConfidence : "no_seguro",
              areaFocus: typeof input.areaFocus === "string" ? input.areaFocus.slice(0, 60) : "",
              careerOrArea: typeof input.careerOrArea === "string" ? input.careerOrArea.trim().slice(0, 100) : "",
            };
          }
        } catch {
          onboarding = null;
        }
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      // These values personalize the account only; they never grant app permissions.
      // The user just completed this onboarding flow, so persist their latest choices
      // even when the OAuth provider returns an account that already exists.
      if (user && validPersona) {
        const preferredName =
          typeof onboarding?.displayName === "string" ? onboarding.displayName.trim() : "";
        await supabase.auth.updateUser({
          data: {
            signup_persona: requestedPersona,
            ...(preferredName ? { full_name: preferredName, name: preferredName } : {}),
            ...(onboarding ? { signup_onboarding: onboarding } : {}),
          },
        });
      }

      return NextResponse.redirect(nextUrl);
    }
  }

  return NextResponse.redirect(
    new URL("/login?auth_error=oauth", requestUrl.origin),
  );
}
