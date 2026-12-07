import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CreatorCourseWizard from "@/components/creator/CreatorCourseWizard";

export const metadata = {
  title: "Crear curso | Creator Studio",
  description: "Prepara videos y capítulos para un curso de PeakScore.",
};

export default async function CreateCreatorCoursePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <CreatorCourseWizard />;
}
