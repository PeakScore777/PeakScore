import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LearningExplorerSection } from "@/components/aprender/LearningCatalog";

export const metadata = {
  title: "Mira y aprende | PeakScore",
  title: "Explorador | PeakScore",
  description: "Explora videos educativos gratuitos para preparar el examen Saber 11.",
};

export default async function MiraYAprendePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  return (
    <main className="min-h-[calc(100dvh-72px)] overflow-x-clip bg-[#f7fbf5] text-[#263329]">
      <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-4 sm:px-7 sm:pt-5 lg:px-8">
        <LearningExplorerSection />
      </div>
    </main>
  );
}
