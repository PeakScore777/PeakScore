"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { supabase } from "@/lib/supabase/browser";
import { BadgeCheck, BookOpen, GraduationCap, Users, Video, Wallet } from "lucide-react";

export default function LearningCatalog() {
  return (
    <main className="learning-catalog-page min-h-[calc(100dvh-72px)] overflow-x-clip bg-[#f7fbf5] text-[#263329]">
      <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-7 sm:px-7 sm:pt-10 lg:px-8">
        <header className="relative overflow-hidden rounded-[28px] border border-[#dcebd8] bg-[#e8f8df] px-5 py-7 sm:px-8 sm:py-9 lg:px-10">
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border-[26px] border-white/35 sm:-right-4 sm:-top-28 sm:h-80 sm:w-80" />
          <div aria-hidden="true" className="pointer-events-none absolute bottom-[-5rem] right-[20%] h-40 w-40 rounded-full bg-[#c5edb7]/55 blur-2xl" />
          <div className="relative max-w-3xl">
            <h1 className="mt-0 text-[2rem] font-black leading-[1.08] tracking-[-.045em] text-[#23452b] sm:text-[2.7rem] lg:text-5xl">
              ¿Qué quieres aprender hoy?
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[#4d6d50] sm:text-base sm:leading-7">
              Escoge cómo quieres estudiar. Puedes tomar una clase con OmegaX,
              practicar inglés o descubrir videos por materia.
            </p>
          </div>
        </header>

        <section className="mt-7" aria-labelledby="study-options-title">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="study-options-title" className="mt-1 text-xl font-black tracking-tight text-[#263329] sm:text-2xl">
                Tu forma de estudiar
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_290px]">
            <Link
              href="/orby"
              className="group relative flex min-h-[250px] min-w-0 flex-col justify-between overflow-hidden rounded-[24px] border border-[#b8e4c3] bg-[#dff6e6] p-5 shadow-[0_5px_0_#c9ead2] transition duration-200 hover:-translate-y-1 hover:shadow-[0_8px_0_#b9e3c5] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#38a95a]/25 sm:p-7"
            >
              <div aria-hidden="true" className="pointer-events-none absolute -right-9 -top-10 h-48 w-48 rounded-full bg-[#b9e9c7]/75 transition duration-300 group-hover:scale-110 sm:h-56 sm:w-56" />
              <div className="relative">
                <h3 className="mt-0 max-w-lg text-[1.55rem] font-black leading-tight tracking-[-.035em] text-[#1f5833] sm:text-3xl">
                  Entiende los temas, no te quedes memorizando.
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-6 text-[#416b4c]">
                  Escribe qué necesitas aprender y toma una clase paso a paso.
                  Pregunta, interrumpe y revisa la explicación en la pizarra.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="rounded-lg border border-white/70 bg-white/70 px-2.5 py-1.5 text-[10px] font-bold text-[#39734a]">Clase conversacional</span>
                  <span className="rounded-lg border border-white/70 bg-white/70 px-2.5 py-1.5 text-[10px] font-bold text-[#39734a]">Pizarra y apuntes</span>
                </div>
              </div>
              <span className="relative mt-6 inline-flex min-h-11 items-center justify-center self-start rounded-xl bg-[#249b50] px-5 text-sm font-extrabold text-white shadow-[0_3px_0_#18763b] transition group-hover:bg-[#1d8c46]">
                Abrir tutor OmegaX
              </span>
            </Link>

            <Link
              href="/orby?view=english"
              className="group relative flex min-h-[250px] min-w-0 flex-col justify-between overflow-hidden rounded-[24px] border border-[#b8dff4] bg-[#e1f3ff] p-5 shadow-[0_5px_0_#cbe8f7] transition duration-200 hover:-translate-y-1 hover:shadow-[0_8px_0_#b8dcf1] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1cb0f6]/25 sm:p-7"
            >
              <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-52 w-52 rounded-full bg-[#c8eaff]/90 transition duration-300 group-hover:scale-110 sm:h-60 sm:w-60" />
              <div className="relative">
                <h3 className="mt-0 max-w-lg text-[1.55rem] font-black leading-tight tracking-[-.035em] text-[#174e70] sm:text-3xl">
                  Habla, escucha, lee y escribe en inglés.
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-6 text-[#466c83]">
                  Practica las cinco destrezas con ejercicios guiados, feedback
                  y oportunidades para volver a intentarlo.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="rounded-lg border border-white/80 bg-white/75 px-2.5 py-1.5 text-[10px] font-bold text-[#286e95]">Speaking y pronunciación</span>
                  <span className="rounded-lg border border-white/80 bg-white/75 px-2.5 py-1.5 text-[10px] font-bold text-[#286e95]">Ruta Saber 11</span>
                </div>
              </div>
              <span className="relative mt-6 inline-flex min-h-11 items-center justify-center self-start rounded-xl bg-[#1598d0] px-5 text-sm font-extrabold text-white shadow-[0_3px_0_#0e70a0] transition group-hover:bg-[#087fb7]">
                Entrar a English Studio
              </span>
            </Link>

            <aside className="relative flex min-w-0 flex-col overflow-hidden rounded-[24px] border border-[#f1d9bd] bg-[#fff3e5] p-5 shadow-[0_5px_0_#f5e3d0] sm:p-6">
              <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#ffe0b8]/70" />
              <div className="relative flex items-center gap-3">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#ffe1ad] text-[#875218]">
                  <GraduationCap className="h-6 w-6" />
                </span>
                <div>
                  <h3 className="text-xl font-black tracking-tight text-[#282b31]">¿Eres profesor?</h3>
                  <p className="mt-0.5 text-xs text-[#66616a]">Enseña en PeakScore</p>
                </div>
              </div>
              <p className="relative mt-4 text-sm leading-6 text-[#56515a]">
                Comparte lo que sabes, crea cursos y construye una comunidad de estudiantes.
              </p>
              <Link href="/profesor" className="relative mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#f45b16] px-4 text-sm font-extrabold text-white shadow-[0_3px_0_#c7440d] transition hover:bg-[#e64d0c] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#f59b64]/40">
                Ir a Creator Studio
              </Link>
              <div className="relative mt-5 space-y-3 border-t border-[#f1d8bd] pt-4">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#383840]"><Video className="h-4 w-4 text-[#b65a1b]" />Publica videos y cursos</div>
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#383840]"><BookOpen className="h-4 w-4 text-[#b65a1b]" />Contenido gratuito o premium</div>
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#383840]"><Users className="h-4 w-4 text-[#b65a1b]" />Construye tu comunidad</div>
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#383840]"><Wallet className="h-4 w-4 text-[#b65a1b]" />Monetiza tu conocimiento</div>
              </div>
              <div className="relative mt-auto flex items-center gap-2 pt-5 text-[11px] font-semibold text-[#806345]"><BadgeCheck className="h-4 w-4" />Herramientas para enseñar y crecer</div>
            </aside>
          </div>
        </section>

        <LearningExplorerSection />

      </div>
    </main>
  );
}

const EXPLORER_SUBJECTS = [
  "Todos",
  "Matemáticas",
  "Lectura Crítica",
  "Ciencias Naturales",
  "Sociales y Ciudadanas",
  "Inglés",
] as const;

type ExplorerContent = {
  id: string;
  title: string;
  description: string;
  subject: string;
  content_type: "course" | "material";
  creator_name: string | null;
  course_name: string | null;
  material_type: string | null;
  published_at: string | null;
  creator_content_assets?: Array<{ asset_type: string; object_path: string }>;
};

function LearningExplorerSection() {
  const [activeSubject, setActiveSubject] = useState<(typeof EXPLORER_SUBJECTS)[number]>("Todos");
  const [items, setItems] = useState<Array<ExplorerContent & { thumbnailUrl: string | null }>>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadContents() {
      setLoading(true);
      setLoadError("");

      let query = supabase
        .from("creator_contents")
        .select("id,title,description,subject,content_type,creator_name,course_name,material_type,published_at,creator_content_assets(asset_type,object_path)")
        .eq("publication_status", "published")
        .eq("access_type", "free")
        .eq("visibility", "public")
        .order("published_at", { ascending: false })
        .limit(24);

      if (activeSubject !== "Todos") query = query.eq("subject", activeSubject);

      const { data, error } = await query;
      if (cancelled) return;
      if (error) {
        setLoadError("No se pudo cargar el Explorador. Inténtalo de nuevo.");
        setItems([]);
        setLoading(false);
        return;
      }

      const rows = (data ?? []) as unknown as ExplorerContent[];
      const cards = await Promise.all(rows.map(async (item) => {
        const thumbnail = item.creator_content_assets?.find((asset) => asset.asset_type === "thumbnail");
        let thumbnailUrl: string | null = null;
        if (thumbnail?.object_path) {
          const { data: signed, error: signedError } = await supabase
            .storage
            .from("creator-content")
            .createSignedUrl(thumbnail.object_path, 60 * 60);
          if (!signedError) thumbnailUrl = signed?.signedUrl ?? null;
        }
        return { ...item, thumbnailUrl };
      }));

      if (!cancelled) {
        setItems(cards);
        setLoading(false);
      }
    }

    void loadContents();
    return () => { cancelled = true; };
  }, [activeSubject]);

  return (
    <section className="mt-10 sm:mt-12" aria-labelledby="learning-explorer-title">
      <h2
        id="learning-explorer-title"
        className="flex scroll-mt-24 items-center gap-4 text-[2rem] font-black leading-none tracking-[-0.04em] text-[#263329] sm:text-[2.25rem]"
      >
        <Image
          src="/images/illustrations/books-stack.webp"
          alt=""
          width={64}
          height={64}
          sizes="(min-width: 640px) 64px, 56px"
          className="h-14 w-14 shrink-0 object-contain sm:h-16 sm:w-16"
        />
        <span className="-ml-2">Explorador</span>
      </h2>

      <div
        className="mt-5 flex gap-2 overflow-x-auto pb-2 [scrollbar-color:#263d68_transparent] [scrollbar-width:thin]"
        aria-label="Filtrar publicaciones por materia"
      >
        {EXPLORER_SUBJECTS.map((subject) => {
          const selected = activeSubject === subject;
          return (
            <button
              key={subject}
              type="button"
              aria-pressed={selected}
              onClick={() => setActiveSubject(subject)}
              className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#263d68] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f7fbf5] ${
                selected
                  ? "border-[#263d68] bg-[#263d68] text-white"
                  : "border-[#d7dfd6] bg-white text-[#263329] hover:border-[#9aa99b] hover:bg-[#edf4eb]"
              }`}
            >
              {subject}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-live="polite">
          {[0, 1, 2].map((item) => (
            <div key={item} className="overflow-hidden rounded-2xl border border-[#e0e8df] bg-white">
              <div className="aspect-video animate-pulse bg-[#e9efe8]" />
              <div className="space-y-2 p-4">
                <div className="h-3 w-1/3 animate-pulse rounded bg-[#e9efe8]" />
                <div className="h-5 w-3/4 animate-pulse rounded bg-[#e9efe8]" />
                <div className="h-3 w-full animate-pulse rounded bg-[#e9efe8]" />
              </div>
            </div>
          ))}
        </div>
      ) : loadError ? (
        <p role="alert" className="mt-5 rounded-xl border border-[#f0d8d3] bg-white p-5 text-sm text-[#8b4138]">{loadError}</p>
      ) : items.length === 0 ? (
        <p className="mt-5 rounded-xl border border-[#e0e8df] bg-white p-5 text-sm text-[#6f7c70]">
          {activeSubject === "Todos"
            ? "Todavía no hay cursos ni materiales gratuitos publicados."
            : "Todavía no hay publicaciones gratuitas para esta materia."}
        </p>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <Link
              key={item.id}
              href={`/explorador/${item.id}`}
              className="group overflow-hidden rounded-2xl border border-[#e0e8df] bg-white shadow-[0_3px_12px_rgba(27,55,31,.04)] transition-all duration-200 hover:-translate-y-1 hover:border-[#b9d4bd] hover:shadow-[0_12px_24px_rgba(27,55,31,.10)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#39a965]/20"
            >
              <div className="relative aspect-video overflow-hidden bg-gradient-to-br from-[#e5f4e7] to-[#eef3ed]">
                {item.thumbnailUrl ? (
                  <Image src={item.thumbnailUrl} alt="" width={640} height={360} unoptimized className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                ) : (
                  <div className="flex h-full flex-col justify-end p-4">
                    <span className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#63806a]">{item.subject}</span>
                    <span className="mt-2 line-clamp-2 text-lg font-black leading-tight text-[#294c31]">{item.title}</span>
                  </div>
                )}
                <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-extrabold text-[#326b40] shadow-sm">
                  {item.content_type === "course" ? "Curso gratuito" : "Material gratuito"}
                </span>
              </div>
              <div className="p-4">
                <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[#69816d]">{item.subject}</p>
                <h3 className="mt-1 line-clamp-2 text-base font-extrabold leading-snug text-[#29362d]">{item.title}</h3>
                <p className="mt-2 line-clamp-2 text-xs leading-5 text-[#758176]">{item.description}</p>
                <p className="mt-3 text-[11px] font-semibold text-[#607267]">{item.creator_name || "Profesor PeakScore"}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

