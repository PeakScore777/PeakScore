import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CreatorCourseWizard from "@/components/creator/CreatorCourseWizard";

export const metadata = {
  title: "Crear curso | PeakScore",
  description: "Prepara un curso en video para PeakScore.",
};

export default async function CreateCreatorCoursePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <CreatorCourseWizard />;
}
