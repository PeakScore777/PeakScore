"use client";

import { useState } from "react";
import Link from "next/link";
import CreatorContentComments from "@/components/aprender/CreatorContentComments";
import {
  ArrowLeft,
  BookOpen,
  Download,
  FileText,
  Play,
  ShieldCheck,
} from "lucide-react";

type Chapter = {
  id: string;
  title: string;
  sort_order: number;
  signedUrl: string | null;
};

type PublishedCreatorContentProps = {
  content: {
    id: string;
    title: string;
    description: string;
    subject: string;
    content_type: "course" | "material";
    creator_name: string | null;
    course_name: string | null;
    material_type: string | null;
    material_topic: string | null;
    access_type: "free" | "premium";
    visibility: "private" | "unlisted" | "public";
    publication_status: "private" | "scheduled" | "published" | "pending_review";
  };
  chapters: Chapter[];
  materialUrl: string | null;
  thumbnailUrl: string | null;
  materialFilename: string | null;
};

export default function PublishedCreatorContent({
  content,
  chapters,
  materialUrl,
  thumbnailUrl,
  materialFilename,
}: PublishedCreatorContentProps) {
  const playable = chapters.filter((chapter) => Boolean(chapter.signedUrl));
  const [activeChapterId, setActiveChapterId] = useState(playable[0]?.id ?? "");
  const activeChapter = playable.find((chapter) => chapter.id === activeChapterId) ?? playable[0];

  return (
    <main className="min-h-[calc(100dvh-76px)] bg-[#f7faf7] px-3 py-5 text-[#202a23] sm:px-6 sm:py-7">
      <div className="mx-auto max-w-[1500px]">
        <Link href="/aprender" className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-[#637267] transition-colors hover:text-[#244e30]">
          <ArrowLeft className="h-4 w-4" /> Volver al Explorador
        </Link>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
          <section className="min-w-0">
            {content.content_type === "course" ? (
              <div className="overflow-hidden rounded-2xl bg-[#0c1117] shadow-lg">
                {activeChapter?.signedUrl ? (
                  <video
                    key={activeChapter.id}
                    src={activeChapter.signedUrl}
                    poster={thumbnailUrl ?? undefined}
                    controls
                    playsInline
                    preload="metadata"
                    className="aspect-video w-full bg-black"
                  />
                ) : (
                  <div className="flex aspect-video items-center justify-center px-5 text-center text-sm text-white/70">
                    El video no está disponible en este momento.
                  </div>
                )}
              </div>
            ) : (
              <div className="flex aspect-video flex-col items-center justify-center rounded-2xl border border-[#e1e8e1] bg-white p-6 text-center shadow-sm">
                <span className="flex size-16 items-center justify-center rounded-2xl bg-[#e8f4e9] text-[#39764a]">
                  <FileText className="h-8 w-8" />
                </span>
                <h2 className="mt-4 text-lg font-extrabold">Material disponible</h2>
                <p className="mt-1 max-w-md text-sm text-[#78857a]">{materialFilename ?? content.material_type ?? "Recurso ICFES"}</p>
                {materialUrl ? (
                  <a
                    href={materialUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#218f4b] px-5 text-sm font-extrabold text-white shadow-[0_3px_0_#176f39] transition hover:-translate-y-0.5 hover:bg-[#197d40] active:translate-y-[1px]"
                  >
                    <Download className="h-4 w-4" /> Abrir material
                  </a>
                ) : (
                  <p className="mt-4 text-xs text-[#8a958b]">El enlace temporal del archivo no está disponible.</p>
                )}
              </div>
            )}

            <div className="mt-4">
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-[#e9f3ea] px-3 py-1 text-[10px] font-extrabold uppercase tracking-[.1em] text-[#47724e]">
                  {content.access_type === "premium" ? "Premium" : content.content_type === "course" ? "Curso gratuito" : "Material gratuito"}
                </span>
                <span className="rounded-full border border-[#dce5dc] bg-white px-3 py-1 text-[10px] font-bold text-[#68786c]">
                  {content.publication_status === "scheduled" ? "Programado" : content.visibility === "private" ? "Privado" : content.visibility === "unlisted" ? "No listado" : "Público"}
                </span>
              </div>
              <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">{content.title}</h1>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#e0e8e0] pb-4">
                <div>
                  <p className="text-sm font-extrabold">{content.creator_name || "Profesor PeakScore"}</p>
                  <p className="mt-1 text-xs text-[#7b877d]">{content.subject} · {content.course_name || content.material_type || "Preparación Saber 11"}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#edf5ed] px-3 py-1.5 text-[11px] font-bold text-[#456d4b]">
                  <ShieldCheck className="h-3.5 w-3.5" /> {content.publication_status === "scheduled" ? "Programado" : content.publication_status === "pending_review" ? "En revisión" : content.publication_status === "private" ? "Privado" : "Publicado en PeakScore"}
                </span>
              </div>
            </div>

            <section className="mt-6 rounded-2xl border border-[#e1e8e1] bg-white p-5 sm:p-6">
              <h2 className="text-lg font-black">Acerca de este contenido</h2>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[#67746a]">{content.description}</p>
              {content.material_topic && (
                <p className="mt-4 text-xs font-semibold text-[#58745d]">Tema ICFES: {content.material_topic}</p>
              )}
            </section>

            {content.content_type === "course" && content.publication_status === "published" && content.access_type === "free" && content.visibility !== "private" && (
              <CreatorContentComments contentId={content.id} />
            )}
          </section>

          <aside className="min-w-0 rounded-2xl border border-[#e1e8e1] bg-white p-5">
            {content.content_type === "course" ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-black">Contenido del curso</h2>
                  <span className="text-[10px] font-bold text-[#829084]">{playable.length} capítulos</span>
                </div>
                {playable.length > 0 ? (
                  <div className="mt-4 space-y-2">
                    {playable.map((chapter, index) => (
                      <button
                        key={chapter.id}
                        type="button"
                        onClick={() => setActiveChapterId(chapter.id)}
                        aria-pressed={activeChapterId === chapter.id}
                        className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-all ${activeChapterId === chapter.id ? "border-[#9bc9a4] bg-[#f0f8f0]" : "border-transparent bg-[#f6f8f6] hover:border-[#dce8dc] hover:bg-[#f0f5f0]"}`}
                      >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#39764a]">
                          {activeChapterId === chapter.id ? <Play className="h-4 w-4 fill-current" /> : <span className="text-xs font-extrabold">{index + 1}</span>}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-bold text-[#344337]">{chapter.title}</span>
                          <span className="mt-1 block text-[10px] text-[#849085]">Clase en video</span>
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 rounded-xl bg-[#f5f8f5] p-4 text-xs leading-5 text-[#7a867c]">Todavía no hay capítulos disponibles.</p>
                )}
              </>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-[#5d7562]" />
                  <h2 className="text-base font-black">Ficha del material</h2>
                </div>
                <p className="mt-4 rounded-xl bg-[#f5f8f5] p-4 text-sm font-semibold text-[#46564a]">{content.material_type}</p>
                <p className="mt-3 text-xs leading-5 text-[#7a867c]">{content.subject} · {content.material_topic}</p>
              </>
            )}

            <div className="mt-6 border-t border-[#e6ece6] pt-5">
              <h3 className="text-sm font-extrabold">Profesor</h3>
              <p className="mt-2 text-sm text-[#59675d]">{content.creator_name || "Profesor PeakScore"}</p>
              <p className="mt-1 text-xs leading-5 text-[#879187]">
                {content.publication_status === "private"
                  ? "Este contenido es privado y solo puede verlo su creador."
                  : content.publication_status === "scheduled"
                    ? "Este contenido todavía no se muestra a los estudiantes. Se publicará en la fecha programada."
                    : content.publication_status === "pending_review"
                      ? "Este contenido Premium está pendiente de aprobación comercial."
                      : content.visibility === "unlisted"
                        ? "Este contenido no aparece en el Explorador y se abre mediante su enlace directo."
                        : "Este contenido gratuito está disponible para la comunidad en el Explorador."}
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
