import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import NemesisExperience from "@/components/nemesis/NemesisExperience";

export const metadata = {
  title: "NEMESIS | PeakScore",
  description: "Una campaña narrativa sobre pensar, argumentar y decidir.",
};

export default async function NemesisPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return <NemesisExperience userId={user.id} />;
}
