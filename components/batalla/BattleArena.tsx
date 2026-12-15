"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Swords, X } from "lucide-react";

type BossDifficulty = "DIFÍCIL" | "EXPERTO";
type Boss = {
  id: string;
  name: string;
  title: string;
  image: string;
  difficulty: BossDifficulty;
  description: string;
};
type PresentationPhase = "selection" | "reveal" | "versus";

const BOSSES: Boss[] = [
  { id: "minotauro", name: "MINOTAURO", title: "EL SEÑOR DEL LABERINTO", image: "/images/battle/bosses/minotauro.webp", difficulty: "DIFÍCIL", description: "Adéntrate en un laberinto sin salida y demuestra que puedes encontrar la respuesta incluso cuando todos los caminos parecen iguales." },
  { id: "ciclope", name: "CÍCLOPE", title: "EL OJO DE LA MONTAÑA", image: "/images/battle/bosses/ciclope.webp", difficulty: "DIFÍCIL", description: "Su único ojo no deja escapar ningún detalle. Analiza cada pista y supera sus desafíos de precisión y razonamiento." },
  { id: "necrofago", name: "NECRÓFAGO", title: "EL DEVORADOR DE ALMAS", image: "/images/battle/bosses/necrofago.webp", difficulty: "DIFÍCIL", description: "Enfrenta preguntas que pondrán a prueba tu memoria y tu capacidad para conectar ideas bajo presión." },
  { id: "licantro", name: "LICÁNTROPO", title: "AULLIDO DEL ETERNO", image: "/images/battle/bosses/licantro.webp", difficulty: "DIFÍCIL", description: "La noche es su territorio. Mantén la concentración, identifica patrones y resuelve cada reto antes de que te alcance." },
  { id: "dracula", name: "DRÁCULA", title: "EL SEÑOR DE LA NOCHE", image: "/images/battle/bosses/dracula.webp", difficulty: "DIFÍCIL", description: "Su elegancia es una trampa: solo una mente estratégica podrá atravesar sus preguntas y resistir la oscuridad." },
  { id: "terrakor", name: "TERRAKOR", title: "EL TITÁN DE LA TIERRA", image: "/images/battle/bosses/terrakor.webp", difficulty: "DIFÍCIL", description: "Una fortaleza de roca pondrá a prueba tus fundamentos. Construye tu respuesta paso a paso y no cedas terreno." },
  { id: "zeus", name: "ZEUS", title: "EL SEÑOR DEL TRUENO", image: "/images/battle/bosses/zeus.webp", difficulty: "EXPERTO", description: "El poder del Olimpo exige dominio absoluto. Resuelve problemas complejos y demuestra precisión en cada decisión." },
  { id: "susanoo", name: "SUSANOO", title: "EL GUARDIÁN DE LA TORMENTA", image: "/images/battle/bosses/susanoo.webp", difficulty: "EXPERTO", description: "Atraviesa una tormenta de desafíos avanzados donde cada decisión cuenta y no hay espacio para la duda." },
  { id: "medusa", name: "MEDUSA", title: "LA MIRADA PETRIFICANTE", image: "/images/battle/bosses/medusa.webp", difficulty: "EXPERTO", description: "No te quedes paralizado ante sus enigmas. Observa con cuidado, interpreta la información y encuentra la solución." },
  { id: "anubis", name: "ANUBIS", title: "EL JUEZ DEL INFRAMUNDO", image: "/images/battle/bosses/anubis.webp", difficulty: "EXPERTO", description: "Cada respuesta será pesada en su balanza. Demuestra un razonamiento sólido y supera su juicio final." },
  { id: "leviatan", name: "LEVIATÁN", title: "EL ABISMO VIVIENTE", image: "/images/battle/bosses/leviatan.webp", difficulty: "EXPERTO", description: "Desciende a un océano de preguntas exigentes y conserva la calma para encontrar la respuesta correcta." },
  { id: "atlas", name: "ATLAS", title: "EL GOLEM COLOSAL", image: "/images/battle/bosses/atlas.webp", difficulty: "EXPERTO", description: "Este golem colosal sostiene el peso del mundo. Enfrenta sus pruebas más exigentes combinando conocimientos, estrategia y precisión." },
  { id: "xen-arion", name: "XENARION", title: "EL VISITANTE ESTELAR", image: "/images/battle/bosses/xenarion.webp", difficulty: "EXPERTO", description: "Un desafío fuera de este mundo: conecta conceptos, piensa de forma crítica y demuestra hasta dónde llega tu conocimiento." },
];

export default function BattleArena() {
  const [activeIndex, setActiveIndex] = useState(3);
  const [phase, setPhase] = useState<PresentationPhase>("selection");
  const selectedBoss = BOSSES[activeIndex];
  const selectedThumbRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    selectedThumbRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  }, [activeIndex]);

  useEffect(() => {
    if (phase !== "reveal") return;
    const timer = window.setTimeout(() => setPhase("versus"), 1900);
    return () => window.clearTimeout(timer);
  }, [phase]);

  const moveSelection = (direction: number) => {
    setActiveIndex((current) => (current + direction + BOSSES.length) % BOSSES.length);
  };

  const returnToSelection = () => setPhase("selection");

  return (
    <main className="relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-[#080a12] px-3 pb-5 pt-5 text-white sm:px-6 sm:pt-7 lg:px-10">
      {/* El arte del fondo se incorporará en la siguiente pasada; por ahora queda la estructura de selección. */}
      <header className="relative z-10 flex shrink-0 items-center">
        <div className="relative flex min-h-14 items-center gap-3 border-y-2 border-r-4 border-red-600 bg-gradient-to-r from-[#26090e] via-[#4a0b13] to-[#19080c] px-5 py-2 pr-12 shadow-[0_0_24px_rgba(180,20,35,0.22)] sm:min-h-[68px] sm:px-8 sm:pr-16"
          style={{ clipPath: "polygon(0 0, 100% 0, 91% 100%, 0 100%)" }}>
          <Swords className="shrink-0 text-red-100" size={27} />
          <h1 className="font-black tracking-[0.08em] text-white [font-family:var(--font-press-start)] text-[10px] leading-5 sm:text-sm lg:text-base">
            SELECCIÓN DE GUARDIÁN
          </h1>
        </div>
      </header>

      <section className="relative mx-auto grid w-full max-w-[1600px] flex-1 items-center gap-2 py-3 sm:py-4 lg:grid-cols-[1.35fr_0.9fr] lg:gap-8 lg:py-0">
        <div className="relative flex h-[38vh] min-h-[270px] items-center justify-center sm:h-[46vh] lg:h-[55vh] lg:min-h-[460px]">
          <div key={selectedBoss.id} className="boss-character-stage relative h-full w-full max-w-[900px]">
            <Image
              src={selectedBoss.image}
              alt={selectedBoss.name + " — " + selectedBoss.title}
              fill
              priority
              sizes="(max-width: 1023px) 96vw, 64vw"
              className="object-cover object-[center_50%] drop-shadow-[0_0_34px_rgba(120,145,255,0.22)]"
            />
          </div>
          <div className="pointer-events-none absolute bottom-0 left-1/2 h-10 w-3/4 -translate-x-1/2 rounded-[50%] bg-black/60 blur-2xl" />
        </div>

        <div key={selectedBoss.id + "-name"} className="relative z-10 flex flex-col items-center justify-center px-2 text-center lg:items-start lg:text-left">
          <p className="text-[9px] font-bold tracking-[0.38em] text-red-300/80 sm:text-[11px]">
            GUARDIÁN SELECCIONADO
          </p>
          <div className="relative mt-3">
            <span aria-hidden="true" className="pointer-events-none absolute -inset-x-5 top-1/2 -z-10 -translate-y-1/2 rotate-[-7deg] text-5xl font-black italic tracking-[-0.12em] text-red-700/35 sm:text-7xl lg:text-8xl">///</span>
            <h2
              className="boss-name-reveal text-4xl font-black italic uppercase leading-[0.95] tracking-[-0.04em] text-[#fff0df] drop-shadow-[0_4px_2px_rgba(0,0,0,0.95)] sm:text-6xl lg:text-7xl xl:text-8xl"
              style={{ fontFamily: "var(--font-name-epic-rpg), Georgia, serif", textShadow: "0 0 22px rgba(225,55,46,.55), 0 4px 0 #6b1119" }}
            >
              {selectedBoss.name}
            </h2>
          </div>
          <p className="mt-3 text-[10px] font-bold tracking-[0.2em] text-red-200 sm:text-sm lg:text-base">
            {selectedBoss.title}
          </p>
          <div className="mt-4 h-[2px] w-20 bg-gradient-to-r from-transparent via-red-500 to-transparent lg:w-28" />
          <button
            type="button"
            onClick={() => setPhase("reveal")}
            className="mt-5 border border-red-500/80 bg-gradient-to-b from-[#8e1721] to-[#3c0a12] px-6 py-3 text-[10px] font-black tracking-[0.16em] text-white shadow-[0_0_24px_rgba(220,30,45,0.28)] transition duration-200 hover:scale-[1.03] hover:from-[#b51d2b] hover:to-[#5a0c17] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 sm:px-8 sm:py-3.5 sm:text-xs"
          >
            CONFIRMAR GUARDIÁN
          </button>
        </div>
      </section>

      <section aria-label="Elige uno de los trece guardianes" className="relative z-20 mx-auto w-full max-w-[1600px] shrink-0">
        <button
          type="button"
          aria-label="Guardián anterior"
          onClick={() => moveSelection(-1)}
          className="absolute bottom-10 left-0 top-10 z-30 flex w-9 -translate-x-0 items-center justify-center text-red-500 drop-shadow-[0_0_12px_rgba(255,0,30,0.8)] transition hover:scale-110 hover:text-red-300 sm:w-12"
        >
          <ChevronLeft size={38} strokeWidth={3} />
        </button>

        <div className="boss-roster-scroll flex items-end gap-2 overflow-x-auto px-9 pb-2 pt-4 sm:gap-3 sm:px-14 lg:gap-4">
          {BOSSES.map((boss, index) => {
            const isActive = index === activeIndex;
            return (
              <button
                key={boss.id}
                ref={isActive ? selectedThumbRef : null}
                type="button"
                aria-label={"Seleccionar " + boss.name}
                aria-pressed={isActive}
                onClick={() => setActiveIndex(index)}
                className={"group relative mb-1 shrink-0 overflow-hidden border transition-all duration-300 snap-center " +
                  (isActive
                    ? "h-[154px] w-[104px] -translate-y-2 scale-[1.04] border-red-400 shadow-[0_0_0_2px_rgba(239,68,68,.75),0_0_28px_rgba(239,30,50,.45)] sm:h-[214px] sm:w-[146px] lg:h-[228px] lg:w-[156px]"
                    : "h-[132px] w-[88px] border-white/25 opacity-65 grayscale hover:opacity-95 hover:grayscale-0 sm:h-[180px] sm:w-[122px] lg:h-[196px] lg:w-[134px]")}
              >
                <Image
                  src={boss.image}
                  alt=""
                  fill
                  sizes="(max-width: 639px) 104px, 156px"
                  className={"object-cover transition-all duration-300 " + (isActive ? "scale-[1.02]" : "group-hover:scale-105")}
                />
                {!isActive && <span className="pointer-events-none absolute inset-0 bg-black/20 transition-colors group-hover:bg-transparent" />}
                {isActive && <span aria-hidden="true" className="pointer-events-none absolute inset-0 border-2 border-red-400/80" />}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-label="Siguiente guardián"
          onClick={() => moveSelection(1)}
          className="absolute bottom-10 right-0 top-10 z-30 flex w-9 items-center justify-center text-red-500 drop-shadow-[0_0_12px_rgba(255,0,30,0.8)] transition hover:scale-110 hover:text-red-300 sm:w-12"
        >
          <ChevronRight size={38} strokeWidth={3} />
        </button>
      </section>

      {phase !== "selection" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={"Presentación de " + selectedBoss.name}
          className="fixed inset-0 z-[100] flex min-h-[100svh] items-center justify-center overflow-y-auto bg-[#05060b] px-4 py-8 text-white"
        >
          <button
            type="button"
            onClick={returnToSelection}
            aria-label="Volver a selección"
            className="absolute right-5 top-5 z-30 flex h-11 w-11 items-center justify-center border border-white/20 bg-black/50 text-white transition hover:border-red-400 hover:text-red-300"
          >
            <X size={20} />
          </button>

          <div className="relative z-10 mx-auto grid w-full max-w-6xl items-center gap-6 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="order-2 flex flex-col items-center text-center lg:order-1 lg:items-start lg:text-left">
              {phase === "reveal" ? (
                <>
                  <p className="text-xs font-bold tracking-[0.34em] text-amber-200/80">GUARDIÁN SELECCIONADO</p>
                  <h2 className="boss-name-reveal mt-4 text-4xl font-black uppercase leading-[0.95] tracking-tight text-white drop-shadow-[0_5px_25px_rgba(220,40,35,0.7)] sm:text-6xl lg:text-7xl" style={{ fontFamily: "var(--font-name-epic-rpg), Georgia, serif" }}>
                    {selectedBoss.name}
                  </h2>
                  <p className="mt-4 text-sm font-bold tracking-[0.2em] text-red-200 sm:text-base">{selectedBoss.title}</p>
                  <p className="mt-6 text-[11px] font-semibold tracking-[0.3em] text-white/50">PREPÁRATE PARA EL COMBATE</p>
                </>
              ) : (
                <>
                  <p className="text-xs font-bold tracking-[0.34em] text-amber-200/80">ENFRENTAMIENTO CONFIRMADO</p>
                  <div className="mt-6 flex w-full items-center justify-center gap-3 sm:gap-6">
                    <div className="min-w-0 flex-1 border-y border-white/15 py-4 text-center">
                      <p className="text-[10px] font-bold tracking-[0.25em] text-white/50">DESAFIANTE</p>
                      <p className="mt-2 text-xl font-black tracking-wider text-white sm:text-3xl">TÚ</p>
                    </div>
                    <span className="text-4xl font-black italic text-red-500 drop-shadow-[0_0_18px_rgba(239,68,68,0.8)] sm:text-6xl">VS</span>
                    <div className="min-w-0 flex-1 border-y border-red-500/40 py-4 text-center">
                      <p className="text-[10px] font-bold tracking-[0.25em] text-red-200/70">GUARDIÁN</p>
                      <p className="mt-2 break-words text-lg font-black tracking-wider text-white sm:text-2xl">{selectedBoss.name}</p>
                    </div>
                  </div>
                  <p className="mt-6 max-w-xl text-sm text-white/65">{selectedBoss.description}</p>
                  <p className="mt-5 text-[10px] font-bold tracking-[0.28em] text-amber-200">DIFICULTAD · {selectedBoss.difficulty}</p>
                  <button
                    type="button"
                    onClick={returnToSelection}
                    className="mt-8 border border-red-400/80 bg-red-700/20 px-7 py-3 text-xs font-black tracking-[0.2em] text-white shadow-[0_0_28px_rgba(185,28,28,0.22)] transition hover:bg-red-600/40"
                  >
                    VOLVER A LA SELECCIÓN
                  </button>
                </>
              )}
            </div>

            <div className="order-1 flex min-h-[42vh] items-center justify-center lg:order-2 lg:min-h-[72vh]">
              <div key={selectedBoss.id + phase} className="boss-reveal-stage relative h-[44vh] w-full max-w-[520px] sm:h-[58vh] lg:h-[76vh]">
                <Image src={selectedBoss.image} alt={selectedBoss.name} fill priority sizes="(max-width: 1023px) 90vw, 48vw" className="object-contain drop-shadow-[0_0_45px_rgba(220,38,38,0.35)]" />
              </div>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .boss-roster-scroll { scrollbar-width: none; scroll-snap-type: x mandatory; }
        .boss-roster-scroll::-webkit-scrollbar { display: none; }
        .boss-name-reveal { animation: bossNameReveal 650ms cubic-bezier(.16,1,.3,1) both; }
        .boss-character-stage { animation: characterArrive 650ms cubic-bezier(.16,1,.3,1) both; }
        .boss-reveal-stage { animation: characterArrive 850ms cubic-bezier(.16,1,.3,1) both; }
        @keyframes bossNameReveal {
          0% { opacity: 0; transform: translateX(28px) skewX(-8deg); filter: blur(8px); }
          100% { opacity: 1; transform: translateX(0) skewX(0); filter: blur(0); }
        }
        @keyframes characterArrive {
          0% { opacity: 0; transform: translateY(30px) scale(.94); filter: blur(7px); }
          100% { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
        }
      `}</style>
    </main>
  );
}
