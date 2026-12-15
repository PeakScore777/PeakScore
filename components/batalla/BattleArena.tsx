import Image from "next/image";
import { Gem, Swords, Zap } from "lucide-react";

type BossDifficulty = "DIFÍCIL" | "EXPERTO";

type Boss = {
  id: string;
  name: string;
  title: string;
  image: string;
  difficulty: BossDifficulty;
  description: string;
};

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
  { id: "atlas", name: "ATLAS", title: "EL GOLEM COLOSAL", image: "/images/battle/bosses/atlas.webp", difficulty: "EXPERTO", description: "Carga con el peso del desafío más exigente. Combina conocimientos y resuelve cada prueba con rigor." },
  { id: "xen-arion", name: "XENARION", title: "EL VISITANTE ESTELAR", image: "/images/battle/bosses/xenarion.webp", difficulty: "EXPERTO", description: "Un desafío fuera de este mundo: conecta conceptos, piensa de forma crítica y demuestra hasta dónde llega tu conocimiento." },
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
              tabIndex={0}
              className="group relative w-full max-w-[380px] overflow-hidden rounded-[3px] border border-[#b8793d]/30 bg-transparent shadow-[0_18px_45px_rgba(0,0,0,0.22)] transition-all duration-500 ease-out hover:-translate-y-2 hover:border-[#e3ad70]/75 hover:shadow-[0_22px_55px_rgba(190,113,55,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e3ad70] motion-reduce:transform-none motion-reduce:transition-none"
            >
              <div className="relative aspect-[4/5] w-full overflow-hidden bg-transparent">
                <Image
                  src={boss.image}
                  alt={`${boss.name} — ${boss.title}`}
                  fill
                  sizes="(max-width: 639px) 88vw, (max-width: 1279px) 44vw, 350px"
                  className="object-contain transition-[transform,filter] duration-700 ease-out group-hover:scale-[1.035] group-hover:brightness-[0.48] group-focus-visible:scale-[1.035] group-focus-visible:brightness-[0.48] motion-reduce:transform-none motion-reduce:transition-none"
                  priority={index < 3}
                />

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090b12]/65 via-[#090b12]/5 to-[#090b12]/10 opacity-65 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100"
                />

                <div className="absolute left-3 top-3 z-10 border border-[#d59a5c]/65 bg-[#090b12]/80 px-2.5 py-1.5 backdrop-blur-sm">
                  <span
                    className="text-[8px] font-bold tracking-[0.18em] text-[#f0bd83]"
                    style={{ fontFamily: "var(--font-press-start)" }}
                  >
                    {boss.difficulty}
                  </span>
                </div>

                <div className="pointer-events-none absolute inset-x-4 top-1/2 z-10 -translate-y-1/2 text-center opacity-0 transition-all duration-500 group-hover:opacity-100 group-focus-visible:opacity-100">
                  <p className="mx-auto max-w-[30ch] text-xs leading-5 text-white drop-shadow-[0_2px_8px_rgba(0,0,0,1)] sm:text-sm">
                    {boss.description}
                  </p>
                  <span
                    className="mt-4 inline-flex translate-y-3 border border-[#e8b77e]/80 bg-[#100e10]/85 px-5 py-3 text-[10px] font-black tracking-[0.2em] text-[#ffe0b5] opacity-0 shadow-[0_0_28px_rgba(224,151,83,0.35)] backdrop-blur-sm transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100"
                    style={{ fontFamily: "var(--font-press-start)" }}
                  >
                    LUCHAR
                  </span>
                </div>

                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-1 bg-gradient-to-r from-transparent via-[#d59a5c] to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100" />
              </div>

              <div className="relative z-20 border-t border-[#b8793d]/25 bg-[#0b1018]/95 px-4 pb-4 pt-3 shadow-[0_-12px_30px_rgba(0,0,0,0.18)]">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3
                      className="truncate text-[12px] font-black tracking-[0.12em] text-[#f3bd69] sm:text-sm"
                      style={{ fontFamily: "var(--font-press-start)" }}
                    >
                      {boss.name}
                    </h3>
                    <p className="mt-1 truncate text-[10px] font-semibold tracking-[0.08em] text-slate-300">
                      {boss.title}
                    </p>
                  </div>
                  <span className="shrink-0 border border-[#d59a5c]/40 px-2 py-1 text-[8px] font-bold tracking-wider text-[#e6b77f]">
                    30 min
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between rounded-sm bg-[#111b29]/90 px-3 py-2 text-[11px]">
                  <span className="text-slate-300">Recompensa</span>
                  <span className="inline-flex items-center gap-3 font-semibold text-[#d8e5f7]">
                    <span className="inline-flex items-center gap-1"><Zap size={13} className="text-[#f5c34e]" />600 XP</span>
                    <span className="inline-flex items-center gap-1"><Gem size={13} className="text-[#63b7ff]" />50</span>
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between rounded-sm border border-[#b8793d]/15 bg-[#17131a]/90 px-3 py-2 text-[11px]">
                  <span className="text-[9px] font-bold tracking-[0.16em] text-[#d99a79]" style={{ fontFamily: "var(--font-press-start)" }}>
                    PREMIUM
                  </span>
                  <span className="inline-flex items-center gap-3 font-semibold text-[#f0c65c]">
                    <span className="inline-flex items-center gap-1"><Zap size={13} />1500 XP</span>
                    <span className="inline-flex items-center gap-1"><Gem size={13} />150</span>
                  </span>
                </div>
              </div>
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
