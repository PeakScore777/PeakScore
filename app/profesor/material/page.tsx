import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CreatorDesktopUploadGate from "@/components/creator/CreatorDesktopUploadGate";

export const metadata = {
  title: "Publicar material ICFES | PeakScore",
  description: "Comparte guías, talleres y recursos de preparación Saber 11.",
};

export default async function CreateCreatorMaterialPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <CreatorDesktopUploadGate initialType="material" />;
}
