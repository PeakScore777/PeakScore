import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CreatorChannelContent from "@/components/creator/CreatorChannelContent";

export const metadata = {
  title: "Contenido del canal | PeakScore Creator",
  description: "Gestiona los cursos y materiales que publicas en PeakScore.",
};

export default async function CreatorChannelContentPage({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string }>;
}) {
  const [{ tipo }, supabase] = await Promise.all([searchParams, createClient()]);
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <CreatorChannelContent key={tipo ?? "all"} initialFilter={tipo === "material" ? "material" : tipo === "course" ? "course" : "all"} />;
}
