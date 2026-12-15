import { redirect } from "next/navigation";

import BattleArena from "@/components/batalla/BattleArena";
import { createClient } from "@/lib/supabase/server";

export const metadata = {
  title: "Batalla | PeakScore",
  description: "Enfréntate a los guardianes de la Arena de Desafíos de PeakScore.",
};

export default async function BatallaPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return <BattleArena />;
}
