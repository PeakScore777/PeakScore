"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import AvatarCanvas from "@/components/avatar/AvatarCanvas";
import {
  DEFAULT_AVATAR,
  sanitizeAvatarConfig,
  type AvatarConfig,
  type LpcCatalog,
} from "@/lib/avatar/lpc-catalog";
import { loadCatalog } from "@/lib/avatar/lpc-renderer";
import { loadShop, lockedPieces, usableItems } from "@/lib/avatar/avatar-shop";

type BossDifficulty = "DIFÍCIL" | "EXPERTO";
type Boss = {
  id: string;
  name: string;
  title: string;
  image: string;
  fightImage: string;
  difficulty: BossDifficulty;
  description: string;
  announcerAudio: string;
  characterSfx?: string;
};

type ArenaTheme = {
  background: string;
  glow: string;
};

const BOSSES: Boss[] = [
  { id: "minotauro", name: "MINOTAURO", title: "EL SEÑOR DEL LABERINTO", image: "/images/battle/bosses/minotauro.webp", fightImage: "/images/battle/bosses/minotauro-fight.webp", difficulty: "DIFÍCIL", description: "Adéntrate en un laberinto sin salida y demuestra que puedes encontrar la respuesta incluso cuando todos los caminos parecen iguales.", announcerAudio: "/audio/battle/announcer/minotauro.mp3", characterSfx: "/audio/battle/character-sfx/minotauro-sound.wav" },
  { id: "ciclope", name: "CÍCLOPE", title: "EL OJO DE LA MONTAÑA", image: "/images/battle/bosses/ciclope.webp", fightImage: "/images/battle/bosses/ciclope-fight.webp", difficulty: "DIFÍCIL", description: "Su único ojo no deja escapar ningún detalle. Analiza cada pista y supera sus desafíos de precisión y razonamiento.", announcerAudio: "/audio/battle/announcer/ciclope.mp3", characterSfx: "/audio/battle/character-sfx/ciclope-sound.wav" },
  { id: "necrofago", name: "NECRÓFAGO", title: "EL DEVORADOR DE ALMAS", image: "/images/battle/bosses/necrofago.webp", fightImage: "/images/battle/bosses/necrofago-fight.webp", difficulty: "DIFÍCIL", description: "Enfrenta preguntas que pondrán a prueba tu memoria y tu capacidad para conectar ideas bajo presión.", announcerAudio: "/audio/battle/announcer/necrofago.mp3", characterSfx: "/audio/battle/character-sfx/necrofago-sound.mp3" },
  { id: "licantro", name: "LICÁNTROPO", title: "AULLIDO DEL ETERNO", image: "/images/battle/bosses/licantro.webp", fightImage: "/images/battle/bosses/licantro-fight.webp", difficulty: "DIFÍCIL", description: "La noche es su territorio. Mantén la concentración, identifica patrones y resuelve cada reto antes de que te alcance.", announcerAudio: "/audio/battle/announcer/licantro.mp3", characterSfx: "/audio/battle/character-sfx/licantro-sound.wav" },
  { id: "dracula", name: "DRÁCULA", title: "EL SEÑOR DE LA NOCHE", image: "/images/battle/bosses/dracula.webp", fightImage: "/images/battle/bosses/dracula-fight.webp", difficulty: "DIFÍCIL", description: "Su elegancia es una trampa: solo una mente estratégica podrá atravesar sus preguntas y resistir la oscuridad.", announcerAudio: "/audio/battle/announcer/dracula.mp3", characterSfx: "/audio/battle/character-sfx/dracula-sound.mp3" },
  { id: "terrakor", name: "TERRAKOR", title: "EL TITÁN DE LA TIERRA", image: "/images/battle/bosses/terrakor.webp", fightImage: "/images/battle/bosses/terrakor-fight.webp", difficulty: "DIFÍCIL", description: "Una fortaleza de roca pondrá a prueba tus fundamentos. Construye tu respuesta paso a paso y no cedas terreno.", announcerAudio: "/audio/battle/announcer/terrakor.mp3", characterSfx: "/audio/battle/character-sfx/terrakor-sound.mp3" },
  { id: "zeus", name: "ZEUS", title: "EL SEÑOR DEL TRUENO", image: "/images/battle/bosses/zeus.webp", fightImage: "/images/battle/bosses/zeus-fight.webp", difficulty: "EXPERTO", description: "El poder del Olimpo exige dominio absoluto. Resuelve problemas complejos y demuestra precisión en cada decisión.", announcerAudio: "/audio/battle/announcer/zeus.mp3" },
  { id: "susanoo", name: "SUSANOO", title: "EL GUARDIÁN DE LA TORMENTA", image: "/images/battle/bosses/susanoo.webp", fightImage: "/images/battle/bosses/susanoo-fight.webp", difficulty: "EXPERTO", description: "Atraviesa una tormenta de desafíos avanzados donde cada decisión cuenta y no hay espacio para la duda.", announcerAudio: "/audio/battle/announcer/susanoo.mp3", characterSfx: "/audio/battle/character-sfx/susanoo-sound.mp3" },
  { id: "medusa", name: "MEDUSA", title: "LA MIRADA PETRIFICANTE", image: "/images/battle/bosses/medusa.webp", fightImage: "/images/battle/bosses/medusa-fight.webp", difficulty: "EXPERTO", description: "No te quedes paralizado ante sus enigmas. Observa con cuidado, interpreta la información y encuentra la solución.", announcerAudio: "/audio/battle/announcer/medusa.mp3" },
  { id: "anubis", name: "ANUBIS", title: "EL JUEZ DEL INFRAMUNDO", image: "/images/battle/bosses/anubis.webp", fightImage: "/images/battle/bosses/anubis-fight.webp", difficulty: "EXPERTO", description: "Cada respuesta será pesada en su balanza. Demuestra un razonamiento sólido y supera su juicio final.", announcerAudio: "/audio/battle/announcer/anubis.mp3" },
  { id: "leviatan", name: "LEVIATÁN", title: "EL ABISMO VIVIENTE", image: "/images/battle/bosses/leviatan.webp", fightImage: "/images/battle/bosses/leviatan-fight.webp", difficulty: "EXPERTO", description: "Desciende a un océano de preguntas exigentes y conserva la calma para encontrar la respuesta correcta.", announcerAudio: "/audio/battle/announcer/leviatan.mp3" },
  { id: "atlas", name: "ATLAS", title: "EL GOLEM COLOSAL", image: "/images/battle/bosses/atlas.webp", fightImage: "/images/battle/bosses/atlas-fight.webp", difficulty: "EXPERTO", description: "Este golem colosal sostiene el peso del mundo. Enfrenta sus pruebas más exigentes combinando conocimientos, estrategia y precisión.", announcerAudio: "/audio/battle/announcer/atlas.mp3" },
  { id: "xen-arion", name: "XENARION", title: "EL VISITANTE ESTELAR", image: "/images/battle/bosses/xenarion.webp", fightImage: "/images/battle/bosses/xenarion-fight.webp", difficulty: "EXPERTO", description: "Un desafío fuera de este mundo: conecta conceptos, piensa de forma crítica y demuestra hasta dónde llega tu conocimiento.", announcerAudio: "/audio/battle/announcer/xenarion.mp3" },
];

const ARENA_THEMES: Record<string, ArenaTheme> = {
  minotauro: {
    background: "radial-gradient(ellipse at 70% 36%, rgba(255,151,52,.34), transparent 35%), radial-gradient(ellipse at 82% 82%, rgba(111,36,13,.52), transparent 42%), linear-gradient(135deg, #26130d 0%, #68401f 48%, #170d0b 100%)",
    glow: "#f08a32",
  },
  ciclope: {
    background: "radial-gradient(ellipse at 73% 25%, rgba(214,91,66,.38), transparent 34%), radial-gradient(ellipse at 85% 80%, rgba(44,100,124,.46), transparent 45%), linear-gradient(135deg, #172536 0%, #52616c 52%, #101923 100%)",
    glow: "#e36f50",
  },
  necrofago: {
    background: "radial-gradient(ellipse at 74% 26%, rgba(89,255,116,.36), transparent 34%), radial-gradient(ellipse at 82% 80%, rgba(18,111,65,.55), transparent 45%), linear-gradient(135deg, #071811 0%, #174a32 52%, #050d0b 100%)",
    glow: "#52ed79",
  },
  licantro: {
    background: "radial-gradient(ellipse at 76% 22%, rgba(236,42,67,.43), transparent 32%), radial-gradient(ellipse at 78% 78%, rgba(39,66,105,.48), transparent 48%), linear-gradient(135deg, #11121e 0%, #42202e 54%, #090b13 100%)",
    glow: "#e83b56",
  },
  dracula: {
    background: "radial-gradient(ellipse at 76% 26%, rgba(245,33,62,.42), transparent 34%), radial-gradient(ellipse at 85% 80%, rgba(99,12,35,.55), transparent 46%), linear-gradient(135deg, #170914 0%, #4b1428 52%, #09070d 100%)",
    glow: "#fa3654",
  },
  terrakor: {
    background: "radial-gradient(ellipse at 76% 25%, rgba(255,180,49,.38), transparent 34%), radial-gradient(ellipse at 82% 82%, rgba(165,67,22,.52), transparent 44%), linear-gradient(135deg, #20160e 0%, #594020 50%, #0d0a08 100%)",
    glow: "#ffad36",
  },
  zeus: {
    background: "radial-gradient(ellipse at 76% 23%, rgba(70,172,255,.48), transparent 34%), radial-gradient(ellipse at 80% 80%, rgba(33,76,177,.52), transparent 46%), linear-gradient(135deg, #0b1732 0%, #174b88 52%, #080d20 100%)",
    glow: "#55b8ff",
  },
  susanoo: {
    background: "radial-gradient(ellipse at 72% 22%, rgba(68,211,255,.42), transparent 33%), radial-gradient(ellipse at 82% 80%, rgba(41,65,175,.55), transparent 45%), linear-gradient(135deg, #0b1028 0%, #183b78 50%, #070c1c 100%)",
    glow: "#54d5ff",
  },
  medusa: {
    background: "radial-gradient(ellipse at 76% 25%, rgba(104,238,111,.36), transparent 33%), radial-gradient(ellipse at 82% 82%, rgba(27,103,73,.54), transparent 46%), linear-gradient(135deg, #101c16 0%, #24533b 50%, #080e0b 100%)",
    glow: "#91e46a",
  },
  anubis: {
    background: "radial-gradient(ellipse at 76% 24%, rgba(190,107,255,.4), transparent 33%), radial-gradient(ellipse at 82% 82%, rgba(113,53,179,.48), transparent 45%), linear-gradient(135deg, #170e2a 0%, #442269 52%, #090713 100%)",
    glow: "#bd83ff",
  },
  leviatan: {
    background: "radial-gradient(ellipse at 76% 22%, rgba(55,201,255,.42), transparent 34%), radial-gradient(ellipse at 82% 84%, rgba(16,74,154,.58), transparent 48%), linear-gradient(135deg, #071b2b 0%, #124c7a 52%, #050c19 100%)",
    glow: "#43c9ff",
  },
  atlas: {
    background: "radial-gradient(ellipse at 75% 24%, rgba(255,213,101,.4), transparent 34%), radial-gradient(ellipse at 85% 82%, rgba(125,91,34,.55), transparent 46%), linear-gradient(135deg, #1d1b20 0%, #59472c 52%, #0a0b12 100%)",
    glow: "#f3ce68",
  },
  "xen-arion": {
    background: "radial-gradient(ellipse at 75% 24%, rgba(129,255,63,.4), transparent 34%), radial-gradient(ellipse at 82% 82%, rgba(128,44,208,.52), transparent 46%), linear-gradient(135deg, #160d2c 0%, #4b267b 52%, #080b19 100%)",
    glow: "#8cff47",
  },
};

const AVATAR_DRAFT_KEY = "peakscore.avatar.draft.v1";

type EquippedAvatar = {
  catalog: LpcCatalog;
  config: AvatarConfig;
};

/** Recupera exactamente el aspecto equipado en el editor: borrador válido, avatar guardado o kit inicial. */
function EquippedPlayerSprite() {
  const [equipped, setEquipped] = useState<EquippedAvatar | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadEquippedAvatar() {
      try {
        const [catalog, shop] = await Promise.all([loadCatalog(), loadShop()]);
        let remoteConfig: AvatarConfig | null = null;
        let ownedItems: string[] = [];

        try {
          const response = await fetch("/api/profile/avatar", { cache: "no-store" });
          if (response.ok) {
            const body = (await response.json()) as { config?: unknown; ownedItems?: string[] };
            remoteConfig = sanitizeAvatarConfig(catalog, body.config);
            ownedItems = Array.isArray(body.ownedItems) ? body.ownedItems : [];
          }
        } catch {
          // El borrador local sigue permitiendo mostrar el personaje del editor sin conexión.
        }

        let rawDraft: unknown = null;
        try {
          const raw = window.localStorage.getItem(AVATAR_DRAFT_KEY);
          rawDraft = raw ? JSON.parse(raw) : null;
        } catch {
          rawDraft = null;
        }

        const usable = usableItems(shop, ownedItems);
        const draft = sanitizeAvatarConfig(catalog, rawDraft);
        const validDraft = draft && lockedPieces(draft, usable, catalog).length === 0 ? draft : null;
        const starter = sanitizeAvatarConfig(catalog, shop.starter) ?? sanitizeAvatarConfig(catalog, DEFAULT_AVATAR);
        const config = validDraft ?? remoteConfig ?? starter;

        if (!cancelled && config) setEquipped({ catalog, config });
      } catch (error) {
        console.error("No se pudo cargar el personaje equipado para la batalla.", error);
      }
    }

    void loadEquippedAvatar();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!equipped) {
    return <div aria-label="Cargando personaje equipado" className="h-[min(66vw,420px)] w-[min(66vw,420px)] animate-pulse rounded-full bg-white/[0.04]" />;
  }

  return (
    <AvatarCanvas
      catalog={equipped.catalog}
      config={equipped.config}
      animation="idle"
      direction={3}
      scale={5}
      className="max-w-full drop-shadow-[0_16px_24px_rgba(0,0,0,.7)]"
      label="Tu personaje equipado, mirando hacia el guardián"
    />
  );
}

export default function BattleArena() {
  const [selectedBossId, setSelectedBossId] = useState("licantro");
  const rosterRef = useRef<HTMLDivElement | null>(null);
  const selectedThumbRef = useRef<HTMLButtonElement | null>(null);
  const selectionAudioRef = useRef<HTMLAudioElement | null>(null);
  const selectedBoss = BOSSES.find((boss) => boss.id === selectedBossId) ?? BOSSES[0];
  const activeIndex = BOSSES.findIndex((boss) => boss.id === selectedBoss.id);
  const arenaTheme = ARENA_THEMES[selectedBoss.id] ?? ARENA_THEMES.minotauro;

  useEffect(() => {
    const roster = rosterRef.current;
    const selectedThumb = selectedThumbRef.current;
    if (!roster || !selectedThumb) return;

    const rosterBounds = roster.getBoundingClientRect();
    const thumbBounds = selectedThumb.getBoundingClientRect();
    const targetScrollLeft =
      roster.scrollLeft +
      thumbBounds.left -
      rosterBounds.left -
      (roster.clientWidth - thumbBounds.width) / 2;

    roster.scrollTo({ left: targetScrollLeft, behavior: "smooth" });
  }, [selectedBossId]);

  useEffect(() => {
    return () => {
      const currentAudio = selectionAudioRef.current;
      currentAudio?.pause();
      selectionAudioRef.current = null;
    };
  }, []);

  const stopSelectionAudio = () => {
    const currentAudio = selectionAudioRef.current;
    if (!currentAudio) return;
    currentAudio.pause();
    currentAudio.currentTime = 0;
    selectionAudioRef.current = null;
  };

  const playBossAudioSequence = (boss: Boss) => {
    // Every new selection cancels both the previous announcer and its character effect.
    stopSelectionAudio();

    const announcer = new Audio(boss.announcerAudio);
    announcer.preload = "auto";
    announcer.volume = 1;
    selectionAudioRef.current = announcer;

    announcer.addEventListener("ended", () => {
      if (selectionAudioRef.current !== announcer) return;

      if (!boss.characterSfx) {
        selectionAudioRef.current = null;
        return;
      }

      // The character-specific sound starts only after the announcer has fully finished.
      const effect = new Audio(boss.characterSfx);
      effect.preload = "auto";
      effect.volume = 0.9;
      selectionAudioRef.current = effect;

      effect.addEventListener("ended", () => {
        if (selectionAudioRef.current === effect) selectionAudioRef.current = null;
      }, { once: true });

      void effect.play().catch((error: unknown) => {
        if (selectionAudioRef.current === effect) selectionAudioRef.current = null;
        console.warn("No se pudo reproducir el efecto de " + boss.name, error);
      });
    }, { once: true });

    void announcer.play().catch((error: unknown) => {
      if (selectionAudioRef.current === announcer) selectionAudioRef.current = null;
      console.warn("No se pudo reproducir el anuncio de " + boss.name, error);
    });
  };

  const selectBoss = (boss: Boss) => {
    setSelectedBossId(boss.id);
    playBossAudioSequence(boss);
  };

  const moveSelection = (direction: number) => {
    const nextIndex = (activeIndex + direction + BOSSES.length) % BOSSES.length;
    selectBoss(BOSSES[nextIndex]);
  };

  const handleRosterKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveSelection(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      moveSelection(1);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectBoss(BOSSES[0]);
    } else if (event.key === "End") {
      event.preventDefault();
      selectBoss(BOSSES[BOSSES.length - 1]);
    }
  };

  return (
    <main className="relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-[#070910] px-2 pb-3 pt-3 text-white sm:px-4 sm:pb-4 sm:pt-4 lg:px-6">
      <section
        aria-label={"Personaje equipado contra " + selectedBoss.name}
        className="relative mx-auto min-h-[430px] w-full max-w-[1900px] flex-1 overflow-hidden border border-white/10 bg-[#070910] shadow-[0_20px_80px_rgba(0,0,0,.5)] sm:min-h-[500px] lg:min-h-[560px]"
      >
        {/* Zona izquierda: siempre oscura para que destaque el personaje equipado. */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-[58%]"
          style={{
            backgroundImage: "linear-gradient(110deg, rgba(4,7,15,.99), rgba(12,17,30,.98)), repeating-linear-gradient(105deg, transparent 0 20px, rgba(255,255,255,.025) 20px 22px)",
          }}
        />
        {/* Zona derecha: el ambiente cambia con el guardián seleccionado. */}
        <div
          key={selectedBoss.id + "-arena"}
          aria-hidden="true"
          className="absolute inset-y-0 right-0 w-[64%] overflow-hidden transition-all duration-700"
          style={{
            clipPath: "polygon(15% 0, 100% 0, 100% 100%, 0 100%)",
            backgroundImage: arenaTheme.background,
          }}
        >
          <div
            className="absolute -right-[7%] top-[5%] h-[66%] w-[66%] rounded-full opacity-20 blur-[75px]"
            style={{ backgroundColor: arenaTheme.glow }}
          />
          <div className="absolute inset-0 opacity-[0.12]" style={{ backgroundImage: "repeating-linear-gradient(118deg, transparent 0 26px, rgba(255,255,255,.18) 27px, transparent 28px 52px)" }} />
          <div className="absolute inset-x-0 bottom-0 h-[28%] bg-gradient-to-t from-black/65 to-transparent" />
        </div>
        {/* División diagonal entre la zona del jugador y la del boss. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 z-[2] w-px -skew-x-[13deg] bg-white/25 shadow-[0_0_22px_rgba(255,255,255,.25)]" />

        {/* Personaje equipado del usuario: mira hacia la derecha, al enemigo. */}
        <div className="absolute inset-y-0 left-0 z-10 flex w-[49%] items-end justify-center pb-2 sm:pb-4">
          <div className="relative flex h-[88%] w-full max-w-[590px] items-center justify-center">
            <div aria-hidden="true" className="absolute bottom-[2%] h-7 w-[62%] rounded-[50%] bg-black/75 blur-xl" />
            <EquippedPlayerSprite />
          </div>
        </div>

        {/* Guardián seleccionado: sprite de combate mirando a la izquierda. */}
        <div className="absolute inset-y-0 right-0 z-10 flex w-[53%] items-end justify-center pb-2 sm:pb-4">
          <div key={selectedBoss.id} className="relative h-[96%] w-full max-w-[700px] animate-[fighterArrive_.55s_cubic-bezier(.16,1,.3,1)_both]">
            <Image
              src={selectedBoss.fightImage}
              alt={selectedBoss.name}
              fill
              priority
              sizes="(max-width: 639px) 60vw, (max-width: 1023px) 54vw, 48vw"
              className="object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,.55)]"
            />
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute bottom-[3%] h-7 w-[70%] rounded-[50%] bg-black/60 blur-xl" />
        </div>

        {/* Botón visual únicamente: la acción de iniciar se conectará después. */}
        <div className="absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2">
          <button
            type="button"
            disabled
            aria-label="Empezar combate (todavía no disponible)"
            className="min-w-[132px] cursor-default border-[3px] border-[#ffe08a] bg-gradient-to-b from-[#ffce43] via-[#e99a18] to-[#a94d0b] px-3 py-3 font-black tracking-[0.08em] text-[#24120a] shadow-[0_0_0_3px_rgba(20,12,8,.9),0_0_28px_rgba(255,174,42,.5),inset_0_2px_0_rgba(255,255,255,.45)] [font-family:var(--font-press-start)] text-[9px] sm:min-w-[190px] sm:px-5 sm:py-4 sm:text-xs"
          >
            EMPEZAR
          </button>
        </div>
      </section>

      {/* Selector compacto: conserva la elección de cualquiera de los 13 guardianes. */}
      <section aria-label="Selector de guardianes" className="relative z-20 mx-auto mt-2 w-full max-w-[1900px] shrink-0">
        <div className="relative flex items-center">
          <button
            type="button"
            aria-label="Guardián anterior"
            title="Anterior (←)"
            onClick={() => moveSelection(-1)}
            className="group z-30 flex h-16 w-8 shrink-0 items-center justify-center bg-transparent text-red-400 transition duration-200 hover:scale-110 hover:text-red-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 sm:h-20 sm:w-10"
          >
            <ChevronLeft size={32} strokeWidth={2.8} className="transition-transform group-hover:-translate-x-0.5" />
          </button>

          <div
            ref={rosterRef}
            className="boss-roster-scroll flex min-w-0 flex-1 items-end gap-2 overflow-x-auto px-2 pb-2 pt-3 sm:gap-3 sm:px-4"
            onKeyDown={handleRosterKeyDown}
          >
            {BOSSES.map((boss) => {
              const isActive = boss.id === selectedBoss.id;
              return (
                <button
                  key={boss.id}
                  ref={isActive ? selectedThumbRef : null}
                  type="button"
                  aria-label={"Seleccionar " + boss.name}
                  aria-pressed={isActive}
                  onClick={() => selectBoss(boss)}
                  className={"group relative mb-1 shrink-0 snap-center overflow-hidden border bg-[#10131d] transition-[height,width,opacity,filter,transform,border-color] duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 " +
                    (isActive
                      ? "h-[82px] w-[62px] -translate-y-1 border-amber-300 opacity-100 shadow-[0_0_15px_rgba(250,190,72,.55)] sm:h-[100px] sm:w-[76px]"
                      : "h-[70px] w-[52px] border-white/10 opacity-55 grayscale hover:scale-[1.04] hover:border-white/40 hover:opacity-100 hover:grayscale-0 sm:h-[86px] sm:w-[66px]")}
                >
                  <Image
                    src={boss.image}
                    alt=""
                    fill
                    sizes="76px"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  {isActive && <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-amber-300 shadow-[0_0_12px_rgba(255,205,90,.9)]" />}
                  <span className="absolute inset-x-0 bottom-0 truncate bg-black/75 px-0.5 py-0.5 text-[6px] font-black tracking-tight text-white sm:text-[7px]">
                    {boss.name}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-label="Siguiente guardián"
            title="Siguiente (→)"
            onClick={() => moveSelection(1)}
            className="group z-30 flex h-16 w-8 shrink-0 items-center justify-center bg-transparent text-red-400 transition duration-200 hover:scale-110 hover:text-red-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 sm:h-20 sm:w-10"
          >
            <ChevronRight size={32} strokeWidth={2.8} className="transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      </section>

      <style jsx>{`
        .boss-roster-scroll { scrollbar-width: none; scroll-snap-type: x mandatory; }
        .boss-roster-scroll::-webkit-scrollbar { display: none; }
        @keyframes fighterArrive {
          0% { opacity: 0; transform: translateX(26px) scale(.96); filter: blur(5px); }
          100% { opacity: 1; transform: translateX(0) scale(1); filter: blur(0); }
        }
      `}</style>
    </main>
  );
}
