"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AvatarConfig, LpcCatalog } from "@/lib/avatar/lpc-catalog";
import { sanitizeAvatarConfig } from "@/lib/avatar/lpc-catalog";
import { loadCatalog } from "@/lib/avatar/lpc-renderer";
import {
  AMULETS, DESTELLO_STREAK, HERO, MASTERED_BOX, TIMER_MS,
  boxOf, buildMap, chestOffer, clampHp, createQueue, critWindow, enemyDamage, heroDamage,
  masteredCount, newProgress, nextCard, planRun, requeue, review, rng, sanitizeProgress,
} from "@/lib/game/logic.mjs";
import { attackAnimFor, prepareActor, type ActorSprites, type AttackAnim, type GameAnim } from "@/lib/game/sprites";
import { SPRITE_SCALE, Stage } from "@/lib/game/stage";
import { CAST, DIALOGUE, ENEMIES, ENEMY_POOL, SCENES, type EnemyId, type Line, type SpeakerId } from "@/lib/game/story";
import { setSoundEnabled, sfx } from "@/lib/game/sfx";
import styles from "@/components/game/juego.module.css";
import { ChestPanel, DialoguePanel, FlashcardPanel, Hud, MapPanel, QuestionPanel, SummaryPanel, TitlePanel } from "@/components/game/panels";
import type { AnswerResult, FlashCard, GameMap, HudState, MapNode, QuestionCard, RunStats } from "@/components/game/types";

const ZONE = "selva";
const STORAGE_KEY = "peakscore.juego.v1";
const SETTINGS_KEY = "peakscore.juego.ajustes";
const HERO_X = 150;
const ENEMY_X = 610;
const NPC_X = 600;
/** Tras un acierto, la partida sigue sola en este tiempo (o antes, con un clic). */
const AUTO_MS = 2600;
const HERO_ANIMS: GameAnim[] = ["combat_idle", "idle", "walk", "run", "hurt", "jump", "spellcast", "slash", "thrust", "shoot", "halfslash"];
const ACTOR_ANIMS: GameAnim[] = ["combat_idle", "idle", "walk", "run", "hurt", "slash", "thrust", "spellcast"];

type ZoneIndex = { id: string; nombre: string; temas: Record<string, string>; conceptos: { id: string; tema: string }[]; aplicar: { id: string; conceptos: string[] }[] };

type Ui =
  | { k: "cargando"; texto: string }
  | { k: "error"; texto: string }
  | { k: "titulo" }
  | { k: "dialogo"; line: Line; index: number; total: number }
  | { k: "flashcards"; modo: "leccion" | "repaso"; cards: FlashCard[]; index: number; flipped: boolean; curado: number }
  | { k: "mapa"; map: GameMap; row: number; path: string[] }
  | { k: "pregunta"; card: QuestionCard; opciones: string[]; chosen: string | null; result: AnswerResult | null; netError: boolean; startedAt: number; critMs: number; calma: boolean; enemigo: string; aplicar: boolean; auto?: number; espera?: WaitKind }
  | { k: "cofre"; offer: string[] }
  | { k: "resumen"; victoria: boolean; stats: RunStats; dominados: number; total: number };

class Cancelled extends Error {}

/**
 * Qué está esperando la partida. Un clic solo cuenta si coincide: así un clic
 * tardío o doble nunca contesta la pantalla siguiente por error.
 */
type WaitKind = "dialogo" | "flashcards" | "mapa" | "pick" | "continue" | "retry" | "cofre";

function readProgress() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return sanitizeProgress(raw ? JSON.parse(raw) : null);
  } catch {
    return newProgress();
  }
}

function saveProgress(progress: ReturnType<typeof newProgress>) {
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch { /* sin almacenamiento: se juega igual */ }
}

function readSettings() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? "{}") as { sonido?: unknown; calma?: unknown };
    return { sonido: raw.sonido === true, calma: raw.calma === true };
  } catch {
    return { sonido: false, calma: false };
  }
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new Error(data?.error ?? "Sin conexión.");
  return data;
}

function shuffled<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function JuegoApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const dockRef = useRef<"bottom" | "center">("center");

  /** El canvas toma el tamaño de la pantalla y el suelo queda encima del panel. */
  const syncLayout = useCallback((instant = false) => {
    const stage = stageRef.current;
    const wrap = wrapRef.current;
    if (!stage || !wrap) return;
    const box = wrap.getBoundingClientRect();
    stage.resize(box.width, box.height);
    const panel = panelRef.current;
    const reserve = dockRef.current === "bottom" && panel ? box.bottom - panel.getBoundingClientRect().top : 0;
    stage.setBottomReserve(reserve, box.height, instant);
  }, []);
  const stageRef = useRef<Stage | null>(null);
  const catalogRef = useRef<LpcCatalog | null>(null);
  const shopRef = useRef<{ characters: { id: string; preview: unknown }[]; starter: unknown } | null>(null);
  const indexRef = useRef<ZoneIndex | null>(null);
  const heroConfigRef = useRef<AvatarConfig | null>(null);
  const spritesRef = useRef(new Map<string, Promise<ActorSprites | null>>());
  const progressRef = useRef(newProgress());
  const waiterRef = useRef<{ kind: WaitKind; resolve: (value: unknown) => void; reject: (reason: unknown) => void } | null>(null);
  const flowRef = useRef(0);
  const timerRef = useRef<{ handle: number; deadline: number; remaining: number | null } | null>(null);

  const [ui, setUi] = useState<Ui>({ k: "cargando", texto: "Preparando la selva…" });
  const [hud, setHud] = useState<HudState | null>(null);
  const [settings, setSettings] = useState({ sonido: false, calma: false });
  const [fade, setFade] = useState(false);
  const [paused, setPaused] = useState(false);
  const runRef = useRef<HudState | null>(null);

  // ------------------------------------------------------------ Esperar al jugador

  /** Muestra una pantalla y espera a que el jugador la resuelva. */
  const ask = useCallback(<T,>(next: Ui, flow: number, kind: WaitKind): Promise<T> => {
    if (flow !== flowRef.current) return Promise.reject(new Cancelled());
    setUi(next);
    return new Promise<T>((resolve, reject) => {
      waiterRef.current = { kind, resolve: resolve as (value: unknown) => void, reject };
    });
  }, []);

  /** Como ask, pero avanza solo tras `ms` si el jugador no hace clic antes. */
  const askAuto = useCallback(<T,>(next: Ui, flow: number, kind: WaitKind, ms: number, value: T): Promise<T> => {
    const pending = ask<T>(next, flow, kind);
    const mine = waiterRef.current;
    window.setTimeout(() => {
      // Solo si sigue siendo la misma pantalla: nunca salta la siguiente.
      if (waiterRef.current === mine && mine) {
        waiterRef.current = null;
        mine.resolve(value);
      }
    }, ms);
    return pending;
  }, [ask]);

  const answer = useCallback((kind: WaitKind, value: unknown) => {
    const waiter = waiterRef.current;
    if (!waiter || waiter.kind !== kind) return;
    waiterRef.current = null;
    waiter.resolve(value);
  }, []);

  const cancelFlow = useCallback(() => {
    flowRef.current += 1;
    const waiter = waiterRef.current;
    waiterRef.current = null;
    waiter?.reject(new Cancelled());
    if (timerRef.current) { window.clearTimeout(timerRef.current.handle); timerRef.current = null; }
  }, []);

  const guard = useCallback((flow: number) => {
    if (flow !== flowRef.current) throw new Cancelled();
  }, []);

  const pushHud = useCallback((patch: Partial<HudState>) => {
    if (!runRef.current) return;
    runRef.current = { ...runRef.current, ...patch };
    setHud(runRef.current);
  }, []);

  // ------------------------------------------------------------ Carga

  useEffect(() => {
    let cancelled = false;
    progressRef.current = readProgress();

    (async () => {
      try {
        await Promise.resolve();
        const stored = readSettings();
        setSettings(stored);
        setSoundEnabled(stored.sonido);
        const [catalog, shop, index] = await Promise.all([
          loadCatalog(),
          fetch("/avatar-assets/lpc/shop.json", { cache: "force-cache" }).then((r) => (r.ok ? r.json() : Promise.reject(new Error("tienda")))),
          fetch(`/api/juego/zona?id=${ZONE}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error("zona")))),
        ]);
        if (cancelled) return;
        catalogRef.current = catalog;
        shopRef.current = shop;
        indexRef.current = index;
        let hero = sanitizeAvatarConfig(catalog, shop.starter);
        try {
          const res = await fetch("/api/profile/avatar", { cache: "no-store" });
          if (res.ok) {
            const body = (await res.json()) as { config?: unknown };
            const mine = body.config ? sanitizeAvatarConfig(catalog, body.config) : null;
            if (mine) hero = mine;
          }
        } catch { /* sin sesión: se juega con el personaje inicial */ }
        if (cancelled || !hero) return;
        heroConfigRef.current = hero;

        if (!canvasRef.current) return;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const stage = new Stage(canvasRef.current, { reducedMotion: reduced });
        stageRef.current = stage;
        syncLayout(true);
        stage.start();
        await stage.setBackground(SCENES.camino, 0.25);
        const [heroSprites, sage] = await Promise.all([spritesFor("heroe"), spritesFor("sabio")]);
        if (cancelled) return;
        if (heroSprites) stage.setActor("heroe", heroSprites, { x: HERO_X, dir: 3, rest: "idle" });
        if (sage) stage.setActor("npc", sage, { x: NPC_X, dir: 1, rest: "idle" });
        setUi({ k: "titulo" });
        // Calienta el resto del reparto en segundo plano.
        (["tomas", "chamana", ...ENEMY_POOL.normal, ENEMY_POOL.elite, ENEMY_POOL.guardian] as string[]).forEach((id) => { void spritesFor(id); });
      } catch {
        if (!cancelled) setUi({ k: "error", texto: "No se pudo cargar el juego. Revisa tu conexión y recarga la página." });
      }
    })();

    const onVisibility = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    const observer = new ResizeObserver(() => syncLayout());
    if (wrapRef.current) observer.observe(wrapRef.current);
    if (panelRef.current) observer.observe(panelRef.current);
    return () => {
      cancelled = true;
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      cancelFlow();
      stageRef.current?.destroy();
      stageRef.current = null;
    };
    // spritesFor solo usa refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cancelFlow]);

  /** Config de cualquier personaje del juego. */
  function configFor(id: string): AvatarConfig | null {
    const catalog = catalogRef.current;
    if (!catalog) return null;
    if (id === "heroe") return heroConfigRef.current;
    const fromShop = (shopId?: string) => (shopId ? shopRef.current?.characters.find((c) => c.id === shopId)?.preview ?? null : null);
    if (id in CAST) {
      const member = CAST[id as keyof typeof CAST];
      return sanitizeAvatarConfig(catalog, member.config ?? fromShop(member.shopId));
    }
    const enemy = ENEMIES[id as EnemyId];
    if (enemy) return sanitizeAvatarConfig(catalog, enemy.config ?? fromShop(enemy.shopId));
    return null;
  }

  function spritesFor(id: string): Promise<ActorSprites | null> {
    let pending = spritesRef.current.get(id);
    if (!pending) {
      const catalog = catalogRef.current;
      const config = configFor(id);
      pending = catalog && config
        ? prepareActor(catalog, config, id === "heroe" ? HERO_ANIMS : ACTOR_ANIMS).catch(() => null)
        : Promise.resolve(null);
      spritesRef.current.set(id, pending);
    }
    return pending;
  }

  function attackOf(id: string): AttackAnim {
    const catalog = catalogRef.current;
    const config = configFor(id);
    const forced = id in ENEMIES ? ENEMIES[id as EnemyId].ataque : undefined;
    if (forced) return forced;
    return catalog && config ? attackAnimFor(catalog, config) : "spellcast";
  }

  // ------------------------------------------------------------ Ajustes

  const toggleSound = () => {
    setSettings((s) => {
      const next = { ...s, sonido: !s.sonido };
      setSoundEnabled(next.sonido);
      if (next.sonido) sfx("click");
      try { window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)); } catch { /* nada */ }
      return next;
    });
  };
  const toggleCalm = () => {
    setSettings((s) => {
      const next = { ...s, calma: !s.calma };
      try { window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)); } catch { /* nada */ }
      return next;
    });
  };
  const settingsRef = useRef(settings);
  useEffect(() => { settingsRef.current = settings; }, [settings]);

  // ------------------------------------------------------------ Escenas

  async function transition(flow: number, scene: string, dim = 0.18) {
    setFade(true);
    await new Promise((r) => window.setTimeout(r, 260));
    guard(flow);
    const stage = stageRef.current;
    stage?.clearActors();
    await stage?.setBackground(scene, dim);
    guard(flow);
    setFade(false);
  }

  async function placeHero(flow: number, walkIn: boolean, rest: GameAnim = "combat_idle") {
    const stage = stageRef.current;
    const sprites = await spritesFor("heroe");
    guard(flow);
    if (!stage || !sprites) return;
    stage.setActor("heroe", sprites, { x: walkIn ? -200 : HERO_X, dir: 3, rest });
    if (walkIn) await stage.moveTo("heroe", HERO_X, 900, "walk");
  }

  async function talk(flow: number, lines: Line[]) {
    for (let i = 0; i < lines.length; i++) {
      await ask({ k: "dialogo", line: lines[i], index: i, total: lines.length }, flow, "dialogo");
      sfx("click");
    }
  }

  async function placeNpc(flow: number, id: string) {
    const stage = stageRef.current;
    const sprites = await spritesFor(id);
    guard(flow);
    if (!stage || !sprites) return;
    stage.setActor("npc", sprites, { x: NPC_X, dir: 1, rest: "idle" });
    await stage.appear("npc");
  }

  // ------------------------------------------------------------ Cartas

  async function loadCards(flow: number, plan: { combate: string[]; recordar: string[]; aplicar: string[]; intro: string[] }) {
    for (;;) {
      try {
        const data = await postJson<{ questions: QuestionCard[]; applies: QuestionCard[]; flashcards: FlashCard[] }>("/api/juego/cartas", {
          zona: ZONE,
          reconocer: plan.combate,
          recordar: [...new Set([...plan.recordar, ...plan.intro])],
          aplicar: plan.aplicar,
        });
        guard(flow);
        return data;
      } catch (error) {
        if (error instanceof Cancelled) throw error;
        guard(flow);
        setUi({ k: "error", texto: "Se perdió la conexión con la selva. Reintentando…" });
        await new Promise((r) => window.setTimeout(r, 2500));
        guard(flow);
      }
    }
  }

  /** Revisa la respuesta en el servidor; si no hay red, espera a que el jugador reintente. */
  async function check(flow: number, card: QuestionCard, option: string | null, view: Extract<Ui, { k: "pregunta" }>): Promise<AnswerResult> {
    // Sin respuesta (se acabó el tiempo): se pide la correcta mandando una opción cualquiera.
    const sent = option ?? card.opciones[0];
    for (;;) {
      try {
        const data = await postJson<{ correcta: boolean; respuesta: string; explicacion: string; conceptos: string[] }>("/api/juego/responder", { zona: ZONE, id: card.id, opcion: sent });
        guard(flow);
        return { correcta: option !== null && data.correcta, respuesta: data.respuesta, explicacion: data.explicacion, conceptos: data.conceptos, tiempoAgotado: option === null };
      } catch (error) {
        if (error instanceof Cancelled) throw error;
        guard(flow);
        await ask({ ...view, netError: true, espera: "retry" }, flow, "retry");
        setUi({ ...view, netError: false, espera: undefined });
      }
    }
  }

  // ------------------------------------------------------------ Pregunta con tiempo

  function startTimer(flow: number, ms: number) {
    stopTimer();
    const deadline = Date.now() + ms;
    const handle = window.setTimeout(() => {
      if (flow !== flowRef.current) return;
      timerRef.current = null;
      answer("pick", { option: null, at: Date.now() });
    }, ms);
    timerRef.current = { handle, deadline, remaining: null };
  }

  function stopTimer() {
    if (timerRef.current) window.clearTimeout(timerRef.current.handle);
    timerRef.current = null;
  }

  // Al ocultar la pestaña, el tiempo se detiene.
  useEffect(() => {
    const t = timerRef.current;
    if (!t) return;
    if (paused && t.remaining === null) {
      window.clearTimeout(t.handle);
      t.remaining = Math.max(0, t.deadline - Date.now());
    } else if (!paused && t.remaining !== null) {
      const flow = flowRef.current;
      const remaining = t.remaining;
      t.deadline = Date.now() + remaining;
      t.remaining = null;
      t.handle = window.setTimeout(() => {
        if (flow !== flowRef.current) return;
        timerRef.current = null;
        answer("pick", { option: null, at: Date.now() });
      }, remaining);
    }
  }, [paused, answer]);

  // ------------------------------------------------------------ Combate

  async function heroStrike(flow: number, enemyId: string, dmg: number, crit: boolean, destello: boolean) {
    const stage = stageRef.current;
    if (!stage) return;
    const anim = attackOf("heroe");
    const melee = anim === "slash" || anim === "thrust" || anim === "halfslash" || anim === "backslash";
    const color = destello ? "#ffd54a" : crit ? "#ffe27a" : "#8fe3ff";

    if (destello) {
      sfx("destello");
      stage.ring("heroe", "#ffd54a", 70);
      await stage.jump("heroe", 140, 560);
      guard(flow);
    }
    if (melee) {
      stage.setDirection("heroe", 3);
      await stage.moveTo("heroe", ENEMY_X - 128, 260, "run");
      guard(flow);
    }
    const strike = stage.attack("heroe", anim);
    await strike.impact;
    guard(flow);
    if (!melee) {
      await stage.projectile("heroe", "enemigo", anim === "shoot" ? "arrow" : "orb", color, destello ? 300 : 380);
      guard(flow);
    }
    stage.hit("enemigo", destello ? 26 : crit ? 20 : 12);
    stage.swoosh("enemigo", color, anim === "thrust");
    stage.burst("enemigo", color, destello ? 40 : crit ? 26 : 16);
    if (destello) { stage.ring("enemigo", "#fff3b0", 140); stage.flash("#fff6c8", 260); }
    else if (crit) stage.flash("#ffffff", 140);
    stage.freeze(destello ? 140 : crit ? 90 : 55);
    stage.shake(destello ? 14 : crit ? 9 : 4, destello ? 360 : 220);
    stage.text("enemigo", `-${dmg}`, destello ? "#ffd54a" : crit ? "#ffe27a" : "#ffffff", destello ? 48 : crit ? 42 : 34);
    if (destello) stage.text("enemigo", "¡DESTELLO!", "#ffd54a", 26, 1);
    else if (crit) stage.text("enemigo", "¡CRÍTICO!", "#ffe27a", 24, 1);
    sfx(destello || crit ? "critico" : "golpe");
    await strike.done;
    guard(flow);
    if (melee) {
      stage.setDirection("heroe", 1);
      await stage.moveTo("heroe", HERO_X, 300, "run");
      guard(flow);
      stage.setDirection("heroe", 3);
    }
  }

  async function enemyStrike(flow: number, enemyId: EnemyId, dmg: number, blocked: boolean) {
    const stage = stageRef.current;
    if (!stage) return;
    const anim = attackOf(enemyId);
    stage.setDirection("enemigo", 1);
    await stage.moveTo("enemigo", HERO_X + 132, 280, "run");
    guard(flow);
    const strike = stage.attack("enemigo", anim);
    await strike.impact;
    guard(flow);
    if (blocked) {
      stage.ring("heroe", "#9bd77f", 80);
      stage.text("heroe", "¡Bloqueado!", "#9bd77f", 26);
      sfx("click");
    } else {
      stage.hit("heroe", 16);
      stage.swoosh("heroe", ENEMIES[enemyId].niebla, anim === "thrust");
      stage.burst("heroe", "#ff6b6b", 14);
      stage.flash("#ff2d55", 160);
      stage.shake(8, 240);
      stage.freeze(60);
      stage.text("heroe", `-${dmg}`, "#ff6b6b", 36);
      sfx("fallo");
    }
    await strike.done;
    guard(flow);
    stage.setDirection("enemigo", 3);
    await stage.moveTo("enemigo", ENEMY_X, 320, "run");
    guard(flow);
    stage.setDirection("enemigo", 1);
  }

  async function knockOut(flow: number, id: string) {
    const stage = stageRef.current;
    if (!stage) return;
    await stage.fall(id);
    guard(flow);
  }

  /**
   * Un combate completo. Devuelve true si el héroe gana.
   */
  async function fight(flow: number, enemyId: EnemyId, deck: Deck, kind: "normal" | "elite" | "guardian"): Promise<boolean> {
    const stage = stageRef.current;
    const run = runRef.current;
    if (!stage || !run) return false;
    const def = ENEMIES[enemyId];
    const scene = kind === "guardian" ? SCENES.guardian : kind === "elite" ? SCENES.elite : SCENES.combate;
    await transition(flow, scene, 0.12);
    await placeHero(flow, true);
    const sprites = await spritesFor(enemyId);
    guard(flow);
    if (sprites) {
      stage.setActor("enemigo", sprites, { x: ENEMY_X, dir: 1, niebla: def.niebla, scale: SPRITE_SCALE * (def.escala ?? 1) });
      await stage.appear("enemigo");
      guard(flow);
    }

    let enemyHp = def.hp;
    let blockUsed = false;
    let applyPhase = false;
    pushHud({ enemigo: { id: enemyId, nombre: def.nombre, hp: enemyHp, max: def.hp, niebla: def.niebla } });

    if (kind === "guardian") await talk(flow, DIALOGUE.jaguarAntes);
    else await talk(flow, [{ quien: enemyId, texto: def.frase }]);

    while (enemyHp > 0 && runRef.current!.hp > 0) {
      // El guardián, a media vida, cambia a preguntas de aplicar.
      if (kind === "guardian" && !applyPhase && enemyHp <= def.hp / 2 && deck.applies.length > 0) {
        applyPhase = true;
        await talk(flow, DIALOGUE.jaguarMitad);
      }
      const card = applyPhase && deck.applies.length > 0 ? deck.applies.shift()! : deck.draw();
      if (!card) throw new Error("La partida se quedó sin cartas.");
      const calma = settingsRef.current.calma;
      const critMs = critWindow(runRef.current!.amuletos);
      const view: Extract<Ui, { k: "pregunta" }> = {
        k: "pregunta", card, opciones: shuffled(card.opciones), chosen: null, result: null, netError: false,
        startedAt: Date.now(), critMs, calma, enemigo: def.nombre, aplicar: card.tipo === "aplicar",
      };
      if (!calma) startTimer(flow, TIMER_MS);
      const picked = await ask<{ option: string | null; at: number }>({ ...view, espera: "pick" }, flow, "pick");
      stopTimer();
      const elapsed = picked.at - view.startedAt;
      const chosenView = { ...view, chosen: picked.option, espera: undefined };
      setUi(chosenView);
      const result = await check(flow, card, picked.option, chosenView);

      // Progreso de repaso (se guarda al instante).
      const now = Date.now();
      for (const id of result.conceptos) progressRef.current = review(progressRef.current, id, result.correcta, now);
      saveProgress(progressRef.current);

      const r = runRef.current!;
      if (result.correcta) {
        const crit = !calma && elapsed <= critMs;
        const destello = r.destello;
        const streak = r.racha + 1;
        const dmg = heroDamage({ crit, destello, streak: r.racha, applies: card.tipo === "aplicar", amulets: r.amuletos });
        enemyHp = Math.max(0, enemyHp - dmg);
        // El Destello se carga con 3 aciertos seguidos y se gasta en el siguiente acierto.
        const carga = destello ? 0 : r.carga + 1;
        const charged = !destello && carga >= DESTELLO_STREAK;
        pushHud({
          racha: streak,
          mejorRacha: Math.max(r.mejorRacha, streak),
          carga: charged ? 0 : carga,
          destello: charged ? true : destello ? false : r.destello,
          stats: { ...r.stats, aciertos: r.stats.aciertos + 1, criticos: r.stats.criticos + (crit ? 1 : 0), conceptos: [...new Set([...r.stats.conceptos, ...result.conceptos])] },
        });
        if (charged) sfx("destello");
        setUi({ ...chosenView, result });
        sfx("acierto");
        await heroStrike(flow, enemyId, dmg, crit, destello);
        pushHud({ enemigo: { ...runRef.current!.enemigo!, hp: enemyHp } });
        if (enemyHp > 0) await stage.wait(250);
        guard(flow);
        // Si acertó, la explicación se lee si quiere: sigue con un clic o sola.
        if (enemyHp > 0) await askAuto({ ...chosenView, result, auto: AUTO_MS, espera: "continue" }, flow, "continue", AUTO_MS, true);
      } else {
        const blocked = r.amuletos.includes("corteza") && !blockUsed;
        if (blocked) blockUsed = true;
        const dmg = enemyDamage(def, { blocked });
        deck.retry(card);
        pushHud({ racha: 0, carga: 0, stats: { ...r.stats, fallos: r.stats.fallos + 1, repasar: [...r.stats.repasar.filter((x) => x.id !== card.id), { id: card.id, pregunta: card.pregunta, respuesta: result.respuesta }] } });
        setUi({ ...chosenView, result });
        await enemyStrike(flow, enemyId, dmg, blocked);
        const hp = clampHp(runRef.current!.hp - dmg);
        pushHud({ hp });
        guard(flow);
        if (hp <= 0) {
          await knockOut(flow, "heroe");
          return false;
        }
        await ask({ ...chosenView, result, espera: "continue" }, flow, "continue");
      }
    }

    if (runRef.current!.hp <= 0) return false;
    // Victoria del combate.
    await knockOut(flow, "enemigo");
    await stage.dissolve("enemigo", def.niebla);
    guard(flow);
    pushHud({ enemigo: null });
    const r = runRef.current!;
    if (r.amuletos.includes("semilla")) {
      pushHud({ hp: clampHp(r.hp + 12) });
      stage.text("heroe", "+12", "#9bd77f", 30);
      sfx("curar");
    }
    await stage.jump("heroe", 46, 420);
    sfx("victoria");
    guard(flow);
    return true;
  }

  // ------------------------------------------------------------ Descanso

  async function rest(flow: number, cards: FlashCard[], who: "chamana" | "fuente") {
    const stage = stageRef.current;
    await transition(flow, SCENES.laguna, 0.12);
    await placeHero(flow, true, "idle");
    if (who === "chamana") {
      await placeNpc(flow, "chamana");
      await talk(flow, DIALOGUE.chamana);
    } else {
      await talk(flow, DIALOGUE.fuente);
    }
    const heal = who === "chamana" ? 30 : 20;
    const r = runRef.current!;
    pushHud({ hp: clampHp(r.hp + heal) });
    stage?.text("heroe", `+${heal}`, "#9bd77f", 34);
    sfx("curar");
    if (cards.length > 0) {
      const results = await ask<{ id: string; sabia: boolean }[]>({ k: "flashcards", modo: "repaso", cards, index: 0, flipped: false, curado: 0 }, flow, "flashcards");
      const now = Date.now();
      let healed = 0;
      for (const { id, sabia } of results) {
        // Si dijo que no lo sabía, vuelve pronto; si lo sabía, sube solo si ya le tocaba.
        const card = progressRef.current.cards[id];
        if (!sabia) progressRef.current = review(progressRef.current, id, false, now);
        else if (!card || card.due <= now) progressRef.current = review(progressRef.current, id, true, now);
        healed += 6;
      }
      saveProgress(progressRef.current);
      pushHud({ hp: clampHp(runRef.current!.hp + healed) });
      if (healed > 0) { stage?.text("heroe", `+${healed}`, "#9bd77f", 30); sfx("curar"); }
    }
    if (who === "chamana") await talk(flow, DIALOGUE.chamanaDespues);
  }

  // ------------------------------------------------------------ Partida

  type Deck = { draw: () => QuestionCard | null; retry: (card: QuestionCard) => void; applies: QuestionCard[] };

  async function play() {
    cancelFlow();
    const flow = flowRef.current;
    const index = indexRef.current;
    if (!index) return;
    sfx("click");
    try {
      const random = rng((Date.now() ^ (Math.random() * 1e9)) >>> 0);
      const progress = progressRef.current;
      const firstTime = Object.keys(progress.cards).length === 0;
      const plan = planRun(index, progress, Date.now(), random);
      setUi({ k: "cargando", texto: "Buscando esquirlas…" });
      const cards = await loadCards(flow, plan);
      const questions = new Map(cards.questions.map((q) => [q.id, q]));
      const flash = new Map(cards.flashcards.map((f) => [f.id, f]));
      const queue = createQueue(plan.combate.filter((id) => questions.has(id)));
      const deck: Deck = {
        draw: () => (queue.all.length ? questions.get(nextCard(queue)) ?? null : null),
        retry: (card) => { if (card.tipo === "reconocer") requeue(queue, card.id); },
        applies: [...cards.applies],
      };
      const map = buildMap(ENEMY_POOL, random) as GameMap;

      runRef.current = {
        hp: HERO.maxHp, max: HERO.maxHp, pociones: 1, amuletos: [], racha: 0, mejorRacha: 0, carga: 0, destello: false, enemigo: null,
        stats: { aciertos: 0, fallos: 0, criticos: 0, conceptos: [], repasar: [] },
      };
      setHud(runRef.current);

      // Prólogo.
      const stage = stageRef.current;
      await transition(flow, SCENES.camino, 0.2);
      await placeHero(flow, true, "idle");
      await placeNpc(flow, "sabio");
      if (firstTime) {
        await talk(flow, DIALOGUE.prologo);
        await talk(flow, DIALOGUE.prologoLeccion);
        const lesson = plan.intro.map((id) => flash.get(id)).filter((f): f is FlashCard => Boolean(f));
        if (lesson.length) await ask({ k: "flashcards", modo: "leccion", cards: lesson, index: 0, flipped: false, curado: 0 }, flow, "flashcards");
        await talk(flow, DIALOGUE.prologoReglas);
      } else {
        await talk(flow, DIALOGUE.prologoCorto);
      }
      stage?.setDirection("npc", 1);

      const restCards = plan.recordar.map((id) => flash.get(id)).filter((f): f is FlashCard => Boolean(f));
      let restIndex = 0;
      const nextRestCards = (n: number) => { const slice = restCards.slice(restIndex, restIndex + n); restIndex += n; return slice.length ? slice : restCards.slice(0, n); };

      let row = -1;
      const path: string[] = [];
      for (;;) {
        // Mapa: el jugador elige a dónde ir.
        await transition(flow, SCENES.camino, 0.35);
        await placeHero(flow, false, "idle");
        const node = await ask<MapNode>({ k: "mapa", map, row, path: [...path] }, flow, "mapa");
        sfx("paso");
        stageRef.current?.setDirection("heroe", 3);
        await stageRef.current?.moveTo("heroe", 1000, 700, "run");
        guard(flow);
        row = node.row;
        path.push(node.id);

        if (node.type === "combate" || node.type === "elite" || node.type === "guardian") {
          const kind = node.type === "combate" ? "normal" : node.type;
          const won = await fight(flow, node.enemy as EnemyId, deck, kind);
          if (!won) {
            await finish(flow, false);
            return;
          }
          if (node.type === "elite") {
            // Botín del élite: amuleto o poción.
            await chest(flow);
          }
          if (node.type === "guardian") {
            await transition(flow, SCENES.guardian, 0.12);
            await placeHero(flow, false, "idle");
            const jaguar = await spritesFor("jaguar");
            guard(flow);
            if (jaguar && stageRef.current) {
              stageRef.current.setActor("npc", jaguar, { x: NPC_X, dir: 1, rest: "idle" });
              await stageRef.current.appear("npc");
            }
            await talk(flow, DIALOGUE.jaguarDespues);
            await finish(flow, true);
            return;
          }
        } else if (node.type === "cofre") {
          await chest(flow);
        } else if (node.type === "explorador") {
          await transition(flow, SCENES.camino, 0.15);
          await placeHero(flow, true, "idle");
          await placeNpc(flow, "tomas");
          await talk(flow, DIALOGUE.tomas);
          const r = runRef.current!;
          pushHud({ pociones: Math.min(HERO.maxPotions, r.pociones + 1) });
          stageRef.current?.text("heroe", "+1 poción", "#ff9ad5", 26);
          sfx("curar");
        } else if (node.type === "fuente") {
          await rest(flow, nextRestCards(4), "fuente");
        } else if (node.type === "chamana") {
          await rest(flow, nextRestCards(6), "chamana");
        }
      }
    } catch (error) {
      if (error instanceof Cancelled) return;
      setUi({ k: "error", texto: "Algo falló en la partida. Vuelve al inicio para seguir jugando." });
    }
  }

  async function chest(flow: number) {
    const r = runRef.current!;
    const offer = chestOffer(r.amuletos, Math.random);
    sfx("curar");
    const pick = await ask<string>({ k: "cofre", offer }, flow, "cofre");
    if (pick === "pocion") pushHud({ pociones: Math.min(HERO.maxPotions, runRef.current!.pociones + 1) });
    else if (AMULETS[pick as keyof typeof AMULETS]) pushHud({ amuletos: [...runRef.current!.amuletos, pick] });
    sfx("click");
  }

  async function finish(flow: number, victoria: boolean) {
    const index = indexRef.current!;
    const p = progressRef.current;
    progressRef.current = { ...p, runs: p.runs + 1, wins: p.wins + (victoria ? 1 : 0), bestStreak: Math.max(p.bestStreak, runRef.current?.mejorRacha ?? 0) };
    saveProgress(progressRef.current);
    if (victoria) {
      await talk(flow, DIALOGUE.epilogo);
      sfx("victoria");
    } else {
      sfx("derrota");
      await new Promise((r) => window.setTimeout(r, 600));
      guard(flow);
      await talk(flow, DIALOGUE.derrota);
    }
    const ids = index.conceptos.map((c) => c.id);
    setUi({ k: "resumen", victoria, stats: runRef.current!.stats, dominados: masteredCount(progressRef.current, ids), total: ids.length });
  }

  async function backToTitle() {
    cancelFlow();
    const flow = flowRef.current;
    runRef.current = null;
    setHud(null);
    try {
      await transition(flow, SCENES.camino, 0.25);
      await placeHero(flow, false, "idle");
      const sage = await spritesFor("sabio");
      guard(flow);
      if (sage) stageRef.current?.setActor("npc", sage, { x: NPC_X, dir: 1, rest: "idle" });
      setUi({ k: "titulo" });
    } catch { /* cancelado */ }
  }

  // ------------------------------------------------------------ Pociones

  const canDrink = Boolean(hud && hud.pociones > 0 && hud.hp < hud.max && ((ui.k === "pregunta" && ui.chosen === null) || ui.k === "mapa"));
  const drinkPotion = () => {
    const r = runRef.current;
    if (!r || r.pociones <= 0 || r.hp >= r.max || !canDrink) return;
    pushHud({ pociones: r.pociones - 1, hp: clampHp(r.hp + HERO.potionHeal) });
    stageRef.current?.text("heroe", `+${HERO.potionHeal}`, "#9bd77f", 34);
    stageRef.current?.ring("heroe", "#9bd77f", 70);
    sfx("curar");
  };

  // ------------------------------------------------------------ Render

  const index = indexRef.current;
  const total = index?.conceptos.length ?? 0;
  const mastered = index ? masteredCount(progressRef.current, index.conceptos.map((c) => c.id)) : 0;

  const dock: "bottom" | "center" = ui.k === "titulo" || ui.k === "resumen" || ui.k === "cargando" || ui.k === "error" ? "center" : "bottom";
  useEffect(() => {
    dockRef.current = dock;
    syncLayout();
  }, [dock, ui, syncLayout]);

  return (
    <main className={styles.page}>
      <div className={styles.frame} ref={wrapRef}>
        <canvas ref={canvasRef} className={styles.canvas} aria-label="Escenario del juego" role="img" />
        <div className={styles.fade} data-on={fade} aria-hidden="true" />
        {hud && <Hud hud={hud} onPotion={drinkPotion} canDrink={canDrink} />}
        <div className={styles.toggles}>
          <button type="button" className={styles.toggle} aria-pressed={settings.sonido} onClick={toggleSound}>{settings.sonido ? "Sonido: sí" : "Sonido: no"}</button>
          <button type="button" className={styles.toggle} aria-pressed={settings.calma} onClick={toggleCalm} title="Sin tiempo y sin golpes críticos">{settings.calma ? "Modo calma" : "Con tiempo"}</button>
        </div>

        <section ref={panelRef} className={styles.panel} data-dock={dock} data-kind={ui.k} aria-live="polite">
          {ui.k === "cargando" && <p className={styles.loading}>{ui.texto}</p>}
          {ui.k === "error" && (
            <div className={styles.errorBox}>
              <p>{ui.texto}</p>
              <button type="button" className={styles.primary} onClick={() => void backToTitle()}>Volver al inicio</button>
            </div>
          )}
          {ui.k === "titulo" && <TitlePanel onPlay={() => void play()} mastered={mastered} total={total} runs={progressRef.current.runs} wins={progressRef.current.wins} />}
          {ui.k === "dialogo" && <DialoguePanel key={`${ui.index}-${ui.line.quien}-${ui.line.texto}`} line={ui.line} index={ui.index} total={ui.total} portrait={(id: SpeakerId) => spritesFor(id === "heroe" ? "heroe" : id)} onNext={() => answer("dialogo", true)} />}
          {ui.k === "flashcards" && (
            <FlashcardPanel
              key={`${ui.modo}-${ui.cards.map((c) => c.id).join()}`}
              modo={ui.modo}
              cards={ui.cards}
              temas={index?.temas ?? {}}
              box={(id) => boxOf(progressRef.current, id)}
              masteredBox={MASTERED_BOX}
              onDone={(results) => answer("flashcards", results)}
            />
          )}
          {ui.k === "mapa" && <MapPanel map={ui.map} row={ui.row} path={ui.path} onChoose={(node) => answer("mapa", node)} />}
          {ui.k === "pregunta" && (
            <QuestionPanel
              key={`${ui.card.id}-${ui.startedAt}`}
              view={ui}
              paused={paused}
              timerMs={TIMER_MS}
              temas={index?.temas ?? {}}
              onPick={(option) => answer("pick", { option, at: Date.now() })}
              onRetry={() => answer("retry", true)}
              onContinue={() => answer("continue", true)}
            />
          )}
          {ui.k === "cofre" && <ChestPanel offer={ui.offer} onPick={(id) => answer("cofre", id)} />}
          {ui.k === "resumen" && <SummaryPanel victoria={ui.victoria} stats={ui.stats} dominados={ui.dominados} total={ui.total} onAgain={() => void play()} onTitle={() => void backToTitle()} />}
        </section>
      </div>
    </main>
  );
}
