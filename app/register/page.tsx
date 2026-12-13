"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Heart, Presentation, Sparkles, X } from "lucide-react";

const PERSONAS = [
  {
    id: "student",
    title: "Un estudiante",
    description: "Prepárate para Saber 11",
    Icon: BookOpen,
    accent: "#ff8750",
  },
  {
    id: "parent",
    title: "Un padre",
    description: "Acompaña su aprendizaje",
    Icon: Heart,
    accent: "#ff684f",
  },
  {
    id: "professor",
    title: "Un profesor",
    description: "Comparte lo que sabes",
    Icon: Presentation,
    accent: "#34c99a",
  },
  {
    id: "other",
    title: "Algo más",
    description: "Quiero conocer PeakScore",
    Icon: Sparkles,
    accent: "#ffc14d",
  },
] as const;

export default function RegisterPage() {
  const router = useRouter();

  function choosePersona(persona: (typeof PERSONAS)[number]["id"]) {
    router.push("/register/method?persona=" + persona);
  }

  return (
    <main className="min-h-[100svh] overflow-x-hidden bg-[#0b0b0c] px-4 py-8 text-white sm:px-6 sm:py-10">
      <div className="mx-auto flex min-h-[calc(100svh-4rem)] w-full max-w-[626px] flex-col justify-center">
        <section className="relative isolate min-h-[270px] overflow-hidden rounded-[28px] bg-[#f0521c] px-6 pb-7 pt-5 shadow-[0_18px_50px_rgba(240,82,28,.14)] sm:min-h-[322px] sm:rounded-[30px] sm:px-9 sm:pb-8 sm:pt-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[.2]"
            style={{
              backgroundImage: "radial-gradient(rgba(255,255,255,.62) 1px, transparent 1px)",
              backgroundSize: "22px 22px",
            }}
          />

          <div className="relative z-20 flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push("/")}
              aria-label="Volver al inicio"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-white transition hover:bg-white/10"
            >
              <X size={21} strokeWidth={2.2} />
            </button>

            <div
              role="progressbar"
              aria-label="Progreso del registro"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={7}
              className="h-[9px] flex-1 overflow-hidden rounded-full bg-white/25"
            >
              <div className="h-full w-[7%] rounded-full bg-white" />
            </div>

            <span className="shrink-0 rounded-full bg-white/15 px-3 py-2 text-[11px] font-bold tracking-tight text-white">
              ES&nbsp; Español
            </span>
          </div>

          <div className="relative z-10 mt-6 max-w-[72%] sm:mt-7">
            <h1 className="text-[29px] font-extrabold leading-[1.08] tracking-[-.045em] sm:text-[35px]">
              ¿Qué te describe mejor?
            </h1>
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 right-2 z-10 grid h-[116px] w-[116px] place-items-center rounded-full bg-[#fff9ed] sm:bottom-5 sm:right-7 sm:h-[138px] sm:w-[138px]"
          >
            <Image
              src="/peaky/login/pose1_reposo.png"
              alt=""
              width={260}
              height={260}
              priority
              className="h-[112%] w-[112%] object-contain"
            />
          </div>
        </section>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:gap-3.5">
          {PERSONAS.map(({ id, title, description, Icon, accent }) => (
            <button
              key={id}
              type="button"
              onClick={() => choosePersona(id)}
              className="group flex min-h-[136px] flex-col items-center justify-center rounded-[18px] border border-white/[0.12] bg-[#1b1b1d] px-3 py-4 text-center shadow-[0_3px_0_rgba(255,255,255,.035)] transition hover:-translate-y-0.5 hover:border-white/25 hover:bg-[#222225] active:translate-y-0 active:scale-[.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0521c] sm:min-h-[152px] sm:rounded-[19px]"
            >
              <span
                className="mb-3 grid h-9 w-9 place-items-center transition-transform duration-200 group-hover:scale-110"
                style={{ color: accent }}
              >
                <Icon size={31} strokeWidth={2.5} />
              </span>
              <span className="text-[14px] font-extrabold text-white sm:text-[15px]">
                {title}
              </span>
              <span className="mt-1 text-[11px] leading-5 text-zinc-400 sm:text-[12px]">
                {description}
              </span>
            </button>
          ))}
        </div>

        <p className="mt-6 text-center text-[12px] text-zinc-400 sm:mt-7">
          ¿Ya tienes una cuenta?{" "}
          <Link
            href="/login"
            className="font-bold text-[#ff6a35] transition hover:text-[#ff875c]"
          >
            Inicia sesión
          </Link>
        </p>
      </div>
    </main>
  );
}
