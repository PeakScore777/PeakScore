"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { Swords, Volume2, VolumeX, X } from "lucide-react";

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

type PresentationPhase = "reveal" | "versus";

export default function BattleArena() {
  const [selectedBoss, setSelectedBoss] = useState<Boss | null>(null);
  const [presentationPhase, setPresentationPhase] = useState<PresentationPhase>("reveal");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const audioContextRef = useRef<AudioContext | null>(null);
  const musicNodesRef = useRef<OscillatorNode[]>([]);
  const musicGainRef = useRef<GainNode | null>(null);

  const getAudioContext = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new window.AudioContext();
    }
    return audioContextRef.current;
  }, []);

  const playImpact = useCallback(() => {
    if (!soundEnabled || typeof window === "undefined") return;
    const context = getAudioContext();
    const master = context.createGain();
    master.gain.setValueAtTime(0.0001, context.currentTime);
    master.gain.exponentialRampToValueAtTime(0.22, context.currentTime + 0.025);
    master.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.9);
    master.connect(context.destination);

    const low = context.createOscillator();
    low.type = "sawtooth";
    low.frequency.setValueAtTime(105, context.currentTime);
    low.frequency.exponentialRampToValueAtTime(34, context.currentTime + 0.72);
    low.connect(master);
    low.start();
    low.stop(context.currentTime + 0.92);

    const metallic = context.createOscillator();
    const metallicGain = context.createGain();
    metallic.type = "triangle";
    metallic.frequency.setValueAtTime(740, context.currentTime);
    metallic.frequency.exponentialRampToValueAtTime(125, context.currentTime + 0.42);
    metallicGain.gain.setValueAtTime(0.0001, context.currentTime);
    metallicGain.gain.exponentialRampToValueAtTime(0.055, context.currentTime + 0.015);
    metallicGain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.48);
    metallic.connect(metallicGain);
    metallicGain.connect(context.destination);
    metallic.start();
    metallic.stop(context.currentTime + 0.5);
  }, [getAudioContext, soundEnabled]);

  const startEpicMusic = useCallback(() => {
    if (!soundEnabled || typeof window === "undefined" || musicNodesRef.current.length) return;
    const context = getAudioContext();
    const master = context.createGain();
    master.gain.setValueAtTime(0.0001, context.currentTime);
    master.gain.exponentialRampToValueAtTime(0.045, context.currentTime + 1.4);
    master.connect(context.destination);
    musicGainRef.current = master;

    // A low, original Web Audio score: sustained minor-key tones, no external API or paid asset.
    const notes = [55, 82.41, 110, 164.81];
    const nodes = notes.map((frequency, index) => {
      const oscillator = context.createOscillator();
      const voiceGain = context.createGain();
      oscillator.type = index === 0 ? "triangle" : "sine";
      oscillator.frequency.value = frequency;
      voiceGain.gain.value = index === 0 ? 0.42 : 0.16;
      oscillator.connect(voiceGain);
      voiceGain.connect(master);
      oscillator.start();
      return oscillator;
    });
    musicNodesRef.current = nodes;
  }, [getAudioContext, soundEnabled]);

  const stopEpicMusic = useCallback(() => {
    const context = audioContextRef.current;
    if (context && musicGainRef.current) {
      musicGainRef.current.gain.cancelScheduledValues(context.currentTime);
      musicGainRef.current.gain.setTargetAtTime(0.0001, context.currentTime, 0.18);
    }
    musicNodesRef.current.forEach((node) => {
      try { node.stop(); } catch { /* Already stopped. */ }
    });
    musicNodesRef.current = [];
    musicGainRef.current = null;
  }, []);

  const closePresentation = useCallback(() => {
    setSelectedBoss(null);
    stopEpicMusic();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, [stopEpicMusic]);

  const selectBoss = useCallback((boss: Boss) => {
    setSelectedBoss(boss);
    setPresentationPhase("reveal");
    if (soundEnabled) {
      const context = getAudioContext();
      void context.resume();
      startEpicMusic();
      playImpact();
    }
  }, [getAudioContext, playImpact, soundEnabled, startEpicMusic]);

  const toggleSound = useCallback(() => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (!next) {
      stopEpicMusic();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    } else if (selectedBoss) {
      const context = getAudioContext();
      void context.resume();
      startEpicMusic();
      playImpact();
    }
  }, [getAudioContext, playImpact, selectedBoss, soundEnabled, startEpicMusic, stopEpicMusic]);

  useEffect(() => {
    if (!selectedBoss || presentationPhase !== "reveal") return;
    const timer = window.setTimeout(() => {
      setPresentationPhase("versus");
      playImpact();
    }, 2450);
    return () => window.clearTimeout(timer);
  }, [playImpact, presentationPhase, selectedBoss]);

  useEffect(() => {
    if (!selectedBoss || !soundEnabled || !("speechSynthesis" in window)) return;
    const timer = window.setTimeout(() => {
      const announcement = new SpeechSynthesisUtterance(`${selectedBoss.name} WINS`);
      announcement.lang = "en-US";
      announcement.rate = 0.76;
      announcement.pitch = 0.42;
      announcement.volume = 1;
      const voices = window.speechSynthesis.getVoices();
      const deepEnglishVoice = voices.find((voice) =>
        voice.lang.toLowerCase().startsWith("en") &&
        /david|mark|daniel|male|guy/i.test(voice.name)
      ) ?? voices.find((voice) => voice.lang.toLowerCase().startsWith("en"));
      if (deepEnglishVoice) announcement.voice = deepEnglishVoice;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(announcement);
    }, 420);
    return () => window.clearTimeout(timer);
  }, [selectedBoss, soundEnabled]);

  useEffect(() => () => {
    stopEpicMusic();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    void audioContextRef.current?.close();
  }, [stopEpicMusic]);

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
              role="button"
              onClick={() => selectBoss(boss)}
              onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); selectBoss(boss); } }}
              className="group relative w-full max-w-[420px] cursor-pointer overflow-hidden bg-transparent transition-transform duration-500 ease-out hover:-translate-y-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e3ad70] motion-reduce:transform-none motion-reduce:transition-none"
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

            </article>
          ))}
        </section>

      </div>

      {selectedBoss && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Presentación de ${selectedBoss.name}`}
          className="fixed inset-0 z-[100] flex min-h-[100svh] items-center justify-center overflow-y-auto bg-[#05060b] px-4 py-8 text-white"
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,rgba(113,28,35,0.48),transparent_58%),linear-gradient(135deg,#090d19_0%,#09070c_55%,#17090c_100%)]" />
            <div className="absolute -bottom-32 left-0 h-72 w-full bg-[radial-gradient(ellipse_at_center,rgba(175,39,26,0.3),transparent_68%)] blur-2xl" />
            <div className="absolute left-1/2 top-0 h-px w-[80vw] -translate-x-1/2 bg-gradient-to-r from-transparent via-red-500/70 to-transparent" />
          </div>

          <button
            type="button"
            onClick={closePresentation}
            aria-label="Cerrar presentación"
            className="absolute right-5 top-5 z-30 flex h-11 w-11 items-center justify-center border border-white/20 bg-black/50 text-white transition hover:border-red-400 hover:text-red-300"
          >
            <X size={20} />
          </button>
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? "Silenciar presentación" : "Activar sonido"}
            className="absolute right-20 top-5 z-30 flex h-11 items-center gap-2 border border-white/20 bg-black/50 px-3 text-xs font-bold tracking-wider text-white transition hover:border-amber-300"
          >
            {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
            <span className="hidden sm:inline">{soundEnabled ? "SONIDO ON" : "SONIDO OFF"}</span>
          </button>

          <div className="relative z-10 mx-auto grid w-full max-w-6xl items-center gap-6 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="order-2 flex flex-col items-center text-center lg:order-1 lg:items-start lg:text-left">
              <p className="text-[10px] font-black tracking-[0.42em] text-red-300 sm:text-xs">
                PEAKSCORE · ARENA DE DESAFÍOS
              </p>
              <div className="mt-5 h-px w-24 bg-gradient-to-r from-red-500 to-transparent" />
              {presentationPhase === "reveal" ? (
                <>
                  <p className="mt-6 text-xs font-bold tracking-[0.34em] text-amber-200/80">
                    GUARDIÁN SELECCIONADO
                  </p>
                  <h2
                    key={selectedBoss.id}
                    className="mt-3 animate-[bossReveal_900ms_cubic-bezier(.16,1,.3,1)_both] text-4xl font-black uppercase leading-[0.95] tracking-tight text-white drop-shadow-[0_5px_25px_rgba(220,40,35,0.7)] sm:text-6xl lg:text-7xl"
                    style={{ fontFamily: "var(--font-name-epic-rpg), Georgia, serif" }}
                  >
                    {selectedBoss.name}
                  </h2>
                  <p className="mt-4 max-w-xl text-sm font-bold tracking-[0.2em] text-red-200 sm:text-base">
                    {selectedBoss.title}
                  </p>
                  <p className="mt-6 text-[11px] font-semibold tracking-[0.3em] text-white/50">
                    PREPÁRATE PARA EL COMBATE
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-6 text-xs font-bold tracking-[0.34em] text-amber-200/80">
                    ENFRENTAMIENTO CONFIRMADO
                  </p>
                  <div className="mt-5 flex w-full items-center justify-center gap-3 sm:gap-6 lg:justify-start">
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
                  <p className="mt-6 text-sm text-white/65">{selectedBoss.description}</p>
                  <p className="mt-5 text-[10px] font-bold tracking-[0.28em] text-amber-200">
                    DIFICULTAD · {selectedBoss.difficulty}
                  </p>
                  <button
                    type="button"
                    onClick={closePresentation}
                    className="mt-8 border border-red-400/80 bg-red-700/20 px-7 py-3 text-xs font-black tracking-[0.2em] text-white shadow-[0_0_28px_rgba(185,28,28,0.22)] transition hover:bg-red-600/40"
                  >
                    VOLVER A LA SELECCIÓN
                  </button>
                </>
              )}
            </div>

            <div className="order-1 flex min-h-[42vh] items-center justify-center lg:order-2 lg:min-h-[72vh]">
              <div
                key={selectedBoss.id + presentationPhase}
                className={`relative h-[44vh] w-full max-w-[520px] animate-[bossReveal_900ms_cubic-bezier(.16,1,.3,1)_both] sm:h-[58vh] lg:h-[76vh] ${presentationPhase === "versus" ? "drop-shadow-[0_0_45px_rgba(220,38,38,0.35)]" : "drop-shadow-[0_0_28px_rgba(255,255,255,0.14)]"}`}
              >
                <Image
                  src={selectedBoss.image}
                  alt={selectedBoss.name}
                  fill
                  priority
                  sizes="(max-width: 1023px) 90vw, 48vw"
                  className="object-contain"
                />
              </div>
            </div>
          </div>
          <style jsx>{`
            @keyframes bossReveal {
              0% { opacity: 0; transform: translateY(34px) scale(.88); filter: blur(10px); }
              65% { opacity: 1; filter: blur(0); }
              100% { opacity: 1; transform: translateY(0) scale(1); }
            }
          `}</style>
        </div>
      )}
    </main>
  );
}
