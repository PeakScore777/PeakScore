import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const SCHOOL_GRADES = ["noveno", "decimo", "undecimo", "graduado", "otro"] as const;
const ICFES_EXPERIENCE = [
  "principiante",
  "simulacros",
  "presentado_una_vez",
  "presentado_varias_veces",
] as const;
const LEARNING_GOALS = ["fundamentos", "reforzar_debilidades", "mejorar_puntaje", "practicar"] as const;
const MATH_CONFIDENCE = ["baja", "media", "alta", "no_seguro"] as const;

function isOneOf<T extends readonly string[]>(value: unknown, options: T): value is T[number] {
  return typeof value === "string" && options.includes(value as T[number]);
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("intro_completed_at")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Dashboard intro status lookup failed:", error.message);
    redirect("/perfil");
  }

  if (!profile) {
    redirect("/perfil");
  }

  if (!profile.intro_completed_at) {
    const metadata = user.user_metadata as Record<string, unknown> | undefined;
    const onboarding =
      metadata?.signup_onboarding && typeof metadata.signup_onboarding === "object"
        ? (metadata.signup_onboarding as Record<string, unknown>)
        : null;

    if (
      onboarding &&
      isOneOf(onboarding.schoolGrade, SCHOOL_GRADES) &&
      isOneOf(onboarding.icfesExperience, ICFES_EXPERIENCE) &&
      isOneOf(onboarding.learningGoal, LEARNING_GOALS) &&
      isOneOf(onboarding.mathConfidence, MATH_CONFIDENCE)
    ) {
      const { error: onboardingError } = await supabase
        .from("profiles")
        .update({
          intro_completed_at: new Date().toISOString(),
          school_grade: onboarding.schoolGrade,
          icfes_experience: onboarding.icfesExperience,
          learning_goal: onboarding.learningGoal,
          math_confidence: onboarding.mathConfidence,
        })
        .eq("id", user.id);

      if (onboardingError) {
        console.error("Pre-signup ICFES onboarding could not be saved:", onboardingError.message);
        redirect("/intro");
      }

      redirect("/perfil");
    }

    redirect("/intro");
  }

  redirect("/perfil");
}
