import Image from "next/image";
import { Clock3, Gem, LockKeyhole, Swords, Zap } from "lucide-react";

type Boss = {
  id: string;
  name: string;
  title: string;
  description: string;
  element: string;
  duration: number;
  accent: string;
  background: string;
  image: string;
};

const BOSSES: Boss[] = [
  { id: "zeus", name: "ZEUS", title: "EL SEÑOR DEL TRUENO", description: "Domina la tormenta y demuestra que puedes mantenerte firme ante el poder del rayo.", element: "TRUENO", duration: 25, accent: "#e1bd62", background: "from-[#51411d] via-[#2a2118] to-[#10121d]", image: "/images/battle/bosses/zeus.webp" },
  { id: "susanoo", name: "SUSANOO", title: "EL GUARDIÁN DE LA TORMENTA", description: "El viento y las olas obedecen su voluntad. Supera su desafío sin perder el equilibrio.", element: "VIENTO", duration: 25, accent: "#67c7d0", background: "from-[#17424b] via-[#172b35] to-[#10121d]", image: "/images/battle/bosses/susanoo.webp" },
  { id: "anubis", name: "ANUBIS", title: "EL JUEZ DEL INFRAMUNDO", description: "Ante el guardián de las almas, cada decisión cuenta y ningún error pasa desapercibido.", element: "ARENA", duration: 25, accent: "#d6a35b", background: "from-[#4a351d] via-[#2c211d] to-[#10121d]", image: "/images/battle/bosses/anubis.webp" },
  { id: "medusa", name: "MEDUSA", title: "LA MIRADA PETRIFICANTE", description: "Mantén la concentración frente a su mirada y encuentra la salida antes de quedar inmóvil.", element: "VENENO", duration: 25, accent: "#78c18d", background: "from-[#1d4938] via-[#182a28] to-[#10121d]", image: "/images/battle/bosses/medusa.webp" },
  { id: "dracula", name: "DRÁCULA", title: "EL SEÑOR DE LA NOCHE", description: "La oscuridad es su territorio. Resuelve cada prueba antes de que caigas bajo su dominio.", element: "SANGRE", duration: 25, accent: "#c65d72", background: "from-[#4a202e] via-[#281720] to-[#10121d]", image: "/images/battle/bosses/dracula.webp" },
  { id: "licantro", name: "LICÁNTRO", title: "AULLIDO DEL ETERNO", description: "Bajo la luna llena despierta una bestia ancestral. Sus garras y su ferocidad pondrán a prueba tu precisión hasta el último instante.", element: "LUNA", duration: 25, accent: "#dc4754", background: "from-[#17233f] via-[#211221] to-[#10121d]", image: "/images/battle/bosses/licantro.webp" },
  { id: "necrofago", name: "NECRÓFAGO", title: "EL DEVORADOR DE ALMAS", description: "Una presencia nacida de las sombras pondrá a prueba tu resistencia y tu capacidad de reacción.", element: "OSCURIDAD", duration: 25, accent: "#a17ac8", background: "from-[#39284c] via-[#211a30] to-[#10121d]", image: "/images/battle/bosses/necrofago.webp" },
  { id: "leviatan", name: "LEVIATÁN", title: "EL ABISMO VIVIENTE", description: "En las profundidades aguarda una fuerza colosal. Conserva la calma y supera cada oleada.", element: "OCÉANO", duration: 25, accent: "#59b5d0", background: "from-[#164254] via-[#142b3b] to-[#10121d]", image: "/images/battle/bosses/leviatan.webp" },
  { id: "terrakor", name: "TERRAKOR", title: "EL TITÁN DE LA TIERRA", description: "La tierra se estremece a su paso. Demuestra que tu estrategia puede resistir su fuerza.", element: "TIERRA", duration: 25, accent: "#9cbd6b", background: "from-[#344525] via-[#22291d] to-[#10121d]", image: "/images/battle/bosses/terrakor.webp" },
  { id: "atlas", name: "ATLAS", title: "EL GOLEM COLOSAL", description: "Una mole de piedra y poder ancestral pondrá a prueba tu constancia hasta el último golpe.", element: "ROCA", duration: 25, accent: "#d09a68", background: "from-[#503522] via-[#2c211b] to-[#10121d]", image: "/images/battle/bosses/atlas.webp" },
  { id: "loki", name: "LOKI", title: "EL ARQUITECTO DEL ENGAÑO", description: "Nada es lo que parece. Lee con atención y descubre la respuesta detrás de cada ilusión.", element: "CAOS", duration: 25, accent: "#9b83d6", background: "from-[#38264e] via-[#211a32] to-[#10121d]", image: "/images/battle/bosses/loki.webp" },
  { id: "xen-arion", name: "XEN ARION", title: "EL VISITANTE ESTELAR", description: "Una inteligencia llegada de otro mundo altera las reglas. Adáptate y supera su tecnología.", element: "CÓSMICO", duration: 25, accent: "#69c8d8", background: "from-[#17414e] via-[#182637] to-[#10121d]", image: "/images/battle/bosses/xen%20arion.webp" },
  { id: "minotauro", name: "MINOTAURO", title: "EL SEÑOR DEL LABERINTO", description: "Encuentra el camino correcto entre trampas y callejones antes de que te alcance.", element: "FUEGO", duration: 25, accent: "#d38b55", background: "from-[#542e20] via-[#2b1d1b] to-[#10121d]", image: "/images/battle/bosses/minotauro.webp" },
  { id: "ciclope", name: "CÍCLOPE", title: "EL OJO DE LA MONTAÑA", description: "Su fuerza es inmensa, pero tu mejor arma será observar con cuidado y acertar cada respuesta.", element: "METAL", duration: 25, accent: "#c08368", background: "from-[#493029] via-[#292020] to-[#10121d]", image: "/images/battle/bosses/ciclope.webp" },
];

export default function BattleArena() {
  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-[#0d1019] px-4 pb-20 pt-10 text-white sm:px-6 lg:px-8">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-20 bg-cover bg-center opacity-35" style={{ backgroundImage: "url('/images/backgrounds/simulacros-fondo.webp')" }} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-[#0b0e17]/90 via-[#0b0e17]/85 to-[#080b12]" />

      <div className="relative mx-auto max-w-[1120px]">
        <header className="mx-auto mb-14 max-w-2xl text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[#b8793d]/30 bg-[#b8793d]/10 text-[#f2a04d] shadow-[0_0_35px_rgba(210,111,48,0.15)]">
            <Swords size={23} strokeWidth={1.8} />
          </div>
          <p className="text-[9px] font-bold tracking-[0.28em] text-[#d59a5c]" style={{ fontFamily: "var(--font-press-start)" }}>PEAKSCORE / PRÁCTICA</p>
          <h1 className="mt-4 text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-[42px]" style={{ fontFamily: "var(--font-name-epic-rpg)" }}>Arena de Desafíos</h1>
          <div className="mx-auto mt-3 h-[2px] w-10 bg-gradient-to-r from-transparent via-[#d58b4e] to-transparent" />
          <p className="mx-auto mt-5 max-w-xl text-sm leading-6 text-slate-300 sm:text-[15px]">
            Elige un guardián y prepárate para su simulacro. Cada victoria desbloqueará recompensas y te acercará a dominar el examen.
          </p>
          <p className="mt-2 text-xs leading-5 text-slate-400">Los desafíos se están preparando. Pronto podrás entrar a cada boss y enfrentarte a su prueba.</p>
        </header>

        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <p className="text-[8px] tracking-[0.22em] text-[#d59a5c]" style={{ fontFamily: "var(--font-press-start)" }}>LOS GUARDIANES</p>
            <h2 className="mt-2 text-lg font-bold text-white sm:text-xl">Selecciona tu próximo desafío</h2>
          </div>
          <div className="hidden items-center gap-2 border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-400 sm:flex"><LockKeyhole size={13} /><span>Desafíos en preparación</span></div>
        </div>

        <section aria-label="Jefes de la arena" className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {BOSSES.map((boss, index) => (
            <article key={boss.id} className="group relative isolate overflow-hidden rounded-[13px] border bg-[#100e14] shadow-[0_18px_42px_rgba(0,0,0,0.45)] transition duration-300 hover:-translate-y-1" style={{ borderColor: boss.accent + "88", boxShadow: `0 18px 42px rgba(0,0,0,.42), 0 0 26px ${boss.accent}20` }}>
              <div className="pointer-events-none absolute inset-[5px] z-20 rounded-[9px] border border-white/[0.07]" />
              <div className="pointer-events-none absolute left-3 top-3 z-30 h-3 w-3 border-l-2 border-t-2" style={{ borderColor: boss.accent }} />
              <div className="pointer-events-none absolute right-3 top-3 z-30 h-3 w-3 border-r-2 border-t-2" style={{ borderColor: boss.accent }} />
              <div className="pointer-events-none absolute bottom-3 left-3 z-30 h-3 w-3 border-b-2 border-l-2" style={{ borderColor: boss.accent }} />
              <div className="pointer-events-none absolute bottom-3 right-3 z-30 h-3 w-3 border-b-2 border-r-2" style={{ borderColor: boss.accent }} />

              <div className={`relative flex h-[410px] flex-col overflow-hidden bg-gradient-to-b ${boss.background}`}>
                <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.08) 1px, transparent 1px)", backgroundSize: "24px 24px" }} />
                <div className="relative z-20 px-5 pt-6 text-center">
                  <p className="text-[8px] tracking-[0.2em]" style={{ color: boss.accent, fontFamily: "var(--font-press-start)" }}>BOSS {String(index + 1).padStart(2, "0")}</p>
                  <h3 className="mt-3 text-[25px] font-black leading-none tracking-wide text-[#edc17c]" style={{ fontFamily: "var(--font-name-epic-rpg)", textShadow: "0 2px 8px rgba(0,0,0,.7)" }}>{boss.name}</h3>
                  <p className="mt-2 min-h-[28px] text-[9px] font-bold leading-4 text-[#f3d7a8]" style={{ fontFamily: "var(--font-name-epic-rpg)" }}>{boss.title}</p>
                </div>
                <div className="absolute inset-x-0 bottom-10 top-[104px] z-0 opacity-95 transition duration-500 group-hover:scale-[1.035]">
                  <Image src={boss.image} alt={`${boss.name} — ${boss.title}`} fill sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw" className="object-contain px-4 pb-4" priority={index < 3} />
                </div>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-24 bg-gradient-to-t from-[#0a0b12] to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 z-20 flex items-end justify-between gap-3">
                  <span className="text-[8px] tracking-[0.2em]" style={{ color: boss.accent, fontFamily: "var(--font-press-start)" }}>{boss.element}</span>
                  <span className="flex items-center gap-1.5 text-[10px] text-slate-300"><Clock3 size={12} />{boss.duration} min<span className="ml-1 border border-[#c77b37]/40 bg-[#c77b37]/10 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-[#e7a15e]">Difícil</span></span>
                </div>
              </div>

              <div className="relative z-10 space-y-3 bg-gradient-to-b from-[#11131d] to-[#0d0f17] p-4">
                <p className="min-h-[40px] text-xs leading-5 text-slate-300">{boss.description}</p>
                <div className="flex items-center justify-between gap-3 border border-white/[0.06] bg-[#151a25] px-3 py-2.5">
                  <span className="text-[10px] font-semibold text-slate-300">Recompensa</span>
                  <span className="flex items-center gap-3 text-[10px] font-black text-[#b5d7ff]">
                    <span className="inline-flex items-center gap-1"><Zap size={12} /> XP</span>
                    <span className="inline-flex items-center gap-1"><Gem size={12} /> PeakCoins</span>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 border border-[#c99a44]/20 bg-[#2b2417]/45 px-3 py-2.5">
                  <span className="text-[9px] font-bold tracking-wide text-[#d8bd78]">PREMIUM</span>
                  <span className="text-[10px] font-semibold text-[#d8bd78]">Recompensa adicional</span>
                </div>
                <div className="flex items-center justify-center gap-2 border border-white/10 bg-white/[0.035] px-3 py-2.5 text-[9px] font-bold tracking-[0.12em] text-slate-500">
                  <LockKeyhole size={12} />DESAFÍO EN PREPARACIÓN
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
