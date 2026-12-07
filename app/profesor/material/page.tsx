import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CreatorCourseWizard from "@/components/creator/CreatorCourseWizard";

export const metadata = {
  title: "Publicar material ICFES | PeakScore",
  description: "Comparte guías, talleres y recursos de preparación Saber 11.",
};

export default async function CreateCreatorMaterialPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <CreatorCourseWizard initialType="material" />;
}
