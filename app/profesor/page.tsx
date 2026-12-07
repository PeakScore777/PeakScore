import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CreatorStudioHome from "@/components/creator/CreatorStudioHome";

export const metadata = {
  title: "Creator Studio | PeakScore",
  description: "Crea cursos y comparte tus clases en PeakScore.",
};

export default async function CreatorStudioPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <CreatorStudioHome />;
}
