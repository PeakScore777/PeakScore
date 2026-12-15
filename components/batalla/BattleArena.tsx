import Image from "next/image";
import { Swords } from "lucide-react";

type Boss = {
  id: string;
  name: string;
  title: string;
  image: string;
};

const BOSSES: Boss[] = [
  { id: "zeus", name: "ZEUS", title: "EL SEÑOR DEL TRUENO", image: "/images/battle/bosses/zeus.webp" },
  { id: "susanoo", name: "SUSANOO", title: "EL GUARDIÁN DE LA TORMENTA", image: "/images/battle/bosses/susanoo.webp" },
  { id: "anubis", name: "ANUBIS", title: "EL JUEZ DEL INFRAMUNDO", image: "/images/battle/bosses/anubis.webp" },
  { id: "medusa", name: "MEDUSA", title: "LA MIRADA PETRIFICANTE", image: "/images/battle/bosses/medusa.webp" },
  { id: "dracula", name: "DRÁCULA", title: "EL SEÑOR DE LA NOCHE", image: "/images/battle/bosses/dracula.webp" },
  { id: "licantro", name: "LICÁNTRO", title: "AULLIDO DEL ETERNO", image: "/images/battle/bosses/licantro.webp" },
  { id: "necrofago", name: "NECRÓFAGO", title: "EL DEVORADOR DE ALMAS", image: "/images/battle/bosses/necrofago.webp" },
  { id: "leviatan", name: "LEVIATÁN", title: "EL ABISMO VIVIENTE", image: "/images/battle/bosses/leviatan.webp" },
  { id: "terrakor", name: "TERRAKOR", title: "EL TITÁN DE LA TIERRA", image: "/images/battle/bosses/terrakor.webp" },
  { id: "atlas", name: "ATLAS", title: "EL GOLEM COLOSAL", image: "/images/battle/bosses/atlas.webp" },
  { id: "xen-arion", name: "XEN ARION", title: "EL VISITANTE ESTELAR", image: "/images/battle/bosses/xenarion.webp" },
  { id: "minotauro", name: "MINOTAURO", title: "EL SEÑOR DEL LABERINTO", image: "/images/battle/bosses/minotauro.webp" },
  { id: "ciclope", name: "CÍCLOPE", title: "EL OJO DE LA MONTAÑA", image: "/images/battle/bosses/ciclope.webp" },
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
              aria-label={`${boss.name}: ${boss.title}`}
              className="group relative w-full max-w-[380px] overflow-hidden bg-[#0a0c13] aspect-[4/7] transition-transform duration-300 hover:-translate-y-1"
            >
              <Image
                src={boss.image}
                alt={`${boss.name} — ${boss.title}`}
                fill
                sizes="(max-width: 639px) 88vw, (max-width: 1279px) 44vw, 350px"
                className="object-contain drop-shadow-[0_18px_34px_rgba(0,0,0,0.55)] transition-transform duration-500 group-hover:scale-[1.025]"
                priority={index < 3}
              />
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
