"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Clock3,
  MessageSquare,
  MoreHorizontal,
  Play,
  Share2,
  ShieldCheck,
  Star,
  ThumbsUp,
  Volume2,
} from "lucide-react";

export default function ExplorerVideoPreview() {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState("");

  return (
    <main className="min-h-[calc(100dvh-76px)] bg-[#f7faf7] px-3 py-5 text-[#202a23] sm:px-6 sm:py-7">
      <div className="mx-auto max-w-[1500px]">
        <Link href="/aprender" className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-[#637267] hover:text-[#244e30]">
          <ArrowLeft className="h-4 w-4" /> Volver al Explorador
        </Link>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
          <section className="min-w-0">
            <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-2xl bg-[#10151c] text-white shadow-lg">
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(65,105,130,.25),_transparent_62%)]" />
              <div className="relative flex flex-col items-center px-5 text-center">
                <span className="flex size-16 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/20"><Play className="ml-1 h-7 w-7 fill-white" /></span>
                <p className="mt-4 text-sm font-bold">Vista previa del reproductor</p>
                <p className="mt-1 max-w-sm text-xs leading-5 text-white/55">El video del profesor aparecerá aquí cuando se publique el curso.</p>
              </div>
              <div className="absolute inset-x-4 bottom-4">
                <div className="h-1 rounded-full bg-white/25"><div className="h-1 w-0 rounded-full bg-red-500" /></div>
                <div className="mt-3 flex items-center justify-between text-[11px] text-white/75">
                  <div className="flex items-center gap-4"><Play className="h-4 w-4" /><Volume2 className="h-4 w-4" /><span>--:-- / --:--</span></div>
                  <div className="flex items-center gap-4"><span>CC</span><MoreHorizontal className="h-4 w-4" /></div>
                </div>
              </div>
            </div>

            <div className="mt-4">
              <span className="rounded-full bg-[#e9f3ea] px-3 py-1 text-[10px] font-extrabold uppercase tracking-[.1em] text-[#47724e]">Vista previa</span>
              <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">Título de la clase</h1>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#e0e8e0] pb-4">
                <div className="flex items-center gap-3">
                  <span className="flex size-11 items-center justify-center rounded-full bg-[#e2eee3] text-[#39734a]"><ShieldCheck className="h-5 w-5" /></span>
                  <div>
                    <p className="text-sm font-extrabold">Perfil del profesor</p>
                    <p className="text-xs text-[#7b877d]">Materia y cursos del creador</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="inline-flex h-9 items-center gap-2 rounded-full bg-[#edf2ed] px-4 text-xs font-bold text-[#46564a]"><ThumbsUp className="h-4 w-4" /> Recomendar</button>
                  <button type="button" className="inline-flex h-9 items-center gap-2 rounded-full bg-[#edf2ed] px-4 text-xs font-bold text-[#46564a]"><Bookmark className="h-4 w-4" /> Guardar</button>
                  <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#edf2ed] text-[#46564a]" aria-label="Compartir"><Share2 className="h-4 w-4" /></button>
                </div>
              </div>
            </div>

            <section className="mt-6 rounded-2xl border border-[#e1e8e1] bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black">Califica al profesor</h2>
                  <p className="mt-1 text-xs text-[#79857b]">Tu opinión ayuda a mejorar sus próximas clases.</p>
                </div>
                <div className="flex items-center gap-1" onMouseLeave={() => setHoverRating(0)}>
                  {[1,2,3,4,5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setRating(value)}
                      onMouseEnter={() => setHoverRating(value)}
                      aria-label={`Calificar con ${value} estrellas`}
                      aria-pressed={rating === value}
                      className="rounded-md p-1 text-[#d49a32] transition hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d49a32]"
                    >
                      <Star className={`h-6 w-6 ${value <= (hoverRating || rating) ? "fill-current" : ""}`} />
                    </button>
                  ))}
                </div>
              </div>
              <label htmlFor="teacher-review-comment" className="mt-5 block text-xs font-bold text-[#58655a]">Comentario</label>
              <textarea
                id="teacher-review-comment"
                value={comment}
                onChange={(event) => setComment(event.target.value.slice(0, 1000))}
                maxLength={1000}
                rows={3}
                placeholder="¿Qué explicó bien y qué podría mejorar?"
                className="mt-2 w-full resize-y rounded-xl border border-[#d9e3d9] bg-[#fbfdfb] px-4 py-3 text-sm outline-none focus:border-[#76a581]"
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] text-[#879187]">Máximo 1.000 caracteres · Una reseña por estudiante y curso</p>
                <button type="button" disabled className="min-h-10 rounded-lg bg-[#218f4b] px-4 text-xs font-extrabold text-white opacity-50 disabled:cursor-not-allowed">Enviar reseña (próximamente)</button>
              </div>
              <p className="mt-3 text-[11px] leading-5 text-[#8b938b]">Vista previa: las estrellas y comentarios se guardarán cuando conectemos el sistema de reseñas y la verificación de compras o visualizaciones. Así evitaremos reseñas falsas.</p>
            </section>

            <section className="mt-6 rounded-2xl border border-[#e1e8e1] bg-white p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-[#5d7562]" />
                <h2 className="text-lg font-black">Comentarios</h2>
              </div>
              <p className="mt-3 text-sm text-[#79857b]">Todavía no hay comentarios publicados en esta vista previa.</p>
            </section>
          </section>

          <aside className="min-w-0 rounded-2xl border border-[#e1e8e1] bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-black">Contenido del curso</h2>
              <span className="text-[10px] font-bold text-[#829084]">Capítulos</span>
            </div>
            <div className="mt-4 rounded-xl bg-[#f5f8f5] p-4">
              <p className="text-sm font-bold">Los capítulos aparecerán aquí</p>
              <p className="mt-1 text-xs leading-5 text-[#7a867c]">El estudiante podrá seleccionar una clase y continuar donde la dejó.</p>
            </div>
            <div className="mt-6 border-t border-[#e6ece6] pt-5">
              <h3 className="text-sm font-extrabold">Sobre esta clase</h3>
              <div className="mt-3 space-y-3 text-xs text-[#6f7c71]">
                <p className="flex items-center gap-2"><BookOpenIcon /> Materia y tema del curso</p>
                <p className="flex items-center gap-2"><Clock3 className="h-4 w-4" /> Duración del video</p>
                <p className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4" /> Acceso gratuito o premium</p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}

function BookOpenIcon() {
  return <span className="inline-block h-4 w-4 rounded border border-[#8c9c8e]" aria-hidden="true" />;
}
