"use client";

import { useState } from "react";
import Link from "next/link";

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

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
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
      className="mt-10 overflow-hidden rounded-[26px] border border-[#292c33] bg-[#101114] p-5 text-white shadow-[0_14px_36px_rgba(15,23,42,.14)] sm:mt-12 sm:p-7 lg:p-8"
      aria-labelledby="learning-explorer-title"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[.17em] text-[#9ca3af]">
            Biblioteca de videos
          </p>
          <h2
            id="learning-explorer-title"
            className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl"
          >
            Explorador
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#a6a8af]">
            Encuentra contenido para estudiar y profundizar en cada materia.
          </p>
        </div>
        <span className="rounded-full border border-[#30333b] bg-[#181a1f] px-3 py-1.5 text-[10px] font-bold text-[#b9bdc7]">
          Por materias
        </span>
      </div>

      <div
        className="mt-6 flex gap-2 overflow-x-auto pb-2 [scrollbar-color:#3b465b_transparent] [scrollbar-width:thin]"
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
              className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6d87b4] focus-visible:ring-offset-2 focus-visible:ring-offset-[#101114] ${
                selected
                  ? "border-[#5b6473] bg-[#292d35] text-white"
                  : "border-[#2b2e35] bg-[#17191e] text-[#a8abb4] hover:border-[#48505d] hover:bg-[#20232a] hover:text-white"
              }`}
            >
              {subject}
            </button>
          );
        })}
      </div>

      <div
        className="mt-4 flex min-h-[190px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#343740] bg-[#15171b] px-5 py-8 text-center sm:min-h-[220px]"
        aria-live="polite"
      >
        <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#8f96a4]">
          {activeSubject === "Todos" ? "Catálogo en preparación" : activeSubject}
        </p>
        <h3 className="mt-3 text-lg font-extrabold tracking-tight text-[#f3f4f6] sm:text-xl">
          Los videos aparecerán aquí
        </h3>
        <p className="mt-2 max-w-lg text-sm leading-6 text-[#9da3ad]">
          {activeSubject === "Todos"
            ? "Este espacio reunirá clases y videos organizados por materia cuando el catálogo esté disponible."
            : `Aquí se mostrarán los videos de ${activeSubject} cuando haya contenido publicado.`}
        </p>
      </div>
    </section>
  );
}

