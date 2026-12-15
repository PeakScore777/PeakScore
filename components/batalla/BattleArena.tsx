import Image from "next/image";
import { Clock3, Gem, LockKeyhole, Swords, Zap } from "lucide-react";

type BossId = "cifrix" | "glitchor" | "archivista" | "fenrax" | "vitreon" | "ferruk" | "licantro";

type Boss = {
  id: BossId;
  name: string;
  title: string;
  description: string;
  element: string;
  duration: number;
  accent: string;
  background: string;
  image?: string;
};

const BOSSES: Boss[] = [
  { id: "cifrix", name: "CIFRIX", title: "EL ENCRIPTADOR", description: "Descifra sus patrones y rompe el código que protege su núcleo.", element: "RUBY", duration: 20, accent: "#df6743", background: "from-[#52251d] via-[#26151b] to-[#10121d]" },
  { id: "glitchor", name: "GLITCHOR", title: "EL CORRUPTOR", description: "Una anomalía altera las reglas. Mantén la mente despejada.", element: "JAVA", duration: 25, accent: "#75df68", background: "from-[#19442c] via-[#14271f] to-[#10121d]" },
  { id: "archivista", name: "ARCHIVISTA", title: "EL GUARDIÁN DEL ARCHIVO PERDIDO", description: "Los secretos del archivo solo se revelan a quien sabe leerlos.", element: "SOL", duration: 25, accent: "#b78be9", background: "from-[#39234e] via-[#21172e] to-[#10121d]" },
  { id: "fenrax", name: "FENRAX", title: "EL LOBO DE LAS SOMBRAS", description: "Sigue las pistas en la oscuridad y no pierdas el rastro.", element: "ÓPALO", duration: 25, accent: "#65cbd7", background: "from-[#16434c] via-[#152a33] to-[#10121d]" },
  { id: "vitreon", name: "VITREON", title: "EL ELEMENTAL DE CRISTAL", description: "Cada fragmento guarda una pregunta. Encuentra la respuesta.", element: "AMATISTA", duration: 25, accent: "#c09af0", background: "from-[#452d65] via-[#261a39] to-[#10121d]" },
  { id: "ferruk", name: "FERRUK", title: "EL GOLEM DE HIERRO", description: "Una defensa impenetrable pondrá a prueba tu resistencia.", element: "HIERRO", duration: 25, accent: "#d79b5f", background: "from-[#4d3020] via-[#2b1e19] to-[#10121d]" },
  { id: "licantro", name: "LICÁNTRO", title: "AULLIDO DEL ETERNO", description: "Bajo la luna llena despierta una bestia ancestral. Sus garras y su ferocidad pondrán a prueba tu precisión hasta el último instante.", element: "LUNA", duration: 25, accent: "#dc4754", background: "from-[#17233f] via-[#211221] to-[#10121d]", image: "/images/battle/bosses/licantro.webp" },
];

function BossArt({ id, accent }: { id: BossId; accent: string }) {
  return (
    <svg viewBox="0 0 320 330" className="h-full w-full" role="img" aria-label={`Retrato de ${id}`} shapeRendering="crispEdges">
      <ellipse cx="160" cy="300" rx="105" ry="15" fill="#05070c" opacity=".7" />
      <circle cx="160" cy="150" r="112" fill={accent} opacity=".12" />
      <g opacity=".55" fill={accent}>
        <rect x="37" y="75" width="6" height="6"/><rect x="272" y="94" width="6" height="6"/>
        <rect x="58" y="237" width="5" height="5"/><rect x="254" y="252" width="5" height="5"/>
      </g>
      {id === "cifrix" && (
        <g stroke="#32191b" strokeWidth="7" strokeLinejoin="miter">
          <path d="M126 136 46 67 67 187 29 231 111 218 145 170Z" fill="#742c2d"/>
          <path d="M194 136 274 67 253 187 291 231 209 218 175 170Z" fill="#742c2d"/>
          <path d="M117 163 94 225 121 278 160 298 199 278 226 225 203 163Z" fill="#a84235"/>
          <path d="M121 112 104 69 143 90 160 50 177 90 216 69 199 112 188 151 132 151Z" fill="#842c2d"/>
          <path d="M131 137 160 128 189 137 180 181 160 196 140 181Z" fill="#c45b3e"/>
          <path d="M139 145h12v8h-12zm30 0h12v8h-12z" fill="#ffd17d" stroke="none"/>
          <path d="M142 195 160 206 178 195 174 218 160 226 146 218Z" fill="#4b1d23"/>
          <path d="M145 272 136 313 159 313 166 280ZM175 272 184 313 161 313 154 280Z" fill="#54252a"/>
        </g>
      )}
      {id === "glitchor" && (
        <g stroke="#193023" strokeWidth="7" strokeLinejoin="miter">
          <path d="M113 135 77 168 59 238 102 251 128 197Z" fill="#4b8050"/>
          <path d="M207 135 243 168 261 238 218 251 192 197Z" fill="#4b8050"/>
          <path d="M113 175 207 175 222 269 191 302 129 302 98 269Z" fill="#56764b"/>
          <path d="M124 101 133 67 160 57 187 67 196 101 185 151 135 151Z" fill="#6c9254"/>
          <path d="M117 99 142 81 178 81 203 99 194 119 126 119Z" fill="#4c7043"/>
          <path d="M134 114h16v8h-16zm36 0h16v8h-16z" fill="#9eff70" stroke="none"/>
          <path d="m133 183-30 32 14 25 39-31zm54 0 30 32-14 25-39-31z" fill="#778b91"/>
          <path d="m145 244 15 18 15-18 17 58h-64z" fill="#304c39"/>
          <path d="m72 75 24 22-12 25 24 20m120-67-24 22 12 25-24 20" fill="none" stroke="#9eff70" strokeWidth="5"/>
        </g>
      )}
      {id === "archivista" && (
        <g stroke="#2b1d3b" strokeWidth="7" strokeLinejoin="miter">
          <path d="M125 143 62 183 43 270 103 253 137 198Z" fill="#59356d"/>
          <path d="M195 143 258 183 277 270 217 253 183 198Z" fill="#59356d"/>
          <path d="M122 177 198 177 226 300 94 300Z" fill="#282039"/>
          <path d="M130 109 139 78 160 66 181 78 190 109 180 155 140 155Z" fill="#c8aaa1"/>
          <path d="M119 113 131 75 160 47 189 75 201 113 180 96 140 96Z" fill="#633e83"/>
          <path d="M137 125h12v8h-12zm34 0h12v8h-12z" fill="#e17cff" stroke="none"/>
          <path d="M143 156 160 174 177 156 189 204 160 228 131 204Z" fill="#854c9d"/>
          <path d="M108 187 80 230 104 245 139 207ZM212 187 240 230 216 245 181 207Z" fill="#9955a9"/>
          <path d="M217 157 246 137 265 151 235 177Z" fill="#c58bdc"/>
          <path d="M247 128h29v34h-29z" fill="#dfc49b" stroke="#735347"/>
        </g>
      )}
      {id === "fenrax" && (
        <g stroke="#142d36" strokeWidth="7" strokeLinejoin="miter">
          <path d="M124 107 86 41 79 132 111 161Z" fill="#293f4d"/>
          <path d="M196 107 234 41 241 132 209 161Z" fill="#293f4d"/>
          <path d="M117 145 93 194 63 237 110 255 143 210Z" fill="#375565"/>
          <path d="M203 145 227 194 257 237 210 255 177 210Z" fill="#375565"/>
          <path d="M115 169 205 169 222 260 192 302 128 302 98 260Z" fill="#344c59"/>
          <path d="M120 104 141 79 179 79 200 104 191 158 160 184 129 158Z" fill="#4c6977"/>
          <path d="M122 125 140 115 149 131 134 141ZM198 125 180 115 171 131 186 141Z" fill="#dbf56f" stroke="none"/>
          <path d="M142 153 160 164 178 153 176 174 160 183 144 174Z" fill="#182b36"/>
          <path d="M140 270 130 313 157 313 162 276ZM180 270 190 313 163 313 158 276Z" fill="#1d3440"/>
        </g>
      )}
      {id === "vitreon" && (
        <g stroke="#34254d" strokeWidth="6" strokeLinejoin="miter">
          <path d="M160 31 184 94 160 126 136 94Z" fill="#cfb7ff"/>
          <path d="M96 92 132 117 128 164 79 144Z" fill="#9477d6"/>
          <path d="M224 92 188 117 192 164 241 144Z" fill="#9477d6"/>
          <path d="M122 149 198 149 218 254 185 298 135 298 102 254Z" fill="#7959af"/>
          <path d="M130 91 160 72 190 91 194 141 160 173 126 141Z" fill="#e3d4ff"/>
          <path d="M137 118h12v8h-12zm34 0h12v8h-12z" fill="#fff2ff" stroke="none"/>
          <path d="M140 182 160 205 180 182 194 246 160 267 126 246Z" fill="#b08de5"/>
          <path d="M43 105 66 69 83 113 59 137ZM277 105 254 69 237 113 261 137Z" fill="#d7c4ff"/>
          <path d="M140 263 128 313 156 313 163 270ZM180 263 192 313 164 313 157 270Z" fill="#543d79"/>
        </g>
      )}
      {id === "ferruk" && (
        <g stroke="#382d25" strokeWidth="7" strokeLinejoin="miter">
          <path d="M95 139 57 166 66 235 112 242 130 190Z" fill="#9c8568"/>
          <path d="M225 139 263 166 254 235 208 242 190 190Z" fill="#9c8568"/>
          <path d="M107 171 213 171 230 263 195 302 125 302 90 263Z" fill="#8f7b63"/>
          <path d="M119 93 135 62 185 62 201 93 190 154 130 154Z" fill="#a99476"/>
          <path d="M111 96 132 76 188 76 209 96 202 127 118 127Z" fill="#675b4d"/>
          <path d="M134 110h14v8h-14zm38 0h14v8h-14z" fill="#ffd17b" stroke="none"/>
          <path d="M145 134h30v8h-30z" fill="#3a302a" stroke="none"/>
          <path d="M94 179 128 192 123 222 82 209ZM226 179 192 192 197 222 238 209Z" fill="#d0b58b"/>
          <path d="M136 257 160 273 184 257 187 294 133 294Z" fill="#5e5042"/>
          <path d="M136 281 127 314 157 314 163 286ZM184 281 193 314 163 314 157 286Z" fill="#4c4036"/>
        </g>
      )}
    </svg>
  );
}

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

              {boss.image ? (
                <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#0d1019]">
                  <Image src={boss.image} alt={`${boss.name} — ${boss.title}`} fill sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw" className="object-contain" priority={index < 3} />
                </div>
              ) : (
              <div className={`relative flex h-[410px] flex-col overflow-hidden bg-gradient-to-b ${boss.background}`}>
                <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.08) 1px, transparent 1px)", backgroundSize: "24px 24px" }} />
                <div className="relative z-10 px-5 pt-6 text-center">
                  <p className="text-[8px] tracking-[0.2em]" style={{ color: boss.accent, fontFamily: "var(--font-press-start)" }}>BOSS {String(index + 1).padStart(2, "0")}</p>
                  <h3 className="mt-3 text-[25px] font-black leading-none tracking-wide text-[#edc17c]" style={{ fontFamily: "var(--font-name-epic-rpg)", textShadow: "0 2px 8px rgba(0,0,0,.7)" }}>{boss.name}</h3>
                  <p className="mt-2 min-h-[28px] text-[9px] font-bold leading-4 text-[#f3d7a8]" style={{ fontFamily: "var(--font-name-epic-rpg)" }}>{boss.title}</p>
                </div>
                <div className="absolute inset-x-0 bottom-0 top-[110px] z-0 opacity-95 transition duration-500 group-hover:scale-[1.035]"><BossArt id={boss.id} accent={boss.accent} /></div>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-24 bg-gradient-to-t from-[#0a0b12] to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 z-20 flex items-end justify-between gap-3">
                  <span className="text-[8px] tracking-[0.2em]" style={{ color: boss.accent, fontFamily: "var(--font-press-start)" }}>{boss.element}</span>
                  <span className="flex items-center gap-1.5 text-[10px] text-slate-300"><Clock3 size={12} />{boss.duration} min<span className="ml-1 border border-[#c77b37]/40 bg-[#c77b37]/10 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-[#e7a15e]">Difícil</span></span>
                </div>
              </div>
              )}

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
