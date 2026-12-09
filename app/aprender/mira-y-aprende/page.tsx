import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LearningExplorerSection } from "@/components/aprender/LearningCatalog";

export const metadata = {
  title: "Mira y aprende | PeakScore",
  description: "Descubre cursos y materiales gratuitos para preparar el examen Saber 11.",
};

export default async function MiraYAprendePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  return (
    <main className="min-h-[calc(100dvh-72px)] overflow-x-clip bg-[#f7fbf5] text-[#263329]">
      <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-7 sm:px-7 sm:pt-10 lg:px-8">
        <header className="relative overflow-hidden rounded-[28px] border border-[#dcebd8] bg-[#e8f8df] px-5 py-7 sm:px-8 sm:py-9 lg:px-10">
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border-[26px] border-white/35 sm:-right-4 sm:-top-28 sm:h-80 sm:w-80" />
          <div aria-hidden="true" className="pointer-events-none absolute bottom-[-5rem] right-[20%] h-40 w-40 rounded-full bg-[#c5edb7]/55 blur-2xl" />
          <div className="relative max-w-3xl">
            <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#5b825e]">
              Aprende a tu ritmo
            </p>
            <h1 className="mt-2 text-[2rem] font-black leading-[1.08] tracking-[-.045em] text-[#23452b] sm:text-[2.7rem] lg:text-5xl">
              Mira y aprende
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[#4d6d50] sm:text-base sm:leading-7">
              Explora cursos y materiales en video, descubre contenidos por materia
              y aprende con clases creadas para preparar Saber 11.
            </p>
          </div>
        </header>

        <LearningExplorerSection />
      </div>
    </main>
  );
}
