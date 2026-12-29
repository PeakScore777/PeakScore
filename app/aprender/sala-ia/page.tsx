import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import NemesisCampaignMenu from "@/components/nemesis/NemesisCampaignMenu";

export const metadata = {
  title: "NEMESIS | PeakScore",
  description: "Protocolo de evaluación humana. Acceso restringido.",
};

export default async function NemesisCampaignPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return <NemesisCampaignMenu />;
}
