import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import MobileShortCreatorPage from "@/components/creator/MobileShortCreatorPage";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Crear Short | PeakScore",
  description: "Publica una Chispa desde tu galería.",
};

export default async function CreateShortPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=" + encodeURIComponent("/crear/short"));
  }

  return <MobileShortCreatorPage />;
}
