"use client";

import Link from "next/link";
import { Plus } from "lucide-react";

export default function CreatorStudioHome() {
  return (
    <main className="min-h-[calc(100dvh-76px)] bg-[#f7faf7] px-4 py-7 text-[#202a23] sm:px-7 sm:py-10">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Creator Studio</h1>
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
            { label: "Cursos publicados", value: "—" },
            { label: "Estudiantes", value: "—" },
            { label: "Visualizaciones", value: "—" },
            { label: "Ingresos", value: "—" },
          ].map((metric) => (
            <div key={metric.label} className="rounded-2xl border border-[#e0e8e0] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#6e7b70]">{metric.label}</span>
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
              </div>
            </div>
            <div className="mt-7 flex min-h-[250px] flex-col items-center justify-center px-5 py-8 text-center">
              <h3 className="text-lg font-extrabold">Todavía no tienes cursos</h3>
              <Link
                href="/profesor/crear"
                className="group relative mt-6 inline-flex min-h-12 items-center justify-center gap-2 overflow-hidden rounded-xl border border-[#1e8d49] bg-gradient-to-b from-[#2fb96b] to-[#198447] px-6 text-sm font-extrabold text-white shadow-[0_4px_0_#116b37,0_9px_22px_rgba(29,145,72,.20)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_6px_0_#116b37,0_14px_26px_rgba(29,145,72,.25)] active:translate-y-[2px] active:shadow-[0_1px_0_#116b37,0_3px_9px_rgba(29,145,72,.18)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#39a965]/25"
              >
                <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-[-20deg] bg-white/20 transition-transform duration-700 group-hover:translate-x-[420%]" />
                <Plus className="relative z-10 h-4 w-4 transition-transform duration-200 group-hover:rotate-90" />
                <span className="relative z-10">Preparar mi primer curso</span>
              </Link>
            </div>
          </section>

          <aside className="rounded-3xl border border-[#f0dcc3] bg-[#fff5e9] p-6 sm:p-7">
            <h2 className="mt-0 text-xl font-black text-[#302a25]">Enseña gratis. Crece. Monetiza.</h2>
            <p className="mt-2 text-sm leading-6 text-[#716357]">
              Cualquier creador puede preparar contenido gratuito. Para vender cursos o activar membresías, PeakScore habilitará una revisión comercial.
            </p>
            <div className="mt-5 space-y-3 border-t border-[#efddc8] pt-5 text-sm font-semibold text-[#51483e]">
              <div>Tu contenido debe ser propio o contar con permisos.</div>
              <div className="flex gap-2">Los precios se elegirán dentro de bandas autorizadas.</div>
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
