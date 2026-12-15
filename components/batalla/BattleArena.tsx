import Image from "next/image";
import { Coins, Swords, Zap } from "lucide-react";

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
  { id: "atlas", name: "ATLAS", title: "EL GOLEM COLOSAL", image: "/images/battle/bosses/atlas.webp", difficulty: "EXPERTO", description: "Este golem colosal sostiene el peso del mundo. Enfrenta sus pruebas más exigentes combinando conocimientos, estrategia y precisión." },
  { id: "xen-arion", name: "XENARION", title: "EL VISITANTE ESTELAR", image: "/images/battle/bosses/xenarion.webp", difficulty: "EXPERTO", description: "Un desafío fuera de este mundo: conecta conceptos, piensa de forma crítica y demuestra hasta dónde llega tu conocimiento." },
];

export default function BattleArena() {
  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-white px-4 pb-20 pt-10 text-slate-900 transition-colors duration-300 dark:bg-black dark:text-white sm:px-6 lg:px-8">
      <div className="relative mx-auto max-w-[1240px]">
        <header className="mx-auto mb-12 max-w-2xl text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[#b8793d]/30 bg-[#b8793d]/10 text-[#f2a04d] shadow-[0_0_35px_rgba(210,111,48,0.15)]">
            <Swords size={23} strokeWidth={1.8} />
          </div>
          <h1
            className="mt-4 text-3xl font-black tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[42px]"
            style={{ fontFamily: "var(--font-name-epic-rpg)" }}
          >
            Arena de Desafíos
          </h1>
          <div className="mx-auto mt-3 h-[2px] w-10 bg-gradient-to-r from-transparent via-[#d58b4e] to-transparent" />
          <p className="mx-auto mt-5 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-300 sm:text-[15px]">
            Elige un guardián y prepárate para su simulacro. Cada victoria desbloqueará recompensas y te acercará a dominar el examen.
          </p>
        </header>


        <section
          aria-label="Ilustraciones de los jefes de la arena"
          className="grid grid-cols-1 items-start justify-items-center gap-x-6 gap-y-9 sm:grid-cols-2 xl:grid-cols-3"
        >
          {BOSSES.map((boss, index) => (
            <article
              key={boss.id}
              aria-label={`${boss.name}: ${boss.title}. Dificultad ${boss.difficulty.toLowerCase()}.`}
              tabIndex={0}
              className="group relative w-full max-w-[420px] overflow-hidden bg-transparent transition-transform duration-500 ease-out hover:-translate-y-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e3ad70] motion-reduce:transform-none motion-reduce:transition-none"
            >
              <div className="relative aspect-[4/5] w-full overflow-hidden bg-transparent">
                <Image
                  src={boss.image}
                  alt={`${boss.name} — ${boss.title}`}
                  fill
                  sizes="(max-width: 639px) 88vw, (max-width: 1279px) 44vw, 350px"
                  className="object-contain transition-[transform,filter] duration-700 ease-out group-hover:scale-[1.035] group-hover:brightness-[0.62] group-focus-visible:scale-[1.035] group-focus-visible:brightness-[0.62] motion-reduce:transform-none motion-reduce:transition-none"
                  priority={index < 3}
                />

                <div className="pointer-events-none absolute inset-x-6 top-1/2 z-10 -translate-y-1/2 text-center opacity-0 transition-all duration-300 ease-out group-hover:opacity-100 group-focus-visible:opacity-100">
                  <p className="mx-auto max-w-[34ch] translate-y-2 text-sm font-medium leading-6 text-white opacity-0 drop-shadow-[0_2px_8px_rgba(0,0,0,1)] transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 sm:text-base">
                    {boss.description}
                  </p>
                </div>

              </div>
              <div className="w-full border-x border-b border-zinc-400/40 bg-zinc-200 px-2.5 py-3 text-center text-zinc-900 shadow-[0_5px_14px_rgba(0,0,0,0.12)] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100">
                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-extrabold sm:text-xs">
                  <span className="inline-flex items-center gap-1.5"><Zap size={14} className="text-[#d69b20]" fill="currentColor" />600 XP</span>
                  <span className="inline-flex items-center gap-1.5"><Coins size={14} className="text-[#c99528]" />50 PeakCoins</span>
                </div>
                <p className="mt-1.5 text-[10px] font-extrabold text-[#9a6a08] dark:text-[#f4c75e] sm:text-[11px]">
                  PREMIUM: 1500 XP · 150 PeakCoins
                </p>
                <p
                  className="mt-1 text-[9px] font-bold tracking-[0.2em] text-[#805a37] dark:text-[#f0bd83] sm:text-[10px]"
                  style={{ fontFamily: "var(--font-name-epic-rpg), Georgia, serif" }}
                >
                  {boss.difficulty}
                </p>
              </div>
            </article>
          ))}
        </section>

      </div>
    </main>
  );
}
