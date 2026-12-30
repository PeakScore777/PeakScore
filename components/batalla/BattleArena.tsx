/* From Uiverse.io by KSAplay - https://uiverse.io/KSAplay/proud-bullfrog-29
 * MIT License, Copyright (c) KSAplay (Kenny)
 */
"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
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
};

const BOSSES: Boss[] = [
  { id: "minotauro", name: "MINOTAURO", title: "EL SEÑOR DEL LABERINTO", image: "/images/battle/bosses/minotauro.webp", fightImage: "/images/battle/bosses/minotauro-fight.webp", difficulty: "DIFÍCIL", description: "Adéntrate en un laberinto sin salida y demuestra que puedes encontrar la respuesta incluso cuando todos los caminos parecen iguales.", announcerAudio: "/audio/battle/announcer/minotauro.mp3", characterSfx: "/audio/battle/character-sfx/ciclope-sound.wav" },
  { id: "ciclope", name: "CÍCLOPE", title: "EL OJO DE LA MONTAÑA", image: "/images/battle/bosses/ciclope.webp", fightImage: "/images/battle/bosses/ciclope-fight.webp", difficulty: "DIFÍCIL", description: "Su único ojo no deja escapar ningún detalle. Analiza cada pista y supera sus desafíos de precisión y razonamiento.", announcerAudio: "/audio/battle/announcer/ciclope.mp3", characterSfx: "/audio/battle/character-sfx/minotauro-sound.wav" },
  { id: "necrofago", name: "NECRÓFAGO", title: "EL DEVORADOR DE ALMAS", image: "/images/battle/bosses/necrofago.webp", fightImage: "/images/battle/bosses/necrofago-fight.webp", difficulty: "DIFÍCIL", description: "Enfrenta preguntas que pondrán a prueba tu memoria y tu capacidad para conectar ideas bajo presión.", announcerAudio: "/audio/battle/announcer/necrofago.mp3", characterSfx: "/audio/battle/character-sfx/necrofago-sound.mp3" },
  { id: "licantro", name: "LICÁNTROPO", title: "AULLIDO DEL ETERNO", image: "/images/battle/bosses/licantro.webp", fightImage: "/images/battle/bosses/licantro-fight.webp", difficulty: "DIFÍCIL", description: "La noche es su territorio. Mantén la concentración, identifica patrones y resuelve cada reto antes de que te alcance.", announcerAudio: "/audio/battle/announcer/licantro.mp3", characterSfx: "/audio/battle/character-sfx/licantro-sound.wav" },
  { id: "dracula", name: "DRÁCULA", title: "EL SEÑOR DE LA NOCHE", image: "/images/battle/bosses/dracula.webp", fightImage: "/images/battle/bosses/dracula-fight.webp", difficulty: "DIFÍCIL", description: "Su elegancia es una trampa: solo una mente estratégica podrá atravesar sus preguntas y resistir la oscuridad.", announcerAudio: "/audio/battle/announcer/dracula.mp3", characterSfx: "/audio/battle/character-sfx/dracula-sound.mp3" },
  { id: "terrakor", name: "TERRAKOR", title: "EL TITÁN DE LA TIERRA", image: "/images/battle/bosses/terrakor.webp", fightImage: "/images/battle/bosses/terrakor-fight.webp", difficulty: "DIFÍCIL", description: "Una fortaleza de roca pondrá a prueba tus fundamentos. Construye tu respuesta paso a paso y no cedas terreno.", announcerAudio: "/audio/battle/announcer/terrakor.mp3", characterSfx: "/audio/battle/character-sfx/terrakor-sound.mp3" },
  { id: "zeus", name: "ZEUS", title: "EL SEÑOR DEL TRUENO", image: "/images/battle/bosses/zeus.webp", fightImage: "/images/battle/bosses/zeus-fight.webp", difficulty: "EXPERTO", description: "El poder del Olimpo exige dominio absoluto. Resuelve problemas complejos y demuestra precisión en cada decisión.", announcerAudio: "/audio/battle/announcer/zeus.mp3", characterSfx: "/audio/battle/character-sfx/zeus-sound.mp3" },
  { id: "susanoo", name: "SUSANOO", title: "EL GUARDIÁN DE LA TORMENTA", image: "/images/battle/bosses/susanoo.webp", fightImage: "/images/battle/bosses/susanoo-fight.webp", difficulty: "EXPERTO", description: "Atraviesa una tormenta de desafíos avanzados donde cada decisión cuenta y no hay espacio para la duda.", announcerAudio: "/audio/battle/announcer/susanoo.mp3", characterSfx: "/audio/battle/character-sfx/susanoo-sound.mp3" },
  { id: "medusa", name: "MEDUSA", title: "LA MIRADA PETRIFICANTE", image: "/images/battle/bosses/medusa.webp", fightImage: "/images/battle/bosses/medusa-fight.webp", difficulty: "EXPERTO", description: "No te quedes paralizado ante sus enigmas. Observa con cuidado, interpreta la información y encuentra la solución.", announcerAudio: "/audio/battle/announcer/medusa.mp3", characterSfx: "/audio/battle/character-sfx/medusa-sound.mp3" },
  { id: "anubis", name: "ANUBIS", title: "EL JUEZ DEL INFRAMUNDO", image: "/images/battle/bosses/anubis.webp", fightImage: "/images/battle/bosses/anubis-fight.webp", difficulty: "EXPERTO", description: "Cada respuesta será pesada en su balanza. Demuestra un razonamiento sólido y supera su juicio final.", announcerAudio: "/audio/battle/announcer/anubis.mp3", characterSfx: "/audio/battle/character-sfx/anubis-sound.wav" },
  { id: "leviatan", name: "LEVIATÁN", title: "EL ABISMO VIVIENTE", image: "/images/battle/bosses/leviatan.webp", fightImage: "/images/battle/bosses/leviatan-fight.webp", difficulty: "EXPERTO", description: "Desciende a un océano de preguntas exigentes y conserva la calma para encontrar la respuesta correcta.", announcerAudio: "/audio/battle/announcer/leviatan.mp3", characterSfx: "/audio/battle/character-sfx/leviatan-sound.mp3" },
  { id: "atlas", name: "ATLAS", title: "EL GOLEM COLOSAL", image: "/images/battle/bosses/atlas.webp", fightImage: "/images/battle/bosses/atlas-fight2.webp", difficulty: "EXPERTO", description: "Este golem colosal sostiene el peso del mundo. Enfrenta sus pruebas más exigentes combinando conocimientos, estrategia y precisión.", announcerAudio: "/audio/battle/announcer/atlas.mp3", characterSfx: "/audio/battle/character-sfx/atlas-sound.wav" },
  { id: "xen-arion", name: "XENARION", title: "EL VISITANTE ESTELAR", image: "/images/battle/bosses/xenarion.webp", fightImage: "/images/battle/bosses/xenarion-fight.webp", difficulty: "EXPERTO", description: "Un desafío fuera de este mundo: conecta conceptos, piensa de forma crítica y demuestra hasta dónde llega tu conocimiento.", announcerAudio: "/audio/battle/announcer/xenarion.mp3", characterSfx: "/audio/battle/character-sfx/xenarion-sound.mp3" },
];

const ARENA_THEMES: Record<string, ArenaTheme> = {
  minotauro: { background: "#713A1B" },
  ciclope: { background: "#536575" },
  necrofago: { background: "#14532D" },
  licantro: { background: "#9E142B" },
  dracula: { background: "#4A1020" },
  terrakor: { background: "#8A4B16" },
  zeus: { background: "#164B9A" },
  susanoo: { background: "#116C83" },
  medusa: { background: "#285F3B" },
  anubis: { background: "#54247B" },
  leviatan: { background: "#075985" },
  atlas: { background: "#79612E" },
  "xen-arion": { background: "#46207A" },
};

const AVATAR_DRAFT_KEY = "peakscore.avatar.draft.v1";

type EquippedAvatar = {
  catalog: LpcCatalog;
  config: AvatarConfig;
};

/** Recupera exactamente el aspecto equipado en el editor: borrador válido, avatar guardado o kit inicial. */
function EquippedPlayerSprite({ onReady }: { onReady: () => void }) {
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
        // Keep the page loader visible: the avatar has not been rendered yet.
      }
    }

    void loadEquippedAvatar();
    return () => {
      cancelled = true;
    };
  }, [onReady]);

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
      className="battle-player-sprite max-w-full drop-shadow-[0_16px_24px_rgba(0,0,0,.7)]"
      label="Tu personaje equipado, mirando hacia el guardián"
      onReady={onReady}
    />
  );
}

/* From Uiverse.io by anand_4957 - https://uiverse.io/anand_4957/moody-ladybug-99
 * MIT License, Copyright (c) anand_4957 (Anand Kotadiya)
 */
function BattlePageLoader() {
  return (
    <div className="ps-battle-loader-stage" role="status" aria-label="Preparando la batalla">
      <span className="sr-only">Preparando imágenes y sonidos de la batalla</span>
      <div className="ps-battle-loader" aria-hidden="true">
        <span><span /><span /><span /><span /></span>
        <div className="ps-battle-loader-base">
          <span />
          <div className="ps-battle-loader-face" />
        </div>
      </div>
      <div className="ps-battle-longfazers" aria-hidden="true">
        <span /><span /><span /><span />
      </div>
      <style jsx>{`
        .ps-battle-loader-stage {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          height: 100%;
          overflow: hidden;
          pointer-events: none;
          background: #070b13;
        }
        .ps-battle-loader {
          --ps-loader-color: #f4f4f4;
          position: absolute;
          top: 50%;
          margin-left: -50px;
          left: 50%;
          animation: psBattleSpeeder 0.4s linear infinite;
        }
        .ps-battle-loader > span {
          height: 5px;
          width: 35px;
          background: var(--ps-loader-color);
          position: absolute;
          top: -19px;
          left: 60px;
          border-radius: 2px 10px 1px 0;
        }
        .ps-battle-loader-base > span {
          position: absolute;
          width: 0;
          height: 0;
          border-top: 6px solid transparent;
          border-right: 100px solid var(--ps-loader-color);
          border-bottom: 6px solid transparent;
        }
        .ps-battle-loader-base > span:before {
          content: "";
          height: 22px;
          width: 22px;
          border-radius: 50%;
          background: var(--ps-loader-color);
          position: absolute;
          right: -110px;
          top: -16px;
        }
        .ps-battle-loader-base > span:after {
          content: "";
          position: absolute;
          width: 0;
          height: 0;
          border-top: 0 solid transparent;
          border-right: 55px solid var(--ps-loader-color);
          border-bottom: 16px solid transparent;
          top: -16px;
          right: -98px;
        }
        .ps-battle-loader-face {
          position: absolute;
          height: 12px;
          width: 20px;
          background: var(--ps-loader-color);
          border-radius: 20px 20px 0 0;
          transform: rotate(-40deg);
          right: -125px;
          top: -15px;
        }
        .ps-battle-loader-face:after {
          content: "";
          height: 12px;
          width: 12px;
          background: var(--ps-loader-color);
          right: 4px;
          top: 7px;
          position: absolute;
          transform: rotate(40deg);
          transform-origin: 50% 50%;
          border-radius: 0 0 0 2px;
        }
        .ps-battle-loader > span > span:nth-child(1),
        .ps-battle-loader > span > span:nth-child(2),
        .ps-battle-loader > span > span:nth-child(3),
        .ps-battle-loader > span > span:nth-child(4) {
          width: 30px;
          height: 1px;
          background: var(--ps-loader-color);
          position: absolute;
          animation: psBattleFazer1 0.2s linear infinite;
        }
        .ps-battle-loader > span > span:nth-child(2) {
          top: 3px;
          animation: psBattleFazer2 0.4s linear infinite;
        }
        .ps-battle-loader > span > span:nth-child(3) {
          top: 1px;
          animation: psBattleFazer3 0.4s linear infinite;
          animation-delay: -1s;
        }
        .ps-battle-loader > span > span:nth-child(4) {
          top: 4px;
          animation: psBattleFazer4 1s linear infinite;
          animation-delay: -1s;
        }
        @keyframes psBattleFazer1 {
          0% { left: 0; }
          100% { left: -80px; opacity: 0; }
        }
        @keyframes psBattleFazer2 {
          0% { left: 0; }
          100% { left: -100px; opacity: 0; }
        }
        @keyframes psBattleFazer3 {
          0% { left: 0; }
          100% { left: -50px; opacity: 0; }
        }
        @keyframes psBattleFazer4 {
          0% { left: 0; }
          100% { left: -150px; opacity: 0; }
        }
        @keyframes psBattleSpeeder {
          0% { transform: translate(2px, 1px) rotate(0deg); }
          10% { transform: translate(-1px, -3px) rotate(-1deg); }
          20% { transform: translate(-2px, 0) rotate(1deg); }
          30% { transform: translate(1px, 2px) rotate(0deg); }
          40% { transform: translate(1px, -1px) rotate(1deg); }
          50% { transform: translate(-1px, 3px) rotate(-1deg); }
          60% { transform: translate(-1px, 1px) rotate(0deg); }
          70% { transform: translate(3px, 1px) rotate(-1deg); }
          80% { transform: translate(-2px, -1px) rotate(1deg); }
          90% { transform: translate(2px, 1px) rotate(0deg); }
          100% { transform: translate(1px, -2px) rotate(-1deg); }
        }
        .ps-battle-longfazers {
          position: absolute;
          inset: 0;
        }
        .ps-battle-longfazers span {
          position: absolute;
          height: 2px;
          width: 20%;
          background: #f4f4f4;
        }
        .ps-battle-longfazers span:nth-child(1) {
          top: 20%;
          animation: psBattleLf 0.6s linear infinite;
          animation-delay: -5s;
        }
        .ps-battle-longfazers span:nth-child(2) {
          top: 40%;
          animation: psBattleLf2 0.8s linear infinite;
          animation-delay: -1s;
        }
        .ps-battle-longfazers span:nth-child(3) {
          top: 60%;
          animation: psBattleLf3 0.6s linear infinite;
        }
        .ps-battle-longfazers span:nth-child(4) {
          top: 80%;
          animation: psBattleLf4 0.5s linear infinite;
          animation-delay: -3s;
        }
        @keyframes psBattleLf {
          0% { left: 200%; }
          100% { left: -200%; opacity: 0; }
        }
        @keyframes psBattleLf2 {
          0% { left: 200%; }
          100% { left: -200%; opacity: 0; }
        }
        @keyframes psBattleLf3 {
          0% { left: 200%; }
          100% { left: -100%; opacity: 0; }
        }
        @keyframes psBattleLf4 {
          0% { left: 200%; }
          100% { left: -100%; opacity: 0; }
        }
      `}</style>
    </div>
  );
}

export default function BattleArena() {
  const [selectedBossId, setSelectedBossId] = useState("licantro");
  const [isBattlePreparing, setIsBattlePreparing] = useState(true);
  const [areBattleAssetsReady, setAreBattleAssetsReady] = useState(false);
  const [areRenderedBattleImagesReady, setAreRenderedBattleImagesReady] = useState(false);
  const [isEquippedAvatarReady, setIsEquippedAvatarReady] = useState(false);
  const renderedBattleImagesRef = useRef<Set<string>>(new Set());
  const markEquippedAvatarReady = useCallback(() => setIsEquippedAvatarReady(true), []);
  const markRenderedBattleImageReady = useCallback((src: string) => {
    renderedBattleImagesRef.current.add(src);
    if (renderedBattleImagesRef.current.size >= BOSSES.length + 1) {
      setAreRenderedBattleImagesReady(true);
    }
  }, []);
  const rosterRef = useRef<HTMLDivElement | null>(null);
  const selectedThumbRef = useRef<HTMLButtonElement | null>(null);
  const selectionAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioPoolRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const audioObjectUrlsRef = useRef<Map<string, string>>(new Map());
  // Keep decoded image elements alive so the browser doesn't discard their
  // decoded bitmaps between the loading screen and the first visible frame.
  const preparedImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const selectedBoss = BOSSES.find((boss) => boss.id === selectedBossId) ?? BOSSES[0];
  const activeIndex = BOSSES.findIndex((boss) => boss.id === selectedBoss.id);
  const arenaTheme = ARENA_THEMES[selectedBoss.id] ?? ARENA_THEMES.minotauro;

  useEffect(() => {
    document.body.classList.add("ps-battle-arena-active");
    return () => document.body.classList.remove("ps-battle-arena-active");
  }, []);

  useEffect(() => {
    if (areBattleAssetsReady && areRenderedBattleImagesReady && isEquippedAvatarReady) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- leave the loading gate only after all decoded assets are ready.
      setIsBattlePreparing(false);
    }
  }, [areBattleAssetsReady, areRenderedBattleImagesReady, isEquippedAvatarReady]);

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
  }, [selectedBossId, isBattlePreparing]);

  useEffect(() => {
    let cancelled = false;
    const cacheName = "peakscore-battle-assets-v3";
    const battleImages = Array.from(new Set(BOSSES.flatMap((boss) => [boss.image, boss.fightImage])));
    const battleAudio = Array.from(new Set(
      BOSSES.flatMap((boss) => [boss.announcerAudio, boss.characterSfx])
        .filter((src): src is string => Boolean(src)),
    ));
    const battleAssets = [...battleImages, ...battleAudio];

    const wait = (milliseconds: number) =>
      new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds));

    const ensureAssetCache = async (cache: Cache) => {
      const existing = await cache.keys();
      const cachedPaths = new Set(existing.map((request) => new URL(request.url).pathname));
      const pending = battleAssets.filter((src) => !cachedPaths.has(src));
      let cursor = 0;

      const worker = async () => {
        while (!cancelled && cursor < pending.length) {
          const src = pending[cursor++];
          if (!src) continue;

          let lastError: unknown = null;
          for (let attempt = 0; attempt < 3 && !cancelled; attempt += 1) {
            try {
              // Bypass the worker's cache handler; write one complete response ourselves.
              const response = await fetch(src, {
                credentials: "same-origin",
                cache: "force-cache",
                headers: { "x-peakscore-battle-warmup": "1" },
              });
              if (!response.ok || response.type !== "basic") {
                throw new Error("No se pudo descargar " + src);
              }
              // Cache quota/storage failures must not block media decoding;
              // the browser can still serve the already-fetched HTTP resource.
              try {
                await cache.put(src, response.clone());
              } catch {
                // Continue to the image/audio readiness checks below.
              }
              lastError = null;
              break;
            } catch (error) {
              lastError = error;
              if (attempt < 2) await wait(350 * (attempt + 1));
            }
          }
          if (lastError) throw lastError;
        }
      };

      await Promise.all(
        Array.from({ length: Math.min(6, pending.length) }, () => worker()),
      );
    };

    const decodeImage = async (src: string) => {
      const retained = preparedImagesRef.current.get(src);
      if (retained?.complete && retained.naturalWidth > 0) return;

      for (let attempt = 0; attempt < 3 && !cancelled; attempt += 1) {
        const image = new window.Image();
        image.decoding = "async";
        image.src = src;
        try {
          // Keep the decoded element alive through the first visible render.
          await image.decode();
          if (!cancelled) preparedImagesRef.current.set(src, image);
          return;
        } catch (error) {
          if (attempt === 2) throw error;
          await wait(250 * (attempt + 1));
        }
      }
    };

    const prepareAudio = async (src: string) => {
      const existing = audioPoolRef.current.get(src);
      if (existing && existing.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA) return;

      for (let attempt = 0; attempt < 3 && !cancelled; attempt += 1) {
        let objectUrl: string | null = null;
        let audio: HTMLAudioElement | null = null;

        try {
          // Read the complete file before declaring it ready. canplaythrough alone
          // is only a browser estimate and can fire while more bytes are pending.
          const response = await fetch(src, {
            credentials: "same-origin",
            cache: "force-cache",
          });
          if (!response.ok) throw new Error("No se pudo descargar el audio " + src);
          const audioBlob = await response.blob();
          if (!audioBlob.size) throw new Error("El audio está vacío: " + src);

          objectUrl = URL.createObjectURL(audioBlob);
          audio = new Audio();
          audio.preload = "auto";
          audio.src = objectUrl;

          await new Promise<void>((resolve, reject) => {
            let settled = false;
            const cleanup = () => {
              audio?.removeEventListener("canplaythrough", onReady);
              audio?.removeEventListener("loadeddata", onProgress);
              audio?.removeEventListener("progress", onProgress);
              audio?.removeEventListener("error", onError);
            };
            const finish = (error?: Error) => {
              if (settled) return;
              settled = true;
              cleanup();
              if (error) reject(error);
              else resolve();
            };
            const onReady = () => {
              if (audio && audio.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA) finish();
            };
            const onProgress = () => {
              if (audio && audio.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA) finish();
            };
            const onError = () => finish(new Error("No se pudo decodificar el audio " + src));

            audio?.addEventListener("canplaythrough", onReady);
            audio?.addEventListener("loadeddata", onProgress);
            audio?.addEventListener("progress", onProgress);
            audio?.addEventListener("error", onError);
            audio?.load();
            onProgress();
          });

          if (cancelled || !audio || !objectUrl) {
            audio?.pause();
            if (objectUrl) URL.revokeObjectURL(objectUrl);
            return;
          }

          // Keep both the ready media element and its in-memory file. Playback
          // uses this exact element, so selecting a boss never starts a new fetch.
          audioPoolRef.current.set(src, audio);
          audioObjectUrlsRef.current.set(src, objectUrl);
          return;
        } catch (error) {
          audio?.pause();
          if (objectUrl) URL.revokeObjectURL(objectUrl);
          if (attempt === 2) throw error;
          await wait(300 * (attempt + 1));
        }
      }
    };
    const runWithConcurrency = async (
      items: string[],
      concurrency: number,
      task: (src: string) => Promise<void>,
    ) => {
      let cursor = 0;
      const worker = async () => {
        while (!cancelled && cursor < items.length) {
          const src = items[cursor++];
          if (src) await task(src);
        }
      };
      await Promise.all(
        Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
      );
    };

    const prepareEverything = async () => {
      while (!cancelled) {
        try {
          if ("serviceWorker" in navigator) {
            try {
              await navigator.serviceWorker.register("/battle-assets-sw.js", {
                scope: "/",
                updateViaCache: "none",
              });
              await navigator.serviceWorker.ready;
            } catch {
              // Direct same-origin requests still prepare the assets if SW is unavailable.
            }
          }

          if ("caches" in window) {
            try {
              const cache = await caches.open(cacheName);
              await ensureAssetCache(cache);
            } catch (cacheError) {
              // Cache Storage can be unavailable in restricted browser modes.
              // The real media decode/playability checks below remain mandatory.
              console.warn("La caché persistente no está disponible; preparando recursos desde el navegador.", cacheError);
            }
          }

          // Cache presence is not readiness: decode every image and make each
          // announcement/effect fully playable before the page is revealed.
          await Promise.all([
            runWithConcurrency(battleImages, 6, decodeImage),
            runWithConcurrency(battleAudio, 4, prepareAudio),
          ]);

          if (!cancelled) {
            setAreBattleAssetsReady(true);
          }
          return;
        } catch (error) {
          if (cancelled) return;
          console.warn("La batalla sigue preparando recursos; se volverá a intentar.", error);
          // Keep the loading page visible. A transient network interruption must
          // never reveal an arena with missing images or audio.
          await wait(1000);
        }
      }
    };

    const audioPool = audioPoolRef.current;
    const audioObjectUrls = audioObjectUrlsRef.current;
    const preparedImages = preparedImagesRef.current;
    void prepareEverything();

    return () => {
      cancelled = true;
      for (const audio of audioPool.values()) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      }
      audioPool.clear();
      for (const objectUrl of audioObjectUrls.values()) {
        URL.revokeObjectURL(objectUrl);
      }
      audioObjectUrls.clear();
      preparedImages.clear();
    };
  }, []);

  useEffect(() => {
    const audioPool = audioPoolRef.current;
    return () => {
      const currentAudio = selectionAudioRef.current;
      currentAudio?.pause();
      selectionAudioRef.current = null;
      for (const audio of audioPool.values()) {
        audio.pause();
      }
      audioPool.clear();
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
    // Stop the previous boss before reusing the already-prepared media elements.
    stopSelectionAudio();

    const effect = boss.characterSfx
      ? audioPoolRef.current.get(boss.characterSfx) ?? new Audio(boss.characterSfx)
      : null;
    if (effect) {
      effect.pause();
      effect.currentTime = 0;
      effect.volume = 0.9;
      effect.preload = "auto";
      if (!audioPoolRef.current.has(boss.characterSfx!)) {
        effect.load();
        audioPoolRef.current.set(boss.characterSfx!, effect);
      }
      effect.addEventListener("ended", () => {
        if (selectionAudioRef.current === effect) selectionAudioRef.current = null;
      }, { once: true });
    }

    const announcer =
      audioPoolRef.current.get(boss.announcerAudio) ?? new Audio(boss.announcerAudio);
    announcer.pause();
    announcer.currentTime = 0;
    announcer.volume = 1;
    announcer.preload = "auto";
    if (!audioPoolRef.current.has(boss.announcerAudio)) {
      announcer.load();
      audioPoolRef.current.set(boss.announcerAudio, announcer);
    }
    selectionAudioRef.current = announcer;

    announcer.addEventListener("ended", () => {
      if (selectionAudioRef.current !== announcer) return;

      if (!effect) {
        selectionAudioRef.current = null;
        return;
      }

      // Leviatan's roar (and every boss effect) is already decoded and waiting.
      selectionAudioRef.current = effect;
      effect.currentTime = 0;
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
    <div className="battle-arena-shell relative flex h-[calc(100dvh-72px)] min-h-[calc(100dvh-72px)] w-full overflow-hidden bg-[#070b13]">
    <main
      aria-hidden={isBattlePreparing}
      style={{ visibility: isBattlePreparing ? "hidden" : "visible" }}
      className="battle-arena-page relative isolate flex h-full w-full min-h-0 flex-col overflow-hidden bg-[#070910] px-2 pb-1 pt-3 text-white sm:px-4 sm:pb-1 sm:pt-4 lg:px-6"
    >
      <section
        aria-label={"Personaje equipado contra " + selectedBoss.name}
        className="battle-stage relative mx-auto min-h-[430px] w-full max-w-[1900px] flex-1 overflow-hidden border border-white/10 bg-[#070910] shadow-[0_20px_80px_rgba(0,0,0,.5)] sm:min-h-[500px] lg:min-h-[560px]"
      >
        {/* Zona izquierda: siempre oscura para que destaque el personaje equipado. */}
        <div
          aria-hidden="true"
          className="battle-player-backdrop absolute inset-y-0 left-0 w-1/2"
          style={{ backgroundColor: "#080B14" }}
        />
        {/* Zona derecha: el ambiente cambia con el guardián seleccionado. */}
        <div
          key={selectedBoss.id + "-arena"}
          aria-hidden="true"
          className="battle-boss-backdrop absolute inset-y-0 right-0 w-1/2 overflow-hidden transition-colors duration-500"
          style={{ backgroundColor: arenaTheme.background }}
        />

        {/* Personaje equipado del usuario: mira hacia la derecha, al enemigo. */}
        <div className="battle-player absolute inset-y-0 left-0 z-10 flex w-[49%] items-end justify-center pb-2 sm:pb-4">
          <div className="battle-player-frame relative flex h-[88%] w-full max-w-[590px] items-center justify-center">
            <div aria-hidden="true" className="absolute bottom-[2%] h-7 w-[62%] rounded-[50%] bg-black/75 blur-xl" />
            <EquippedPlayerSprite onReady={markEquippedAvatarReady} />
          </div>
        </div>

        {/* Guardián seleccionado: sprite de combate mirando a la izquierda. */}
        <div className="battle-boss absolute inset-y-0 right-0 z-10 flex w-[53%] items-end justify-center pb-2 sm:pb-4">
          <div key={selectedBoss.id} className="battle-boss-frame relative h-[82%] w-full max-w-[600px] animate-[fighterArrive_.55s_cubic-bezier(.16,1,.3,1)_both]">
            <Image
              src={selectedBoss.fightImage}
              alt={selectedBoss.name}
              fill
              preload
              fetchPriority="high"
              decoding="async"
              sizes="(max-width: 639px) 60vw, (max-width: 1023px) 54vw, 48vw"
              unoptimized
              onLoad={(event) => {
                const image = event.currentTarget;
                void image.decode().then(() => markRenderedBattleImageReady(selectedBoss.fightImage));
              }}
              className="battle-boss-image object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,.55)]"
            />
          </div>
          <div aria-hidden="true" className="battle-boss-shadow pointer-events-none absolute bottom-[3%] h-7 w-[70%] rounded-[50%] bg-black/60 blur-xl" />
        </div>

        {/* Botón visual únicamente: la acción de iniciar se conectará después. */}
        <div className="battle-start-position absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2">
          <button
            type="button"
            disabled
            aria-label="Empezar combate (todavía no disponible)"
            className="ps-uiverse-start battle-start-button min-w-[132px] sm:min-w-[190px]"
          >
            EMPEZAR
          </button>
        </div>
      </section>

      {/* Selector compacto: conserva la elección de cualquiera de los 13 guardianes. */}
      <section aria-label="Selector de guardianes" className="relative z-20 mx-auto -mt-[62px] w-full max-w-[1900px] shrink-0">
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
                <div
                  key={boss.id}
                  className={"boss-roster-item relative mb-1 h-[158px] w-[108px] shrink-0 snap-center sm:h-[216px] sm:w-[148px] lg:h-[230px] lg:w-[158px] " + (isActive ? "is-selected" : "")}
                >
                  <button
                    ref={isActive ? selectedThumbRef : null}
                    type="button"
                    aria-label={"Seleccionar " + boss.name}
                    aria-pressed={isActive}
                    onClick={() => selectBoss(boss)}
                    className={"group absolute bottom-0 left-1/2 -translate-x-1/2 overflow-hidden bg-transparent transition-[height,width,opacity,filter,transform] duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 " +
                      (isActive
                        ? "h-full w-full opacity-100"
                        : "h-[84%] w-[84%] opacity-55 grayscale hover:scale-[1.04] hover:opacity-100 hover:grayscale-0")}
                  >
                    <Image
                      src={boss.image}
                      alt=""
                      fill
                      loading="eager"
                      decoding="async"
                      unoptimized
                      onLoad={(event) => {
                        const image = event.currentTarget;
                        void image.decode().then(() => markRenderedBattleImageReady(boss.image));
                      }}
                      sizes="(max-width: 639px) 108px, (max-width: 1023px) 148px, 158px"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </button>
                </div>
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
        .ps-uiverse-start {
          background-color: #0050ec;
          color: #fff;
          font-size: 16px;
          font-weight: 700;
          padding: 15px 20px;
          border-radius: 2em;
          cursor: pointer;
          transition: 0.1s ease;
          border: 0;
          box-shadow: 1px 5px 0 0 #0e285d;
        }
        .ps-uiverse-start:hover {
          transform: translateY(-4px);
          box-shadow: 1px 9px 0 0 #0e285d;
        }
        .ps-uiverse-start:active {
          transform: translateY(4px);
          box-shadow: 0 0 0 0 #0e285d;
        }
        .ps-uiverse-start:disabled {
          opacity: 1;
        }
        .ps-uiverse-start:focus-visible {
          outline: 2px solid #fff;
          outline-offset: 4px;
        }
        .boss-roster-scroll { scrollbar-width: none; scroll-snap-type: x mandatory; }
        .boss-roster-scroll::-webkit-scrollbar { display: none; }

        @media (max-width: 639px) {
          .battle-arena-shell {
            width: 100%;
            max-width: 100%;
            min-width: 0;
            box-sizing: border-box;
            height: calc(100dvh - 76px);
            min-height: calc(100dvh - 76px);
          }
          .battle-start-position {
            margin-top: -20px;
          }
          .battle-start-button {
            display: block;
            min-width: 0;
            width: 116px;
            margin: 0 auto;
            padding: 10px 14px;
            font-size: 13px;
            line-height: 1.15;
            border-radius: 999px;
            box-shadow: 1px 3px 0 0 #0e285d;
          }
        }

        /* Mobile only: player above on pure black, selected boss below on its own theme color. */
        @media (max-width: 639px) {
          .battle-stage {
            background: #070910;
          }
          /* Upper lane: always black, independent of the selected enemy theme. */
          .battle-stage .battle-player-backdrop {
            inset: 0;
            width: 100%;
            clip-path: polygon(0 0, 100% 0, 100% 34%, 0 55%);
            background: #070910 !important;
            background-image: none !important;
          }
          /* Lower lane: the inline backgroundColor remains tied to the selected boss. */
          .battle-stage .battle-boss-backdrop {
            inset: 0;
            width: 100%;
            clip-path: polygon(0 55%, 100% 34%, 100% 100%, 0 100%);
            background-image:
              linear-gradient(180deg, rgba(5, 8, 18, .04), rgba(0, 0, 0, .28)),
              radial-gradient(ellipse at 78% 82%, rgba(255, 255, 255, .11), transparent 60%);
          }
          /* The user's equipped avatar occupies the upper half, standing toward the divider. */
          .battle-stage .battle-player {
            inset: -10% auto auto -6%;
            width: 72%;
            height: 59%;
            padding: 0;
            align-items: flex-end;
            justify-content: flex-start;
          }
          .battle-stage .battle-player-frame {
            width: 100%;
            height: 100%;
            max-width: none;
            align-items: flex-end;
            justify-content: center;
          }
          .battle-stage .battle-player-sprite {
            transform: scale(1.2);
            transform-origin: bottom left;
          }
          /* The enemy now owns the lower half and keeps its selected fight artwork. */
          .battle-stage .battle-boss {
            inset: auto -1% 0 auto;
            width: 66%;
            height: 58%;
            padding: 0;
            align-items: flex-end;
            justify-content: flex-end;
          }
          .battle-stage .battle-boss-frame {
            width: 100%;
            height: 100%;
            max-width: none;
          }
          .battle-stage .battle-boss-image {
            object-position: 78% 88%;
            transform: scale(.98);
            transform-origin: 80% 95%;
            filter: saturate(1.18) contrast(1.08);
          }
          .battle-stage .battle-boss-shadow {
            display: none;
          }
        }

        @keyframes fighterArrive {
          0% { opacity: 0; transform: translate3d(26px, 0, 0) scale(.96); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
        }
      `}</style>
    </main>
    {isBattlePreparing && (
      <div className="absolute inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#070b13]">
        <BattlePageLoader />
      </div>
    )}
    </div>
  );
}