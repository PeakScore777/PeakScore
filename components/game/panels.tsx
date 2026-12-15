"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { Coins, Crown, Feather, FlaskConical, Heart, Map as MapIcon, Skull, Sparkles, Star, Zap } from "lucide-react";
import styles from "@/components/game/juego.module.css";
import { drawActor, type ActorSprites } from "@/lib/game/sprites";
import { AMULETS, DESTELLO_STREAK } from "@/lib/game/logic.mjs";
import type { AnswerResult, FlashCard, HudState, QuestionCard, Toast, WorldStats } from "@/components/game/types";

/** Atajos de teclado mientras el panel está en pantalla. */
export function useKeys(handler: (key: string, event: KeyboardEvent) => void) {
  const ref = useRef(handler);
  useEffect(() => { ref.current = handler; });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      ref.current(event.key, event);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Texto con **resaltados**: muestra solo los primeros `shown` caracteres visibles. */
function Rich({ text, shown }: { text: string; shown: number }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  let left = shown;
  const out: ReactNode[] = [];
  parts.forEach((part, i) => {
    const bold = part.startsWith("**");
    const clean = bold ? part.slice(2, -2) : part;
    const visible = clean.slice(0, Math.max(0, left));
    const hidden = clean.slice(Math.max(0, left));
    left -= clean.length;
    const body = <>{visible}<span className={styles.ghost}>{hidden}</span></>;
    out.push(bold ? <b key={i} className={styles.richBold}>{body}</b> : <Fragment key={i}>{body}</Fragment>);
  });
  return <>{out}</>;
}

const plainLength = (text: string) => text.replace(/\*\*/g, "").length;

// ---------------------------------------------------------------- Retrato

/** Busto del personaje (cabeza y hombros del sprite, grande y nítido). */
export function Portrait({ load, label, flip = false }: { load: () => Promise<ActorSprites | null>; label: string; flip?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const loader = useRef(load);
  useEffect(() => {
    let alive = true;
    loader.current().then((sprites) => {
      const canvas = ref.current;
      const ctx = canvas?.getContext("2d");
      if (!alive || !sprites || !canvas || !ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;
      // Cuadro de 64 px a escala 5: se ve la cabeza y los hombros.
      drawActor(ctx, sprites, "idle", 0, 2, -80, -34, 5);
    }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  return <canvas ref={ref} width={160} height={160} className={styles.portraitCanvas} data-flip={flip} role="img" aria-label={label} />;
}

// ---------------------------------------------------------------- Diálogo

export type Speaker = { id: string; nombre: string; titulo: string; color: string };
export type Choice = { id: string; label: string; tone?: "quest" | "shop" | "exit" | "topic" | "special" };

export function DialoguePanel({ text, speaker, portrait, choices, onNext, onChoose }: {
  text: string;
  speaker: Speaker;
  portrait: (id: string) => Promise<ActorSprites | null>;
  choices?: Choice[];
  onNext: () => void;
  onChoose: (id: string) => void;
}) {
  // Cada línea monta un panel nuevo (key en el padre), así el texto arranca de cero.
  const full = plainLength(text);
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? full : 0));
  const [focus, setFocus] = useState(0);
  const typing = shown < full;

  useEffect(() => {
    const id = window.setInterval(() => setShown((n) => (n >= full ? n : Math.min(full, n + 2))), 22);
    return () => window.clearInterval(id);
  }, [full]);

  const advance = () => {
    if (typing) { setShown(full); return; }
    if (!choices?.length) onNext();
  };
  useKeys((key, event) => {
    if (choices?.length && !typing) {
      const n = Number(key);
      if (n >= 1 && n <= choices.length) { onChoose(choices[n - 1].id); return; }
      if (key === "ArrowDown" || key === "s") { event.preventDefault(); setFocus((f) => (f + 1) % choices.length); return; }
      if (key === "ArrowUp" || key === "w") { event.preventDefault(); setFocus((f) => (f - 1 + choices.length) % choices.length); return; }
      if (key === "Enter" || key === " " || key === "e") { event.preventDefault(); onChoose(choices[Math.min(focus, choices.length - 1)].id); return; }
      if (key === "Escape") { const exit = choices.find((c) => c.tone === "exit"); if (exit) onChoose(exit.id); }
      return;
    }
    if (key === "Enter" || key === " " || key === "e") { event.preventDefault(); advance(); }
  });

  const hero = speaker.id === "heroe";
  return (
    <div className={styles.dlg} data-side={hero ? "right" : "left"} style={{ ["--accent" as string]: speaker.color }}>
      <div className={styles.dlgPortrait} aria-hidden="true">
        <Portrait key={speaker.id} load={() => portrait(speaker.id)} label={speaker.nombre} flip={hero} />
      </div>
      <button type="button" className={styles.dlgBox} onClick={advance} data-dialogue={speaker.id}>
        <span className={styles.dlgName}>
          <span>{speaker.nombre}</span>
          {speaker.titulo && <small>{speaker.titulo}</small>}
        </span>
        <span className={styles.dlgText}><Rich text={text} shown={shown} /></span>
        {!choices?.length && <span className={styles.dlgNext} aria-hidden="true">{typing ? "" : "▼"}</span>}
      </button>
      {choices && choices.length > 0 && !typing && (
        <ol className={styles.choices} role="menu">
          {choices.map((c, i) => (
            <li key={c.id}>
              <button
                type="button"
                role="menuitem"
                className={styles.choice}
                data-tone={c.tone ?? "topic"}
                data-focus={i === focus}
                onMouseEnter={() => setFocus(i)}
                onClick={() => onChoose(c.id)}
              >
                <kbd>{i + 1}</kbd>
                <span>{c.label}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Flashcards

export function FlashcardPanel({ titulo, modo, cards, temas, box, masteredBox, onDone }: {
  titulo: string; modo: "leccion" | "repaso"; cards: FlashCard[]; temas: Record<string, string>; box: (id: string) => number; masteredBox: number; onDone: (results: { id: string; sabia: boolean }[]) => void;
}) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const results = useRef<{ id: string; sabia: boolean }[]>([]);
  const finished = useRef(false);
  const card = cards[Math.min(index, cards.length - 1)];

  const next = (sabia: boolean) => {
    if (!flipped || finished.current) return;
    results.current.push({ id: card.id, sabia });
    if (index + 1 >= cards.length) {
      finished.current = true;
      onDone(results.current);
      return;
    }
    setIndex((i) => i + 1);
    setFlipped(false);
  };
  const flip = () => { if (!flipped) setFlipped(true); };

  useKeys((key, event) => {
    if (!flipped && (key === " " || key === "Enter")) { event.preventDefault(); flip(); return; }
    if (!flipped) return;
    if (modo === "leccion" && (key === "Enter" || key === " ")) { event.preventDefault(); next(true); }
    if (modo === "repaso" && key === "1") next(false);
    if (modo === "repaso" && key === "2") next(true);
  });

  const level = box(card.id);
  return (
    <div className={styles.flash}>
      <div className={styles.flashHead}>
        <span className={styles.chip}>{temas[card.tema] ?? card.tema}</span>
        <span className={styles.flashCount}>{titulo}: {index + 1} de {cards.length}</span>
        <span className={styles.gems} aria-label={`Nivel de la esquirla: ${level} de 5`}>
          {[1, 2, 3, 4, 5].map((n) => <span key={n} data-on={n <= level} data-gold={level >= masteredBox} />)}
        </span>
      </div>
      <button type="button" className={styles.card} data-flipped={flipped} onClick={flip} aria-label={flipped ? card.reverso : `${card.frente}. Voltear`}>
        <span className={styles.cardFace} data-side="front">
          <span className={styles.cardTerm}>{card.frente}</span>
          <span className={styles.cardHint}>{modo === "repaso" ? "¿Qué recuerdas de esto? Piénsalo y voltea." : "Voltea para leerla"}</span>
        </span>
        <span className={styles.cardFace} data-side="back">
          <span className={styles.cardSmall}>{card.frente}</span>
          <span className={styles.cardBack}>{card.reverso}</span>
        </span>
      </button>
      <div className={styles.flashActions}>
        {!flipped && <button type="button" className={styles.primary} onClick={flip}>Voltear</button>}
        {flipped && modo === "leccion" && <button type="button" className={styles.primary} onClick={() => next(true)}>{index + 1 < cards.length ? "Siguiente" : "Entendido"}</button>}
        {flipped && modo === "repaso" && (
          <>
            <button type="button" className={styles.secondary} onClick={() => next(false)}><kbd>1</kbd> No lo sabía</button>
            <button type="button" className={styles.primary} onClick={() => next(true)}><kbd>2</kbd> Lo sabía</button>
          </>
        )}
      </div>
      {modo === "repaso" && <p className={styles.note}>Cada tarjeta repasada da experiencia. Sé honesto: lo que no sabías volverá pronto.</p>}
    </div>
  );
}

// ---------------------------------------------------------------- Pregunta

export type QuestionView = {
  card: QuestionCard;
  opciones: string[];
  chosen: string | null;
  result: AnswerResult | null;
  netError: boolean;
  startedAt: number;
  critMs: number;
  calma: boolean;
  enemigo: string;
  combo: number;
  plumas: number;
  descartadas: string[];
  auto?: number;
  espera?: string;
};

const TIPO: Record<QuestionCard["tipo"], { label: string; tone: string; hint: string }> = {
  reconocer: { label: "Reconoce", tone: "jade", hint: "Elige la respuesta correcta." },
  definir: { label: "Define", tone: "sky", hint: "Te doy la definición: ¿qué concepto es?" },
  aplicar: { label: "Aplica", tone: "gold", hint: "Usa lo que sabes en un caso nuevo. Vale más." },
};

export function QuestionPanel({ view, paused, timerMs, temas, onPick, onRetry, onContinue, onHint }: {
  view: QuestionView; paused: boolean; timerMs: number; temas: Record<string, string>;
  onPick: (option: string) => void; onRetry: () => void; onContinue: () => void; onHint: () => void;
}) {
  const { card, opciones, chosen, result, netError, calma, critMs, espera, descartadas } = view;
  const canPick = espera === "pick";
  const canContinue = espera === "continue";
  const locked = !canPick;
  const tipo = TIPO[card.tipo];
  const canHint = canPick && view.plumas > 0 && descartadas.length === 0;

  const pick = (option: string) => { if (canPick && !descartadas.includes(option)) onPick(option); };
  const go = () => { if (canContinue) onContinue(); };

  useKeys((key, event) => {
    if (netError && espera === "retry" && (key === "Enter" || key === " ")) { event.preventDefault(); onRetry(); return; }
    if (result && (key === "Enter" || key === " ")) { event.preventDefault(); go(); return; }
    if ((key === "h" || key === "H") && canHint) { onHint(); return; }
    const n = Number(key);
    if (canPick && n >= 1 && n <= opciones.length) pick(opciones[n - 1]);
  });

  const verdict = !result ? null : result.correcta ? "¡Correcto!" : result.tiempoAgotado ? "Se acabó el tiempo" : "No era esa";
  return (
    <div className={styles.question} data-tipo={card.tipo}>
      <div className={styles.questionHead}>
        <span className={styles.tipo} data-tone={tipo.tone}>{tipo.label}</span>
        <span className={styles.chip}>{temas[card.tema] ?? card.tema}</span>
        {view.combo >= 2 && <span className={styles.combo}>Combo ×{view.combo}</span>}
        <span className={styles.vs}>{view.enemigo}</span>
      </div>
      {!calma && (
        <div className={styles.timer} data-paused={paused || locked} style={{ ["--t" as string]: `${timerMs}ms`, ["--c" as string]: `${critMs}ms` }} aria-hidden="true">
          <span className={styles.timerBar} />
          <span className={styles.timerCrit} />
        </div>
      )}
      {card.tipo === "definir" && <p className={styles.promptLead}>{tipo.hint}</p>}
      <p className={styles.prompt}>{card.pregunta}</p>
      <div className={styles.options}>
        {opciones.map((option, i) => {
          let state = "idle";
          if (result) {
            if (option === result.respuesta) state = "right";
            else if (option === chosen) state = "wrong";
            else state = "dim";
          } else if (option === chosen) state = "pending";
          else if (descartadas.includes(option)) state = "gone";
          return (
            <button key={option} type="button" className={styles.option} data-state={state} disabled={locked || state === "gone"} onClick={() => pick(option)}>
              <kbd>{i + 1}</kbd>
              <span>{option}</span>
            </button>
          );
        })}
      </div>
      {!result && !netError && view.plumas > 0 && (
        <div className={styles.qTools}>
          <button type="button" className={styles.hintBtn} onClick={onHint} disabled={!canHint}>
            <Feather size={14} aria-hidden="true" /> Pluma de búho ({view.plumas}) <kbd>H</kbd>
          </button>
          <span>Descarta dos opciones incorrectas.</span>
        </div>
      )}
      {netError && (
        <div className={styles.result} data-tone="error">
          <p>No hay conexión con el servidor. Tu respuesta sigue guardada aquí.</p>
          <button type="button" className={styles.primary} onClick={onRetry} disabled={espera !== "retry"}>Reintentar</button>
        </div>
      )}
      {result && (
        <div className={styles.result} data-tone={result.correcta ? "ok" : "bad"}>
          <div>
            <p className={styles.verdict}>
              {verdict}
              {result.monedas > 0 && <span className={styles.coinTag}><Coins size={13} aria-hidden="true" /> +{result.monedas}</span>}
            </p>
            {!result.correcta && <p className={styles.answer}>Era: <b>{result.respuesta}</b></p>}
            <p className={styles.explain}>{result.explicacion}</p>
            {!result.correcta && <p className={styles.again}>Esta idea volverá a buscarte pronto.</p>}
          </div>
          <button type="button" className={styles.continue} onClick={go} disabled={!canContinue} data-auto={Boolean(view.auto) && canContinue} style={view.auto ? { ["--auto" as string]: `${view.auto}ms` } : undefined}>
            {result.correcta ? "Siguiente" : "Entendido"}
          </button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Cofre

export type Loot = { id: string; nombre: string; texto: string; icon: "amuleto" | "pocion" | "pluma" | "oro" };

export function ChestPanel({ titulo, offer, onPick }: { titulo: string; offer: Loot[]; onPick: (id: string) => void }) {
  const picked = useRef(false);
  const choose = (id: string) => {
    if (picked.current) return;
    picked.current = true;
    onPick(id);
  };
  useKeys((key) => {
    const n = Number(key);
    if (n >= 1 && n <= offer.length) choose(offer[n - 1].id);
  });
  const Icon = { amuleto: Sparkles, pocion: FlaskConical, pluma: Feather, oro: Coins };
  return (
    <div className={styles.chest}>
      <h2 className={styles.panelTitle}>{titulo}</h2>
      <p className={styles.note}>Escoge una sola cosa. Los amuletos son para siempre.</p>
      <div className={styles.chestGrid}>
        {offer.map((item, i) => {
          const I = Icon[item.icon];
          return (
            <button key={item.id} type="button" className={styles.loot} data-icon={item.icon} onClick={() => choose(item.id)}>
              <kbd>{i + 1}</kbd>
              <I size={22} aria-hidden="true" />
              <span className={styles.lootName}>{item.nombre}</span>
              <span className={styles.lootText}>{item.texto}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Tienda

export function ShopPanel({ oro, items, onBuy, onClose }: {
  oro: number;
  items: { id: string; nombre: string; precio: number; texto: string; tienes: number; max: number }[];
  onBuy: (id: string) => void;
  onClose: () => void;
}) {
  useKeys((key) => {
    if (key === "Escape") onClose();
    const n = Number(key);
    if (n >= 1 && n <= items.length) onBuy(items[n - 1].id);
  });
  return (
    <div className={styles.shop}>
      <div className={styles.shopHead}>
        <h2 className={styles.panelTitle}>Tienda de Doña Rosa</h2>
        <span className={styles.gold}><Coins size={16} aria-hidden="true" /> {oro} oro</span>
      </div>
      <div className={styles.chestGrid}>
        {items.map((item, i) => {
          const full = item.tienes >= item.max;
          return (
            <button key={item.id} type="button" className={styles.loot} onClick={() => onBuy(item.id)} disabled={oro < item.precio || full}>
              <kbd>{i + 1}</kbd>
              {item.id === "pocion" ? <FlaskConical size={22} aria-hidden="true" /> : <Feather size={22} aria-hidden="true" />}
              <span className={styles.lootName}>{item.nombre}</span>
              <span className={styles.lootText}>{item.texto}</span>
              <span className={styles.price}>{full ? `Llevas el máximo (${item.max})` : `${item.precio} oro · tienes ${item.tienes}`}</span>
            </button>
          );
        })}
      </div>
      <div className={styles.flashActions}>
        <button type="button" className={styles.secondary} onClick={onClose}>Salir de la tienda <kbd>Esc</kbd></button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Botín y nivel

export function LootPanel({ titulo, nombre, rareza, texto, onOk }: { titulo: string; nombre: string; rareza: string; texto: string; onOk: () => void }) {
  useKeys((key) => { if (key === "Enter" || key === " " || key === "e") onOk(); });
  return (
    <div className={styles.lootReveal} data-rarity={rareza}>
      <div className={styles.lootRays} aria-hidden="true" />
      <Crown size={42} className={styles.lootIcon} aria-hidden="true" />
      <p className={styles.lootKicker}>{titulo}</p>
      <h2 className={styles.lootTitle}>{nombre}</h2>
      <p className={styles.note}>{texto}</p>
      <button type="button" className={styles.primary} onClick={onOk} autoFocus>Genial</button>
    </div>
  );
}

export function LevelUpPanel({ level, maxHp, onOk }: { level: number; maxHp: number; onOk: () => void }) {
  useKeys((key) => { if (key === "Enter" || key === " " || key === "e") onOk(); });
  return (
    <div className={styles.levelUp}>
      <Star size={40} className={styles.levelStar} aria-hidden="true" />
      <p className={styles.lootKicker}>Subiste de nivel</p>
      <h2 className={styles.levelNum}>Nivel {level}</h2>
      <p className={styles.note}>Vida máxima {maxHp} · golpes más fuertes · vida al tope.</p>
      <button type="button" className={styles.primary} onClick={onOk} autoFocus>Seguir</button>
    </div>
  );
}

// ---------------------------------------------------------------- HUD de combate

export function BattleHud({ hud, onPotion, canDrink }: { hud: HudState; onPotion: () => void; canDrink: boolean }) {
  return (
    <div className={styles.hud}>
      <div className={styles.hudSide}>
        <div className={styles.bar} data-tone="hero" role="meter" aria-valuemin={0} aria-valuemax={hud.max} aria-valuenow={hud.hp} aria-label="Tu vida">
          <Heart size={14} fill="currentColor" aria-hidden="true" />
          <span className={styles.barTrack}><span style={{ width: `${(hud.hp / hud.max) * 100}%` }} /></span>
          <span className={styles.barNum}>{hud.hp}</span>
        </div>
        <div className={styles.hudRow}>
          <button type="button" className={styles.potion} onClick={onPotion} disabled={!canDrink} title="Beber poción (+35) · Q">
            <FlaskConical size={14} aria-hidden="true" /> {hud.pociones}
          </button>
          <span className={styles.streak} aria-label={hud.destello ? "Destello cargado" : `Carga del Destello: ${hud.carga} de ${DESTELLO_STREAK}`} data-ready={hud.destello}>
            <Zap size={13} fill="currentColor" aria-hidden="true" />
            {hud.destello ? "Destello" : Array.from({ length: DESTELLO_STREAK }, (_, i) => <span key={i} data-on={i < hud.carga} />)}
          </span>
          {hud.amuletos.map((id) => (
            <span key={id} className={styles.amulet} title={`${AMULETS[id as keyof typeof AMULETS]?.nombre}: ${AMULETS[id as keyof typeof AMULETS]?.texto}`}>
              <Sparkles size={12} aria-hidden="true" />
            </span>
          ))}
        </div>
      </div>
      {hud.enemigo && (
        <div className={styles.hudSide} data-side="enemy">
          <div className={styles.bar} data-tone="enemy" style={{ ["--fog" as string]: hud.enemigo.niebla }} role="meter" aria-valuemin={0} aria-valuemax={hud.enemigo.max} aria-valuenow={hud.enemigo.hp} aria-label={`Vida de ${hud.enemigo.nombre}`}>
            <span className={styles.barNum}>{hud.enemigo.hp}</span>
            <span className={styles.barTrack}><span style={{ width: `${(hud.enemigo.hp / hud.enemigo.max) * 100}%` }} /></span>
            <Skull size={14} aria-hidden="true" />
          </div>
          <span className={styles.enemyName}><b>Nv {hud.enemigo.nivel}</b> {hud.enemigo.nombre}</span>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- HUD del mundo

export function WorldHud({ stats, quest, clock, night, zone, onPotion, onMap, minimapRef }: {
  stats: WorldStats;
  quest: { titulo: string; detalle: string } | null;
  clock: string;
  night: boolean;
  zone: string;
  onPotion: () => void;
  onMap: () => void;
  minimapRef: React.RefObject<HTMLCanvasElement | null>;
}) {
  return (
    <>
      <div className={styles.whud}>
        <div className={styles.whudTop}>
          <span className={styles.lvl} aria-label={`Nivel ${stats.level}`}>{stats.level}</span>
          <div className={styles.whudBars}>
            <div className={styles.wbar} data-tone="hp" role="meter" aria-valuemin={0} aria-valuemax={stats.max} aria-valuenow={stats.hp} aria-label="Vida">
              <span style={{ width: `${(stats.hp / stats.max) * 100}%` }} />
              <b>{stats.hp}/{stats.max}</b>
            </div>
            <div className={styles.wbar} data-tone="xp" role="meter" aria-valuemin={0} aria-valuemax={stats.xpNext} aria-valuenow={stats.xp} aria-label="Experiencia">
              <span style={{ width: `${(stats.xp / stats.xpNext) * 100}%` }} />
              <b>{stats.xp}/{stats.xpNext} XP</b>
            </div>
          </div>
        </div>
        <div className={styles.whudItems}>
          <button type="button" className={styles.witem} onClick={onPotion} disabled={stats.pocion === 0 || stats.hp >= stats.max} title="Beber poción (Q)">
            <FlaskConical size={14} aria-hidden="true" /> {stats.pocion} <kbd>Q</kbd>
          </button>
          <span className={styles.witem} title="Plumas de búho"><Feather size={14} aria-hidden="true" /> {stats.pluma}</span>
          <span className={styles.witem} data-tone="gold" title="Oro del juego"><Coins size={14} aria-hidden="true" /> {stats.oro}</span>
          {stats.monedas !== null && <span className={styles.witem} data-tone="coin" title="PeakCoins (tu saldo real)">PC {stats.monedas}</span>}
          {stats.amuletos.map((id) => (
            <span key={id} className={styles.witem} data-tone="jade" title={`${AMULETS[id as keyof typeof AMULETS]?.nombre}: ${AMULETS[id as keyof typeof AMULETS]?.texto}`}><Sparkles size={13} aria-hidden="true" /></span>
          ))}
        </div>
        {quest && (
          <div className={styles.quest}>
            <span className={styles.questKicker}>Misión</span>
            <span className={styles.questTitle}>{quest.titulo}</span>
            {quest.detalle && <span className={styles.questDetail}>{quest.detalle}</span>}
          </div>
        )}
      </div>
      <div className={styles.mini}>
        <canvas ref={minimapRef} width={180} height={132} className={styles.miniCanvas} aria-label="Minimapa" role="img" />
        <div className={styles.miniInfo}>
          <span>{zone || "Selva"}</span>
          <span data-night={night}>{night ? "☾" : "☀"} {clock}</span>
        </div>
        <button type="button" className={styles.miniBtn} onClick={onMap} title="Mapa (M)"><MapIcon size={14} aria-hidden="true" /> <kbd>M</kbd></button>
      </div>
    </>
  );
}

export function Toasts({ toasts }: { toasts: Toast[] }) {
  return (
    <div className={styles.toasts} aria-live="polite">
      {toasts.map((t) => (
        <span key={t.id} className={styles.toast} data-tone={t.tone}>{t.text}</span>
      ))}
    </div>
  );
}

export function ZoneBanner({ zone }: { zone: { nombre: string; nivel: string; key: number } | null }) {
  if (!zone) return null;
  return (
    <div key={zone.key} className={styles.zoneBanner} aria-live="polite">
      <span className={styles.zoneLine} aria-hidden="true" />
      <span className={styles.zoneName}>{zone.nombre}</span>
      {zone.nivel && <span className={styles.zoneLevel}>{zone.nivel}</span>}
    </div>
  );
}

// ---------------------------------------------------------------- Menú y mapa

export function PauseMenu({ sonido, calma, onResume, onSound, onCalm, onUnstuck, onReset }: {
  sonido: boolean; calma: boolean; onResume: () => void; onSound: () => void; onCalm: () => void; onUnstuck: () => void; onReset: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  useKeys((key) => { if (key === "Escape") onResume(); });
  return (
    <div className={styles.menu} role="dialog" aria-label="Pausa">
      <h2 className={styles.menuTitle}>Pausa</h2>
      <button type="button" className={styles.primary} onClick={onResume} autoFocus>Seguir jugando</button>
      <button type="button" className={styles.secondary} onClick={onSound} aria-pressed={sonido}>Sonido: {sonido ? "sí" : "no"}</button>
      <button type="button" className={styles.secondary} onClick={onCalm} aria-pressed={calma}>{calma ? "Modo calma: sin tiempo" : "Con tiempo y críticos"}</button>
      <button type="button" className={styles.secondary} onClick={onUnstuck}>Volver a la última fogata</button>
      {!confirm ? (
        <button type="button" className={styles.danger} onClick={() => setConfirm(true)}>Borrar partida del mundo</button>
      ) : (
        <button type="button" className={styles.danger} onClick={onReset}>Sí, borrar (tus esquirlas se quedan)</button>
      )}
      <dl className={styles.controls}>
        <div><dt>WASD / flechas</dt><dd>Moverse</dd></div>
        <div><dt>Shift</dt><dd>Correr</dd></div>
        <div><dt>E / Espacio</dt><dd>Hablar, entrar, abrir</dd></div>
        <div><dt>Q</dt><dd>Poción</dd></div>
        <div><dt>M</dt><dd>Mapa</dd></div>
        <div><dt>1–4 · H</dt><dd>Responder · Pluma</dd></div>
      </dl>
    </div>
  );
}

export function MapOverlay({ canvasRef, onClose, legend }: { canvasRef: React.RefObject<HTMLCanvasElement | null>; onClose: () => void; legend: { color: string; label: string }[] }) {
  useKeys((key) => { if (key === "Escape" || key === "m" || key === "M") onClose(); });
  return (
    <div className={styles.mapOverlay} role="dialog" aria-label="Mapa de la selva">
      <div className={styles.mapHead}>
        <h2 className={styles.menuTitle}>Mapa de El Dorado</h2>
        <button type="button" className={styles.secondary} onClick={onClose}>Cerrar <kbd>M</kbd></button>
      </div>
      <canvas ref={canvasRef} width={900} height={684} className={styles.mapCanvas} />
      <ul className={styles.legend}>
        {legend.map((l) => <li key={l.label}><span style={{ background: l.color }} />{l.label}</li>)}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- Táctil

export function TouchControls({ onStick, onAction, onPotion, onMenu }: { onStick: (x: number, y: number, active: boolean) => void; onAction: () => void; onPotion: () => void; onMenu: () => void }) {
  const base = useRef<{ x: number; y: number; id: number } | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number } | null>(null);
  const R = 46;
  return (
    <div className={styles.touch}>
      <div
        className={styles.stickZone}
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          base.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
          setKnob({ x: 0, y: 0 });
        }}
        onPointerMove={(e) => {
          const b = base.current;
          if (!b || b.id !== e.pointerId) return;
          let dx = e.clientX - b.x;
          let dy = e.clientY - b.y;
          const d = Math.hypot(dx, dy);
          if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; }
          setKnob({ x: dx, y: dy });
          onStick(dx / R, dy / R, true);
        }}
        onPointerUp={() => { base.current = null; setKnob(null); onStick(0, 0, false); }}
        onPointerCancel={() => { base.current = null; setKnob(null); onStick(0, 0, false); }}
      >
        <span className={styles.stick} data-on={Boolean(knob)}>
          <span className={styles.knob} style={knob ? { transform: `translate(${knob.x}px, ${knob.y}px)` } : undefined} />
        </span>
      </div>
      <div className={styles.touchBtns}>
        <button type="button" className={styles.touchBtn} onClick={onMenu} aria-label="Menú">☰</button>
        <button type="button" className={styles.touchBtn} onClick={onPotion} aria-label="Poción"><FlaskConical size={18} aria-hidden="true" /></button>
        <button type="button" className={styles.touchAct} onClick={onAction} aria-label="Acción">E</button>
      </div>
    </div>
  );
}

export function ShardBook({ temas, rows, onClose }: { temas: Record<string, string>; rows: { tema: string; vistas: number; doradas: number; total: number }[]; onClose: () => void }) {
  useKeys((key) => { if (key === "Escape" || key === "Enter") onClose(); });
  return (
    <div className={styles.book}>
      <h2 className={styles.panelTitle}>Libro de esquirlas del Sabio</h2>
      <p className={styles.note}>Así va tu memoria por tema. Una esquirla dorada es una idea que acertaste en días distintos.</p>
      <ul className={styles.bookRows}>
        {rows.map((r) => (
          <li key={r.tema}>
            <span>{temas[r.tema] ?? r.tema}</span>
            <span className={styles.bookBar}><span data-k="seen" style={{ width: `${(r.vistas / r.total) * 100}%` }} /><span data-k="gold" style={{ width: `${(r.doradas / r.total) * 100}%` }} /></span>
            <b>{r.doradas}/{r.total}</b>
          </li>
        ))}
      </ul>
      <div className={styles.flashActions}>
        <button type="button" className={styles.primary} onClick={onClose}>Cerrar</button>
      </div>
    </div>
  );
}
