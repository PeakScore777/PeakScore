"use client";

import type { AcademicProfile } from "@/components/game/panels";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AvatarConfig, LpcCatalog } from "@/lib/avatar/lpc-catalog";
import { sanitizeAvatarConfig } from "@/lib/avatar/lpc-catalog";
import { loadCatalog } from "@/lib/avatar/lpc-renderer";
import {
  AMULETS, DESTELLO_STREAK, HERO, MASTERED_BOX, TIMER_MS,
  boxOf, clampHp, createQueue, critWindow, heroDamage, newProgress, nextCard, requeue, review, rng, sanitizeProgress, shuffle,
} from "@/lib/game/logic.mjs";
import { ESTADOS, isMastered, needsReinforcement, newMastery, profile, recordEvidence, sanitizeMastery, stateOf } from "@/lib/game/mastery.mjs";
import { SABER11 } from "@/lib/game/curriculum/saber11.mjs";
import { EQUIPO, MATERIALES, RECETAS, addMaterials, craft, craftCheck, gearStats, mitigate, rollDrops } from "@/lib/game/rpg/items.mjs";
import { mergeMemory, pickLine as pickMemoryLine, remember, visit, worldEvent } from "@/lib/game/npc/memoria.mjs";
import { linesFor } from "@/lib/game/npc/dialogos.mjs";
import { defaultMix, sanitizeMix, type Mezcla } from "@/lib/game/audio/mezclador.mjs";
import { playMusic, setMusicEnabled, setMusicVolume } from "@/lib/game/audio/music";
import { competenciaOf, topicOf } from "@/lib/game/curriculum/mapa.mjs";
import { coverage } from "@/lib/game/curriculum/cobertura.mjs";
import { MAX_LEVEL, MAX_STACK, QUESTS, addXp, enemyStats, heroStats, newSave, planBatch, sanitizeSave, winRewards, xpForAnswer, xpToNext } from "@/lib/game/progression.mjs";
import { prepareActor, attackAnimFor, type ActorSprites, type AttackAnim, type GameAnim } from "@/lib/game/sprites";
import { SPRITE_SCALE, Stage } from "@/lib/game/stage";
import { CAST, DIALOGUE, ENEMIES, SCENES, type EnemyId } from "@/lib/game/story";
import { setSfxMix, setSoundEnabled, sfx } from "@/lib/game/sfx";
import { bakeGround, bakeMinimap, buildArt, loadVillageBuildings, setDecoCatalog } from "@/lib/game/world/art";
import { World, type Actor, type Interactable } from "@/lib/game/world/engine";
import { interior, type InteriorId } from "@/lib/game/world/interiors";
import { TILE, buildWorldChunk, type Poi, type WorldDirection, type WorldMap, type Zone } from "@/lib/game/world/map";
import { CraftingTable, MinecraftChest } from "@/components/game/inventario";
import { conectarMundo, type MundoEstado } from "@/lib/game/online/mundo-compartido";
import { NPCS, SHOP, SIDE_QUESTS, peleaNpc, OFICIOS, type NpcId } from "@/lib/game/world/npcs";
import { materiaDeNpc, retoNpcEsDeMateria } from "@/lib/game/world/npc-saber11-materias.mjs";
import { INF_START, PORTAL_LEVEL, PORTAL_PRICE, buildInframundo, infernalize, infernoBattle, infernoCave } from "@/lib/game/world/inferno";
import styles from "@/components/game/juego.module.css";
import { WorldMap as LiveMap } from "@/components/game/WorldMap";
import {
  BattleHud, ChestPanel, DialoguePanel, FlashcardPanel, LevelUpPanel, LootPanel, PauseMenu, QuestionPanel, ShardBook, ShopPanel,
  Toasts, TouchControls, VersusIntro, WorldHud, ZoneBanner, useKeys,
  type Choice, type Loot, type QuestionView, type Speaker,
} from "@/components/game/panels";
import type { AnswerResult, FlashCard, HudState, QuestionCard, Toast, WorldStats } from "@/components/game/types";

const ZONE = "selva";
const STORAGE_KEY = "peakscore.juego.v1";
const MASTERY_KEY = "peakscore.juego.dominio.v1";
const SETTINGS_KEY = "peakscore.juego.ajustes";
const SAVE_KEY = "peakscore.juego.mundo.v1";
const WORLD_POSITION_KEY = "peakscore.juego.world-position.v1";
const HERO_X = 150;
const ENEMY_X = 610;
const NPC_X = 600;
const AUTO_MS = 2600;
const RESPAWN_MS = 150_000;
const CHIA_COOLDOWN = 90_000;
// NPCs de la ruta avanzada que pueden proponer un reto ICFES con distractores de alta dificultad.
const NPCS_RETO_EXPERTO: NpcId[] = [
  "ramiro", "tadeo", "gaspar", "sargento", "nayra", "brakko", "bruja",
  "caronte", "mefisto", "aldric", "kira", "thorgar", "valkiria", "vulkan",
];
const HERO_ANIMS: GameAnim[] = ["combat_idle", "idle", "walk", "run", "hurt", "jump", "spellcast", "slash", "thrust", "shoot", "halfslash", "emote"];
const FOE_ANIMS: GameAnim[] = ["combat_idle", "idle", "walk", "run", "hurt", "slash", "thrust", "spellcast", "emote"];
const NPC_ANIMS: GameAnim[] = ["idle", "walk", "run", "emote"];

type ZoneIndex = { id: string; nombre: string; temas: Record<string, string>; conceptos: { id: string; tema: string }[]; aplicar: { id: string; conceptos: string[]; competencia?: string; dificultad?: number; npc?: string[] }[] };
type Save = ReturnType<typeof newSave>;

type Ui =
  | { k: "none" }
  | { k: "cargando"; texto: string }
  | { k: "error"; texto: string }
  | { k: "dialogo"; text: string; speaker: Speaker; choices?: Choice[]; n: number }
  | { k: "flashcards"; titulo: string; modo: "leccion" | "repaso"; cards: FlashCard[] }
  | ({ k: "pregunta" } & QuestionView)
  | { k: "cofre"; titulo: string; offer: Loot[] }
  | { k: "tienda" }
  | { k: "forja"; herrero: "gaspar" | "vulkan"; busy: boolean }
  | { k: "botin"; titulo: string; nombre: string; rareza: string; texto: string }
  | { k: "nivel"; level: number; maxHp: number }
  | { k: "libro" }
  | { k: "versus"; id: string; nombre: string; nivel: number; frase: string; color: string; jefe: boolean };

type WaitKind = "dialogo" | "eleccion" | "flashcards" | "pick" | "continue" | "retry" | "cofre" | "tienda" | "forja" | "ok";
type MesaPick = { receta: string; mesa: ({ m: string; n: number } | null)[] } | "volver";
type QuestionUi = Extract<Ui, { k: "pregunta" }>;

type Foe = { id: EnemyId; nombre: string; nivel: number; hp: number; atk: number; niebla: string; escala: number; kind: "normal" | "elite" | "jefe"; frase: string };
type Deck = { draw: () => QuestionCard | null; retry: (card: QuestionCard) => void; applies: QuestionCard[]; combateId?: string | null };

class Cancelled extends Error {}

const HERO_TAUNTS = ["¡Toma! Era", "¿Eso es todo, niebla? Claro que era", "¡Ja! Me la sé:", "Fácil. La respuesta es", "¡Aprende de mí! Era"];
const FOE_TAUNTS = ["¡Jajá! Fallaste.", "La niebla gana esta.", "Te lo voy a explicar despacito…", "¿No te acuerdas? Qué lástima.", "¡Ni cerca!"];
const pickLine = (lines: string[]) => lines[Math.floor(Math.random() * lines.length)];

const TIPS = [
  "Que la próxima pregunta difícil te encuentre descansado.",
  "Deseo… que en la prueba lea toda la pregunta antes de responder.",
  "Deseo… acordarme de que la mitocondria saca energía de la glucosa.",
  "Deseo… que los genes recesivos solo se noten de a dos.",
  "Deseo… no confundir fotosíntesis con respiración nunca más.",
];

function readJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* sin almacenamiento: se juega igual */ }
}

type WorldPosition = { x: number; y: number };
function readWorldPosition(): WorldPosition {
  const value = readJson<Partial<WorldPosition>>(WORLD_POSITION_KEY);
  const coordinate = (n: unknown) => typeof n === "number" && Number.isSafeInteger(n) ? Math.max(-1_000_000, Math.min(1_000_000, n)) : 0;
  return { x: coordinate(value?.x), y: coordinate(value?.y) };
}

class HttpError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new HttpError(data?.error ?? "Sin conexión.", res.status);
  return data;
}

const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
const clockText = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.floor(m % 60)).padStart(2, "0")}`;

/** Fondo de la escena de combate según dónde te atacaron. */
function battleScene(zone: string | null): string | HTMLCanvasElement {
  switch (zone) {
    case "ruinas": return SCENES.combate;
    case "bosque": return SCENES.elite;
    case "templo": return SCENES.guardian;
    case "cueva": return interior("cueva");
    case "cementerio": return interior("cueva-fondo");
    case "desierto": return SCENES.guardian;
    case "paramo": return SCENES.elite;
    case "campamento": return SCENES.combate;
    case "laguna":
    case "puerto":
    case "torre": return SCENES.laguna;
    default: return SCENES.camino;
  }
}

const INFRAMUNDO_NPCS = new Set(["caronte", "mefisto", "alma", "valkiria", "aldric", "kira", "thorgar", "vulkan"]);
/** Región donde vive un NPC (para saber qué rumores le llegan). */
function regionOf(id: string) {
  return INFRAMUNDO_NPCS.has(id) ? "inframundo" : "selva";
}

function speakerOf(id: string): Speaker {
  if (id === "heroe") return { id, nombre: "Tú", titulo: "Aprendiz de El Dorado", color: "#f2c14e" };
  if (id in NPCS) {
    const n = NPCS[id as NpcId];
    return { id, nombre: n.nombre, titulo: n.titulo, color: n.color };
  }
  if (id in ENEMIES) {
    const e = ENEMIES[id as EnemyId];
    return { id, nombre: e.nombre, titulo: "Criatura del Olvido", color: e.niebla };
  }
  return { id, nombre: id, titulo: "", color: "#e9d9a6" };
}

export default function JuegoApp() {
  const worldCanvasRef = useRef<HTMLCanvasElement>(null);
  const stageCanvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const minimapRef = useRef<HTMLCanvasElement>(null);
  const fullMapRef = useRef<HTMLCanvasElement>(null);
  const dockRef = useRef<"bottom" | "center">("center");

  const worldRef = useRef<World | null>(null);
  const npcVoiceRef = useRef<HTMLAudioElement | null>(null);
  const npcVoiceCacheRef = useRef(new Map<string, HTMLAudioElement>());
  const stageRef = useRef<Stage | null>(null);
  const mapRef = useRef<WorldMap | null>(null);
  const miniRef = useRef<HTMLCanvasElement | null>(null);
  /** Cambia al cruzar el portal: el mundo se vuelve a armar desde cero. */
  const [mundoKey, setMundoKey] = useState(0);
  const catalogRef = useRef<LpcCatalog | null>(null);
  const shopRef = useRef<{ characters: { id: string; preview: unknown }[]; starter: unknown } | null>(null);
  const indexRef = useRef<ZoneIndex | null>(null);
  const heroConfigRef = useRef<AvatarConfig | null>(null);
  const spritesRef = useRef(new Map<string, Promise<ActorSprites | null>>());
  const progressRef = useRef(newProgress());
  /** Dominio académico por evidencias (lib/game/mastery.mjs). */
  const masteryRef = useRef(newMastery());
  const saveRef = useRef<Save | null>(null);
  const waiterRef = useRef<{ kind: WaitKind; resolve: (value: unknown) => void; reject: (reason: unknown) => void } | null>(null);
  const flowRef = useRef(0);
  const busyRef = useRef(false);
  const modoRef = useRef<"mundo" | "escena">("mundo");
  const timerRef = useRef<{ handle: number; deadline: number; remaining: number | null } | null>(null);
  const runRef = useRef<HudState | null>(null);
  const descartadasRef = useRef<string[]>([]);
  const loggedRef = useRef(false);
  const [admin, setAdmin] = useState(false);
  /**
   * Partida en la nube: cuando está activa, el oro, los materiales, el equipo
   * y el bestiario los decide el servidor. Sin sesión o sin la migración, el
   * juego sigue en modo local (sin valor económico real).
   */
  const cloudRef = useRef(false);
  // Mundo compartido (Realtime): otros jugadores de la misma instancia.
  const mundoRef = useRef<ReturnType<typeof conectarMundo> | null>(null);
  const [mundo, setMundo] = useState<MundoEstado>({ estado: "fuera" });
  /** Hay una pluma en camino: no se responde hasta que el servidor la registre. */
  const hintPendingRef = useRef(false);
  const coinsRef = useRef<number | null>(null);
  const chiaRef = useRef(0);
  const toastId = useRef(0);
  const overlayRef = useRef({ menu: false, map: false });
  const warnedCoinsRef = useRef(false);

  const [ui, setUi] = useState<Ui>({ k: "cargando", texto: "Despertando la selva…" });
  const [modo, setModo] = useState<"mundo" | "escena">("mundo");
  const [hud, setHud] = useState<HudState | null>(null);
  const [stats, setStats] = useState<WorldStats | null>(null);
  const [quest, setQuest] = useState<{ titulo: string; detalle: string } | null>(null);
  const [clock, setClock] = useState({ text: "08:00", night: false, zone: "" });
  const [banner, setBanner] = useState<{ nombre: string; nivel: string; key: number } | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [menu, setMenu] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [settings, setSettings] = useState<{ sonido: boolean; calma: boolean; mezcla: Mezcla }>({ sonido: false, calma: false, mezcla: defaultMix() });
  const [fade, setFade] = useState(true);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  const settingsRef = useRef(settings);
  useEffect(() => { settingsRef.current = settings; }, [settings]);
  useEffect(() => () => {
    npcVoiceRef.current?.pause();
    npcVoiceRef.current = null;
  }, []);
  useEffect(() => {
    // Precarga las voces de todos los NPC para que el diálogo no espere a descargar el MP3.
    const paths = new Set<string>();
    for (const [id, npc] of Object.entries(NPCS)) {
      const candidates = [
        ...(npc.vozAmbiente ?? []),
        npc.vozSaludo,
        npc.vozContinuacion,
        ...Object.values(npc.vozLineas ?? {}),
        ...npc.temas.flatMap((topic) => topic.voz ?? []),
        ...linesFor(id).map((line) => line.voz),
      ];
      for (const path of candidates) if (path) paths.add(path);
    }
    for (const path of paths) {
      const audio = new Audio(encodeURI(path));
      audio.preload = "auto";
      audio.volume = 0.9;
      npcVoiceCacheRef.current.set(path, audio);
      audio.load();
    }
    return () => {
      for (const audio of npcVoiceCacheRef.current.values()) audio.pause();
      npcVoiceCacheRef.current.clear();
    };
  }, []);

  // ------------------------------------------------------------ Diseño

  const syncLayout = useCallback((instant = false) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const box = wrap.getBoundingClientRect();
    worldRef.current?.resize(box.width, box.height);
    const stage = stageRef.current;
    if (stage) {
      stage.resize(box.width, box.height);
      const panel = panelRef.current;
      const reserve = dockRef.current === "bottom" && panel && panel.offsetHeight > 0 ? box.bottom - panel.getBoundingClientRect().top : 0;
      stage.setBottomReserve(reserve, box.height, instant);
    }
  }, []);

  // ------------------------------------------------------------ Esperas

  const ask = useCallback(<T,>(next: Ui, flow: number, kind: WaitKind): Promise<T> => {
    if (flow !== flowRef.current) return Promise.reject(new Cancelled());
    setUi(next);
    return new Promise<T>((resolve, reject) => {
      waiterRef.current = { kind, resolve: resolve as (value: unknown) => void, reject };
    });
  }, []);

  const askAuto = useCallback(<T,>(next: Ui, flow: number, kind: WaitKind, ms: number, value: T): Promise<T> => {
    const pending = ask<T>(next, flow, kind);
    const mine = waiterRef.current;
    window.setTimeout(() => {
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

  const guard = (flow: number) => {
    if (flow !== flowRef.current) throw new Cancelled();
  };

  // ------------------------------------------------------------ Avisos y estado

  const toast = useCallback((text: string, tone: Toast["tone"] = "info") => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-4), { id, text, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const refreshStats = useCallback(() => {
    const s = saveRef.current;
    if (!s) return;
    const { maxHp } = heroStats(s.level);
    setStats({ level: s.level, xp: s.xp, xpNext: xpToNext(s.level), hp: s.hp, max: maxHp, oro: s.oro, pocion: s.pocion, pluma: s.pluma, monedas: coinsRef.current, amuletos: [...s.amuletos] });
  }, []);

  const memSync = useRef({ last: "", at: 0 });
  const persist = useCallback(() => {
    const s = saveRef.current;
    const w = worldRef.current;
    if (!s) return;
    if (w && modoRef.current === "mundo" && !busyRef.current) {
      s.x = Math.round(w.player.x);
      s.y = Math.round(w.player.y);
    }
    if (w) s.clock = Math.round(w.clock);
    writeJson(SAVE_KEY, s);
    // Memoria de los NPC en la cuenta: como mucho cada 45 s y solo si cambió.
    const mem = JSON.stringify(s.mem);
    if (cloudRef.current && mem !== memSync.current.last && Date.now() - memSync.current.at > 45_000) {
      memSync.current = { last: mem, at: Date.now() };
      void fetch("/api/el-dorado/memoria", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ memoria: s.mem }), keepalive: true }).catch(() => {});
    }
  }, []);

  // ------------------------------------------------------------ Personajes

  function configFor(id: string): AvatarConfig | null {
    const catalog = catalogRef.current;
    if (!catalog) return null;
    if (id === "heroe") return heroConfigRef.current;
    const fromShop = (shopId?: string) => (shopId ? shopRef.current?.characters.find((c) => c.id === shopId)?.preview ?? null : null);
    if (id in NPCS) {
      const n = NPCS[id as NpcId];
      return sanitizeAvatarConfig(catalog, n.config ?? fromShop(n.shopId));
    }
    if (id in ENEMIES) {
      const e = ENEMIES[id as EnemyId];
      return sanitizeAvatarConfig(catalog, e.config ?? fromShop(e.shopId));
    }
    if (id in CAST) {
      const m = CAST[id as keyof typeof CAST];
      return sanitizeAvatarConfig(catalog, m.config ?? fromShop(m.shopId));
    }
    return null;
  }

  /**
   * Entra al mundo compartido: el servidor asigna instancia con cupo; los demás
   * jugadores llegan por Presence (quién es y cómo se ve) y Broadcast
   * (posición). Si está lleno, se sigue jugando en el mundo propio.
   */
  function startMundo() {
    const world = worldRef.current;
    const catalog = catalogRef.current;
    if (mundoRef.current || !world || world.infernal || !catalog) return;
    mundoRef.current = conectarMundo({
      yo: { nombre: "Aventurero", avatar: configFor("heroe") },
      posicion: () => {
        const p = worldRef.current?.player;
        return p ? { x: p.x, y: p.y, dir: p.dir, moving: p.moving, running: Boolean(p.running) } : null;
      },
      onJoin: (m) => {
        const w = worldRef.current;
        if (!w) return;
        w.setRemote(m.id, { nombre: m.nombre });
        const cfg = sanitizeAvatarConfig(catalog, m.avatar);
        if (cfg) void prepareActor(catalog, cfg, ["idle", "walk", "run"]).then((sp) => worldRef.current?.setRemote(m.id, { nombre: m.nombre, sprites: sp })).catch(() => {});
      },
      onLeave: (id) => worldRef.current?.removeRemote(id),
      onMove: (id, st) => worldRef.current?.pushRemote(id, st),
      onEstado: (e) => {
        setMundo(e);
        if (e.estado === "lleno" && e.mensaje) toast(e.mensaje, "warn");
      },
    });
  }

  function spritesFor(id: string): Promise<ActorSprites | null> {
    let pending = spritesRef.current.get(id);
    if (!pending) {
      const catalog = catalogRef.current;
      const config = configFor(id);
      const base = id === "heroe" ? HERO_ANIMS : id in ENEMIES || (id in NPCS && peleaNpc(id)) ? FOE_ANIMS : NPC_ANIMS;
      // Cada NPC carga además la animación de su oficio (martillar, conjurar, picar…).
      const oficio = id in NPCS ? OFICIOS[id as NpcId]?.anim : undefined;
      const anims = oficio && !base.includes(oficio) ? [...base, oficio] : base;
      pending = catalog && config ? prepareActor(catalog, config, anims).catch(() => null) : Promise.resolve(null);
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

  // ------------------------------------------------------------ Misiones

  function questInfo(s: Save): { titulo: string; detalle: string; target: { x: number; y: number } | null; npc: NpcId | null } {
    const map = mapRef.current!;
    const poi = (id: string) => map.pois.find((p) => p.id === id) ?? null;
    const spawn = (id: string) => map.spawns.find((z) => z.id === id) ?? null;
    const actor = (id: NpcId) => worldRef.current?.actors.get(id) ?? null;
    const at = (o: { x: number; y: number } | null) => (o ? { x: o.x, y: o.y } : null);
    if (s.flags.inframundo) {
      if (!s.flags["inf-cerbero"]) return { titulo: "La Fortaleza del Abismo", detalle: "Al norte del Mercado de Almas. Cerbero guarda el paso al trono.", target: at(poi("inf-fortaleza")), npc: null };
      if (!s.flags["inf-zarkhul"]) return { titulo: "El Trono de Zarkhul", detalle: "Al este. Derrota al Rey del Abismo.", target: at(poi("inf-trono")), npc: null };
      return { titulo: "Señor del Inframundo", detalle: "Venciste a Zarkhul. Caza demonios y repasa en las hogueras.", target: null, npc: null };
    }
    switch (QUESTS[s.quest]) {
      case "hablar-sabio": return { titulo: "Habla con el Sabio", detalle: "Está junto a la fogata de la aldea.", target: at(actor("sabio")), npc: "sabio" };
      case "olvidadizos": return { titulo: "Libera a los Olvidadizos", detalle: `En la Pradera del Colibrí · ${s.counter}/3`, target: at(spawn("pradera")), npc: null };
      case "visitar-iraca": return { titulo: "Visita a Iraca", detalle: "Vive en la orilla sur de la laguna.", target: at(actor("iraca")), npc: "iraca" };
      case "buscar-tomas": return { titulo: "Busca a Tomás", detalle: "Acampa en las Ruinas del Sol, al oeste.", target: at(actor("tomas")), npc: "tomas" };
      case "calaveras": return { titulo: "Calaveras en las ruinas", detalle: `Libera 2 calaveras · ${s.counter}/2`, target: at(spawn("ruinas")), npc: null };
      case "cueva": return { titulo: "La Cueva de los Huesos", detalle: "Cruza el río y el bosque. Nivel recomendado: 3.", target: at(poi("cueva")), npc: null };
      case "templo": return { titulo: "El Templo del Jaguar", detalle: s.level < 4 ? `Llega a nivel 4 (vas en ${s.level}).` : "Al norte del bosque. El guardián te espera.", target: at(poi("templo")), npc: null };
      case "puerto": return { titulo: "Viaja al Puerto del Río", detalle: "Río abajo, al sureste. Busca al Capitán Ramiro.", target: at(actor("ramiro")), npc: "ramiro" };
      case "paramo": return { titulo: "Sube al Páramo de Sumapaz", detalle: "Al noroeste, pasando las ruinas. Fray Tadeo te espera.", target: at(actor("tadeo")), npc: "tadeo" };
      case "fortaleza": return { titulo: "La Fortaleza del Caudillo", detalle: s.level < 6 ? `Llega a nivel 6 (vas en ${s.level}) y entra al Campamento Orco.` : "Al noreste del templo. Derrota al Caudillo Orco.", target: at(poi("fortaleza")), npc: null };
      default: {
        const index = indexRef.current;
        const gold = index ? index.conceptos.filter((c) => isMastered(masteryRef.current, c.id)).length : 0;
        return { titulo: "Domina la selva", detalle: `Esquirlas doradas: ${gold}/${index?.conceptos.length ?? 50}`, target: null, npc: null };
      }
    }
  }

  const refreshObjective = useCallback(() => {
    const s = saveRef.current;
    const w = worldRef.current;
    if (!s || !w || !mapRef.current) return;
    const q = questInfo(s);
    setQuest({ titulo: q.titulo, detalle: q.detalle });
    w.setObjective(q.target ? { ...q.target, label: q.titulo } : null);
    for (const a of w.actors.values()) if (a.kind === "npc") a.marker = null;
    if (q.npc) w.setMarker(q.npc, "!");
    if (s.level >= 2 && s.side.yuma === undefined && s.quest >= 2) w.setMarker("yuma", "!");
    if (s.side.yuma !== undefined && s.side.yuma >= 5 && s.side.yuma < 99) w.setMarker("yuma", "!");
    for (const q of SIDE_QUESTS) {
      const st = s.side[q.id];
      if ((st === undefined && s.level >= 2) || (st !== undefined && st > q.meta && st < 99)) {
        const a = w.actors.get(q.npc);
        if (a && !a.marker) a.marker = st === undefined ? "?" : "!";
      }
    }
    if (Date.now() > chiaRef.current && s.quest >= 1) {
      const chia = w.actors.get("chia");
      if (chia && !chia.marker) chia.marker = "?";
    }
    // questInfo solo usa refs.
     
  }, []);

  // ------------------------------------------------------------ Carga

  useEffect(() => {
    let cancelled = false;
    progressRef.current = sanitizeProgress(readJson(STORAGE_KEY));
    // Si no había registro de dominio, se arma desde las cajas Leitner sin perder nada.
    masteryRef.current = sanitizeMastery(readJson(MASTERY_KEY), progressRef.current, Date.now());
    writeJson(MASTERY_KEY, masteryRef.current);

    const raf = () => new Promise((r) => requestAnimationFrame(() => r(null)));

    (async () => {
      try {
        await Promise.resolve();
        const stored = readJson<{ sonido?: unknown; calma?: unknown; mezcla?: unknown }>(SETTINGS_KEY) ?? {};
        const initial = { sonido: stored.sonido === true, calma: stored.calma === true, mezcla: sanitizeMix(stored.mezcla) };
        setSettings(initial);
        setSoundEnabled(initial.sonido);
        setSfxMix(initial.mezcla);
        setMusicVolume(initial.mezcla.musica);
        setMusicEnabled(initial.sonido);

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
            loggedRef.current = true;
            void syncMastery();
            void startCloud();
            void fetch("/api/juego/admin", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((b: { admin?: boolean } | null) => { if (!cancelled && b?.admin === true) { setAdmin(true); grantAdmin(); } }).catch(() => undefined);
            const mine = body.config ? sanitizeAvatarConfig(catalog, body.config) : null;
            if (mine) hero = mine;
          }
        } catch { /* sin sesión: se juega con el personaje inicial */ }
        if (cancelled || !hero) return;
        heroConfigRef.current = hero;

        setUi({ k: "cargando", texto: "Pintando la selva…" });
        await raf();
        await raf();
        const rawSave = readJson<{ flags?: Record<string, unknown> }>(SAVE_KEY);
        const infernal = rawSave?.flags?.inframundo === true;
        if (infernal) setUi({ k: "cargando", texto: "Abriendo el Inframundo…" });
        const worldPosition = readWorldPosition();
        const map = infernal ? buildInframundo() : buildWorldChunk(worldPosition.x, worldPosition.y);
        const baked = bakeGround(map);
        const ground = infernal ? infernalize(baked.canvas) : baked.canvas;
        const foam = baked.foam;
        const art = buildArt();
        miniRef.current = infernal ? infernalize(bakeMinimap(map)) : bakeMinimap(map);
        mapRef.current = map;
        if (cancelled) return;

        const save = sanitizeSave(readJson(SAVE_KEY), map.start, { w: map.w * TILE, h: map.h * TILE });
        saveRef.current = save;

        const worldCanvas = worldCanvasRef.current;
        const stageCanvas = stageCanvasRef.current;
        if (!worldCanvas || !stageCanvas) return;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const world = new World(worldCanvas, map, art, ground, foam, reduced, infernal);
        worldRef.current = world;
        // Solo en desarrollo: acceso al mundo desde la consola para pruebas visuales.
        if (process.env.NODE_ENV !== "production") (window as unknown as { __elDorado?: unknown }).__elDorado = world;
        // Fauna: el manifiesto de sprites llega aparte; si falla, el mundo sigue igual (sin animales).
        if (!infernal) void fetch("/game/el-dorado/manifest.json").then((r) => (r.ok ? r.json() : null)).then((m) => { if (m && worldRef.current === world) { world.setFauna(m); setDecoCatalog(m); world.setVecinos(m); void loadVillageBuildings(m); } }).catch(() => {});
        world.onAmbientLine = (npcId, _text, index) => {
          const voice = NPCS[npcId as NpcId]?.vozAmbiente?.[index];
          if (voice) playNpcVoice(voice);
        };
        world.clock = save.clock;
        world.placePlayer(save.x, save.y);
        world.setOpened(save.chests);
        world.onFootstep = () => sfx("paso");

        const stage = new Stage(stageCanvas, { reducedMotion: reduced });
        stageRef.current = stage;
        syncLayout(true);

        // Gente de la selva.
        for (const n of map.npcs) {
          const def = NPCS[n.id as NpcId];
          if (!def) continue;
          const home = n.home ? map.pois.find((p) => p.id === n.home) : null;
          world.addNpc(n.id, n.x, n.y, { nombre: def.nombre, color: def.color, wander: n.wander, night: n.night, door: home ? { x: home.x, y: home.y - 4 } : undefined, ambient: def.ambiente, fighter: peleaNpc(n.id), oficio: OFICIOS[n.id as NpcId] ?? null, boat: n.boat });
          if (peleaNpc(n.id)) { const actor = world.actors.get(n.id); if (actor) actor.attackAnim = attackOf(n.id); }
          void spritesFor(n.id).then((s) => world.setSprites(n.id, s));
        }
        // Criaturas.
        const now = Date.now();
        for (const z of map.spawns) {
          for (let i = 0; i < z.count; i++) {
            const id = `${z.id}-${i}`;
            const species = z.species[(i * 7 + z.id.length) % z.species.length];
            const level = z.levels[0] + ((i * 5 + 3) % (z.levels[1] - z.levels[0] + 1));
            world.addEnemy(id, z, species, level, ENEMIES[species].niebla);
            const dead = save.defeated[id];
            if (dead && dead > now) world.defeat(id, dead);
            void spritesFor(species).then((s) => world.setSprites(id, s));
          }
        }
        const heroSprites = await spritesFor("heroe");
        if (cancelled) return;
        world.setPlayerSprites(heroSprites);

        world.events = {
          interact: (t) => runFlow((flow) => interact(flow, t)),
          encounter: (enemy) => runFlow((flow) => battleWild(flow, enemy)),
          zone: (z) => onZone(z),
          travel: (direction, offset) => runFlow((flow) => travelChunk(flow, direction, offset)),
        };

        world.start();
        void refreshCoins(false);
        // Solo en desarrollo: para las pruebas automáticas.
        if (process.env.NODE_ENV !== "production") (window as unknown as { __juego?: unknown }).__juego = { world, save: saveRef, map };
        refreshStats();
        refreshObjective();
        setUi({ k: "none" });
        setFade(false);

        // Primera vez: el título cae sobre el mundo y el Sabio se acerca.
        if (save.quest === 0 && !save.flags.intro) {
          void runFlow((flow) => intro(flow));
        } else {
          world.setPaused(false);
          toast(`Bienvenido de vuelta · ${clockText(save.clock)}`, "info");
        }
      } catch (error) {
        console.error(error);
        if (!cancelled) setUi({ k: "error", texto: "No se pudo cargar el juego. Revisa tu conexión y recarga la página." });
      }
    })();

    const onVisibility = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    const observer = new ResizeObserver(() => syncLayout());
    if (wrapRef.current) observer.observe(wrapRef.current);
    if (panelRef.current) observer.observe(panelRef.current);
    const saver = window.setInterval(() => persist(), 6000);
    const onUnload = () => persist();
    window.addEventListener("pagehide", onUnload);
    return () => {
      cancelled = true;
      persist();
      observer.disconnect();
      window.clearInterval(saver);
      window.removeEventListener("pagehide", onUnload);
      document.removeEventListener("visibilitychange", onVisibility);
      cancelFlow();
      mundoRef.current?.cerrar();
      mundoRef.current = null;
      worldRef.current?.destroy();
      worldRef.current = null;
      stageRef.current?.destroy();
      stageRef.current = null;
    };
    // Las funciones del juego solo usan refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cancelFlow, syncLayout, persist, refreshStats, refreshObjective, toast, mundoKey]);

  // Reloj, zona y minimapa: se leen del motor varias veces por segundo.
  useEffect(() => {
    const id = window.setInterval(() => {
      const w = worldRef.current;
      const mini = miniRef.current;
      if (!w || !mini) return;
      const map = mapRef.current!;
      const zone = map.zones.find((z) => z.id === w.currentZone());
      setClock((c) => {
        const text = clockText(w.clock);
        const night = w.isNight();
        const name = zone?.nombre ?? "";
        return c.text === text && c.night === night && c.zone === name ? c : { text, night, zone: name };
      });
      const s = saveRef.current;
      const q = s ? questInfo(s) : null;
      if (q?.target) w.setObjective({ ...q.target, label: q.titulo });
      const marks = q?.target ? [{ x: q.target.x, y: q.target.y, color: "#ffd54a" }] : [];
      if (w.waypoint) marks.push({ x: w.waypoint.x, y: w.waypoint.y, color: "#7ad7ff" });
      if (minimapRef.current && modoRef.current === "mundo") w.drawMinimap(minimapRef.current, mini, false, marks);
      if (fullMapRef.current && overlayRef.current.map) {
        const extra = map.pois.filter((p) => p.kind === "fogata").map((p) => ({ x: p.x, y: p.y, color: "#ff9a3a" }));
        w.drawMinimap(fullMapRef.current, mini, true, [...marks, ...extra]);
      }
    }, 160);
    return () => window.clearInterval(id);
    // questInfo solo usa refs.
     
  }, []);

  // El panel de abajo empuja el suelo de la escena.
  const dock: "bottom" | "center" = ui.k === "dialogo" || ui.k === "pregunta" || ui.k === "flashcards" || ui.k === "tienda" ? "bottom" : "center";
  useEffect(() => {
    dockRef.current = dock;
    syncLayout();
  }, [dock, ui, syncLayout]);

  // ------------------------------------------------------------ Teclado del mundo

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const w = worldRef.current;
      if (!w || e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (busyRef.current || modoRef.current !== "mundo" || overlayRef.current.menu || overlayRef.current.map) return;
      const k = e.key.toLowerCase();
      if (k === "escape") { openMenu(true); return; }
      if (k === "m") { openMap(true); return; }
      if (k === "q") { drinkWorld(); return; }
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      if (!e.repeat) w.keyDown(e.key);
    };
    const up = (e: KeyboardEvent) => worldRef.current?.keyUp(e.key);
    const blur = () => { for (const k of ["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift"]) worldRef.current?.keyUp(k); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function openMenu(open: boolean) {
    overlayRef.current.menu = open;
    setMenu(open);
    worldRef.current?.setPaused(open || busyRef.current);
  }

  function openMap(open: boolean) {
    overlayRef.current.map = open;
    setMapOpen(open);
    // Con el mapa abierto el mundo sigue vivo (las criaturas caminan), pero nadie te persigue.
    const w = worldRef.current;
    w?.setPaused(busyRef.current || overlayRef.current.menu);
    w?.grace(open ? 1e9 : 3000);
  }

  // ------------------------------------------------------------ Flujos

  /** Corre una secuencia (diálogo, combate, casa). El mundo se pausa mientras tanto. */
  async function runFlow(fn: (flow: number) => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    const w = worldRef.current;
    w?.setPaused(true);
    const flow = flowRef.current;
    try {
      await fn(flow);
    } catch (error) {
      if (!(error instanceof Cancelled)) {
        console.error(error);
        toast("Algo falló. Volviste al mundo.", "warn");
        if (modoRef.current === "escena") await exitScene().catch(() => undefined);
      }
    } finally {
      stopNpcVoice();
      if (flow === flowRef.current) {
        busyRef.current = false;
        setBusy(false);
        setUi({ k: "none" });
        w?.unlockCamera();
        w?.cinematic(false);
        w?.setPaused(overlayRef.current.menu || overlayRef.current.map);
        refreshStats();
        refreshObjective();
        persist();
      }
    }
  }

  function stopNpcVoice() {
    const current = npcVoiceRef.current;
    if (!current) return;
    current.pause();
    current.currentTime = 0;
    npcVoiceRef.current = null;
  }

  function playNpcVoice(path: string | null | undefined) {
    stopNpcVoice();
    if (!path || typeof window === "undefined") return;
    // Reutiliza el elemento ya precargado: no crea una descarga nueva por diálogo.
    let audio = npcVoiceCacheRef.current.get(path);
    if (!audio) {
      audio = new Audio(encodeURI(path));
      audio.preload = "auto";
      audio.volume = 0.9;
      npcVoiceCacheRef.current.set(path, audio);
      audio.load();
    }
    audio.currentTime = 0;
    audio.volume = 0.9;
    npcVoiceRef.current = audio;
    audio.onended = () => {
      if (npcVoiceRef.current === audio) npcVoiceRef.current = null;
    };
    audio.onerror = () => {
      if (npcVoiceRef.current === audio) npcVoiceRef.current = null;
    };
    void audio.play().catch(() => {
      if (npcVoiceRef.current === audio) npcVoiceRef.current = null;
    });
  }

  function voiceForNpcLine(who: string, text: string): string | null {
    if (!(who in NPCS)) return null;
    const npc = NPCS[who as NpcId];
    if (npc.saludo.includes(text) && npc.vozSaludo) return npc.vozSaludo;
    if ((text === "¿Algo más?" || text === "Anything else, dear?") && npc.vozContinuacion) return npc.vozContinuacion;
    if (npc.vozLineas?.[text]) return npc.vozLineas[text];
    const memoryVoice = linesFor(who).find((line) => line.texto === text)?.voz;
    if (memoryVoice) return memoryVoice;
    for (const topic of npc.temas) {
      const lineIndex = topic.lineas.indexOf(text);
      if (lineIndex >= 0) return topic.voz?.[lineIndex] ?? null;
    }
    return null;
  }

  /** Muestra una línea de diálogo y espera, reproduciendo su voz si existe. */
  async function say(flow: number, who: string, text: string, voiceOverride?: string) {
    playNpcVoice(voiceOverride ?? voiceForNpcLine(who, text));
    try {
      await ask({ k: "dialogo", text, speaker: speakerOf(who), n: Math.random() }, flow, "dialogo");
    } finally {
      stopNpcVoice();
    }
    sfx("click");
  }

  async function sayAll(flow: number, who: string, lines: string[]) {
    for (const l of lines) await say(flow, who, l);
  }

  async function choose(flow: number, who: string, text: string, choices: Choice[]): Promise<string> {
    playNpcVoice(voiceForNpcLine(who, text));
    let pick: string;
    try {
      pick = await ask<string>({ k: "dialogo", text, speaker: speakerOf(who), choices, n: Math.random() }, flow, "eleccion");
    } finally {
      stopNpcVoice();
    }
    sfx("click");
    return pick;
  }

  async function okPanel(flow: number, next: Ui) {
    await ask(next, flow, "ok");
    sfx("click");
  }

  // ------------------------------------------------------------ Experiencia y botín

  async function gainXp(flow: number | null, amount: number) {
    const s = saveRef.current!;
    const r = addXp(s, amount);
    s.level = r.level;
    s.xp = r.xp;
    if (r.gained > 0) {
      const { maxHp } = heroStats(s.level);
      s.hp = maxHp;
      sfx("victoria");
      toast(`¡Nivel ${s.level}!`, "level");
      if (flow !== null) await okPanel(flow, { k: "nivel", level: s.level, maxHp });
    }
    refreshStats();
  }

  function addOro(n: number) {
    const s = saveRef.current!;
    s.oro = Math.max(0, s.oro + n);
    refreshStats();
  }

  /** Lee el saldo real; si subió desde la última vez, lo celebra. */
  async function refreshCoins(celebrate: boolean) {
    if (!loggedRef.current) return;
    try {
      const res = await fetch("/api/juego/saldo", { cache: "no-store" });
      const data = (await res.json()) as { saldo: number | null };
      if (data.saldo === null) return;
      const before = coinsRef.current;
      coinsRef.current = data.saldo;
      if (celebrate && before !== null && data.saldo > before) {
        const gained = data.saldo - before;
        if (saveRef.current) saveRef.current.totals.monedas += gained;
        toast(`+${gained} PeakCoins`, "coin");
      }
      refreshStats();
    } catch { /* sin red: se intenta después */ }
  }

  function noteCoins(monedas: number, saldo?: number) {
    if (monedas > 0) {
      const s = saveRef.current!;
      s.totals.monedas += monedas;
      if (saldo !== undefined) coinsRef.current = saldo;
      toast(`+${monedas} PeakCoins`, "coin");
      refreshStats();
    } else if (!loggedRef.current && !warnedCoinsRef.current) {
      warnedCoinsRef.current = true;
      toast("Inicia sesión para ganar PeakCoins por tus aciertos", "info");
    }
  }

  // ------------------------------------------------------------ Escenas (vista de lado)

  async function enterScene(flow: number, bg: string | HTMLCanvasElement, dim = 0.12) {
    const w = worldRef.current!;
    const stage = stageRef.current!;
    await w.wipe(true, 520);
    guard(flow);
    setFade(true);
    w.stop();
    modoRef.current = "escena";
    setModo("escena");
    stage.clearActors();
    await stage.setBackground(bg, dim);
    syncLayout(true);
    stage.start();
    await wait(80);
    guard(flow);
    setFade(false);
  }

  async function changeRoom(flow: number, bg: string | HTMLCanvasElement, dim = 0.12) {
    const stage = stageRef.current!;
    setFade(true);
    await wait(280);
    guard(flow);
    stage.clearActors();
    await stage.setBackground(bg, dim);
    guard(flow);
    setFade(false);
  }

  async function exitScene() {
    const w = worldRef.current!;
    const stage = stageRef.current!;
    setFade(true);
    await wait(260);
    stage.stop();
    stage.clearActors();
    setHud(null);
    runRef.current = null;
    modoRef.current = "mundo";
    setModo("mundo");
    syncLayout(true);
    w.start();
    w.grace(4000);
    setFade(false);
    await w.wipe(false, 520);
  }

  async function placeHero(flow: number, walkIn: boolean, rest: GameAnim = "combat_idle") {
    const stage = stageRef.current;
    const sprites = await spritesFor("heroe");
    guard(flow);
    if (!stage || !sprites) return;
    stage.setActor("heroe", sprites, { x: walkIn ? -200 : HERO_X, dir: 3, rest });
    if (walkIn) await stage.moveTo("heroe", HERO_X, 900, "walk");
    guard(flow);
  }

  async function placeNpc(flow: number, id: string) {
    const stage = stageRef.current;
    const sprites = await spritesFor(id);
    guard(flow);
    if (!stage || !sprites) return;
    stage.setActor("npc", sprites, { x: NPC_X, dir: 1, rest: "idle" });
    await stage.appear("npc");
    guard(flow);
  }

  // ------------------------------------------------------------ Cartas

  async function loadDeck(flow: number, size: number, aplicar: number, tema?: string, combat?: { especie: string; tipo: Foe["kind"]; nivel: number }): Promise<Deck> {
    const full = indexRef.current!;
    // Los reactivos con npc[] pertenecen a desafíos opcionales de personajes:
    // no se mezclan en la bolsa aleatoria de enemigos del mundo.
    const battlePool = { ...full, aplicar: full.aplicar.filter((a) => !a.npc?.length) };
    // Los retos de NPC deben respetar la prueba que enseña el personaje.
    // c.tema es una etiqueta descriptiva, no el ID de materia; la materia real
    // se obtiene del identificador curricular: ingles.*, sociales.*, etc.
    // Si no hay contenido de esa materia, NO abrir el banco completo como fallback:
    // eso provocaba que Lady Moira recibiera preguntas de Sociales.
    const conceptosTema = tema
      ? battlePool.conceptos.filter((c) => topicOf(c.id, c.tema)?.split(".")[0] === tema)
      : battlePool.conceptos;
    const idsTema = new Set(conceptosTema.map((c) => c.id));
    const index = tema
      ? {
          ...battlePool,
          conceptos: conceptosTema,
          aplicar: battlePool.aplicar.filter((a) =>
            a.conceptos.some((id) => idsTema.has(id)) ||
            a.competencia?.startsWith(`${tema}.`),
          ),
        }
      : battlePool;
    const plan = planBatch(index, progressRef.current, Date.now(), rng((Date.now() ^ (Math.random() * 1e9)) >>> 0), { size, nuevos: 4, aplicar, refuerzo: needsReinforcement(masteryRef.current) });
    for (let attempt = 0; ; attempt++) {
      try {
        let data: { questions: QuestionCard[]; applies: QuestionCard[]; id?: string } | null = null;
        let combateId: string | null = null;
        if (combat && cloudRef.current) {
          // En la nube, el servidor crea el combate y le asigna las preguntas.
          const r = await cloudPost<{ id?: string; questions?: QuestionCard[]; applies?: QuestionCard[] }>("/api/juego/combate", { accion: "iniciar", ...combat, zona: ZONE, reconocer: plan.reconocer, definir: plan.definir, aplicar: plan.aplicar });
          guard(flow);
          if (r.ok && r.data.id && r.data.questions) {
            data = { questions: r.data.questions, applies: r.data.applies ?? [] };
            combateId = r.data.id;
          } else if (r.data.error) toast(`${r.data.error} Este combate no dará botín.`, "info");
        }
        data ??= await postJson<{ questions: QuestionCard[]; applies: QuestionCard[] }>("/api/juego/cartas", { zona: ZONE, reconocer: plan.reconocer, definir: plan.definir, aplicar: plan.aplicar });
        guard(flow);
        const byId = new Map(data.questions.map((q) => [q.id, q]));
        const queue = createQueue(shuffle(data.questions.map((q) => q.id), Math.random));
        return {
          combateId,
          draw: () => (queue.all.length ? byId.get(nextCard(queue)) ?? null : null),
          retry: (card) => { if (card.tipo !== "aplicar") requeue(queue, card.id); },
          applies: [...data.applies],
        };
      } catch (error) {
        if (error instanceof Cancelled) throw error;
        guard(flow);
        if (attempt >= 3) throw error;
        toast("Sin conexión. Reintentando…", "warn");
        await wait(2000);
      }
    }
  }

  async function loadFlashcards(ids: string[]): Promise<FlashCard[]> {
    if (!ids.length) return [];
    const data = await postJson<{ flashcards: FlashCard[] }>("/api/juego/cartas", { zona: ZONE, recordar: ids });
    return data.flashcards;
  }

  type CloudPartida = { oro: number; xp: number; nivel: number; inv: Record<string, number>; forjados: string[]; gear: { arma?: string; armadura?: string; accesorio?: string }; jefes: string[]; bestiario: Record<string, number> };

  /** Copia a la partida local lo que decide el servidor. */
  function applyCloud(p: CloudPartida | undefined) {
    const s = saveRef.current;
    if (!s || !p) return;
    s.oro = p.oro;
    s.inv = p.inv;
    s.forjados = p.forjados;
    s.gear = { arma: p.gear.arma ?? null, armadura: p.gear.armadura ?? null, accesorio: p.gear.accesorio ?? null };
    s.bestiario = p.bestiario;
    persist();
    refreshStats();
  }

  /** Activa la partida en la nube si hay sesión y la migración está aplicada. */
  async function startCloud() {
    const s = saveRef.current;
    if (!s) { window.setTimeout(() => void startCloud(), 800); return; }
    // Experiencia total local (no confiable): el servidor solo reconoce una parte acotada, una vez.
    let xpLocal = s.xp;
    for (let l = 1; l < s.level; l++) xpLocal += 100 + 90 * l;
    try {
      const res = await fetch("/api/juego/partida", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ oroLocal: s.oro, xpLocal }) });
      if (!res.ok) return;
      const body = (await res.json()) as { partida?: CloudPartida };
      if (!body.partida) return;
      cloudRef.current = true;
      applyCloud(body.partida);
      startMundo();
      // Recuerdos de los NPC guardados en la cuenta (otro dispositivo): se unen con los de aquí.
      void fetch("/api/el-dorado/memoria", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((b: { memoria?: unknown } | null) => {
        const cur = saveRef.current;
        if (b?.memoria && cur) cur.mem = mergeMemory(cur.mem, b.memoria as typeof cur.mem);
      }).catch(() => {});
    } catch {
      // Sin red: sigue en local.
    }
  }

  /** Pide al servidor un movimiento de oro por motivo. En local, aplica el delta. */
  async function gold(motivo: string, localDelta: number): Promise<"ok" | "no"> {
    if (!cloudRef.current) {
      if (localDelta < 0 && (saveRef.current?.oro ?? 0) + localDelta < 0) return "no";
      addOro(localDelta);
      return "ok";
    }
    try {
      const res = await fetch("/api/juego/oro", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ motivo }) });
      const body = (await res.json().catch(() => ({}))) as { estado?: string; partida?: CloudPartida; error?: string };
      if (body.partida) applyCloud(body.partida);
      if (!res.ok) { if (body.error) toast(body.error, "info"); return "no"; }
      return body.estado === "ok" ? "ok" : "no";
    } catch {
      toast("Sin conexión: no se pudo guardar ese oro.", "info");
      return "no";
    }
  }

  async function cloudPost<T>(url: string, payload: unknown): Promise<{ ok: boolean; data: T & { error?: string } }> {
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = (await res.json().catch(() => ({}))) as T & { error?: string };
      return { ok: res.ok, data };
    } catch {
      return { ok: false, data: { error: "Sin conexión." } as T & { error?: string } };
    }
  }

  /**
   * La cuenta es la fuente de verdad del dominio: si el servidor tiene
   * evidencias, el dominio se reconstruye con ellas (en cualquier dispositivo).
   * Si aún no hay (migración sin aplicar o sin datos), sigue la caché local.
   */
  async function syncMastery() {
    try {
      const res = await fetch("/api/juego/dominio", { cache: "no-store" });
      if (!res.ok) return;
      const body = (await res.json()) as { estado: string; conceptos: Record<string, unknown[]> | null };
      if (body.estado !== "ok" || !body.conceptos || Object.keys(body.conceptos).length === 0) return;
      const local = masteryRef.current;
      const server = sanitizeMastery({ v: 1, inicio: local.inicio, conceptos: Object.fromEntries(Object.entries(body.conceptos).map(([id, log]) => [id, { log, retenido: false }])) }, undefined, Date.now());
      // Retención y autoevaluaciones se recalculan desde el registro del servidor; se conserva lo local
      // de conceptos que el servidor aún no conoce (migrados de cajas viejas).
      for (const [id, r] of Object.entries(server.conceptos)) {
        const ok = r.log.filter((e) => e.ok);
        r.retenido = ok.some((e, i) => ok.slice(i + 1).some((f) => f.t - e.t >= 3 * 86_400_000));
        r.wrong = r.log.filter((e) => !e.ok).length;
        const last = r.log[r.log.length - 1];
        r.refuerzo = Boolean(last && !last.ok);
      }
      masteryRef.current = { ...local, conceptos: { ...local.conceptos, ...server.conceptos } };
      writeJson(MASTERY_KEY, masteryRef.current);
    } catch {
      // Sin red: se queda la caché local.
    }
  }

  /** Guarda la evidencia de aprendizaje de una respuesta revisada por el servidor. */
  function noteEvidence(card: QuestionCard, result: AnswerResult, contexto: "combate" | "elite" | "jefe" | "npc" | "diagnostico") {
    if (result.tiempoAgotado) return; // sin respuesta no hay evidencia de nada
    const now = Date.now();
    const modo = result.modo ?? (card.tipo === "aplicar" ? "aplicar" : card.tipo);
    for (const id of result.conceptos) {
      masteryRef.current = recordEvidence(masteryRef.current, id, { modo, contexto, correcta: result.correcta, now, competencia: result.competencia });
    }
    writeJson(MASTERY_KEY, masteryRef.current);
  }

  async function check(flow: number, card: QuestionCard, option: string | null, view: QuestionUi, contexto: "combate" | "elite" | "jefe" | "npc" | "diagnostico" = "combate", combate?: string | null, onCombatLost?: () => void): Promise<AnswerResult> {
    // Una respuesta = un intento: si se reintenta por la red, el servidor no la duplica.
    const intento = crypto.randomUUID();
    for (;;) {
      try {
        // Tiempo agotado: opcion null. El servidor solo devuelve la explicación.
        const data = await postJson<{ correcta: boolean; respuesta: string; explicacion: string; conceptos: string[]; recompensa: { monedas: number; saldo: number } | null; modo?: AnswerResult["modo"]; competencia?: string | null; porque?: string | null }>("/api/juego/responder", { zona: ZONE, id: card.id, opcion: option, intento, ...(option === null ? {} : { contexto }), ...(combate ? { combate } : {}) });
        guard(flow);
        const correcta = option !== null && data.correcta;
        const monedas = correcta ? data.recompensa?.monedas ?? 0 : 0;
        if (correcta) noteCoins(monedas, data.recompensa?.saldo);
        return { correcta, respuesta: data.respuesta, explicacion: data.explicacion, conceptos: data.conceptos, tiempoAgotado: option === null, monedas, modo: data.modo, competencia: data.competencia ?? null, porque: option === null ? null : data.porque ?? null };
      } catch (error) {
        if (error instanceof Cancelled) throw error;
        guard(flow);
        // El servidor ya no acepta este combate (venció o se cerró): se sigue
        // jugando sin botín en la nube, en vez de reintentar para siempre.
        if (error instanceof HttpError && error.status === 409 && combate) {
          combate = null;
          if (onCombatLost) onCombatLost();
          toast("Este combate ya no dará botín (venció). Sigue practicando.", "info");
          continue;
        }
        await ask({ ...view, netError: true, espera: "retry" }, flow, "retry");
        setUi({ ...view, netError: false, espera: undefined });
      }
    }
  }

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

  /**
   * Pluma de búho: el servidor dice dos opciones que no son. Mientras la
   * pluma está en camino no se puede responder: primero queda registrada.
   */
  async function applyHint() {
    const s = saveRef.current;
    if (!s || s.pluma <= 0 || ui.k !== "pregunta" || ui.espera !== "pick" || descartadasRef.current.length || hintPendingRef.current) return;
    const current = ui;
    hintPendingRef.current = true;
    try {
      const data = await postJson<{ descartar: string[] }>("/api/juego/pista", { zona: ZONE, id: current.card.id, opciones: current.opciones });
      s.pluma -= 1;
      descartadasRef.current = data.descartar;
      sfx("voltear");
      setUi((u) => (u.k === "pregunta" && u.card.id === current.card.id ? { ...u, descartadas: data.descartar, plumas: s.pluma } : u));
      refreshStats();
    } catch {
      toast("La pluma no respondió. Intenta otra vez.", "warn");
    } finally {
      hintPendingRef.current = false;
    }
  }

  // ------------------------------------------------------------ Combate

  async function heroStrike(flow: number, dmg: number, crit: boolean, destello: boolean) {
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

  async function enemyStrike(flow: number, foe: Foe, dmg: number, blocked: boolean) {
    const stage = stageRef.current;
    if (!stage) return;
    const anim = attackOf(foe.id);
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
      stage.swoosh("heroe", foe.niebla, anim === "thrust");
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

  function makeFoe(id: EnemyId, nivel: number, kind: Foe["kind"]): Foe {
    const def = ENEMIES[id];
    const st = enemyStats(def, nivel);
    const boost = kind === "jefe" ? 1.35 : kind === "elite" ? 1.15 : 1;
    return { id, nombre: def.nombre, nivel, hp: Math.round(st.hp * boost), atk: Math.round(st.atk * (kind === "jefe" ? 1.1 : 1)), niebla: def.niebla, escala: def.escala ?? 1, kind, frase: def.frase };
  }

  /**
   * Un combate. Devuelve true si el héroe gana. El héroe entra con la vida y
   * las pociones que trae del mundo, y sale con lo que le quede.
   */
  async function fight(flow: number, foe: Foe, opts: { lines?: string[]; mid?: string[]; aplicar?: number; jefe?: string } = {}): Promise<boolean> {
    const stage = stageRef.current!;
    const s = saveRef.current!;
    const { maxHp, power: basePower } = heroStats(s.level);
    // El equipo forjado cambia el combate: más daño, más defensa, otra ventana de crítico.
    const gear = gearStats(s.gear);
    const power = basePower * (1 + gear.ataque);
    // Cada enemigo debe poner a prueba la aplicación, no solo pedir definiciones.
    const infernal = Boolean(worldRef.current?.infernal);
    const applyingCount = opts.aplicar ?? (infernal ? 2 : foe.kind === "normal" ? 1 : foe.kind === "elite" ? 2 : 3);
    const totalQuestionTarget = Math.max(6, Math.min(18, Math.ceil(foe.hp / (12 * power)) + 4));
    const size = Math.max(5, totalQuestionTarget - Math.min(applyingCount, 4));
    // En el Inframundo, la mitad de las peleas se concentran en lectura de acertijos.
    // Si esa etiqueta antigua no existe en el índice actual, loadDeck conserva el banco completo.
    const tema = infernal && Math.random() < 0.55 ? "acertijos" : undefined;
    // En la nube, el combate se registra en el servidor con sus preguntas: solo así cuenta el premio.
    const deck = await loadDeck(flow, size, applyingCount, tema, { especie: foe.id, tipo: foe.kind, nivel: foe.nivel });
    let combateId = deck.combateId ?? null;

    runRef.current = {
      hp: s.hp, max: maxHp, pociones: s.pocion, amuletos: [...s.amuletos], racha: 0, mejorRacha: 0, carga: 0, destello: false,
      enemigo: { id: foe.id, nombre: foe.nombre, nivel: foe.nivel, hp: foe.hp, max: foe.hp, niebla: foe.niebla },
      stats: { aciertos: 0, fallos: 0, criticos: 0, conceptos: [], repasar: [] },
    };
    setHud(runRef.current);
    const push = (patch: Partial<HudState>) => {
      runRef.current = { ...runRef.current!, ...patch };
      setHud(runRef.current);
      s.hp = runRef.current.hp;
      s.pocion = runRef.current.pociones;
    };

    await placeHero(flow, true);
    const sprites = await spritesFor(foe.id);
    guard(flow);
    if (sprites) {
      stage.setActor("enemigo", sprites, { x: ENEMY_X, dir: 1, niebla: foe.niebla, scale: SPRITE_SCALE * foe.escala });
      await stage.appear("enemigo");
      guard(flow);
    }
    sfx("critico");
    await askAuto({ k: "versus", id: foe.id, nombre: foe.nombre, nivel: foe.nivel, frase: foe.frase, color: foe.niebla, jefe: foe.kind === "jefe" }, flow, "ok", foe.kind === "jefe" ? 3800 : 2900, true);
    sfx("click");
    if (opts.lines?.length) await sayAll(flow, foe.id, opts.lines);

    let enemyHp = foe.hp;
    let blockUsed = false;
    let midDone = false;
    let combo = 0;
    let xpEarned = 0;
    let cardsSinceApplication = 1;

    while (enemyHp > 0 && runRef.current!.hp > 0) {
      if (foe.kind === "jefe" && !midDone && enemyHp <= foe.hp / 2 && deck.applies.length > 0) {
        midDone = true;
        if (opts.mid?.length) await sayAll(flow, foe.id, opts.mid);
      }
      // La aplicación aparece temprano y vuelve a intercalarse: el enemigo no puede
      // morir dejando todos los textos y retos para el final del mazo.
      const tocaAplicar = deck.applies.length > 0 && (midDone || cardsSinceApplication >= 1);
      const card = tocaAplicar ? deck.applies.shift()! : deck.draw() ?? deck.applies.shift() ?? null;
      if (!card) throw new Error("El combate se quedó sin cartas.");
      cardsSinceApplication = card.tipo === "aplicar" ? 0 : cardsSinceApplication + 1;
      const calma = settingsRef.current.calma;
      const critMs = Math.max(600, critWindow(runRef.current!.amuletos) + gear.critMs);
      descartadasRef.current = [];
      // Los textos de lectura necesitan tiempo real para comprender, no solo escanear.
      const passageWords = card.pasaje ? card.pasaje.trim().split(/\s+/).length : 0;
      const questionTimeMs = card.pasaje
        ? Math.min(60_000, TIMER_MS + Math.max(0, passageWords - 35) * 115)
        : TIMER_MS;
      const view: QuestionUi = {
        k: "pregunta", quien: foe.id, card, opciones: shuffle(card.opciones, Math.random), chosen: null, result: null, netError: false,
        startedAt: Date.now(), timerMs: questionTimeMs, critMs, calma, enemigo: `Nivel ${foe.nivel} · te pregunta`, combo, plumas: s.pluma, descartadas: [],
      };
      if (!calma) startTimer(flow, questionTimeMs);
      const picked = await ask<{ option: string | null; at: number }>({ ...view, espera: "pick" }, flow, "pick");
      stopTimer();
      const elapsed = picked.at - view.startedAt;
      const chosenView: QuestionUi = { ...view, chosen: picked.option, descartadas: descartadasRef.current, plumas: s.pluma, espera: undefined };
      setUi(chosenView);
      const ctx = foe.kind === "jefe" ? "jefe" : foe.kind === "elite" ? "elite" : "combate";
      const result = await check(flow, card, picked.option, chosenView, ctx, combateId, () => { combateId = null; });

      const now = Date.now();
      for (const id of result.conceptos) progressRef.current = review(progressRef.current, id, result.correcta, now);
      writeJson(STORAGE_KEY, progressRef.current);
      noteEvidence(card, result, ctx);

      const r = runRef.current!;
      if (result.correcta) {
        combo += 1;
        s.totals.aciertos += 1;
        const crit = !calma && elapsed <= critMs;
        const destello = r.destello;
        const base = heroDamage({ crit, destello, streak: r.racha, applies: card.tipo === "aplicar", amulets: r.amuletos });
        const dmg = Math.round(base * power * (card.tipo === "definir" ? 1.15 : 1));
        enemyHp = Math.max(0, enemyHp - dmg);
        const gained = xpForAnswer(card.tipo) + (crit ? 4 : 0);
        xpEarned += gained;
        const carga = destello ? 0 : r.carga + 1;
        const charged = !destello && carga >= DESTELLO_STREAK;
        push({
          racha: r.racha + 1,
          mejorRacha: Math.max(r.mejorRacha, r.racha + 1),
          carga: charged ? 0 : carga,
          destello: charged ? true : destello ? false : r.destello,
          stats: { ...r.stats, aciertos: r.stats.aciertos + 1, criticos: r.stats.criticos + (crit ? 1 : 0), conceptos: [...new Set([...r.stats.conceptos, ...result.conceptos])] },
        });
        if (charged) sfx("destello");
        // Se ve la respuesta marcada un instante; luego la pregunta se quita y se ve el golpe.
        setUi({ ...chosenView, result, combo });
        sfx("acierto");
        await wait(650);
        guard(flow);
        setUi({ k: "none" });
        stage.text("heroe", `+${gained} XP`, "#9ad7ff", 20, 1);
        await heroStrike(flow, dmg, crit, destello);
        push({ enemigo: { ...runRef.current!.enemigo!, hp: enemyHp } });
        if (enemyHp > 0) await stage.wait(250);
        guard(flow);
        // Tu personaje se burla y explica por qué era esa.
        if (enemyHp > 0) {
          const line = `${pickLine(HERO_TAUNTS)} **${result.respuesta}**. ${result.explicacion}`;
          await askAuto({ k: "dialogo", text: line, speaker: speakerOf("heroe"), n: Math.random() }, flow, "dialogo", Math.max(AUTO_MS + 1500, line.length * 45), true);
        }
      } else {
        combo = 0;
        s.totals.fallos += 1;
        const blocked = r.amuletos.includes("corteza") && !blockUsed;
        if (blocked) blockUsed = true;
        const dmg = blocked ? 0 : mitigate(foe.atk, gear.defensa);
        deck.retry(card);
        push({ racha: 0, carga: 0, stats: { ...r.stats, fallos: r.stats.fallos + 1, repasar: [...r.stats.repasar.filter((x) => x.id !== card.id), { id: card.id, pregunta: card.pregunta, respuesta: result.respuesta }] } });
        setUi({ ...chosenView, result, combo });
        sfx("fallo");
        await wait(800);
        guard(flow);
        setUi({ k: "none" });
        await enemyStrike(flow, foe, dmg, blocked);
        const hp = clampHp(runRef.current!.hp - dmg, maxHp);
        push({ hp });
        guard(flow);
        if (hp <= 0) {
          await stage.fall("heroe");
          guard(flow);
          if (xpEarned) await gainXp(null, Math.round(xpEarned / 2));
          return false;
        }
        // El enemigo te corrige: la respuesta buena y por qué.
        await say(flow, foe.id, `${result.tiempoAgotado ? "¡Muy lento!" : pickLine(FOE_TAUNTS)} Era **${result.respuesta}**. ${result.explicacion}`);
        // Por qué la opción elegida no servía: el error conceptual detrás de ese distractor.
        if (result.porque) await say(flow, "heroe", `Yo dije «${chosenView.chosen}»… ${result.porque} Lo voy a repasar.`);
      }
    }

    // Victoria.
    setUi({ k: "none" });
    await stage.fall("enemigo");
    await stage.dissolve("enemigo", foe.niebla);
    guard(flow);
    push({ enemigo: null });
    if (runRef.current!.amuletos.includes("semilla")) {
      push({ hp: clampHp(runRef.current!.hp + 12, maxHp) });
      stage.text("heroe", "+12", "#9bd77f", 30);
      sfx("curar");
    }
    await stage.jump("heroe", 46, 420);
    sfx("victoria");
    guard(flow);
    s.totals.victorias += 1;
    let reward = winRewards(foe.nivel, foe.kind, Math.random);
    let drops: Record<string, number> = {};
    if (cloudRef.current) {
      // El servidor calcula y guarda el premio; aquí solo se muestra.
      const r = combateId ? await cloudPost<{ estado?: string; premio?: { xp: number; oro: number; materiales: Record<string, number>; bono: number }; partida?: CloudPartida }>("/api/juego/combate", { accion: "cerrar", id: combateId }) : null;
      if (r?.ok && r.data.estado === "ganado" && r.data.premio) {
        drops = r.data.premio.materiales;
        reward = { xp: reward.xp, oro: r.data.premio.oro + r.data.premio.bono };
        applyCloud(r.data.partida);
      } else {
        reward = { xp: reward.xp, oro: 0 };
        toast("Este combate no dejó botín en la nube.", "info");
      }
    } else {
      // Botín: materiales de la especie, para la forja. Y el bestiario lleva la cuenta.
      drops = rollDrops(foe.id, foe.kind, Math.random);
      s.inv = addMaterials(s.inv, drops);
      s.bestiario[foe.id] = (s.bestiario[foe.id] ?? 0) + 1;
    }
    const dropText = Object.entries(drops).map(([m, n]) => `${n} ${MATERIALES[m].nombre.toLowerCase()}`).join(", ");
    if (dropText) toast(`Botín: ${dropText}`, "oro");
    if (gear.curaVictoria > 0) s.hp = Math.min(maxHp, s.hp + gear.curaVictoria);
    stage.text("heroe", `+${reward.xp + xpEarned} XP`, "#9ad7ff", 30);
    stage.text("heroe", `+${reward.oro} oro`, "#ffd54a", 24, 1);
    if (!cloudRef.current) addOro(reward.oro);
    toast(`+${reward.xp + xpEarned} XP · +${reward.oro} oro`, "xp");
    void refreshCoins(true);
    await stage.wait(700);
    guard(flow);
    await gainXp(flow, reward.xp + xpEarned);
    return true;
  }

  /** Perdiste: despiertas en la última fogata, con algo menos de oro. */
  async function knockedOut(flow: number) {
    const s = saveRef.current!;
    const w = worldRef.current!;
    sfx("derrota");
    await wait(500);
    guard(flow);
    await sayAll(flow, "sabio", [
      "La niebla te alcanzó, pero lo que aprendiste no se lo lleva.",
      "Te traje a la fogata. Las ideas que fallaste volverán a buscarte: así es como se quedan.",
    ]);
    const lost = Math.floor(s.oro * 0.1);
    if (cloudRef.current) void gold("derrota", 0);
    s.oro -= lost;
    s.hp = heroStats(s.level).maxHp;
    s.x = s.respawn.x;
    s.y = s.respawn.y;
    w.placePlayer(s.respawn.x, s.respawn.y);
    if (lost > 0) toast(`Perdiste ${lost} de oro`, "warn");
    refreshStats();
  }

  async function battleWild(flow: number, enemy: Actor) {
    const w = worldRef.current!;
    const s = saveRef.current!;
    const species = enemy.species!;
    const foe = makeFoe(species, enemy.level ?? 1, enemy.elite ? "elite" : "normal");
    w.flash();
    sfx("critico");
    await enterScene(flow, w.infernal ? infernoBattle() : battleScene(w.currentZone()), 0.1);
    playMusic(foe.kind === "jefe" ? "jefe" : "combate");
    const won = await fight(flow, foe);
    playMusic(won ? "victoria" : "derrota");
    if (won) {
      const until = Date.now() + RESPAWN_MS;
      s.defeated[enemy.id] = until;
      w.defeat(enemy.id, until);
      // Quien peleaba con esa criatura, o la vio caer de cerca, lo recuerda.
      const witnesses = [...w.actors.values()].filter((n) => n.kind === "npc" && !n.hidden && (n.id === enemy.lastDuel || Math.hypot(n.x - enemy.x, n.y - enemy.y) < 170));
      for (const n of witnesses) {
        s.mem = remember(s.mem, n.id, "ayudo", Date.now());
        w.say(n.id, n.id === enemy.lastDuel ? "¡Gracias por la mano!" : "¡Bien peleado!");
      }
      enemy.lastDuel = null;
      const stage = QUESTS[s.quest];
      if ((stage === "olvidadizos" && species === "olvidadizo") || (stage === "calaveras" && species === "calavera")) {
        s.counter += 1;
        const need = stage === "olvidadizos" ? 3 : 2;
        toast(`${stage === "olvidadizos" ? "Olvidadizos" : "Calaveras"}: ${Math.min(s.counter, need)}/${need}`, "quest");
        if (s.counter >= need) await advanceQuest(flow);
      }
      for (const q of SIDE_QUESTS) {
        const st = s.side[q.id];
        if (st === undefined || st > q.meta || !q.especies.includes(species)) continue;
        s.side[q.id] = st + 1;
        toast(`${q.titulo}: ${Math.min(st, q.meta)}/${q.meta}`, "quest");
        if (st + 1 > q.meta) toast(`Vuelve con ${NPCS[q.npc].nombre} por tu recompensa`, "quest");
      }
      if ((species === "lobo" || species === "lobo-alfa") && s.side.yuma !== undefined && s.side.yuma >= 1 && s.side.yuma < 5) {
        s.side.yuma += 1;
        toast(`Lobos para Yuma: ${s.side.yuma - 1}/4`, "quest");
        if (s.side.yuma >= 5) toast("Vuelve con Yuma por tu recompensa", "quest");
      }
      await exitScene();
    } else {
      await knockedOut(flow);
      w.sendHome(enemy.id);
      await exitScene();
    }
  }

  async function advanceQuest(flow: number | null) {
    const s = saveRef.current!;
    s.quest = Math.min(QUESTS.length - 1, s.quest + 1);
    s.counter = 0;
    sfx("victoria");
    toast("Misión cumplida", "quest");
    const q = questInfo(s);
    toast(`Nueva misión: ${q.titulo}`, "quest");
    refreshObjective();
    if (flow !== null) await gainXp(flow, 60);
  }

  // ------------------------------------------------------------ Mazmorras

  async function dungeon(flow: number, which: "cueva" | "templo" | "fortaleza") {
    const s = saveRef.current!;
    if (which === "templo" && s.level < 4) {
      await say(flow, "heroe", "La puerta de piedra no se mueve. Algo me dice que todavía no estoy listo. (Nivel 4)");
      return;
    }
    if (which === "fortaleza") {
      if (s.level < 6) {
        await say(flow, "heroe", "Los tambores de guerra retumban adentro. Con este nivel no salgo vivo. (Nivel 6)");
        return;
      }
      const pickF = await choose(flow, "heroe", "La puerta de la fortaleza está entreabierta. Huele a humo y a libros quemados. ¿Entro?", [
        { id: "si", label: "Entrar (nivel recomendado 7)", tone: "quest" },
        { id: "no", label: "Todavía no", tone: "exit" },
      ]);
      if (pickF !== "si") return;
      const roomsF: { bg: InteriorId; foe: Foe; lines?: string[]; mid?: string[] }[] = [
        { bg: "cueva", foe: makeFoe("orco", Math.max(6, s.level), "normal") },
        { bg: "cueva", foe: makeFoe("licantropo", Math.max(6, s.level), "elite") },
        { bg: "templo", foe: makeFoe("orco", Math.max(7, s.level + 1), "elite") },
        { bg: "templo-fondo", foe: makeFoe("caudillo", Math.max(8, s.level + 1), "jefe"), lines: [ENEMIES.caudillo.frase, "Los libros pesan. Las preguntas cansan. ¡Únete a la niebla!"], mid: ["¡¿Todavía respondes?! ¡Entonces respóndeme ESTO!"] },
      ];
      await enterScene(flow, interior(roomsF[0].bg), 0.08);
      for (let i = 0; i < roomsF.length; i++) {
        if (i > 0) {
          await changeRoom(flow, interior(roomsF[i].bg), 0.08);
          s.hp = Math.min(heroStats(s.level).maxHp, s.hp + 20);
          toast("Respiras hondo · +20 vida", "info");
          refreshStats();
        }
        const won = await fight(flow, roomsF[i].foe, { lines: roomsF[i].lines, mid: roomsF[i].mid, jefe: "jefe-fortaleza" });
        if (!won) { await knockedOut(flow); await exitScene(); return; }
      }
      await sayAll(flow, "heroe", ["El Caudillo cae y la niebla del campamento se deshace en humo.", "Entre las cenizas hay páginas sin quemar… ¡la biblioteca de la ciudad se puede salvar!"]);
      await gainXp(flow, 600);
      if (!cloudRef.current) addOro(220);
      s.pocion = Math.min(MAX_STACK.pocion, s.pocion + 2);
      toast("+220 oro · +2 pociones", "oro");
      if (!s.flags["fortaleza-limpia"]) {
        s.flags["fortaleza-limpia"] = true;
        if (QUESTS[s.quest] === "fortaleza") await advanceQuest(flow);
        await sayAll(flow, "sabio", [
          "Lo lograste. Liberaste la selva, el páramo y el río. Eres el mejor aprendiz que ha pisado El Dorado.",
          "Pero el saber no se gana una vez: se cuida. Sigue repasando en las fogatas hasta que todas las esquirlas brillen doradas.",
        ]);
      }
      await exitScene();
      return;
    }
    const first = which === "cueva" ? !s.flags["cueva-limpia"] : !s.flags["templo-limpio"];
    const pick = await choose(flow, "heroe", which === "cueva"
      ? "La cueva huele a huesos viejos. Adentro hay tres salas. ¿Entro?"
      : "El aire del templo vibra. El guardián está adentro. ¿Entro?", [
      { id: "si", label: which === "cueva" ? "Entrar (nivel recomendado 3)" : "Entrar (nivel recomendado 5)", tone: "quest" },
      { id: "no", label: "Todavía no", tone: "exit" },
    ]);
    if (pick !== "si") return;

    const rooms: { bg: InteriorId; foe: Foe; lines?: string[]; mid?: string[] }[] = which === "cueva"
      ? [
          { bg: "cueva", foe: makeFoe("calavera", Math.max(3, s.level), "normal") },
          { bg: "cueva", foe: makeFoe("olvidadizo", Math.max(3, s.level) + 1, "elite") },
          { bg: "cueva-fondo", foe: makeFoe("rey-huesos", Math.max(4, s.level + 1), "jefe"), lines: [ENEMIES["rey-huesos"].frase, "Todo lo que la aldea dejó de repasar vino a parar aquí. Es mío."], mid: ["¡Imposible! ¿Todavía te acuerdas? Entonces úsalo, si puedes."] },
        ]
      : [
          { bg: "templo", foe: makeFoe("lobo-alfa", Math.max(5, s.level), "elite") },
          { bg: "templo-fondo", foe: makeFoe("jaguar", Math.max(6, s.level + 1), "jefe"), lines: DIALOGUE.jaguarAntes.map((l) => l.texto), mid: DIALOGUE.jaguarMitad.map((l) => l.texto) },
        ];

    await enterScene(flow, interior(rooms[0].bg), 0.08);
    for (let i = 0; i < rooms.length; i++) {
      const room = rooms[i];
      if (i > 0) {
        await changeRoom(flow, interior(room.bg), 0.08);
        const r = saveRef.current!;
        const heal = 15;
        r.hp = Math.min(heroStats(r.level).maxHp, r.hp + heal);
        toast(`Respiras hondo · +${heal} vida`, "info");
        refreshStats();
      }
      const won = await fight(flow, room.foe, { lines: room.lines, mid: room.mid, jefe: `jefe-${which}` });
      if (!won) {
        await knockedOut(flow);
        await exitScene();
        return;
      }
    }

    // Jefe vencido: la noticia corre por la región.
    worldNews(`jefe-${which}`);
    if (which === "templo") {
      const stage = stageRef.current!;
      const jaguar = await spritesFor("jaguar");
      guard(flow);
      if (jaguar) {
        stage.setActor("npc", jaguar, { x: NPC_X, dir: 1, rest: "idle" });
        await stage.appear("npc");
      }
      await sayAll(flow, "jaguar", DIALOGUE.jaguarDespues.map((l) => l.texto));
    } else {
      await say(flow, "heroe", "La niebla de la cueva se disipa. Entre los huesos brilla algo…");
    }
    await claimBoss(flow, which);
    if (first) {
      s.flags[which === "cueva" ? "cueva-limpia" : "templo-limpio"] = true;
      if ((which === "cueva" && QUESTS[s.quest] === "cueva") || (which === "templo" && QUESTS[s.quest] === "templo")) await advanceQuest(flow);
      if (which === "templo") {
        await sayAll(flow, "sabio", [
          "Recuperaste el Saber de la Vida. La selva respira otra vez.",
          "Pero la niebla no se acaba en un día: las esquirlas que más te costaron volverán. Repásalas en las fogatas y se volverán doradas.",
          "Río abajo, el portal de piedra despierta poco a poco. Allá esperan otros saberes.",
        ]);
      }
    }
    await exitScene();
  }

  /** El servidor decide el botín del jefe (y si ya lo tenías). */
  async function claimBoss(flow: number, jefe: "cueva" | "templo") {
    type Boss = { estado: string; nombre?: string; monedas?: number; saldo?: number; faltan?: number };
    let res: Boss = { estado: "no-disponible" };
    try {
      res = await postJson<Boss>("/api/juego/jefe", { jefe });
    } catch { /* sin red */ }
    guard(flow);
    const nombre = jefe === "cueva" ? "Amuleto de hueso" : "Corona de El Dorado";
    if (res.estado === "otorgado") {
      if (res.saldo !== undefined) coinsRef.current = res.saldo;
      noteCoins(res.monedas ?? 0, res.saldo);
      await okPanel(flow, { k: "botin", titulo: "Botín de jefe", nombre: res.nombre ?? nombre, rareza: jefe === "templo" ? "legendary" : "epic", texto: "Ya está en tu colección del Mercado, listo para equiparlo en tu avatar. +50 PeakCoins." });
    } else if (res.estado === "faltan") {
      await say(flow, "sabio", `El botín de este jefe se gana demostrando lo que sabes: te faltan ${res.faltan} aciertos de hoy (en combates) para reclamarlo. Vuelve a vencerlo cuando los tengas.`);
    } else if (res.estado === "ya-tenia") {
      toast(`Ya tienes: ${nombre}`, "info");
    } else if (res.estado === "sin-sesion") {
      await say(flow, "sabio", `Este jefe da un accesorio para tu avatar (${nombre}). Inicia sesión y vuelve a vencerlo para guardarlo en tu cuenta.`);
    } else {
      toast("El botín del jefe todavía no está activo. Tu progreso sí se guardó.", "info");
    }
    const s = saveRef.current!;
    await gainXp(flow, jefe === "templo" ? 400 : 220);
    if (!cloudRef.current) addOro(jefe === "templo" ? 120 : 60);
    s.pocion = Math.min(MAX_STACK.pocion, s.pocion + 1);
  }

  // ------------------------------------------------------------ Casas

  async function house(flow: number, ref: string) {
    const w = worldRef.current!;
    const owners: Record<string, NpcId | null> = { "casa-sabio": null, "casa-cacique": "cacique", tienda: "rosa", "casa-yuma": "yuma", "choza-iraca": "iraca", "casa-capitan": "ramiro", posada: "posadera" };
    const owner = owners[ref] ?? null;
    const bg: InteriorId = ref === "tienda" ? "tienda" : ref === "choza-iraca" ? "choza" : "casa";
    await enterScene(flow, interior(bg), 0.04);
    await placeHero(flow, true, "idle");

    if (ref === "casa-sabio") {
      await say(flow, "heroe", "La casa del Sabio. Libros por todas partes… y uno abierto con mi nombre.");
      await okPanel(flow, { k: "libro" });
      await exitScene();
      return;
    }
    const outside = owner ? w.actors.get(owner) : null;
    if (ref === "posada") {
      await placeNpc(flow, "posadera");
      const sv = saveRef.current!;
      const pick = await choose(flow, "posadera", "¡Bienvenido a la Posada del Río! Cama, sancocho y cobija por 10 de oro.", [
        { id: "dormir", label: "Dormir (10 oro): vida al tope y amanece", tone: "quest" },
        { id: "hablar", label: "Hablar con Doña Pacha", tone: "topic" },
        { id: "no", label: "Solo miraba", tone: "exit" },
      ]);
      if (pick === "dormir") {
        if (sv.oro < 10 || (await gold("gasto:posada", -10)) !== "ok") await say(flow, "posadera", "Ay, mijo, no le alcanza. Vuelva con 10 de oro.");
        else {
          sv.hp = heroStats(sv.level).maxHp;
          sv.respawn = { x: w.player.x, y: w.player.y };
          w.clock = 7 * 60;
          sfx("curar");
          toast("Dormiste como piedra · vida al tope", "info");
        }
      } else if (pick === "hablar") await talk(flow, "posadera", true);
      await exitScene();
      return;
    }
    const home = ref === "tienda" || (outside?.hidden ?? false);
    if (!owner || !home) {
      await say(flow, "heroe", `No hay nadie. ${owner ? `${NPCS[owner].nombre} debe andar afuera.` : ""} Huele a café de olla.`);
      await exitScene();
      return;
    }
    await placeNpc(flow, owner);
    await talk(flow, owner, true);
    await exitScene();
  }

  // ------------------------------------------------------------ Conversaciones

  async function talk(flow: number, id: NpcId, inside = false) {
    const s = saveRef.current!;
    const w = worldRef.current!;
    const actor = w.actors.get(id);
    // Una conversación normal no es un plano cinemático: conserva exactamente
    // el encuadre del mundo mientras el jugador lee y avanza cada línea.
    if (actor && !inside) w.lockCamera();

    if (await questTalk(flow, id)) return;

    // El saludo depende de lo que el NPC recuerda y de lo que oyó del mundo.
    const now = Date.now();
    const remembered = pickMemoryLine(linesFor(id), s.mem, id, { region: regionOf(id), noche: w.isNight(), now, flags: s.flags });
    let greeting = remembered?.texto ?? NPCS[id].saludo[Math.floor(Math.random() * NPCS[id].saludo.length)];
    if (remembered?.id === "sabio.jefe-jaguar") s.flags["sabio-hablo-templo"] = true;
    s.mem = visit(s.mem, id, now);
    const seen = new Set<string>();
    for (;;) {
      const choices: Choice[] = [];
      if (id === "rosa") choices.push({ id: "comprar", label: "Quiero comprar", tone: "shop" });
      if (id === "yuma") {
        if (s.side.yuma === undefined && s.level >= 2) choices.push({ id: "yuma-acepta", label: "¿Necesitas ayuda con los lobos?", tone: "quest" });
        if (s.side.yuma !== undefined && s.side.yuma >= 5 && s.side.yuma < 99) choices.push({ id: "yuma-cobra", label: "Ya cacé los 4 lobos", tone: "quest" });
      }
      const side = SIDE_QUESTS.find((q) => q.npc === id);
      if (side) {
        const st = s.side[side.id];
        if (st === undefined && s.level >= 2) choices.push({ id: "side-acepta", label: `¿Te ayudo? (${side.titulo})`, tone: "quest" });
        if (st !== undefined && st > side.meta && st < 99) choices.push({ id: "side-cobra", label: `Ya cumplí: ${side.titulo}`, tone: "quest" });
      }
      if (id === "bruja") choices.push({ id: "english-quiz", label: "Quiz me in English! (+oro)", tone: "special" });
      if (id === "gaspar" || id === "vulkan") {
        choices.push({ id: "forja", label: "Forjar equipo", tone: "shop" });
        if (s.forjados.length) choices.push({ id: "equipo", label: "Cambiar mi equipo", tone: "shop" });
      }
      if (id === "chia") choices.push({ id: "adivinanza", label: Date.now() > chiaRef.current ? "¡Dale, pregúntame!" : "¿Otra adivinanza?", tone: "special" });
      if (NPCS_RETO_EXPERTO.includes(id)) choices.push({ id: "reto-experto", label: "Desafío ICFES · nivel maestro (2 preguntas)", tone: "special" });
      if (id === "efrain" && QUESTS[s.quest] === "cueva") choices.push({ id: "efrain-cueva", label: "¿Qué hay en la cueva?", tone: "quest" });
      if (id === "guardiana") choices.push({ id: "guardiana-pasar", label: "¿Puedo pasar al bosque?", tone: "quest" });
      for (const t of NPCS[id].temas) choices.push({ id: `t:${t.id}`, label: seen.has(t.id) ? `${t.pregunta} (otra vez)` : t.pregunta, tone: "topic" });
      choices.push({ id: "adios", label: id === "bruja" ? "Goodbye!" : "Adiós", tone: "exit" });

      const pick = await choose(flow, id, greeting, choices);
      if (pick === "adios") return;
      if (pick.startsWith("t:")) {
        const topic = NPCS[id].temas.find((t) => `t:${t.id}` === pick);
        if (topic) {
          await sayAll(flow, id, topic.lineas);
          if (!seen.has(topic.id) && !s.flags[`tema-${id}-${topic.id}`]) {
            s.flags[`tema-${id}-${topic.id}`] = true;
            s.mem = remember(s.mem, id, "aprendio", Date.now());
            await gainXp(flow, 15);
            toast("+15 XP por aprender algo nuevo", "xp");
          }
          seen.add(topic.id);
        }
        greeting = id === "bruja" ? "Anything else, dear?" : "¿Algo más?";
        continue;
      }
      if (pick === "forja") {
        greeting = await forge(flow, id as "gaspar" | "vulkan");
        continue;
      }
      if (pick === "equipo") {
        greeting = await changeGear(flow, id);
        continue;
      }
      if (pick === "comprar") {
        await ask({ k: "tienda" }, flow, "tienda");
        greeting = "¡Que te sirva, mijo!";
        continue;
      }
      if (pick === "yuma-acepta") {
        s.side.yuma = 1;
        await sayAll(flow, "yuma", ["La manada se volvió loca con la niebla. Si liberas a 4 lobos del bosque, te pago bien.", "Ojo: de noche son más rápidos."]);
        toast("Misión secundaria: 4 lobos para Yuma", "quest");
        refreshObjective();
        greeting = "Suerte allá.";
        continue;
      }
      if (pick === "yuma-cobra") {
        if ((await gold("mision:yuma", 80)) !== "ok") {
          await say(flow, "yuma", "Mmm… todavía no veo a esos lobos liberados. Vuelve cuando los hayas vencido.");
          continue;
        }
        s.side.yuma = 99;
        s.flags["yuma-pagado"] = true;
        s.mem = remember(s.mem, "yuma", "mision", Date.now());
        await say(flow, "yuma", "¡Lo lograste! Toma: oro, una poción y algo de mi experiencia.");
        s.pocion = Math.min(MAX_STACK.pocion, s.pocion + 1);
        await gainXp(flow, 180);
        toast("+80 oro · +1 poción", "oro");
        refreshObjective();
        greeting = "Gracias de verdad.";
        continue;
      }
      if (pick === "side-acepta" && side) {
        s.side[side.id] = 1;
        await say(flow, id, side.pide);
        toast(`Misión secundaria: ${side.titulo} (0/${side.meta})`, "quest");
        refreshObjective();
        greeting = "Cuento contigo.";
        continue;
      }
      if (pick === "side-cobra" && side) {
        if ((await gold(`mision:${side.id}`, side.oro)) !== "ok") {
          await say(flow, id, "Todavía no veo esas criaturas liberadas. Vuelve cuando las hayas vencido.");
          continue;
        }
        s.side[side.id] = 99;
        s.mem = remember(s.mem, id, "mision", Date.now());
        await say(flow, id, side.gracias);
        s.pocion = Math.min(MAX_STACK.pocion, s.pocion + 1);
        toast(`+${side.oro} oro · +1 poción`, "oro");
        await gainXp(flow, side.xp);
        refreshObjective();
        greeting = "Gracias de verdad.";
        continue;
      }
      if (pick === "reto-experto") {
        await npcTrickQuiz(flow, id);
        greeting = id === "bruja" ? "Not bad… but the next traps are harder!" : "No te confíes: en el Saber 11 una palabra puede cambiarlo todo.";
        continue;
      }
      if (pick === "english-quiz") {
        await chiaQuiz(flow, "bruja");
        greeting = "Again? I have many more spells… I mean, questions!";
        continue;
      }
      if (pick === "adivinanza") {
        if (Date.now() < chiaRef.current) {
          await say(flow, "chia", "¡Ya me ganaste! Dame un ratico para pensar otra más difícil.");
        } else {
          await chiaQuiz(flow);
        }
        greeting = "¡Juguemos otra vez luego!";
        continue;
      }
      if (pick === "efrain-cueva") {
        await sayAll(flow, "efrain", ["Tres salas. En la última vive el Rey de los Huesos: dicen que guarda todo lo que la aldea olvidó.", "Llévate pociones y no entres con poca vida. La fogata del cazador está antes del puente, del lado del bosque."]);
        greeting = "Cuídate, muchacho.";
        continue;
      }
      if (pick === "guardiana-pasar") {
        await say(flow, "guardiana", s.level >= 3 ? "Tienes la fuerza. Pasa, pero no te alejes de la luz si cae la noche." : `Todavía no (nivel ${s.level}). Entrena en la pradera y en las ruinas: allá adentro las criaturas son de nivel 3 o más.`);
        greeting = "¿Algo más?";
        continue;
      }
    }
  }

  /**
   * Prueba del Sabio: diagnóstico inicial de las cinco pruebas. Tres preguntas
   * por prueba (dos de concepto y una situación). Es una primera aproximación,
   * no un examen: el Sabio lo dice así y arma la ruta con lo que encontró.
   */
  async function sageTrial(flow: number) {
    const idx = indexRef.current!;
    const s = saveRef.current!;
    await say(
      flow,
      "sabio",
      "Antes de entrenarte quiero ver de dónde partes. No es un examen: nadie pierde aquí.",
      NPCS.sabio.vozPrueba?.[0],
    );
    await say(
      flow,
      "sabio",
      "Te haré tres preguntas de cada una de las cinco pruebas: lectura, números, sociedad, naturaleza e inglés. Si no sabes, elige lo que creas; también eso me enseña.",
      NPCS.sabio.vozPrueba?.[1],
    );
    const random = rng((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    const resultados: Record<string, number> = {};
    const fallos: string[] = [];
    for (const prueba of SABER11) {
      const pool = idx.conceptos.filter((c) => topicOf(c.id, c.tema)?.startsWith(`${prueba.id}.`) && !c.id.startsWith("acert-"));
      const retos = idx.aplicar.filter((a) => !a.npc?.length && a.competencia?.startsWith(`${prueba.id}.`));
      const reconocer = shuffle(pool, random).slice(0, 2).map((c) => c.id);
      const aplicar = shuffle(retos, random).slice(0, 1).map((a) => a.id);
      const data = await postJson<{ questions: QuestionCard[]; applies: QuestionCard[] }>("/api/juego/cartas", { zona: ZONE, reconocer, definir: [], aplicar });
      guard(flow);
      const cards = [...data.questions, ...data.applies];
      if (!cards.length) continue;
      await say(flow, "sabio", `**${prueba.nombre}**.`);
      let ok = 0;
      for (const card of cards) {
        descartadasRef.current = [];
        const view: QuestionUi = { k: "pregunta", quien: "sabio", card, opciones: shuffle(card.opciones, Math.random), chosen: null, result: null, netError: false, startedAt: Date.now(), critMs: 0, calma: true, enemigo: `Prueba del Sabio · ${prueba.nombre}`, combo: 0, plumas: 0, descartadas: [] };
        const picked = await ask<{ option: string | null; at: number }>({ ...view, espera: "pick" }, flow, "pick");
        const chosenView: QuestionUi = { ...view, chosen: picked.option, espera: undefined };
        setUi(chosenView);
        const result = await check(flow, card, picked.option, chosenView, "diagnostico");
        noteEvidence(card, result, "diagnostico");
        if (result.correcta) ok += 1;
        else fallos.push(card.pregunta);
        await ask({ ...chosenView, result, espera: "continue" }, flow, "continue");
      }
      resultados[prueba.id] = ok / cards.length;
    }
    masteryRef.current = { ...masteryRef.current, diagnostico: resultados };
    writeJson(MASTERY_KEY, masteryRef.current);
    s.flags.diagnostico = true;
    const sorted = SABER11.filter((p) => p.id in resultados).sort((a, b) => resultados[b.id] - resultados[a.id]);
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    await sayAll(flow, "sabio", [
      `Con tan pocas preguntas no puedo jurarlo, pero esto vi: te sientes más firme en **${best?.nombre ?? "—"}** y donde más te costó fue **${worst?.nombre ?? "—"}**.`,
      "Lo que fallaste no se pierde: aparecerá otra vez en tus combates, preguntado de otra manera, hasta que lo domines.",
      "Cuando quieras saber qué entrenar, pregúntame. Y en el menú, en «Mi aventura», verás tu saber prueba por prueba.",
    ]);
    await gainXp(flow, 120);
    refreshObjective();
  }

  /** Ruta personalizada: qué entrenar ahora y con quién, según evidencias y diagnóstico. */
  async function sagePath(flow: number) {
    const perfil = academicProfile();
    const diag = masteryRef.current.diagnostico;
    const refuerzo = needsReinforcement(masteryRef.current).length;
    const quien: Record<string, string> = {
      lectura: "Kira Sombra en el Inframundo y los acertijos de los diablillos",
      matematicas: "Brakko el Medio-Orco y Mefisto el Apostador",
      sociales: "el Sargento Abril y Sir Aldric",
      ciencias: "Iraca en la laguna, Nayra la Cazadora y las criaturas de la pradera",
      ingles: "Lady Moira, la bruja que solo habla inglés",
    };
    let foco: string | null = null;
    if (perfil?.debilidades.length) foco = perfil.debilidades[0];
    const pruebaDebil = diag ? Object.entries(diag).sort((a, b) => a[1] - b[1])[0]?.[0] : null;
    const lines: string[] = [];
    if (foco) lines.push(`Lo que más se te resiste ahora: **${foco}**. Ahí está tu siguiente paso.`);
    else if (pruebaDebil) lines.push(`Según tu prueba, empieza por **${SABER11.find((p) => p.id === pruebaDebil)?.nombre}**.`);
    else lines.push("Aún no te conozco lo suficiente. Haz mi prueba o pelea un poco más y te digo.");
    const target = foco ? SABER11.find((p) => foco!.startsWith(p.nombre))?.id : pruebaDebil;
    if (target && quien[target]) lines.push(`Busca a ${quien[target]}: te pondrán problemas de eso.`);
    if (refuerzo) lines.push(`Tienes ${refuerzo} ideas en refuerzo. Volverán en tus combates con otra forma de pregunta: demuéstrame que ya las entiendes.`);
    lines.push("Recuerda: una esquirla dorada no se gana acertando rápido. Se gana entendiendo, aplicando y recordando días después.");
    await sayAll(flow, "sabio", lines);
  }

  /** Conversaciones de la misión principal. Devuelve true si se encargó. */
  async function questTalk(flow: number, id: NpcId): Promise<boolean> {
    const s = saveRef.current!;
    const stage = QUESTS[s.quest];
    if (id === "sabio" && stage === "hablar-sabio") {
      await sayAll(flow, "sabio", DIALOGUE.prologo.map((l) => l.texto));
      await say(flow, "sabio", DIALOGUE.prologoLeccion[0].texto);
      const index = indexRef.current!;
      // La primera lección muestra materias distintas, no tres tarjetas del mismo bloque.
      const candidates = shuffle(
        index.conceptos.filter((c) => !progressRef.current.cards[c.id]),
        rng((Date.now() ^ (Math.random() * 1e9)) >>> 0),
      );
      const bySubject = new Map<string, string>();
      for (const concept of candidates) {
        const subject = topicOf(concept.id, concept.tema)?.split(".")[0] ?? concept.tema;
        if (!bySubject.has(subject)) bySubject.set(subject, concept.id);
      }
      const diversified = [...bySubject.values()];
      const fresh = [...diversified, ...candidates.map((c) => c.id).filter((id) => !diversified.includes(id))].slice(0, 3);
      const cards = await loadFlashcards(fresh).catch(() => []);
      guard(flow);
      if (cards.length) {
        await ask({ k: "flashcards", titulo: "Lección del Sabio", modo: "leccion", cards }, flow, "flashcards");
        // Lo que se aprendió queda listo para salir primero en la próxima pelea.
        for (const c of cards) progressRef.current.cards[c.id] ??= { box: 0, due: 0, right: 0, wrong: 0 };
        writeJson(STORAGE_KEY, progressRef.current);
      }
      await sayAll(flow, "sabio", [
        "Las criaturas de la niebla te persiguen si te ven. Cuando te toquen, pelearás respondiendo: cada acierto es un golpe.",
        "Responde rápido y el golpe es crítico. Tres aciertos seguidos cargan tu **Destello**.",
        "En la Pradera del Colibrí, al norte, andan unos **Olvidadizos**. Libera a tres y vuelve más fuerte.",
      ]);
      await advanceQuest(flow);
      return true;
    }
    if (id === "sabio" && stage !== "hablar-sabio") {
      const pick = await choose(flow, "sabio", "¿En qué te ayudo, aprendiz?", [
        { id: "prueba", label: masteryRef.current.diagnostico ? "Repetir la Prueba del Sabio" : "La Prueba del Sabio (¿qué tanto sé?)", tone: "quest" },
        { id: "camino", label: "¿Qué debo entrenar ahora?", tone: "special" },
        { id: "charla", label: "Solo charlar", tone: "exit" },
      ]);
      if (pick === "prueba") { await sageTrial(flow); return true; }
      if (pick === "camino") { await sagePath(flow); return true; }
      return false;
    }
    if (id === "iraca" && stage === "visitar-iraca") {
      await sayAll(flow, "iraca", DIALOGUE.chamana.map((l) => l.texto));
      await reviewCards(flow, 5, "Repaso en la laguna");
      await say(flow, "iraca", "Toma dos plumas de búho. Cuando dudes, te ayudarán a descartar. Ahora busca a Tomás en las Ruinas del Sol.");
      s.pluma = Math.min(MAX_STACK.pluma, s.pluma + 2);
      toast("+2 plumas de búho", "oro");
      await advanceQuest(flow);
      return true;
    }
    if (id === "tomas" && stage === "buscar-tomas") {
      await sayAll(flow, "tomas", [
        "¡Eh, por aquí! Llevo días perdido en esta niebla. Soy Tomás, explorador.",
        ...NPCS.tomas.temas[0].lineas,
        "Y un consejo de viejo: casi nunca basta con un nombre. Te piden explicar qué pasaría si algo cambia.",
        "Toma esta poción. A cambio… ¿me ayudas con las calaveras? No me dejan trabajar.",
      ]);
      s.pocion = Math.min(MAX_STACK.pocion, s.pocion + 1);
      toast("+1 poción", "oro");
      await advanceQuest(flow);
      return true;
    }
    if (id === "ramiro" && stage === "puerto") {
      await sayAll(flow, "ramiro", [
        "¡Así que tú eres el que liberó al Guerrero Jaguar! Todo el río habla de ti.",
        "Malas noticias, aprendiz: la niebla subió al **páramo**, de donde sale el agua de toda la región. Si el páramo olvida, el río se seca.",
        "Fray Tadeo vive allá arriba, al noroeste, pasando las Ruinas del Sol. Toma esta poción para el frío.",
      ]);
      s.pocion = Math.min(MAX_STACK.pocion, s.pocion + 1);
      toast("+1 poción", "oro");
      await advanceQuest(flow);
      return true;
    }
    if (id === "tadeo" && stage === "paramo") {
      await sayAll(flow, "tadeo", [
        "Llegaste. Siéntate: el páramo enseña a quien respira despacio.",
        "La niebla no viene sola. Un **Caudillo Orco** quemó la biblioteca de la ciudad y ahora alimenta la niebla desde su fortaleza, al noreste.",
        "Antes de ir, repasa conmigo. Lo que repasas aquí arriba no se te olvida abajo.",
      ]);
      await reviewCards(flow, 6, "Meditación en el páramo");
      await say(flow, "tadeo", "Cuando seas nivel 6, entra a la fortaleza. Lleva pociones… y no le creas nada al Caudillo.");
      await advanceQuest(flow);
      return true;
    }
    return false;
  }

  async function chiaQuiz(flow: number, who: NpcId = "chia") {
    const s = saveRef.current!;
    const witch = who === "bruja";
    await say(flow, who, witch ? "Let's see… answer my question, little one!" : "¡A ver si te la sabes!");
    const materia = materiaDeNpc(who);
    if (!materia) {
      await say(flow, who, witch ? "I am still preparing this subject challenge." : "Todavía estoy preparando este reto por materia.");
      return;
    }
    const deck = await loadDeck(flow, 1, 0, materia);
    const card = deck.draw();
    if (!card) return;
    descartadasRef.current = [];
    const view: QuestionUi = { k: "pregunta", quien: who, card, opciones: shuffle(card.opciones, Math.random), chosen: null, result: null, netError: false, startedAt: Date.now(), critMs: 0, calma: true, enemigo: witch ? "English quiz" : "Adivinanza", combo: 0, plumas: 0, descartadas: [] };
    const picked = await ask<{ option: string | null; at: number }>({ ...view, espera: "pick" }, flow, "pick");
    const chosenView: QuestionUi = { ...view, chosen: picked.option, espera: undefined };
    setUi(chosenView);
    const result = await check(flow, card, picked.option, chosenView, "npc");
    const now = Date.now();
    for (const id of result.conceptos) progressRef.current = review(progressRef.current, id, result.correcta, now);
    writeJson(STORAGE_KEY, progressRef.current);
    noteEvidence(card, result, "npc");
    sfx(result.correcta ? "acierto" : "fallo");
    await ask({ ...chosenView, result, espera: "continue" }, flow, "continue");
    if (!witch) chiaRef.current = Date.now() + CHIA_COOLDOWN;
    if (result.correcta) {
      s.totals.aciertos += 1;
      await say(flow, who, witch ? `Excellent! **${result.respuesta}** is correct. Take this gold, clever one!` : "¡Uy, sí te la sabías! Toma, de mi alcancía.");
      if (!cloudRef.current) {
        addOro(witch ? 12 : 10);
        toast(`+${witch ? 12 : 10} oro`, "oro");
      }
      await gainXp(flow, 20);
    } else {
      s.totals.fallos += 1;
      await say(flow, who, witch ? `Oh no, no, no! The answer was **${result.respuesta}**. (${result.explicacion})` : "¡Jajá, te gané! Pero ya te la sabes para la próxima.");
    }
    refreshObjective();
  }


  /**
   * Desafío maestro de NPC: dos reactivos de dificultad 5 con distractores
   * construidos alrededor de errores típicos Saber 11. Las opciones y la
   * corrección siguen viviendo en el servidor; aquí solo se presenta la carta.
   */
  async function npcTrickQuiz(flow: number, who: NpcId) {
    const s = saveRef.current!;
    const index = indexRef.current;
    const materia = materiaDeNpc(who);
    const pool = index?.aplicar.filter((item) =>
      (item.dificultad ?? 1) >= 4 && retoNpcEsDeMateria(item, who)
    ) ?? [];
    if (!materia || !pool.length) {
      await say(flow, who, "Todavía estoy preparando tus reactivos expertos de esta materia. Vuelve más tarde.");
      return;
    }

    const selected = shuffle(pool, Math.random).slice(0, 2);
    await say(flow, who, who === "bruja"
      ? "Two questions. Read every word: the smallest detail may change the answer."
      : "Dos preguntas. No te fíes de la opción que suena más bonita: demuestra cuál está respaldada por los datos.");

    const data = await postJson<{ applies?: QuestionCard[] }>("/api/juego/cartas", {
      zona: ZONE,
      reconocer: [],
      recordar: [],
      definir: [],
      aplicar: selected.map((item) => item.id),
    });
    guard(flow);
    const cards = (data.applies ?? []).filter((card) => selected.some((item) => item.id === card.id));
    if (cards.length !== selected.length) {
      await say(flow, who, "La niebla ocultó parte del desafío. No voy a evaluarte con un reto incompleto; inténtalo de nuevo más tarde.");
      return;
    }

    let correctas = 0;
    for (const card of cards) {
      descartadasRef.current = [];
      const view: QuestionUi = {
        k: "pregunta",
        quien: who,
        card,
        opciones: shuffle(card.opciones, Math.random),
        chosen: null,
        result: null,
        netError: false,
        startedAt: Date.now(),
        critMs: 0,
        calma: true,
        enemigo: "Desafío ICFES · nivel maestro",
        combo: 0,
        plumas: 0,
        descartadas: [],
      };
      const picked = await ask<{ option: string | null; at: number }>({ ...view, espera: "pick" }, flow, "pick");
      const chosenView: QuestionUi = { ...view, chosen: picked.option, espera: undefined };
      setUi(chosenView);
      const result = await check(flow, card, picked.option, chosenView, "npc");
      for (const id of result.conceptos) {
        progressRef.current = review(progressRef.current, id, result.correcta, Date.now());
      }
      writeJson(STORAGE_KEY, progressRef.current);
      noteEvidence(card, result, "npc");
      if (result.correcta) {
        correctas += 1;
        s.totals.aciertos += 1;
        sfx("acierto");
      } else {
        s.totals.fallos += 1;
        sfx("fallo");
      }
      await ask({ ...chosenView, result, espera: "continue" }, flow, "continue");
    }

    if (correctas === cards.length) {
      await say(flow, who, "¡Bien leído! No caíste en los distractores. Supiste separar lo que el caso demuestra de lo que solo parece cierto.");
      const rewardFlag = `reto-experto-${who}`;
      if (!s.flags[rewardFlag]) {
        s.flags[rewardFlag] = true;
        await gainXp(flow, 40);
        persist();
        toast("Desafío experto superado · +40 XP", "xp");
      } else {
        await say(flow, who, "Este reto ya te dio su recompensa. Puedes repetirlo para entrenar, pero no necesitas memorizar la posición de las respuestas.");
      }
    } else {
      await say(flow, who, `Aciertos: ${correctas}/${cards.length}. La trampa no estaba en una palabra rara: estaba en interpretar mal una condición, una relación o el alcance de la evidencia. Repasa la explicación y vuelve a intentarlo.`);
    }
    persist();
    refreshObjective();
  }

  /** Repaso con flashcards: lo vencido primero, si no, lo más débil. Da experiencia. */
  async function reviewCards(flow: number, n: number, titulo: string) {
    const index = indexRef.current!;
    const now = Date.now();
    const seen = index.conceptos.map((c) => c.id).filter((id) => progressRef.current.cards[id]);
    if (!seen.length) return 0;
    const due = seen.filter((id) => progressRef.current.cards[id].due <= now).sort((a, b) => boxOf(progressRef.current, a) - boxOf(progressRef.current, b));
    const weak = [...seen].sort((a, b) => boxOf(progressRef.current, a) - boxOf(progressRef.current, b));
    const ids = [...new Set([...due, ...weak])].slice(0, n);
    const cards = await loadFlashcards(ids).catch(() => []);
    guard(flow);
    if (!cards.length) return 0;
    const results = await ask<{ id: string; sabia: boolean }[]>({ k: "flashcards", titulo, modo: "repaso", cards }, flow, "flashcards");
    for (const { id, sabia } of results) {
      const card = progressRef.current.cards[id];
      if (!sabia) progressRef.current = review(progressRef.current, id, false, now);
      else if (!card || card.due <= now) progressRef.current = review(progressRef.current, id, true, now);
      // Autoevaluación: cuenta como práctica, nunca como prueba de dominio.
      masteryRef.current = recordEvidence(masteryRef.current, id, { modo: "autoeval", contexto: "repaso", correcta: sabia, now });
    }
    writeJson(STORAGE_KEY, progressRef.current);
    writeJson(MASTERY_KEY, masteryRef.current);
    await gainXp(flow, results.length * 6);
    toast(`+${results.length * 6} XP por repasar`, "xp");
    return results.length;
  }

  // ------------------------------------------------------------ Puntos del mapa

  async function interact(flow: number, t: Interactable) {
    if (t.type === "npc") {
      await talk(flow, t.actor.id as NpcId);
      return;
    }
    if (t.type !== "poi") return; // los animales se atienden dentro del motor
    const poi = t.poi;
    switch (poi.kind) {
      case "casa": await house(flow, poi.ref); break;
      case "cueva": if (poi.ref === "inf-cripta" || poi.ref === "inf-forja") await abyssCave(flow, poi.ref); else await dungeon(flow, "cueva"); break;
      case "templo": if (poi.ref === "inf-trono") await abyss(flow, "trono"); else await dungeon(flow, "templo"); break;
      case "fortaleza": if (poi.ref === "inf-fortaleza") await abyss(flow, "fortaleza"); else await dungeon(flow, "fortaleza"); break;
      case "torre":
        await sayAll(flow, "heroe", ["La Torre del Astrónomo. Desde arriba se ve todo El Dorado… y las estrellas parecen esquirlas doradas."]);
        if ((await choose(flow, "heroe", "Hay un cuaderno de estudio sobre el telescopio. ¿Repaso un rato?", [{ id: "si", label: "Repasar esquirlas (+XP)", tone: "quest" }, { id: "no", label: "Ahora no", tone: "exit" }])) === "si") {
          const n = await reviewCards(flow, 8, "Bajo las estrellas");
          if (!n) await say(flow, "heroe", "Todavía no tengo esquirlas para repasar.");
        }
        break;
      case "fogata": await campfire(flow, poi); break;
      case "cofre": await chest(flow, poi); break;
      case "letrero": await say(flow, "heroe", `El letrero dice: «${poi.ref}»`); break;
      case "pozo": await wishingWell(flow); break;
      case "portal": await portal(flow, poi); break;
    }
  }

  /** El portal de las ruinas: lleva al Inframundo (nivel 20 o pagando oro) y de vuelta. */
  async function portal(flow: number, poi: Poi) {
    const s = saveRef.current!;
    if (poi.ref === "mundo-1") {
      const pick = await choose(flow, "heroe", "El portal ruge. Del otro lado se ve la luz verde de la selva. ¿Vuelvo a El Dorado?", [
        { id: "si", label: "Volver a El Dorado", tone: "quest" },
        { id: "no", label: "Quedarme en el Inframundo", tone: "exit" },
      ]);
      if (pick !== "si") return;
      await travel(flow, false);
      return;
    }
    const open = s.flags.portal || s.level >= PORTAL_LEVEL;
    if (!open) {
      await sayAll(flow, "heroe", [
        "Un portal de piedra. Las runas dicen: «Inframundo · Aquí abajo las preguntas muerden».",
        `Está dormido. Despierta solo ante alguien de nivel ${PORTAL_LEVEL}… o con una ofrenda de ${PORTAL_PRICE} de oro.`,
      ]);
      const pay = await choose(flow, "heroe", `Tienes ${s.oro} de oro y vas en nivel ${s.level}.`, [
        { id: "pagar", label: `Ofrendar ${PORTAL_PRICE} de oro`, tone: s.oro >= PORTAL_PRICE ? "special" : "exit" },
        { id: "no", label: "Volver luego", tone: "exit" },
      ]);
      if (pay !== "pagar") return;
      if (s.oro < PORTAL_PRICE) {
        await say(flow, "heroe", `No me alcanza: me faltan ${PORTAL_PRICE - s.oro} de oro.`);
        return;
      }
      if (cloudRef.current) {
        if ((await gold("gasto:portal", -PORTAL_PRICE)) !== "ok") return;
      } else s.oro -= PORTAL_PRICE;
      s.flags.portal = true;
      sfx("critico");
      toast(`−${PORTAL_PRICE} oro · el portal despertó`, "oro");
      refreshStats();
    } else if (!s.flags.portal) {
      s.flags.portal = true;
      toast("El portal reconoce tu nivel", "quest");
    }
    const go = await choose(flow, "heroe", "Las runas arden en rojo. Del otro lado se oye lava… y risas. ¿Cruzo?", [
      { id: "si", label: "Cruzar al Inframundo", tone: "quest" },
      { id: "no", label: "Todavía no", tone: "exit" },
    ]);
    if (go !== "si") return;
    await travel(flow, true);
  }

  async function travelChunk(flow: number, direction: WorldDirection, offset = 0.5) {
    const s = saveRef.current!;
    const w = worldRef.current!;
    const map = mapRef.current!;
    guard(flow);
    const current = readWorldPosition();
    const delta = direction === "west" ? { x: -1, y: 0 }
      : direction === "east" ? { x: 1, y: 0 }
      : direction === "north" ? { x: 0, y: -1 }
      : { x: 0, y: 1 };
    const next = { x: current.x + delta.x, y: current.y + delta.y };
    if (Math.abs(next.x) > 1_000_000 || Math.abs(next.y) > 1_000_000) {
      toast("Has llegado al límite de coordenadas del mundo.", "warn");
      return;
    }
    const width = map.w * TILE;
    const height = map.h * TILE;
    const alongX = Math.max(TILE * 3, Math.min(width - TILE * 3, width * offset));
    const alongY = Math.max(TILE * 3, Math.min(height - TILE * 3, height * offset));
    const entry = direction === "west" ? { x: width - TILE * 2, y: alongY }
      : direction === "east" ? { x: TILE * 2, y: alongY }
      : direction === "north" ? { x: alongX, y: height - TILE * 2 }
      : { x: alongX, y: TILE * 2 };

    s.x = Math.round(entry.x);
    s.y = Math.round(entry.y);
    s.respawn = { x: s.x, y: s.y };
    writeJson(WORLD_POSITION_KEY, next);
    // El guardado conserva la posición local del nuevo chunk antes de desmontar
    // el motor actual; al volver, se carga el territorio con la semilla correcta.
    w.placePlayer(s.x, s.y);
    persist();
    w.flash();
    setFade(true);
    await w.wipe(true, 420);
    guard(flow);
    setMundoKey((k) => k + 1);
    toast(`Nuevo territorio · ${next.x}, ${next.y}`, "info");
  }

  async function travel(flow: number, down: boolean) {
    const s = saveRef.current!;
    const w = worldRef.current!;
    guard(flow);
    sfx("critico");
    w.flash();
    if (down) {
      const m = { ...INF_START };
      s.x = m.x; s.y = m.y;
      s.respawn = { ...m };
      s.flags.inframundo = true;
    } else {
      // Al lado del portal de las ruinas.
      const back = { x: 8 * TILE, y: 66 * TILE + 46 };
      s.x = back.x; s.y = back.y;
      s.respawn = { ...back };
      delete s.flags.inframundo;
    }
    // El jugador viejo se mueve al destino para que el guardado no lo devuelva.
    w.placePlayer(s.x, s.y);
    persist();
    setFade(true);
    await wait(500);
    setMundoKey((k) => k + 1);
  }

  /** Mazmorras del Inframundo: la Fortaleza (Cerbero) y el Trono (Morvanna y Zarkhul). */
  async function abyss(flow: number, which: "fortaleza" | "trono") {
    const s = saveRef.current!;
    if (which === "trono" && !s.flags["inf-cerbero"]) {
      await sayAll(flow, "heroe", ["Un puente de huesos cruza la lava hacia el trono… pero está levantado.", "Dicen que la llave la tiene Cerbero, en la Fortaleza del Abismo."]);
      return;
    }
    const pick = await choose(flow, "heroe", which === "fortaleza"
      ? "La Fortaleza del Abismo. Tres salas y un guardián de tres cabezas. ¿Entro?"
      : "El salón del trono. Huele a azufre y a libros quemados hace mil años. ¿Entro?", [
      { id: "si", label: which === "fortaleza" ? "Entrar (nivel recomendado 22)" : "Entrar (nivel recomendado 25)", tone: "quest" },
      { id: "no", label: "Todavía no", tone: "exit" },
    ]);
    if (pick !== "si") return;
    const lv = (n: number) => Math.max(n, s.level);
    const rooms: { foe: Foe; lines?: string[]; mid?: string[] }[] = which === "fortaleza"
      ? [
          { foe: makeFoe("demonio", lv(21), "normal") },
          { foe: makeFoe("dracoide", lv(22), "elite") },
          { foe: makeFoe("troll", lv(22), "elite") },
          { foe: makeFoe("cerbero", lv(23), "jefe"), lines: [ENEMIES.cerbero.frase, "Primera cabeza: lógica. Segunda: números. Tercera… la que más odias."], mid: ["¡GRRR! ¡Dos cabezas caídas! La tercera no perdona."] },
        ]
      : [
          { foe: makeFoe("lich", lv(24), "elite") },
          { foe: makeFoe("reina-lich", lv(25), "jefe"), lines: [ENEMIES["reina-lich"].frase, "Morí preguntando. Tú morirás respondiendo."], mid: ["¿Aún respondes? Interesante… ¡más difícil entonces!"] },
          { foe: makeFoe("zarkhul", lv(26), "jefe"), lines: [ENEMIES.zarkhul.frase, "Cada cosa que la gente olvida, yo la como. Y tú… sabes demasiado."], mid: ["¡IMPOSIBLE! ¡Nadie recuerda tanto! ¡TE BORRARÉ!"] },
        ];
    await enterScene(flow, infernoBattle(), 0.1);
    for (let i = 0; i < rooms.length; i++) {
      if (i > 0) {
        await changeRoom(flow, infernoBattle(), 0.1);
        s.hp = Math.min(heroStats(s.level).maxHp, s.hp + 30);
        toast("Respiras azufre · +30 vida", "info");
        refreshStats();
      }
      const won = await fight(flow, rooms[i].foe, { lines: rooms[i].lines, mid: rooms[i].mid, aplicar: rooms[i].foe.kind === "jefe" ? 4 : 2, jefe: which === "fortaleza" ? "inf-cerbero" : "inf-zarkhul" });
      if (!won) { await knockedOut(flow); await exitScene(); return; }
    }
    if (which === "fortaleza") {
      await sayAll(flow, "heroe", ["Cerbero se derrumba y una llave de hueso rueda hasta mis pies.", "El puente hacia el Trono de Zarkhul ya puede bajar."]);
      await gainXp(flow, 2500);
      if (!cloudRef.current) addOro(700);
      s.pocion = Math.min(MAX_STACK.pocion, s.pocion + 3);
      toast("+700 oro · +3 pociones", "oro");
      s.flags["inf-cerbero"] = true;
      worldNews("inf-cerbero");
    } else {
      await sayAll(flow, "heroe", ["Zarkhul cae de rodillas. La corona rueda por el piso de obsidiana.", "Arriba, en la selva, la niebla del Olvido se hace más delgada. Lo siento en el pecho."]);
      await gainXp(flow, 5000);
      if (!cloudRef.current) addOro(1500);
      s.pocion = Math.min(MAX_STACK.pocion, s.pocion + 5);
      s.pluma = Math.min(MAX_STACK.pluma, s.pluma + 3);
      toast("+1500 oro · +5 pociones · +3 plumas", "oro");
      if (!s.flags["inf-zarkhul"]) {
        s.flags["inf-zarkhul"] = true;
        worldNews("inf-zarkhul");
        await sayAll(flow, "caronte", ["Así que el aprendiz se volvió leyenda.", "Zarkhul volverá: el Olvido siempre vuelve. Pero ahora sabes cómo vencerlo: repasando."]);
      }
    }
    refreshObjective();
    await exitScene();
  }

  /** Al administrador se le llena todo apenas entra: nivel máximo, oro, mochila y puertas. */
  function grantAdmin() {
    const s = saveRef.current;
    if (!s) { window.setTimeout(grantAdmin, 800); return; }
    s.level = MAX_LEVEL;
    s.xp = 0;
    s.hp = heroStats(MAX_LEVEL).maxHp;
    s.oro = 99_999;
    s.pocion = MAX_STACK.pocion;
    s.pluma = MAX_STACK.pluma;
    s.amuletos = Object.keys(AMULETS);
    s.flags.portal = true;
    s.flags["inf-cerbero"] = true;
    persist();
    refreshStats();
    refreshObjective();
    toast("Modo admin: nivel máximo, oro infinito y todas las puertas abiertas", "quest");
  }

  /** Atajos del administrador (partida local; las PeakCoins no se tocan). */
  function adminAction(accion: "nivel" | "oro" | "objetos" | "jefes" | "portal") {
    const s = saveRef.current;
    if (!s || !admin) return;
    if (accion === "nivel") {
      s.level = MAX_LEVEL;
      s.xp = 0;
      s.hp = heroStats(MAX_LEVEL).maxHp;
      toast(`Nivel ${MAX_LEVEL}`, "xp");
    } else if (accion === "oro") {
      s.oro = 99_999;
      void refreshCoins(true);
      toast("Oro infinito", "oro");
    } else if (accion === "objetos") {
      s.pocion = MAX_STACK.pocion;
      s.pluma = MAX_STACK.pluma;
      s.amuletos = Object.keys(AMULETS);
      toast("Mochila llena", "info");
    } else if (accion === "jefes") {
      s.flags.portal = true;
      s.flags["inf-cerbero"] = true;
      toast("Todas las puertas abiertas", "quest");
    } else {
      s.flags.portal = true;
      openMenu(false);
      void runFlow((flow) => travel(flow, !worldRef.current?.infernal));
      return;
    }
    persist();
    refreshStats();
    refreshObjective();
  }

  /**
   * La forja como mesa de crafteo (estilo Minecraft): el jugador arma la forma
   * con sus materiales; la receta, los precios y los requisitos los vuelve a
   * comprobar el servidor, que es quien cobra y entrega.
   */
  async function forge(flow: number, herrero: "gaspar" | "vulkan"): Promise<string> {
    const s = saveRef.current!;
    if (!RECETAS.some((r) => r.herrero === herrero && !s.forjados.includes(r.resultado))) return "Ya te forjé todo lo que sé hacer. ¡Cuídalo!";
    for (;;) {
      const pick = await ask<MesaPick>({ k: "forja", herrero, busy: false }, flow, "forja");
      if (pick === "volver") return "¿Algo más?";
      const r = RECETAS.find((x) => x.id === pick.receta && x.herrero === herrero);
      if (!r) continue;
      const e = EQUIPO[r.resultado];
      const check = craftCheck(r, s);
      if (!check.ok) {
        await say(flow, herrero, `${e.nombre}: te falta ${check.faltan.join(", ")}.`);
        continue;
      }
      if (cloudRef.current) {
        setUi({ k: "forja", herrero, busy: true });
        // La forja de verdad ocurre en el servidor, en una sola transacción; la mesa también se valida allá.
        const res = await cloudPost<{ estado?: string; faltan?: string[]; partida?: CloudPartida }>("/api/juego/forja", { receta: r.id, mesa: pick.mesa });
        if (res.data.partida) applyCloud(res.data.partida);
        if (!res.ok || res.data.estado !== "forjado") {
          await say(flow, herrero, res.data.estado === "faltan" ? `Según mis libros te falta: ${(res.data.faltan ?? []).join(", ")}.` : res.data.error ?? "El fuego no prendió. Intenta otra vez.");
          continue;
        }
      } else {
        const done = craft(r, s);
        if (!done.ok) continue;
        Object.assign(s, { inv: done.s.inv, oro: done.s.oro, forjados: done.s.forjados });
        s.gear = { ...s.gear, [e.ranura]: e.id };
      }
      s.mem = remember(s.mem, herrero, "forjo", Date.now());
      sfx("critico");
      toast(`Forjaste: ${e.nombre} (equipado)`, "quest");
      await say(flow, herrero, herrero === "vulkan" ? `¡Clang! ${e.nombre}. ${e.desc} Ya lo llevas puesto.` : `Listo: ${e.nombre}. ${e.desc} Te lo dejé puesto.`);
      persist();
      refreshStats();
      if (!RECETAS.some((x) => x.herrero === herrero && !s.forjados.includes(x.resultado))) return "Ya te forjé todo lo que sé hacer. ¡Cuídalo!";
    }
  }

  async function changeGear(flow: number, who: NpcId): Promise<string> {
    const s = saveRef.current!;
    const pick = await choose(flow, who, "¿Qué te pones?", [
      ...s.forjados.map((id) => {
        const e = EQUIPO[id];
        const puesto = s.gear[e.ranura] === id;
        return { id, label: `${puesto ? "Quitar" : "Poner"}: ${e.nombre} (${e.ranura})`, tone: (puesto ? "special" : "topic") as Choice["tone"] };
      }),
      { id: "volver", label: "Volver", tone: "exit" as const },
    ]);
    if (pick === "volver") return "¿Algo más?";
    const e = EQUIPO[pick];
    const next = s.gear[e.ranura] === pick ? null : pick;
    if (cloudRef.current) {
      const res = await cloudPost<{ partida?: CloudPartida }>("/api/juego/equipo", { ranura: e.ranura, item: next });
      if (res.data.partida) applyCloud(res.data.partida);
      if (!res.ok) return res.data.error ?? "No se pudo cambiar el equipo.";
    } else s.gear = { ...s.gear, [e.ranura]: next };
    persist();
    return s.gear[e.ranura] ? `${e.nombre} puesto.` : `Te quitaste ${e.nombre}.`;
  }

  /** Noticia del mundo: los testigos la saben ya; los demás, como rumor. */
  function worldNews(id: string, testigos: string[] = []) {
    const s = saveRef.current!;
    s.mem = worldEvent(s.mem, id, worldRef.current?.infernal ? "inframundo" : "selva", testigos, Date.now());
  }

  /** Cuevas del Inframundo: la Cripta (Malakar) y la Forja (Vorgrim). Se pueden repetir. */
  async function abyssCave(flow: number, which: "inf-cripta" | "inf-forja") {
    const s = saveRef.current!;
    const cripta = which === "inf-cripta";
    const pick = await choose(flow, "heroe", cripta
      ? "La Cripta del Nigromante. Huele a tierra húmeda y algo susurra mi nombre adentro."
      : "La Forja Infernal. El calor quema las cejas y se oye un martillo gigante.", [
      { id: "si", label: cripta ? "Bajar a la cripta (nivel 23)" : "Entrar a la forja (nivel 25)", tone: "quest" },
      { id: "no", label: "Todavía no", tone: "exit" },
    ]);
    if (pick !== "si") return;
    const lv = (n: number) => Math.max(n, s.level);
    const bg = (fondo: boolean) => infernoCave(interior(fondo ? "cueva-fondo" : "cueva"), fondo ? "fondo" : "cueva");
    const rooms: { foe: Foe; fondo: boolean; lines?: string[]; mid?: string[] }[] = cripta
      ? [
          { foe: makeFoe("segador", lv(22), "normal"), fondo: false },
          { foe: makeFoe("hechicero", lv(23), "elite"), fondo: false },
          { foe: makeFoe("lich", lv(23), "elite"), fondo: true },
          { foe: makeFoe("nigromante", lv(24), "jefe"), fondo: true, lines: [ENEMIES.nigromante.frase, "Levántense, mis olvidados… ¡que pregunten ellos por mí!"], mid: ["¿Todavía recuerdas? ¡Entonces olvida ESTO!"] },
        ]
      : [
          { foe: makeFoe("gargola", lv(24), "normal"), fondo: false },
          { foe: makeFoe("troll", lv(25), "elite"), fondo: false },
          { foe: makeFoe("demonio", lv(25), "elite"), fondo: true },
          { foe: makeFoe("forjador", lv(26), "jefe"), fondo: true, lines: [ENEMIES.forjador.frase, "¡Mi martillo pesa lo que pesan tus errores!"], mid: ["¡GRRR! ¡El metal se agrieta… pero yo no!"] },
        ];
    await enterScene(flow, bg(rooms[0].fondo), 0.08);
    for (let i = 0; i < rooms.length; i++) {
      if (i > 0) {
        await changeRoom(flow, bg(rooms[i].fondo), 0.08);
        s.hp = Math.min(heroStats(s.level).maxHp, s.hp + 30);
        toast("Respiras azufre · +30 vida", "info");
        refreshStats();
      }
      const won = await fight(flow, rooms[i].foe, { lines: rooms[i].lines, mid: rooms[i].mid, aplicar: rooms[i].foe.kind === "jefe" ? 4 : 2, jefe: which });
      if (!won) { await knockedOut(flow); await exitScene(); return; }
    }
    const first = !s.flags[which];
    s.flags[which] = true;
    worldNews(which, which === "inf-forja" ? ["vulkan"] : []);
    if (cripta) await sayAll(flow, "heroe", ["Malakar se deshace en polvo verde. Las almas de la cripta suspiran… y recuerdan.", first ? "Entre sus huesos hay un amuleto que brilla." : "La cripta vuelve a quedar en silencio."]);
    else await sayAll(flow, "heroe", ["Vorgrim cae sobre su yunque y la forja se apaga de golpe.", "Vulkan el Herrero podrá volver a trabajar."]);
    await gainXp(flow, first ? 3000 : 1200);
    if (!cloudRef.current) addOro(first ? 900 : 300);
    s.pocion = Math.min(MAX_STACK.pocion, s.pocion + (first ? 3 : 1));
    if (first) s.pluma = Math.min(MAX_STACK.pluma, s.pluma + 2);
    toast(first ? "+900 oro · +3 pociones · +2 plumas" : "+300 oro · +1 poción", "oro");
    refreshObjective();
    await exitScene();
  }

  async function campfire(flow: number, poi: Poi) {
    const s = saveRef.current!;
    const w = worldRef.current!;
    s.respawn = { x: poi.x, y: poi.y + 18 };
    s.hp = heroStats(s.level).maxHp;
    sfx("curar");
    toast("Vida al tope · aquí despertarás si caes", "info");
    refreshStats();
    const night = w.isNight();
    const options: Choice[] = [
      { id: "repasar", label: "Repasar esquirlas junto al fuego (+XP)", tone: "quest" },
      ...(night ? [{ id: "dormir", label: "Dormir hasta el amanecer", tone: "special" as const }] : []),
      { id: "seguir", label: "Seguir explorando", tone: "exit" },
    ];
    const pick = await choose(flow, "heroe", `${poi.label}. El fuego cruje y el cansancio se va.`, options);
    if (pick === "repasar") {
      const n = await reviewCards(flow, 6, "Repaso junto al fuego");
      if (!n) await say(flow, "heroe", "Todavía no tengo esquirlas para repasar. Primero tengo que pelear contra la niebla.");
    } else if (pick === "dormir") {
      w.clock = 6 * 60;
      toast("Amaneció", "info");
    }
  }

  async function chest(flow: number, poi: Poi) {
    const s = saveRef.current!;
    const w = worldRef.current!;
    if (s.chests.includes(poi.id)) return;
    sfx("curar");
    const missing = Object.keys(AMULETS).filter((a) => !s.amuletos.includes(a));
    const pool: Loot[] = shuffle(missing, Math.random).slice(0, 2).map((a) => ({ id: a, nombre: AMULETS[a as keyof typeof AMULETS].nombre, texto: AMULETS[a as keyof typeof AMULETS].texto, icon: "amuleto" as const }));
    pool.push({ id: "pociones", nombre: "Dos pociones", texto: "Cada una cura 35 de vida.", icon: "pocion" });
    if (pool.length < 3) pool.push({ id: "plumas", nombre: "Dos plumas de búho", texto: "Cada una descarta dos opciones incorrectas.", icon: "pluma" });
    if (pool.length < 3) pool.push({ id: "oro", nombre: "Bolsa de oro", texto: "60 de oro para la tienda.", icon: "oro" });
    const pick = await ask<string>({ k: "cofre", titulo: "Un cofre escondido", offer: pool }, flow, "cofre");
    if (pick === "pociones") s.pocion = Math.min(MAX_STACK.pocion, s.pocion + 2);
    else if (pick === "plumas") s.pluma = Math.min(MAX_STACK.pluma, s.pluma + 2);
    else if (pick === "oro") await gold(`cofre:${poi.id}`, 60);
    else if (pick in AMULETS) s.amuletos = [...s.amuletos, pick];
    s.chests = [...s.chests, poi.id];
    w.setOpened(s.chests);
    await gainXp(flow, 25);
    sfx("click");
  }

  async function wishingWell(flow: number) {
    const s = saveRef.current!;
    if (s.oro < 1) {
      await say(flow, "heroe", "Un pozo de los deseos. No tengo ni una moneda de oro para tirar.");
      return;
    }
    const pick = await choose(flow, "heroe", "Un pozo de los deseos. ¿Tiro una moneda de oro?", [
      { id: "si", label: "Tirar 1 de oro", tone: "special" },
      { id: "no", label: "Mejor no", tone: "exit" },
    ]);
    if (pick !== "si") return;
    if ((await gold("gasto:pozo", -1)) !== "ok") return;
    sfx("click");
    await say(flow, "heroe", TIPS[Math.floor(Math.random() * TIPS.length)]);
    if (Math.random() < 0.15) {
      s.pluma = Math.min(MAX_STACK.pluma, s.pluma + 1);
      toast("¡El pozo te devolvió una pluma de búho!", "oro");
    }
  }

  async function intro(flow: number) {
    const s = saveRef.current!;
    const w = worldRef.current!;
    setBanner({ nombre: "El Dorado", nivel: "Los Saberes Perdidos", key: Date.now() });
    await wait(3200);
    guard(flow);
    const sabio = w.actors.get("sabio");
    if (sabio) w.cinematic(true, sabio);
    await say(flow, "heroe", "¿Dónde estoy? Esta niebla… y esa fogata. Alguien me está llamando.");
    s.flags.intro = true;
    toast("WASD o flechas para moverte · E para hablar", "info");
  }

  // ------------------------------------------------------------ Zonas

  const lastBanner = useRef<string | null>(null);
  /**
   * Exploración en línea: al pisar una región por primera vez en esta sesión,
   * el servidor la registra y descubre las fortalezas de clanes que hay ahí;
   * luego se dibujan sus estandartes en el mundo.
   */
  const explored = useRef(new Set<string>());
  function exploreOnline(region: string) {
    if (!cloudRef.current || explored.current.has(region) || worldRef.current?.infernal) return;
    explored.current.add(region);
    void fetch("/api/el-dorado/clanes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accion: "explorar", region }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((b: { descubiertos?: { nombre: string }[] } | null) => {
        for (const c of b?.descubiertos ?? []) toast(`Descubriste la fortaleza del clan ${c.nombre}`, "quest");
        return fetch("/api/el-dorado/clanes", { cache: "no-store" });
      })
      .then((r) => (r?.ok ? r.json() : null))
      .then((p: { fortalezas?: { id: string; nombre: string; etiqueta: string; color: string; x: number; y: number }[] } | null) => {
        if (p?.fortalezas) worldRef.current?.setFortalezas(p.fortalezas);
      })
      .catch(() => {});
  }

  function onZone(z: Zone | null) {
    if (z) exploreOnline(z.id);
    if (!z || z.id === "rio" || z.id === lastBanner.current) return;
    lastBanner.current = z.id;
    setBanner({ nombre: z.nombre, nivel: z.nivel, key: Date.now() });
  }
  useEffect(() => {
    if (!banner) return;
    const id = window.setTimeout(() => setBanner(null), 3600);
    return () => window.clearTimeout(id);
  }, [banner]);

  // ------------------------------------------------------------ Pociones

  function drinkWorld() {
    const s = saveRef.current;
    if (!s || s.pocion <= 0) return;
    const max = heroStats(s.level).maxHp;
    if (s.hp >= max) { toast("Tienes la vida al tope", "info"); return; }
    s.pocion -= 1;
    s.hp = clampHp(s.hp + HERO.potionHeal, max);
    sfx("curar");
    toast(`+${HERO.potionHeal} vida`, "info");
    refreshStats();
  }

  const canDrink = Boolean(hud && hud.pociones > 0 && hud.hp < hud.max && ui.k === "pregunta" && ui.chosen === null && ui.espera === "pick");
  const drinkBattle = () => {
    const r = runRef.current;
    const s = saveRef.current;
    if (!r || !s || !canDrink) return;
    const hp = clampHp(r.hp + HERO.potionHeal, r.max);
    runRef.current = { ...r, pociones: r.pociones - 1, hp };
    setHud(runRef.current);
    s.pocion = r.pociones - 1;
    s.hp = hp;
    stageRef.current?.text("heroe", `+${HERO.potionHeal}`, "#9bd77f", 34);
    stageRef.current?.ring("heroe", "#9bd77f", 70);
    sfx("curar");
  };
  useKeys((key) => {
    if ((key === "q" || key === "Q") && modoRef.current === "escena") drinkBattle();
  });

  // ------------------------------------------------------------ Ajustes

  const toggleSound = () => {
    setSettings((s) => {
      const next = { ...s, sonido: !s.sonido };
      setSoundEnabled(next.sonido);
      setMusicEnabled(next.sonido);
      if (next.sonido) playMusic(worldRef.current?.infernal ? "inframundo" : "exploracion");
      if (next.sonido) sfx("click");
      writeJson(SETTINGS_KEY, next);
      return next;
    });
  };
  const setMix = (canal: keyof Mezcla, value: number) => {
    setSettings((s) => {
      const next = { ...s, mezcla: sanitizeMix({ ...s.mezcla, [canal]: value }) };
      setSfxMix(next.mezcla);
      setMusicVolume(next.mezcla.musica);
      writeJson(SETTINGS_KEY, next);
      return next;
    });
  };
  const toggleCalm = () => {
    setSettings((s) => {
      const next = { ...s, calma: !s.calma };
      writeJson(SETTINGS_KEY, next);
      return next;
    });
  };

  const unstuck = () => {
    const s = saveRef.current;
    const w = worldRef.current;
    if (!s || !w) return;
    w.placePlayer(s.respawn.x, s.respawn.y);
    openMenu(false);
  };

  const resetWorld = () => {
    const map = mapRef.current;
    const w = worldRef.current;
    if (!map || !w) return;
    const fresh = newSave(map.start);
    saveRef.current = fresh;
    writeJson(SAVE_KEY, fresh);
    w.placePlayer(fresh.x, fresh.y);
    w.setOpened([]);
    w.clock = fresh.clock;
    openMenu(false);
    refreshStats();
    refreshObjective();
    void runFlow((flow) => intro(flow));
  };

  const buy = (id: string) => {
    const s = saveRef.current;
    if (!s) return;
    const item = SHOP[id as keyof typeof SHOP];
    if (!item || s.oro < item.precio) return;
    const key = id as "pocion" | "pluma";
    if (s[key] >= MAX_STACK[key]) return;
    if (cloudRef.current) {
      void gold(`gasto:tienda-${key}`, -item.precio).then((r) => {
        const sv = saveRef.current;
        if (r !== "ok" || !sv) return;
        sv[key] = Math.min(MAX_STACK[key], sv[key] + 1);
        sfx("click");
        toast(`Compraste: ${item.nombre}`, "oro");
        persist();
        refreshStats();
      });
      return;
    }
    s.oro -= item.precio;
    s[key] += 1;
    sfx("click");
    toast(`Compraste: ${item.nombre}`, "oro");
    refreshStats();
  };

  // ------------------------------------------------------------ Render

  function pauseSummary() {
    const sv = saveRef.current;
    const idx = indexRef.current;
    const ids = idx?.conceptos.map((c) => c.id) ?? [];
    return {
      level: sv?.level ?? 1,
      aciertos: sv?.totals.aciertos ?? 0,
      fallos: sv?.totals.fallos ?? 0,
      victorias: sv?.totals.victorias ?? 0,
      monedas: sv?.totals.monedas ?? 0,
      oro: sv?.oro ?? 0,
      doradas: ids.filter((id) => isMastered(masteryRef.current, id)).length,
      total: ids.length,
      perfil: academicProfile(),
      equipo: sv ? [sv.gear.arma, sv.gear.armadura, sv.gear.accesorio].filter((x): x is string => Boolean(x)).map((id) => EQUIPO[id].nombre) : [],
      materiales: sv ? Object.entries(sv.inv).map(([m, n]) => ({ nombre: MATERIALES[m].nombre, n })) : [],
      especies: sv ? Object.keys(sv.bestiario).length : 0,
    };
  }

  /** Perfil académico del estudiante a partir de sus evidencias. No es un puntaje Icfes. */
  function academicProfile(): AcademicProfile | null {
    const idx = indexRef.current;
    if (!idx) return null;
    const temaDe = new Map(idx.conceptos.map((c) => [c.id, c.tema]));
    const tagOf = (id: string, modo: string) => {
      const topic = topicOf(id, temaDe.get(id) ?? "");
      return topic ? { topic, competencia: competenciaOf(topic, modo === "relacionar" || modo === "error" ? "aplicar" : modo, id) } : null;
    };
    const p = profile(masteryRef.current, tagOf);
    const byComp = new Map(p.competencias.map((c) => [c.id, c]));
    const nombreComp = new Map(SABER11.flatMap((x) => x.competencias.map((c) => [c.id, `${x.nombre}: ${c.nombre}`] as const)));
    const cov = coverage(idx.conceptos, idx.aplicar);
    return {
      estados: p.estados.slice(1).map((n, i) => ({ nombre: ESTADOS[i + 1], n })),
      pruebas: SABER11.map((x) => {
        const total = idx.conceptos.filter((c) => topicOf(c.id, c.tema)?.startsWith(`${x.id}.`));
        const states = total.map((c) => stateOf(masteryRef.current.conceptos[c.id]));
        const cv = cov.pruebas.find((q) => q.id === x.id);
        return {
          id: x.id,
          nombre: x.nombre,
          conceptos: total.length,
          vistos: states.filter((n) => n > 0).length,
          dominados: states.filter((n) => n === 5).length,
          temas: cv ? `${cv.temasCubiertos}/${cv.temasTotales}` : "0",
          competencias: x.competencias.map((c) => {
            const d = byComp.get(c.id);
            return { id: c.id, nombre: c.nombre, total: d?.total ?? 0, acierto: d && d.total >= 3 ? d.acierto : null };
          }),
        };
      }),
      fortalezas: p.fortalezas.map((c) => nombreComp.get(c.id) ?? c.id),
      debilidades: p.debilidades.map((c) => nombreComp.get(c.id) ?? c.id),
      retenidos: p.retenidos,
      aplicados: p.aplicados,
      refuerzo: p.refuerzo,
    };
  }

  const index = indexRef.current;
  const s = stats;
  const bookRows = (() => {
    if (ui.k !== "libro" || !index) return [];
    const by = new Map<string, { vistas: number; doradas: number; total: number }>();
    for (const c of index.conceptos) {
      const row = by.get(c.tema) ?? { vistas: 0, doradas: 0, total: 0 };
      row.total += 1;
      if (progressRef.current.cards[c.id]) row.vistas += 1;
      if (isMastered(masteryRef.current, c.id)) row.doradas += 1;
      by.set(c.tema, row);
    }
    return [...by.entries()].map(([tema, r]) => ({ tema, ...r }));
  })();

  return (
    <main className={styles.page}>
      <div className={styles.frame} ref={wrapRef}>
        <canvas ref={worldCanvasRef} className={styles.canvas} data-on={modo === "mundo"} aria-label="Mundo abierto de El Dorado" role="img" />
        <canvas ref={stageCanvasRef} className={styles.canvas} data-on={modo === "escena"} aria-label="Escena" role="img" />
        <div className={styles.fade} data-on={fade} aria-hidden="true" />

        {modo === "mundo" && ui.k !== "cargando" && (
          <div className={styles.online}>
            <a href="/aprender/el-dorado/clanes" className={styles.onlineBtn}>Clanes y PvP</a>
            <a href="/aprender/el-dorado/duelos" className={styles.onlineBtn}>Duelos</a>
            {mundo.estado === "dentro" && <span className={styles.onlineTag}>En línea · instancia {mundo.instancia}</span>}
            {mundo.estado === "lleno" && <span className={styles.onlineTag} data-tone="warn">Mundo compartido lleno</span>}
          </div>
        )}
        {modo === "escena" && hud && <BattleHud hud={hud} onPotion={drinkBattle} canDrink={canDrink} portrait={(id) => spritesFor(id)} level={stats?.level ?? 1} />}
        {modo === "mundo" && s && ui.k !== "cargando" && (
          <WorldHud
            stats={s}
            quest={quest}
            clock={clock.text}
            night={clock.night}
            zone={clock.zone}
            onPotion={drinkWorld}
            onMap={() => openMap(true)}
            onPause={() => openMenu(true)}
            minimapRef={minimapRef}
            portrait={(id) => spritesFor(id)}
          />
        )}
        {modo === "mundo" && <ZoneBanner zone={banner} />}
        <Toasts toasts={toasts} />
        {modo === "mundo" && !busy && ui.k === "none" && !menu && !mapOpen && (
          <>
            <TouchControls
              onStick={(x, y, on) => worldRef.current?.setJoystick(x, y, on)}
              onAction={() => worldRef.current?.pressInteract()}
              onPotion={drinkWorld}
              onMenu={() => openMenu(true)}
            />
            <p className={styles.keysHint}>WASD moverse · Shift correr · E hablar · Q poción · M mapa · Esc menú</p>
          </>
        )}

        <section ref={panelRef} className={styles.panel} data-dock={dock} data-kind={ui.k} aria-live="polite">
          {ui.k === "cargando" && <p className={styles.loading}>{ui.texto}</p>}
          {ui.k === "error" && (
            <div className={styles.errorBox}>
              <p>{ui.texto}</p>
              <button type="button" className={styles.primary} onClick={() => window.location.reload()}>Recargar</button>
            </div>
          )}
          {ui.k === "dialogo" && (
            <DialoguePanel
              key={ui.n}
              text={ui.text}
              speaker={ui.speaker}
              choices={ui.choices}
              portrait={(id) => spritesFor(id)}
              onNext={() => answer("dialogo", true)}
              onChoose={(id) => answer("eleccion", id)}
            />
          )}
          {ui.k === "flashcards" && (
            <FlashcardPanel
              key={ui.cards.map((c) => c.id).join()}
              titulo={ui.titulo}
              modo={ui.modo}
              cards={ui.cards}
              temas={index?.temas ?? {}}
              box={(id) => boxOf(progressRef.current, id)}
              masteredBox={MASTERED_BOX}
              onDone={(results) => answer("flashcards", results)}
            />
          )}
          {ui.k === "pregunta" && (
            <QuestionPanel
              key={`${ui.card.id}-${ui.startedAt}`}
              view={ui}
              paused={paused}
              timerMs={ui.timerMs ?? TIMER_MS}
              temas={index?.temas ?? {}}
              speaker={speakerOf(ui.quien)}
              portrait={(id) => spritesFor(id)}
              onPick={(option) => { if (!hintPendingRef.current) answer("pick", { option, at: Date.now() }); }}
              onRetry={() => answer("retry", true)}
              onContinue={() => answer("continue", true)}
              onHint={() => void applyHint()}
            />
          )}
          {ui.k === "cofre" && saveRef.current && <MinecraftChest titulo={ui.titulo} offer={ui.offer} inv={saveRef.current.inv} forjados={saveRef.current.forjados} onPick={(id) => answer("cofre", id)} />}
          {ui.k === "forja" && saveRef.current && (
            <CraftingTable herrero={ui.herrero} inv={saveRef.current.inv} oro={saveRef.current.oro} level={saveRef.current.level} flags={saveRef.current.flags} forjados={saveRef.current.forjados} busy={ui.busy}
              onCraft={(receta, mesa) => answer("forja", { receta, mesa } satisfies MesaPick)}
              onClose={() => answer("forja", "volver" satisfies MesaPick)} />
          )}
          {ui.k === "tienda" && s && (
            <ShopPanel
              oro={s.oro}
              items={(Object.keys(SHOP) as (keyof typeof SHOP)[]).map((id) => ({ id, nombre: SHOP[id].nombre, precio: SHOP[id].precio, texto: SHOP[id].texto, tienes: s[id], max: MAX_STACK[id] }))}
              onBuy={buy}
              onClose={() => answer("tienda", true)}
            />
          )}
          {ui.k === "botin" && <LootPanel titulo={ui.titulo} nombre={ui.nombre} rareza={ui.rareza} texto={ui.texto} onOk={() => answer("ok", true)} />}
          {ui.k === "nivel" && <LevelUpPanel level={ui.level} maxHp={ui.maxHp} onOk={() => answer("ok", true)} />}
          {ui.k === "versus" && (
            <VersusIntro key={ui.id + ui.nivel} id={ui.id} nombre={ui.nombre} nivel={ui.nivel} frase={ui.frase} color={ui.color} jefe={ui.jefe} portrait={(id) => spritesFor(id)} onDone={() => answer("ok", true)} />
          )}
          {ui.k === "libro" && <ShardBook temas={index?.temas ?? {}} rows={bookRows} onClose={() => answer("ok", true)} />}
        </section>

        {menu && (
          <PauseMenu
            sonido={settings.sonido}
            calma={settings.calma}
            summary={pauseSummary()}
            sprites={(id) => spritesFor(id)}
            onResume={() => openMenu(false)}
            onMap={() => { openMenu(false); openMap(true); }}
            onSound={toggleSound}
            mezcla={settings.mezcla}
            onMix={setMix}
            onCalm={toggleCalm}
            onUnstuck={unstuck}
            onReset={resetWorld}
            onAdmin={admin ? adminAction : undefined}
            infernal={Boolean(worldRef.current?.infernal)}
          />
        )}
        {mapOpen && worldRef.current && miniRef.current && <LiveMap world={worldRef.current} mini={miniRef.current} onClose={() => openMap(false)} />}
      </div>
    </main>
  );
}
