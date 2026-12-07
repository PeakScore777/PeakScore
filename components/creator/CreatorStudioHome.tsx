"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CircleDollarSign,
  GraduationCap,
  Plus,
  ShieldCheck,
  Video,
  Users,
} from "lucide-react";

export default function CreatorStudioHome() {
  return (
    <main className="min-h-[calc(100dvh-76px)] bg-[#f7faf7] px-4 py-7 text-[#202a23] sm:px-7 sm:py-10">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[.16em] text-[#63806a]">PeakScore · Creadores</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Creator Studio</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#637166]">
              Organiza tus cursos, publica clases gratuitas y prepara tu contenido premium.
            </p>
          </div>
          <Link
            href="/profesor/crear"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#218f4b] px-5 text-sm font-extrabold text-white shadow-[0_3px_0_#176f39] transition hover:bg-[#197d40]"
          >
            <Plus className="h-4 w-4" />
            Crear curso
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Cursos publicados", value: "—", icon: BookOpen },
            { label: "Estudiantes", value: "—", icon: Users },
            { label: "Visualizaciones", value: "—", icon: Video },
            { label: "Ingresos", value: "—", icon: CircleDollarSign },
          ].map((metric) => (
            <div key={metric.label} className="rounded-2xl border border-[#e0e8e0] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#6e7b70]">{metric.label}</span>
                <metric.icon className="h-5 w-5 text-[#4b8058]" />
              </div>
              <p className="mt-4 text-3xl font-black text-[#29382d]">{metric.value}</p>
              <p className="mt-1 text-[11px] text-[#8a968c]">Se mostrará cuando conectemos tus publicaciones</p>
            </div>
          ))}
        </div>

        <div className="mt-7 grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(280px,.85fr)]">
          <section className="rounded-3xl border border-[#dfe8df] bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-black">Mis cursos</h2>
                <p className="mt-1 text-sm text-[#748076]">Aquí aparecerán tus cursos y sus capítulos.</p>
              </div>
              <span className="rounded-full bg-[#edf6ed] px-3 py-1 text-[11px] font-bold text-[#397048]">Biblioteca del creador</span>
            </div>
            <div className="mt-7 flex min-h-[250px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#d9e2d9] bg-[#fbfdfb] px-5 py-8 text-center">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-[#e7f5e8] text-[#33804a]">
                <BookOpen className="h-7 w-7" />
              </span>
              <h3 className="mt-4 text-lg font-extrabold">Todavía no tienes cursos</h3>
              <p className="mt-2 max-w-md text-sm leading-6 text-[#78837a]">
                Crea tu primer curso, organiza sus capítulos y decide si el contenido será gratuito o premium.
              </p>
              <Link href="/profesor/crear" className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#cbdccb] bg-white px-4 text-sm font-bold text-[#326b40] transition hover:bg-[#f0f7f0]">
                Preparar mi primer curso <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>

          <aside className="rounded-3xl border border-[#f0dcc3] bg-[#fff5e9] p-6 sm:p-7">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-[#ffe5c3] text-[#986024]">
              <GraduationCap className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-xl font-black text-[#302a25]">Enseña gratis. Crece. Monetiza.</h2>
            <p className="mt-2 text-sm leading-6 text-[#716357]">
              Cualquier creador puede preparar contenido gratuito. Para vender cursos o activar membresías, PeakScore habilitará una revisión comercial.
            </p>
            <div className="mt-5 space-y-3 border-t border-[#efddc8] pt-5 text-sm font-semibold text-[#51483e]">
              <div className="flex gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-[#a56b2e]" />Tu contenido debe ser propio o contar con permisos.</div>
              <div className="flex gap-2"><CircleDollarSign className="h-4 w-4 shrink-0 text-[#a56b2e]" />Los precios se elegirán dentro de bandas autorizadas.</div>
            </div>
            <p className="mt-5 text-[11px] leading-5 text-[#887867]">
              La autorización comercial y los cobros todavía no están conectados.
            </p>
          </aside>
        </div>
      </div>
    </main>
  );
}
