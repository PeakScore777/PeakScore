import Image from "next/image";
import { Swords } from "lucide-react";

type BossDifficulty = "DIFÍCIL" | "EXPERTO";

type Boss = {
  id: string;
  name: string;
  title: string;
  image: string;
  difficulty: BossDifficulty;
};

const BOSSES: Boss[] = [
  { id: "minotauro", name: "MINOTAURO", title: "EL SEÑOR DEL LABERINTO", image: "/images/battle/bosses/minotauro.webp", difficulty: "DIFÍCIL" },
  { id: "ciclope", name: "CÍCLOPE", title: "EL OJO DE LA MONTAÑA", image: "/images/battle/bosses/ciclope.webp", difficulty: "DIFÍCIL" },
  { id: "necrofago", name: "NECRÓFAGO", title: "EL DEVORADOR DE ALMAS", image: "/images/battle/bosses/necrofago.webp", difficulty: "DIFÍCIL" },
  { id: "licantro", name: "LICÁNTROPO", title: "AULLIDO DEL ETERNO", image: "/images/battle/bosses/licantro.webp", difficulty: "DIFÍCIL" },
  { id: "dracula", name: "DRÁCULA", title: "EL SEÑOR DE LA NOCHE", image: "/images/battle/bosses/dracula.webp", difficulty: "DIFÍCIL" },
  { id: "terrakor", name: "TERRAKOR", title: "EL TITÁN DE LA TIERRA", image: "/images/battle/bosses/terrakor.webp", difficulty: "DIFÍCIL" },
  { id: "zeus", name: "ZEUS", title: "EL SEÑOR DEL TRUENO", image: "/images/battle/bosses/zeus.webp", difficulty: "EXPERTO" },
  { id: "susanoo", name: "SUSANOO", title: "EL GUARDIÁN DE LA TORMENTA", image: "/images/battle/bosses/susanoo.webp", difficulty: "EXPERTO" },
  { id: "medusa", name: "MEDUSA", title: "LA MIRADA PETRIFICANTE", image: "/images/battle/bosses/medusa.webp", difficulty: "EXPERTO" },
  { id: "anubis", name: "ANUBIS", title: "EL JUEZ DEL INFRAMUNDO", image: "/images/battle/bosses/anubis.webp", difficulty: "EXPERTO" },
  { id: "leviatan", name: "LEVIATÁN", title: "EL ABISMO VIVIENTE", image: "/images/battle/bosses/leviatan.webp", difficulty: "EXPERTO" },
  { id: "atlas", name: "ATLAS", title: "EL GOLEM COLOSAL", image: "/images/battle/bosses/atlas.webp", difficulty: "EXPERTO" },
  { id: "xen-arion", name: "XENARION", title: "EL VISITANTE ESTELAR", image: "/images/battle/bosses/xenarion.webp", difficulty: "EXPERTO" },
];

export default function BattleArena() {
  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-[#0d1019] px-4 pb-20 pt-10 text-white sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 bg-cover bg-center opacity-35"
        style={{ backgroundImage: "url('/images/backgrounds/simulacros-fondo.webp')" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-[#0b0e17]/90 via-[#0b0e17]/85 to-[#080b12]"
      />

      <div className="relative mx-auto max-w-[1120px]">
        <header className="mx-auto mb-12 max-w-2xl text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[#b8793d]/30 bg-[#b8793d]/10 text-[#f2a04d] shadow-[0_0_35px_rgba(210,111,48,0.15)]">
            <Swords size={23} strokeWidth={1.8} />
          </div>
          <p
            className="text-[9px] font-bold tracking-[0.28em] text-[#d59a5c]"
            style={{ fontFamily: "var(--font-press-start)" }}
          >
            PEAKSCORE / PRÁCTICA
          </p>
          <h1
            className="mt-4 text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-[42px]"
            style={{ fontFamily: "var(--font-name-epic-rpg)" }}
          >
            Arena de Desafíos
          </h1>
          <div className="mx-auto mt-3 h-[2px] w-10 bg-gradient-to-r from-transparent via-[#d58b4e] to-transparent" />
          <p className="mx-auto mt-5 max-w-xl text-sm leading-6 text-slate-300 sm:text-[15px]">
            Elige un guardián y prepárate para su simulacro. Cada victoria desbloqueará recompensas y te acercará a dominar el examen.
          </p>
          <p className="mt-2 text-xs leading-5 text-slate-400">
            Los desafíos se están preparando. Pronto podrás entrar a cada boss y enfrentarte a su prueba.
          </p>
        </header>

        <div className="mb-7">
          <p
            className="text-[8px] tracking-[0.22em] text-[#d59a5c]"
            style={{ fontFamily: "var(--font-press-start)" }}
          >
            LOS GUARDIANES
          </p>
          <h2 className="mt-2 text-lg font-bold text-white sm:text-xl">
            Selecciona tu próximo desafío
          </h2>
        </div>

        <section
          aria-label="Ilustraciones de los jefes de la arena"
          className="grid grid-cols-1 items-start justify-items-center gap-x-7 gap-y-9 sm:grid-cols-2 xl:grid-cols-3"
        >
          {BOSSES.map((boss, index) => (
            <article
              key={boss.id}
              aria-label={`${boss.name}: ${boss.title}. Dificultad ${boss.difficulty.toLowerCase()}.`}
              className="group relative aspect-[4/7] w-full max-w-[380px] overflow-hidden rounded-[2px] border border-[#b8793d]/25 bg-[#0a0c13] shadow-[0_18px_45px_rgba(0,0,0,0.35)] transition-all duration-500 ease-out hover:-translate-y-2 hover:border-[#e3ad70]/75 hover:shadow-[0_22px_55px_rgba(190,113,55,0.22)] motion-reduce:transform-none motion-reduce:transition-none"
            >
              <Image
                src={boss.image}
                alt={`${boss.name} — ${boss.title}`}
                fill
                sizes="(max-width: 639px) 88vw, (max-width: 1279px) 44vw, 350px"
                className="object-contain drop-shadow-[0_18px_34px_rgba(0,0,0,0.55)] transition-transform duration-700 ease-out group-hover:scale-[1.045] group-hover:brightness-[0.58] motion-reduce:transform-none motion-reduce:transition-none"
                priority={index < 3}
              />

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090b12]/80 via-transparent to-[#090b12]/15 opacity-70 transition-opacity duration-500 group-hover:opacity-100"
              />

              <div className="absolute left-3 top-3 z-10 border border-[#d59a5c]/55 bg-[#090b12]/85 px-2.5 py-1.5 shadow-[0_0_18px_rgba(213,154,92,0.12)] backdrop-blur-sm">
                <span
                  className="text-[8px] font-bold tracking-[0.18em] text-[#f0bd83]"
                  style={{ fontFamily: "var(--font-press-start)" }}
                >
                  {boss.difficulty}
                </span>
              </div>

              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                <span
                  className="translate-y-3 scale-90 border border-[#e8b77e]/80 bg-[#100e10]/80 px-5 py-3 text-[11px] font-black tracking-[0.24em] text-[#ffe0b5] opacity-0 shadow-[0_0_28px_rgba(224,151,83,0.35)] backdrop-blur-sm transition-all duration-500 ease-out group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100"
                  style={{ fontFamily: "var(--font-press-start)" }}
                >
                  LUCHAR
                </span>
              </div>

              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-1 bg-gradient-to-r from-transparent via-[#d59a5c] to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
            </article>
          ))}
        </section>

        <p className="mt-9 text-center text-[11px] leading-5 text-slate-500">
          Cada guardián tendrá su propio simulacro, sus recompensas y una voz de desafío. La conexión de esos elementos se activará en la siguiente etapa.
        </p>
      </div>
    </main>
  );
}
