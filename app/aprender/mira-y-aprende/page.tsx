import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LearningExplorerSection } from "@/components/aprender/LearningCatalog";
import ChispasChannelRail from "@/components/creator/ChispasChannelRail";

export const metadata = {
  title: "Explorador | PeakScore",
  description: "Explora videos educativos gratuitos para preparar el examen Saber 11.",
};

export default async function MiraYAprendePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  return (
    <main className="min-h-[calc(100dvh-72px)] overflow-x-clip bg-[#f7fbf5] text-[#263329] max-sm:bg-[#0f0f0f] max-sm:text-white">
      <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-4 max-sm:px-0 max-sm:pt-3 sm:px-7 sm:pt-5 lg:px-8">
        <LearningExplorerSection />
        <div className="mt-8 hidden sm:block">
          <ChispasChannelRail creatorId={null} mode="explorer" desktopOnly />
        </div>
      </div>
    </main>
  );
}
