"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { LevelEmblem, PixelIcon, type IconName } from "@/components/game/icons";
import { MenuScene } from "@/components/game/MenuScene";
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

/** Retrato pixel-art: LPC para NPC clásicos y sprites originales para habitantes nuevos. */
export function Portrait({ load, label, flip = false, imageSrc }: {
  load: () => Promise<ActorSprites | null>; label: string; flip?: boolean; imageSrc?: string | null;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const loader = useRef(load);
  useEffect(() => {
    let alive = true;
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const fallback = () => {
      if (!alive) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#151b2a"; ctx.fillRect(0, 0, 160, 160);
      ctx.strokeStyle = "#d4b15c"; ctx.lineWidth = 4; ctx.strokeRect(7, 7, 146, 146);
      ctx.fillStyle = "#f2dfb0"; ctx.font = "bold 76px monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText((label.trim()[0] ?? "?").toLocaleUpperCase("es-CO"), 80, 82);
    };
    if (imageSrc) {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        if (!alive) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = false;
        // Cada hoja de vecinos tiene cuatro cuadros de 48x64 en horizontal.
        ctx.drawImage(img, 0, 0, 48, 64, 20, 0, 120, 160);
      };
      img.onerror = fallback;
      img.src = imageSrc;
      return () => { alive = false; img.onload = null; img.onerror = null; };
    }
    loader.current().then((sprites) => {
      if (!alive) return;
      if (!sprites) { fallback(); return; }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;
      drawActor(ctx, sprites, "idle", 0, 2, -48, -14, 4);
    }).catch(fallback);
    return () => { alive = false; };
  }, [imageSrc, label]);
  return <canvas ref={ref} width={160} height={160} className={styles.portraitCanvas} data-flip={flip} role="img" aria-label={label} />;
}

// ---------------------------------------------------------------- Diálogo

export type Speaker = { id: string; nombre: string; titulo: string; color: string };
export type Choice = { id: string; label: string; tone?: "quest" | "shop" | "exit" | "topic" | "special" };

export function DialoguePanel({ text, speaker, portrait, portraitImage, choices, onNext, onChoose }: {
  text: string;
  speaker: Speaker;
  portrait: (id: string) => Promise<ActorSprites | null>;
  portraitImage?: (id: string) => string | null;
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
        <Portrait key={speaker.id} load={() => portrait(speaker.id)} imageSrc={portraitImage?.(speaker.id)} label={speaker.nombre} flip={hero} />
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
    if (!flipped && (key === " " || key === "Enter" || key === "e")) { event.preventDefault(); flip(); return; }
    if (!flipped) return;
    if (modo === "leccion" && (key === "Enter" || key === " " || key === "e")) { event.preventDefault(); next(true); }
    if (modo === "repaso" && key === "1") next(false);
    if (modo === "repaso" && key === "2") next(true);
  });

  void box;
  void masteredBox;
  return (
    <div className={styles.flash}>
      <div className={styles.flashHead}>
        <span className={styles.flashTitle}><PixelIcon name={modo === "leccion" ? "book" : "quill"} size={20} /> {titulo}</span>
        <span className={styles.flashDots} aria-label={`Tarjeta ${index + 1} de ${cards.length}`}>
          {cards.map((c, i) => <span key={c.id} data-state={i < index ? "done" : i === index ? "now" : "todo"} />)}
        </span>
      </div>
      <button type="button" className={styles.card} data-flipped={flipped} onClick={flip} aria-label={flipped ? card.reverso : `${card.frente}. Voltear`}>
        <span className={styles.cardFace} data-side="front">
          <span className={styles.cardCorner} data-c="tl" /><span className={styles.cardCorner} data-c="tr" />
          <span className={styles.cardCorner} data-c="bl" /><span className={styles.cardCorner} data-c="br" />
          <span className={styles.cardTemaBand}><PixelIcon name="book" size={14} /> {temas[card.tema] ?? card.tema}</span>
          <span className={styles.cardTermBand}>
            <span className={styles.cardTerm}>{card.frente}</span>
            <span className={styles.cardHint}>{modo === "repaso" ? "¿Qué recuerdas de esto? Piénsalo y voltea." : "Toca para voltear"}</span>
          </span>
        </span>
        <span className={styles.cardFace} data-side="back">
          <span className={styles.cardCorner} data-c="tl" /><span className={styles.cardCorner} data-c="tr" />
          <span className={styles.cardCorner} data-c="bl" /><span className={styles.cardCorner} data-c="br" />
          <span className={styles.cardSmall}><PixelIcon name="quill" size={14} /> {card.frente}</span>
          <span className={styles.cardBack}>{card.reverso}</span>
        </span>
      </button>
      <div className={styles.flashActions}>
        {!flipped && <button type="button" className={styles.pbtn} data-color="gold" onClick={flip}>Voltear <kbd>E</kbd></button>}
        {flipped && modo === "leccion" && <button type="button" className={styles.pbtn} data-color="green" onClick={() => next(true)}>{index + 1 < cards.length ? "Siguiente" : "¡Entendido!"} <kbd>E</kbd></button>}
        {flipped && modo === "repaso" && (
          <>
            <button type="button" className={styles.pbtn} data-color="red" onClick={() => next(false)}><kbd>1</kbd> No lo sabía</button>
            <button type="button" className={styles.pbtn} data-color="green" onClick={() => next(true)}><kbd>2</kbd> Lo sabía</button>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Pregunta

export type QuestionView = {
  /** Quién pregunta (el enemigo, o Chía). */
  quien: string;
  card: QuestionCard;
  opciones: string[];
  chosen: string | null;
  result: AnswerResult | null;
  netError: boolean;
  startedAt: number;
  /** Tiempo disponible; los pasajes reciben margen extra para leer. */
  timerMs?: number;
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

const TAUNT_HIT = ["¡Aaargh! Eso me dolió…", "¿Cómo… lo recordaste?", "La niebla tiembla…", "¡Grrr! Suerte de principiante."];
const TAUNT_MISS = ["¡Ja! Lo estás olvidando…", "La niebla se alimenta de tus dudas.", "Ni tú te acuerdas de eso.", "¡Otra idea para mi colección!"];

export function QuestionPanel({ view, paused, timerMs, temas, speaker, portrait, onPick, onRetry, onContinue, onHint }: {
  view: QuestionView; paused: boolean; timerMs: number; temas: Record<string, string>; speaker: Speaker; portrait: (id: string) => Promise<ActorSprites | null>;
  onPick: (option: string) => void; onRetry: () => void; onContinue: () => void; onHint: () => void;
}) {
  const { card, opciones, chosen, result, netError, calma, critMs, espera, descartadas } = view;
  const canPick = espera === "pick";
  const canContinue = espera === "continue";
  const locked = !canPick;
  const tipo = TIPO[card.tipo];
  void temas;
  const canHint = canPick && view.plumas > 0 && descartadas.length === 0;
  const [taunt] = useState(() => Math.floor(Math.random() * 4));

  const pick = (option: string) => { if (canPick && !descartadas.includes(option)) onPick(option); };
  const go = () => { if (canContinue) onContinue(); };

  useKeys((key, event) => {
    if (netError && espera === "retry" && (key === "Enter" || key === " ")) { event.preventDefault(); onRetry(); return; }
    if (result && (key === "Enter" || key === " " || key === "e")) { event.preventDefault(); go(); return; }
    if ((key === "h" || key === "H") && canHint) { onHint(); return; }
    const n = Number(key);
    if (canPick && n >= 1 && n <= opciones.length) pick(opciones[n - 1]);
  });

  const said = !result ? card.pregunta : result.correcta ? TAUNT_HIT[taunt] : result.tiempoAgotado ? "¡Se te acabó el tiempo! La niebla gana tiempo también." : TAUNT_MISS[taunt];
  return (
    <div className={styles.dlg} data-side="left" data-question style={{ ["--accent" as string]: speaker.color }}>
      <div className={styles.dlgPortrait} aria-hidden="true">
        <Portrait key={speaker.id} load={() => portrait(speaker.id)} label={speaker.nombre} />
      </div>
      <div className={styles.dlgBox} data-tipo={card.tipo}>
        <span className={styles.dlgName}><span>{speaker.nombre}</span><small>{view.enemigo}</small></span>
        <div className={styles.questionHead}>
          {view.combo >= 2 && <span className={styles.combo}><PixelIcon name="bolt" size={12} /> Combo ×{view.combo}</span>}
          {!calma && (
            <span className={styles.fuse} data-paused={paused || locked} style={{ ["--t" as string]: `${timerMs}ms`, ["--c" as string]: `${critMs}ms` }} aria-hidden="true">
              <span className={styles.timerBar} />
              <span className={styles.timerCrit} />
            </span>
          )}
        </div>
        {card.pasaje && (
          <section className={styles.passageBlock} aria-label="Texto base de la pregunta">
            {card.pasajeTitulo && <h3 className={styles.passageTitle}>{card.pasajeTitulo}</h3>}
            <p className={styles.passage}>{card.pasaje}</p>
          </section>
        )}
        {card.tipo === "definir" && !result && <p className={styles.promptLead}>{tipo.hint}</p>}
        <p className={styles.prompt} data-said={Boolean(result)}>{result ? `«${said}»` : said}</p>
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
              <PixelIcon name="feather" size={14} /> Pluma de búho ×{view.plumas} <kbd>H</kbd>
            </button>
            <span>Descarta dos opciones incorrectas.</span>
          </div>
        )}
        {netError && (
          <div className={styles.result} data-tone="error">
            <p>No hay conexión con el servidor. Tu respuesta sigue guardada aquí.</p>
            <button type="button" className={styles.pbtn} data-color="gold" onClick={onRetry} disabled={espera !== "retry"}>Reintentar</button>
          </div>
        )}
        {result && espera === "continue" && (
          <div className={styles.result} data-tone={result.correcta ? "ok" : "bad"}>
            <div>
              <p className={styles.verdict}>
                {result.correcta ? "¡Correcto!" : result.tiempoAgotado ? "Se acabó el tiempo" : "No era esa"}
                {result.monedas > 0 && <span className={styles.coinTag}><PixelIcon name="peakcoin" size={13} /> +{result.monedas}</span>}
              </p>
              {!result.correcta && <p className={styles.answer}>Era: <b>{result.respuesta}</b></p>}
              <p className={styles.explain}>{result.explicacion}</p>
              {!result.correcta && result.porque && <p className={styles.explain}><b>Por qué esa opción falla:</b> {result.porque}</p>}
              {!result.correcta && <p className={styles.again}>Esta idea volverá a buscarte pronto.</p>}
            </div>
            <button type="button" className={`${styles.pbtn} ${styles.continue}`} data-color={result.correcta ? "green" : "blue"} onClick={go} disabled={!canContinue} data-auto={Boolean(view.auto) && canContinue} style={view.auto ? { ["--auto" as string]: `${view.auto}ms` } : undefined}>
              {result.correcta ? "Siguiente" : "Entendido"} <kbd>E</kbd>
            </button>
          </div>
        )}
      </div>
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
  const Icon: Record<Loot["icon"], IconName> = { amuleto: "amulet", pocion: "potion", pluma: "feather", oro: "goldbar" };
  return (
    <div className={styles.chest}>
      <h2 className={styles.panelTitle}>{titulo}</h2>
      <p className={styles.note}>Escoge una sola cosa. Los amuletos son para siempre.</p>
      <div className={styles.chestGrid}>
        {offer.map((item, i) => {
          const icon = Icon[item.icon];
          return (
            <button key={item.id} type="button" className={styles.loot} data-icon={item.icon} onClick={() => choose(item.id)}>
              <kbd>{i + 1}</kbd>
              <PixelIcon name={icon} size={30} />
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
        <span className={styles.gold}><PixelIcon name="goldbar" size={16} /> {oro} oro</span>
      </div>
      <div className={styles.chestGrid}>
        {items.map((item, i) => {
          const full = item.tienes >= item.max;
          return (
            <button key={item.id} type="button" className={styles.loot} onClick={() => onBuy(item.id)} disabled={oro < item.precio || full}>
              <kbd>{i + 1}</kbd>
              <PixelIcon name={item.id === "pocion" ? "potion" : "feather"} size={30} />
              <span className={styles.lootName}>{item.nombre}</span>
              <span className={styles.lootText}>{item.texto}</span>
              <span className={styles.price}>{full ? `Llevas el máximo (${item.max})` : `${item.precio} oro · tienes ${item.tienes}`}</span>
            </button>
          );
        })}
      </div>
      <div className={styles.flashActions}>
        <button type="button" className={styles.pbtn} data-color="gray" onClick={onClose}>Salir de la tienda <kbd>Esc</kbd></button>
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
      <span className={styles.lootIcon}><PixelIcon name="crown" size={56} /></span>
      <p className={styles.lootKicker}>{titulo}</p>
      <h2 className={styles.lootTitle}>{nombre}</h2>
      <p className={styles.note}>{texto}</p>
      <button type="button" className={styles.pbtn} data-color="gold" onClick={onOk} autoFocus>Genial</button>
    </div>
  );
}

export function LevelUpPanel({ level, maxHp, onOk }: { level: number; maxHp: number; onOk: () => void }) {
  useKeys((key) => { if (key === "Enter" || key === " " || key === "e") onOk(); });
  return (
    <div className={styles.levelUp}>
      <span className={styles.levelStar}><PixelIcon name="star" size={60} /></span>
      <p className={styles.lootKicker}>Subiste de nivel</p>
      <h2 className={styles.levelNum}>Nivel {level}</h2>
      <p className={styles.note}>Vida máxima {maxHp} · golpes más fuertes · vida al tope.</p>
      <button type="button" className={styles.pbtn} data-color="green" onClick={onOk} autoFocus>Seguir</button>
    </div>
  );
}

// ---------------------------------------------------------------- HUD de combate

export function BattleHud({ hud, onPotion, canDrink, portrait, level }: { hud: HudState; onPotion: () => void; canDrink: boolean; portrait: (id: string) => Promise<ActorSprites | null>; level: number }) {
  return (
    <div className={styles.hud}>
      <div className={styles.hudSide}>
        <div className={styles.hpCard} data-battle>
          <span className={styles.hudPortrait}><Portrait load={() => portrait("heroe")} label="Tú" flip /><span className={styles.hudLv}>{level}</span></span>
          <div className={styles.whudBars}>
          <span className={styles.hudName}>Tú</span>
          <div className={styles.pbar} data-tone="hp" role="meter" aria-valuemin={0} aria-valuemax={hud.max} aria-valuenow={hud.hp} aria-label="Tu vida">
            <PixelIcon name="heart" size={20} className={styles.pbarCap} />
            <span className={styles.pbarTrack}><span style={{ width: `${(hud.hp / hud.max) * 100}%` }} /></span>
            <b>{hud.hp}</b>
          </div>
          </div>
        </div>
        <div className={styles.hudRow}>
          <button type="button" className={styles.slot} onClick={onPotion} disabled={!canDrink} title="Beber poción (+35) · Q">
            <PixelIcon name="potion" size={22} /><b>{hud.pociones}</b><kbd>Q</kbd>
          </button>
          <span className={styles.slot} data-ready={hud.destello} aria-label={hud.destello ? "Destello cargado" : `Carga del Destello: ${hud.carga} de ${DESTELLO_STREAK}`}>
            <PixelIcon name="bolt" size={20} />
            {hud.destello ? <b>¡Destello!</b> : <span className={styles.pips}>{Array.from({ length: DESTELLO_STREAK }, (_, i) => <span key={i} data-on={i < hud.carga} />)}</span>}
          </span>
          {hud.amuletos.map((id) => (
            <span key={id} className={styles.slot} title={`${AMULETS[id as keyof typeof AMULETS]?.nombre}: ${AMULETS[id as keyof typeof AMULETS]?.texto}`}><PixelIcon name="amulet" size={20} /></span>
          ))}
        </div>
      </div>
      {hud.enemigo && (
        <div className={styles.hudSide} data-side="enemy">
          <div className={styles.enemyCard} style={{ ["--fog" as string]: hud.enemigo.niebla }}>
            <span className={styles.hudPortrait} data-enemy><Portrait key={hud.enemigo.id} load={() => portrait(hud.enemigo!.id)} label={hud.enemigo.nombre} /><span className={styles.hudLv}>{hud.enemigo.nivel}</span></span>
            <div className={styles.whudBars}>
            <span className={styles.enemyTitle}>{hud.enemigo.nombre}</span>
            <div className={styles.pbar} data-tone="enemy" role="meter" aria-valuemin={0} aria-valuemax={hud.enemigo.max} aria-valuenow={hud.enemigo.hp} aria-label={`Vida de ${hud.enemigo.nombre}`}>
              <PixelIcon name="skull" size={20} className={styles.pbarCap} />
              <span className={styles.pbarTrack}><span style={{ width: `${(hud.enemigo.hp / hud.enemigo.max) * 100}%` }} /></span>
              <b>{hud.enemigo.hp}</b>
            </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- HUD del mundo

export function WorldHud({ stats, quest, clock, night, zone, onPotion, onMap, onPause, minimapRef, portrait }: {
  portrait: (id: string) => Promise<ActorSprites | null>;
  stats: WorldStats;
  quest: { titulo: string; detalle: string } | null;
  clock: string;
  night: boolean;
  zone: string;
  onPotion: () => void;
  onMap: () => void;
  onPause: () => void;
  minimapRef: React.RefObject<HTMLCanvasElement | null>;
}) {
  return (
    <>
      <div className={styles.whud}>
        <div className={styles.hpCard}>
          <span className={styles.hudPortrait}><Portrait load={() => portrait("heroe")} label="Tú" flip /><span className={styles.hudLv}>{stats.level}</span></span>
          <div className={styles.whudBars}>
            <div className={styles.pbar} data-tone="hp" role="meter" aria-valuemin={0} aria-valuemax={stats.max} aria-valuenow={stats.hp} aria-label="Vida">
              <PixelIcon name="heart" size={18} className={styles.pbarCap} />
              <span className={styles.pbarTrack}><span style={{ width: `${(stats.hp / stats.max) * 100}%` }} /></span>
              <b>{stats.hp}/{stats.max}</b>
            </div>
            <div className={styles.pbar} data-tone="xp" role="meter" aria-valuemin={0} aria-valuemax={stats.xpNext} aria-valuenow={stats.xp} aria-label="Experiencia">
              <PixelIcon name="star" size={18} className={styles.pbarCap} />
              <span className={styles.pbarTrack}><span style={{ width: `${(stats.xp / stats.xpNext) * 100}%` }} /></span>
              <b>{stats.xp}/{stats.xpNext}</b>
            </div>
          </div>
        </div>
        <div className={styles.whudItems}>
          <button type="button" className={styles.slot} onClick={onPotion} disabled={stats.pocion === 0 || stats.hp >= stats.max} title="Beber poción (Q)">
            <PixelIcon name="potion" size={22} /><b>{stats.pocion}</b><kbd>Q</kbd>
          </button>
          <span className={styles.slot} title="Plumas de búho"><PixelIcon name="feather" size={20} /><b>{stats.pluma}</b></span>
          <span className={styles.slot} title="Oro del juego (para la tienda)"><PixelIcon name="goldbar" size={16} /><b>{stats.oro}</b></span>
          {stats.monedas !== null && <span className={styles.slot} data-tone="coin" title="PeakCoins (tu saldo real)"><PixelIcon name="peakcoin" size={20} /><b>{stats.monedas}</b></span>}
          {stats.amuletos.map((id) => (
            <span key={id} className={styles.slot} title={`${AMULETS[id as keyof typeof AMULETS]?.nombre}: ${AMULETS[id as keyof typeof AMULETS]?.texto}`}><PixelIcon name="amulet" size={20} /></span>
          ))}
        </div>
        {quest && (
          <div className={styles.quest}>
            <span className={styles.questKicker}><PixelIcon name="star" size={12} /> Misión</span>
            <span className={styles.questTitle}>{quest.titulo}</span>
            {quest.detalle && <span className={styles.questDetail}>{quest.detalle}</span>}
          </div>
        )}
      </div>
      <div className={styles.mini}>
        <div className={styles.miniTop}>
          <span className={styles.miniZone}>{zone || "Selva"}</span>
          <span className={styles.miniClock} data-night={night}>{night ? "☾" : "☀"} {clock}</span>
        </div>
        <canvas ref={minimapRef} width={180} height={132} className={styles.miniCanvas} aria-label="Minimapa" role="img" />
        <div className={styles.miniBtns}>
          <button type="button" className={styles.pbtn} data-color="blue" data-size="s" onClick={onMap} title="Mapa (M)"><PixelIcon name="map" size={14} /> Mapa</button>
          <button type="button" className={styles.pbtn} data-color="gray" data-size="s" onClick={onPause} title="Pausa (Esc)"><PixelIcon name="pause" size={12} /> Pausa</button>
        </div>
      </div>
    </>
  );
}

const TOAST_ICON: Partial<Record<Toast["tone"], IconName>> = { xp: "star", oro: "goldbar", coin: "peakcoin", quest: "crown", level: "star", warn: "skull" };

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

export type AcademicProfile = {
  estados: { nombre: string; n: number }[];
  pruebas: { id: string; nombre: string; conceptos: number; vistos: number; dominados: number; temas: string; competencias: { id: string; nombre: string; total: number; acierto: number | null }[] }[];
  fortalezas: string[];
  debilidades: string[];
  retenidos: number;
  aplicados: number;
  refuerzo: number;
};
export type PauseSummary = { level: number; aciertos: number; fallos: number; victorias: number; doradas: number; total: number; monedas: number; oro: number; perfil: AcademicProfile | null; equipo: string[]; materiales: { nombre: string; n: number }[]; especies: number };

function Plank({ children, onClick, tone, autoFocus }: { children: React.ReactNode; onClick: () => void; tone?: "red" | "green"; autoFocus?: boolean }) {
  return <button type="button" className={styles.plank} data-tone={tone} onClick={onClick} autoFocus={autoFocus}>{children}</button>;
}

export function PauseMenu({ sonido, calma, summary, sprites, onResume, onMap, onSound, onCalm, onUnstuck, onReset, onAdmin, infernal, mezcla, onMix }: {
  sonido: boolean; calma: boolean; summary: PauseSummary; sprites: (id: string) => Promise<ActorSprites | null>;
  onResume: () => void; onMap: () => void; onSound: () => void; onCalm: () => void; onUnstuck: () => void; onReset: () => void;
  /** Solo llega si el servidor confirmó que es administrador. */
  onAdmin?: (accion: "nivel" | "oro" | "objetos" | "jefes" | "portal") => void;
  infernal?: boolean;
  mezcla: { musica: number; efectos: number; ambiente: number; voces: number; interfaz: number };
  onMix: (canal: "musica" | "efectos" | "ambiente" | "voces" | "interfaz", value: number) => void;
}) {
  const [view, setView] = useState<"main" | "opciones" | "aventura" | "borrar" | "admin" | "perfil">("main");
  useKeys((key) => { if (key === "Escape") { if (view === "main") onResume(); else setView("main"); } });
  const precision = summary.aciertos + summary.fallos ? Math.round((summary.aciertos / (summary.aciertos + summary.fallos)) * 100) : 0;
  return (
    <div className={styles.menuWrap} role="dialog" aria-label="Pausa">
      <MenuScene sprites={sprites} />
      <div className={styles.menuCol}>
        <div className={styles.menuSign}>{view === "main" ? "Pausa" : view === "opciones" ? "Opciones" : view === "aventura" ? "Tu aventura" : view === "admin" ? "Admin" : view === "perfil" ? "Tu saber" : "¿Borrar?"}</div>
        {view === "main" && (
          <>
            <Plank onClick={onResume} autoFocus tone="green">Continuar</Plank>
            <Plank onClick={onMap}>Mapa</Plank>
            <Plank onClick={() => setView("aventura")}>Mi aventura</Plank>
            <Plank onClick={() => setView("opciones")}>Opciones</Plank>
            <Plank onClick={onUnstuck}>Ir a la fogata</Plank>
            {onAdmin && <Plank onClick={() => setView("admin")}>Modo admin</Plank>}
            <Plank onClick={() => setView("borrar")} tone="red">Borrar partida</Plank>
          </>
        )}
        {view === "admin" && onAdmin && (
          <>
            <Plank onClick={() => onAdmin("nivel")} tone="green">Nivel máximo</Plank>
            <Plank onClick={() => onAdmin("oro")}>Oro infinito</Plank>
            <Plank onClick={() => onAdmin("objetos")}>Pociones, plumas y amuletos</Plank>
            <Plank onClick={() => onAdmin("jefes")}>Abrir todas las puertas</Plank>
            <Plank onClick={() => onAdmin("portal")}>{infernal ? "Volver a El Dorado" : "Ir al Inframundo"}</Plank>
            <Plank onClick={() => setView("main")}>Atrás</Plank>
          </>
        )}
        {view === "opciones" && (
          <>
            <Plank onClick={onSound}>Sonido: {sonido ? "Sí" : "No"}</Plank>
            <Plank onClick={onCalm}>{calma ? "Modo calma" : "Con tiempo"}</Plank>
            <div className={`${styles.board} ${styles.mixer}`}>
              {([["musica", "Música"], ["efectos", "Efectos"], ["ambiente", "Ambiente"], ["voces", "Voces"], ["interfaz", "Interfaz"]] as const).map(([k, label]) => (
                <label key={k} className={styles.mixRow}>
                  <span>{label}</span>
                  <input type="range" min={0} max={1} step={0.05} value={mezcla[k]} onChange={(e) => onMix(k, Number(e.target.value))} aria-label={`Volumen de ${label.toLowerCase()}`} />
                  <b>{Math.round(mezcla[k] * 100)}</b>
                </label>
              ))}
              <p className={styles.saberNote}>La música, los ambientes y las voces de El Dorado aún no están subidos: los controles quedan listos para cuando lleguen.</p>
            </div>
            <div className={styles.board}>
              <dl className={styles.boardList}>
                <div><dt>WASD / flechas</dt><dd>Moverse</dd></div>
                <div><dt>Shift</dt><dd>Correr</dd></div>
                <div><dt>E / Espacio</dt><dd>Hablar, entrar</dd></div>
                <div><dt>Q</dt><dd>Poción</dd></div>
                <div><dt>M</dt><dd>Mapa</dd></div>
                <div><dt>1–4 · H</dt><dd>Responder · Pluma</dd></div>
              </dl>
            </div>
            <Plank onClick={() => setView("main")}>Atrás</Plank>
          </>
        )}
        {view === "aventura" && (
          <>
            <div className={styles.board}>
              <div className={styles.boardHero}>
                <LevelEmblem level={summary.level} size={64} />
                <p><b>{summary.doradas}</b> de {summary.total} esquirlas doradas</p>
              </div>
              <dl className={styles.boardList}>
                <div><dt><PixelIcon name="star" size={12} /> Aciertos</dt><dd>{summary.aciertos}</dd></div>
                <div><dt><PixelIcon name="gem" size={12} /> Precisión</dt><dd>{precision} %</dd></div>
                <div><dt><PixelIcon name="skull" size={12} /> Criaturas liberadas</dt><dd>{summary.victorias}</dd></div>
                <div><dt><PixelIcon name="goldbar" size={10} /> Oro</dt><dd>{summary.oro}</dd></div>
                <div><dt><PixelIcon name="peakcoin" size={12} /> PeakCoins ganadas</dt><dd>{summary.monedas}</dd></div>
                <div><dt><PixelIcon name="book" size={12} /> Bestiario</dt><dd>{summary.especies} especies</dd></div>
              </dl>
              <p className={styles.boardText}><b>Equipo:</b> {summary.equipo.length ? summary.equipo.join(" · ") : "nada forjado aún (habla con Gaspar)"}</p>
              <p className={styles.boardText}><b>Materiales:</b> {summary.materiales.length ? summary.materiales.map((m) => `${m.nombre} ×${m.n}`).join(" · ") : "ninguno"}</p>
            </div>
            <Plank onClick={() => setView("perfil")} tone="green">Mi saber (perfil académico)</Plank>
            <Plank onClick={() => setView("main")}>Atrás</Plank>
          </>
        )}
        {view === "perfil" && summary.perfil && <AcademicBoard perfil={summary.perfil} onBack={() => setView("aventura")} />}
        {view === "borrar" && (
          <>
            <div className={styles.board}><p className={styles.boardText}>Se borra tu partida del mundo (nivel, misiones, oro). Tus esquirlas y PeakCoins se quedan.</p></div>
            <Plank onClick={onReset} tone="red">Sí, borrar</Plank>
            <Plank onClick={() => setView("main")}>No, volver</Plank>
          </>
        )}
      </div>
    </div>
  );
}

export function MapOverlay({ canvasRef, onClose, legend }: { canvasRef: React.RefObject<HTMLCanvasElement | null>; onClose: () => void; legend: { color: string; label: string }[] }) {
  useKeys((key) => { if (key === "Escape" || key === "m" || key === "M") onClose(); });
  return (
    <div className={styles.pause} role="dialog" aria-label="Mapa de la selva">
      <div className={styles.mapCard}>
        <div className={styles.mapHead}>
          <h2 className={styles.pauseTitle} data-small><PixelIcon name="map" size={22} /> Mapa de El Dorado</h2>
          <button type="button" className={styles.pbtn} data-color="red" data-size="s" onClick={onClose}>Cerrar <kbd>M</kbd></button>
        </div>
        <div className={styles.mapParchment}>
          <canvas ref={canvasRef} width={1200} height={912} className={styles.mapCanvas} />
        </div>
        <ul className={styles.legend}>
          {legend.map((l) => <li key={l.label}><span style={{ background: l.color }} />{l.label}</li>)}
        </ul>
      </div>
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
        <button type="button" className={styles.touchBtn} onClick={onPotion} aria-label="Poción"><PixelIcon name="potion" size={22} /></button>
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
      <p className={styles.note}>Así va tu memoria por tema. Una esquirla dorada es una idea dominada: la reconociste, la recordaste sin opciones, la aplicaste en una situación nueva y la recordabas días después.</p>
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
        <button type="button" className={styles.pbtn} data-color="gold" onClick={onClose}>Cerrar</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Perfil académico

function AcademicBoard({ perfil, onBack }: { perfil: AcademicProfile; onBack: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <div className={`${styles.board} ${styles.saberBoard}`}>
        <ol className={styles.saberStates} aria-label="Estados de tus conceptos">
          {perfil.estados.map((e) => <li key={e.nombre}><b>{e.n}</b><span>{e.nombre}</span></li>)}
        </ol>
        <ul className={styles.saberTests}>
          {perfil.pruebas.map((p) => (
            <li key={p.id}>
              <button type="button" className={styles.saberTest} aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>
                <span>{p.nombre}</span>
                <span className={styles.bookBar}><span data-k="seen" style={{ width: `${p.conceptos ? (p.vistos / p.conceptos) * 100 : 0}%` }} /><span data-k="gold" style={{ width: `${p.conceptos ? (p.dominados / p.conceptos) * 100 : 0}%` }} /></span>
                <b>{p.dominados}/{p.conceptos}</b>
              </button>
              {open === p.id && (
                <div className={styles.saberDetail}>
                  {p.competencias.map((c) => (
                    <p key={c.id}>
                      <span>{c.nombre}</span>
                      <b>{c.acierto === null ? (c.total ? "pocas pruebas" : "sin practicar") : `${Math.round(c.acierto * 100)} %`}</b>
                    </p>
                  ))}
                  <small>Temas con contenido en el juego: {p.temas}</small>
                </div>
              )}
            </li>
          ))}
        </ul>
        {(perfil.fortalezas.length > 0 || perfil.debilidades.length > 0) ? (
          <div className={styles.saberFocus}>
            {perfil.fortalezas.length > 0 && <div><h3>Tus fuertes</h3><ul>{perfil.fortalezas.map((f) => <li key={f}>{f}</li>)}</ul></div>}
            {perfil.debilidades.length > 0 && <div><h3>A entrenar</h3><ul>{perfil.debilidades.map((f) => <li key={f}>{f}</li>)}</ul></div>}
          </div>
        ) : (
          <p className={styles.boardText}>Responde más preguntas en combates y misiones: con al menos 6 por competencia te digo tus fuertes y lo que toca entrenar.</p>
        )}
        <p className={styles.saberNote}>
          {perfil.aplicados} ideas aplicadas · {perfil.retenidos} recordadas días después · {perfil.refuerzo} en refuerzo.
          Es lo que has demostrado jugando, no un puntaje del Icfes.
        </p>
      </div>
      <Plank onClick={onBack}>Atrás</Plank>
    </>
  );
}

// ---------------------------------------------------------------- Presentación del enemigo

/** Cuerpo completo del personaje, grande (para la presentación del enemigo). */
function FullBody({ load, dir = 1 }: { load: () => Promise<ActorSprites | null>; dir?: 0 | 1 | 2 | 3 }) {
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
      drawActor(ctx, sprites, "idle", 0, dir, 64, 40, 8);
    }).catch(() => undefined);
    return () => { alive = false; };
  }, [dir]);
  return <canvas ref={ref} width={640} height={560} className={styles.vsSprite} aria-hidden="true" />;
}

export function VersusIntro({ id, nombre, nivel, frase, color, jefe, portrait, onDone }: {
  id: string; nombre: string; nivel: number; frase: string; color: string; jefe: boolean;
  portrait: (id: string) => Promise<ActorSprites | null>; onDone: () => void;
}) {
  useKeys((key) => { if (key === "Enter" || key === " " || key === "e" || key === "Escape") onDone(); });
  const words = nombre.split(" ");
  const head = words.length > 1 ? words.slice(0, -1).join(" ") : nombre;
  const tail = words.length > 1 ? words[words.length - 1] : "";
  return (
    <button type="button" className={styles.vs} onClick={onDone} style={{ ["--fog" as string]: color }} aria-label={`${nombre}, nivel ${nivel}. Toca para pelear.`}>
      <span className={styles.vsBg} aria-hidden="true" />
      <span className={styles.vsStripes} aria-hidden="true" />
      <span className={styles.vsLeft}>
        <span className={styles.vsKicker}>{jefe ? "★ Jefe ★" : "Criatura del Olvido"}</span>
        <span className={styles.vsPlate}>
          <span className={styles.vsChrome}>{head}</span>
          {tail && <span className={styles.vsChrome}>{tail}</span>}
          <span className={styles.vsFire}>Nivel {nivel}</span>
        </span>
        <span className={styles.vsQuote}>«{frase}»</span>
      </span>
      <span className={styles.vsRight}>
        <FullBody load={() => portrait(id)} />
      </span>
      <span className={styles.vsFight} aria-hidden="true">¡A pelear!</span>
    </button>
  );
}
