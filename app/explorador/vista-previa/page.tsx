import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ExplorerVideoPreview from "@/components/aprender/ExplorerVideoPreview";

export const metadata = {
  title: "Vista previa de video | PeakScore",
  description: "Vista previa del reproductor de cursos de PeakScore.",
};

export default async function ExplorerVideoPreviewPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <ExplorerVideoPreview />;
}
