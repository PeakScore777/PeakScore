"use client";

import { useState } from "react";
import Link from "next/link";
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

function LearningExplorerSection() {
  const [activeSubject, setActiveSubject] = useState<(typeof EXPLORER_SUBJECTS)[number]>("Todos");

  return (
    <section
      className="mt-10 sm:mt-12"
      aria-labelledby="learning-explorer-title"
    >
      <h2
        id="learning-explorer-title"
        className="text-2xl font-black tracking-tight text-[#263329] sm:text-3xl"
      >
        Explorador
      </h2>

      <div
        className="mt-5 flex gap-2 overflow-x-auto pb-2 [scrollbar-color:#263d68_transparent] [scrollbar-width:thin]"
        aria-label="Filtrar videos por materia"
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
    </section>
  );
}

