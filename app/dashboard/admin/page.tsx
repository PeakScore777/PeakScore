import {
  ArrowLeft,
  Brain,
  FileUp,
  Database,
  Zap,
  ShieldCheck,
  Building2,
  ClipboardList,
  Gamepad2,
  Bot,
  GraduationCap,
} from "lucide-react";

import Link from "next/link";

import { requireAdmin } from "@/lib/auth/admin";

export default async function AdminPage() {
  await requireAdmin();

  return (
    <main className="min-h-screen bg-slate-100 px-6 py-10">
      <div className="mx-auto max-w-6xl">

        {/* HEADER */}
        <div className="mb-8">
          <Link
            href="/dashboard"
            className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-slate-900"
          >
            <ArrowLeft size={17} />
            Volver al dashboard
          </Link>

          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-100 text-blue-600">
              <ShieldCheck size={25} />
            </div>

            <div>
              <h1 className="text-3xl font-bold text-slate-900">
                Panel de administración
              </h1>

              <p className="mt-1 text-slate-500">
                Administra el contenido y las herramientas
                internas de PeakScore.
              </p>
            </div>
          </div>
        </div>

        {/* HERRAMIENTAS */}
        <section>
          <div className="mb-4">
            <h2 className="text-xl font-bold text-slate-900">
              Herramientas
            </h2>

            <p className="text-sm text-slate-500">
              Herramientas disponibles únicamente para
              administradores.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">

            <Link
              href="/dashboard/admin/orby"
              className="group rounded-2xl border border-orange-300/30 bg-slate-950 p-6 text-left shadow-sm transition hover:-translate-y-1 hover:border-orange-300/60 hover:shadow-[0_18px_45px_rgba(249,115,22,.12)]"
            >
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl border border-orange-300/20 bg-orange-300/10 text-orange-300">
                <Bot size={24} />
              </div>
              <h3 className="text-lg font-bold text-white">Orby ICFES Lab</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                Conversa en privado con Orby, carga material de Saber 11 y controla qué conocimiento se publica para los estudiantes.
              </p>
              <div className="mt-5 text-sm font-semibold text-orange-300">Abrir laboratorio →</div>
            </Link>

            {/* GENERADOR IA */}
            <Link
              href="/dashboard/question-bank/generate"
              className="group rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md"
            >
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-purple-100 text-purple-600">
                <Brain size={24} />
              </div>

              <h3 className="text-lg font-bold text-slate-900">
                Generar preguntas con IA
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Genera nuevas preguntas para agregarlas
                al banco de PeakScore.
              </p>

              <div className="mt-5 text-sm font-semibold text-purple-600">
                Abrir herramienta →
              </div>
            </Link>

            {/* GENERACIÓN MASIVA */}
            <Link
              href="/dashboard/question-bank/batch"
              className="group rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md"
            >
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
                <Zap size={24} />
              </div>

              <h3 className="text-lg font-bold text-slate-900">
                Generación masiva
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Genera grandes cantidades de preguntas
                con IA para hacer crecer el banco.
              </p>

              <div className="mt-5 text-sm font-semibold text-amber-600">
                Abrir herramienta →
              </div>
            </Link>

            {/* SOLICITUDES INSTITUCIONALES */}
            <Link
              href="/dashboard/admin/institutions"
              className="group rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md"
            >
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
                <Building2 size={24} />
              </div>

              <h3 className="text-lg font-bold text-slate-900">
                Solicitudes institucionales
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Revisa y gestiona las solicitudes de
                colegios que desean incorporar PeakScore.
              </p>

              <div className="mt-5 text-sm font-semibold text-emerald-600">
                Ver solicitudes →
              </div>
            </Link>

            {/* AUDITORÍA DE DERECHOS DE VIDEO */}
            <Link
              href="/dashboard/admin/creator-video-audit"
              className="group rounded-2xl border border-cyan-300/20 bg-slate-950 p-6 text-left shadow-sm transition hover:-translate-y-1 hover:border-cyan-300/40 hover:shadow-[0_18px_45px_rgba(34,211,238,.10)]"
            >
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-200">
                <ShieldCheck size={24} />
              </div>
              <h3 className="text-lg font-bold text-white">Auditoría de videos</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                Revisa manualmente la música, el audio, las imágenes y los fragmentos de Chispas y cursos gratuitos o Premium ya publicados.
              </p>
              <div className="mt-5 text-sm font-semibold text-cyan-200">Abrir auditoría →</div>
            </Link>

            {/* PROFESORES PEAKSCORE */}
            <Link
              href="/dashboard/admin/community-professors"
              className="group rounded-2xl border border-emerald-300/20 bg-slate-950 p-6 text-left shadow-sm transition hover:-translate-y-1 hover:border-emerald-300/40 hover:shadow-[0_18px_45px_rgba(127,224,92,.10)]"
            >
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-300/20 bg-emerald-300/10 text-emerald-300">
                <GraduationCap size={24} />
              </div>
              <h3 className="text-lg font-bold text-white">Profesores PeakScore</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                Verifica a los creadores que podrán publicar videos, cursos y materiales educativos en la comunidad.
              </p>
              <div className="mt-5 text-sm font-semibold text-emerald-300">Revisar solicitudes →</div>
            </Link>

            {/* EDITOR DE PREGUNTAS DE LECCIÓN */}
            <Link
              href="/dashboard/admin/lesson-questions"
              className="group rounded-2xl border border-emerald-200/30 bg-slate-950 p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md"
            >
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-300/15 text-emerald-300">
                <ClipboardList size={24} />
              </div>
              <h3 className="text-lg font-bold text-white">Editor de preguntas de misión</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">Edita las tres preguntas, crea tablas estructuradas y revisa la vista previa antes de publicar.</p>
              <div className="mt-5 text-sm font-semibold text-emerald-300">Abrir editor →</div>
            </Link>

                        {/* JUEGOS */}
            <Link
              href="/dashboard/admin/games"
              className="group rounded-2xl border border-violet-200 bg-slate-950 p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md"
            >
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-violet-300/15 text-violet-300">
                <Gamepad2 size={24} />
              </div>
              <h3 className="text-lg font-bold text-white">Juegos</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                Administra los juegos y genera preguntas con IA siguiendo las reglas de cada juego.
              </p>
              <div className="mt-5 text-sm font-semibold text-violet-300">
                Abrir juegos →
              </div>
            </Link>

            {/* BANCO */}
            <Link
              href="/dashboard/question-bank"
              className="group rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md"
            >
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
                <Database size={24} />
              </div>

              <h3 className="text-lg font-bold text-slate-900">
                Administrar banco
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Consulta, revisa y administra las
                preguntas almacenadas en PeakScore.
              </p>

              <div className="mt-5 text-sm font-semibold text-blue-600">
                Abrir banco →
              </div>
            </Link>

          </div>
        </section>
      </div>
    </main>
  );
}