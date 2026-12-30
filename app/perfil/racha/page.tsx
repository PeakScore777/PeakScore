import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { readStreakState } from "@/lib/streak/server";
import { createClient } from "@/lib/supabase/server";
import { RachaClient } from "./RachaClient";

export const metadata: Metadata = {
  title: "Tu racha | PeakScore",
  description: "Enciende tu llama cada día, hazla evolucionar y vístela.",
};

export const dynamic = "force-dynamic";

export default async function RachaPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const state = await readStreakState(supabase, user);
  if (!state) throw new Error("No se pudo cargar la racha.");
  return (
    <main>
      <RachaClient initial={state} />
    </main>
  );
}
