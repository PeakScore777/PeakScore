import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CreatorChannelPage from "@/components/creator/CreatorChannelPage";

export const metadata = {
  title: "Creator | PeakScore",
  description: "Tu canal de vídeos y materiales en PeakScore.",
};

export default async function CreatorStudioPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <CreatorChannelPage />;
}
