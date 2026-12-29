import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import NemesisRoboticRoom from "@/components/nemesis/NemesisRoboticRoom";

export const metadata = {
  title: "Laboratorio de IA | PeakScore",
  description: "Sala tridimensional de investigación de inteligencia artificial.",
};

export default async function NemesisRoomPreviewPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  return <NemesisRoboticRoom />;
}
