"use client";

import { useEffect, useRef, useState } from "react";
import { Compass, Crown, Droplets, FlaskConical, Gift, Heart, Leaf, Skull, Sparkles, Swords, Zap } from "lucide-react";
import styles from "@/components/game/juego.module.css";
import { drawActor, type ActorSprites } from "@/lib/game/sprites";
import { AMULETS, DESTELLO_STREAK } from "@/lib/game/logic.mjs";
import { NAMES, type Line, type SpeakerId } from "@/lib/game/story";
import type { AnswerResult, FlashCard, GameMap, HudState, MapNode, QuestionCard, RunStats } from "@/components/game/types";

/** Atajos de teclado mientras el panel está en pantalla. */
function useKeys(handler: (key: string, event: KeyboardEvent) => void) {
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

// ---------------------------------------------------------------- Retrato

export function Portrait({ load, label }: { load: () => Promise<ActorSprites | null>; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const loader = useRef(load);
  useEffect(() => {
    let alive = true;
    // Se dibuja una vez al montar; quien cambia de hablante cambia la key.
    loader.current().then((sprites) => {
      const canvas = ref.current;
      const ctx = canvas?.getContext("2d");
      if (!alive || !sprites || !canvas || !ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Busto: cabeza y torso del sprite, grande y de frente.
      drawActor(ctx, sprites, "idle", 0, 2, -60, -26, 5);
    }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  return <canvas ref={ref} width={200} height={200} className={styles.portrait} role="img" aria-label={label} />;
}

// ---------------------------------------------------------------- Título

export function TitlePanel({ onPlay, mastered, total, runs, wins }: { onPlay: () => void; mastered: number; total: number; runs: number; wins: number }) {
  useKeys((key) => { if (key === "Enter") onPlay(); });
  return (
    <div className={styles.title}>
      <div>
        <p className={styles.kicker}>Zona 1: La Selva</p>
        <h1 className={styles.titleText}>El Dorado</h1>
        <p className={styles.subtitle}>Los Saberes Perdidos</p>
        <p className={styles.blurb}>
          La niebla del Olvido se tragó la ciudad. Vence a sus criaturas recordando biología: cada acierto es un golpe, cada error una idea que volverá a buscarte.
        </p>
      </div>
      <div className={styles.titleSide}>
        <div className={styles.shards} aria-label={`${mastered} de ${total} esquirlas doradas`}>
          <span className={styles.shardsLabel}>Esquirlas doradas</span>
          <span className={styles.shardsValue}>{mastered}<small> / {total}</small></span>
          <span className={styles.shardsBar}><span style={{ width: `${total ? (mastered / total) * 100 : 0}%` }} /></span>
          {runs > 0 && <span className={styles.shardsMeta}>{runs} {runs === 1 ? "partida" : "partidas"}, {wins} {wins === 1 ? "guardián liberado" : "guardianes liberados"}</span>}
        </div>
        <button type="button" className={styles.primary} onClick={onPlay} autoFocus>
          {runs > 0 ? "Volver a la selva" : "Entrar a la selva"}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Diálogo

export function DialoguePanel({ line, index, total, portrait, onNext }: { line: Line; index: number; total: number; portrait: (id: SpeakerId) => Promise<ActorSprites | null>; onNext: () => void }) {
  // Cada línea monta un panel nuevo (key en el padre), así el texto arranca de cero.
  const full = line.texto.length;
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? full : 0));
  const typing = shown < full;

  useEffect(() => {
    const id = window.setInterval(() => setShown((n) => (n >= full ? n : Math.min(full, n + 2))), 28);
    return () => window.clearInterval(id);
  }, [full]);

  const advance = () => {
    if (typing) setShown(full);
    else onNext();
  };
  useKeys((key, event) => {
    if (key === "Enter" || key === " ") { event.preventDefault(); advance(); }
  });

  const side = line.quien === "heroe" ? "right" : "left";
  return (
    <div className={styles.dialogueWrap} data-side={side}>
      <Portrait key={line.quien} load={() => portrait(line.quien)} label={NAMES[line.quien]} />
      <button type="button" className={styles.dialogue} onClick={advance} data-dialogue={line.quien}>
        <span className={styles.nameplate}>{NAMES[line.quien]}</span>
        <span className={styles.dialogueText}>{line.texto.slice(0, shown)}<span className={styles.ghost}>{line.texto.slice(shown)}</span></span>
        <span className={styles.dialogueHint} aria-hidden="true">{typing ? "" : index + 1 < total ? "▼" : "■"}</span>
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- Flashcards

export function FlashcardPanel({ modo, cards, temas, box, masteredBox, onDone }: {
  modo: "leccion" | "repaso"; cards: FlashCard[]; temas: Record<string, string>; box: (id: string) => number; masteredBox: number; onDone: (results: { id: string; sabia: boolean }[]) => void;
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
        <span className={styles.flashCount}>{modo === "leccion" ? "Lección del Sabio" : "Repaso en la laguna"}: {index + 1} de {cards.length}</span>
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
      {modo === "repaso" && <p className={styles.note}>Cada tarjeta repasada te devuelve 6 de vida. Sé honesto: lo que no sabías volverá pronto.</p>}
    </div>
  );
}

// ---------------------------------------------------------------- Mapa

const NODE_INFO: Record<MapNode["type"], { label: string; text: string; Icon: typeof Swords }> = {
  combate: { label: "Combate", text: "Una criatura de la niebla. Gánale recordando.", Icon: Swords },
  elite: { label: "Élite", text: "Una criatura más fuerte. Si ganas, abres un cofre.", Icon: Skull },
  cofre: { label: "Cofre", text: "Un amuleto o una poción.", Icon: Gift },
  explorador: { label: "Explorador", text: "Alguien perdido en la selva. Tiene algo que contarte.", Icon: Compass },
  fuente: { label: "Fuente", text: "Descansa, recupera vida y repasa tarjetas.", Icon: Droplets },
  chamana: { label: "Chamana", text: "Cura más y te ayuda a repasar lo que te cuesta.", Icon: Leaf },
  guardian: { label: "Guardián", text: "El guardián de la selva. Pregunta para aplicar lo que sabes.", Icon: Crown },
};

export function MapPanel({ map, row, path, onChoose }: { map: GameMap; row: number; path: string[]; onChoose: (node: MapNode) => void }) {
  const options = row + 1 < map.rows.length ? map.rows[row + 1] : [];
  const [focus, setFocus] = useState<MapNode | null>(options[0] ?? null);
  const [chosen, setChosen] = useState<string | null>(null);
  const choose = (node: MapNode) => {
    if (chosen) return;
    setChosen(node.id);
    setFocus(node);
    onChoose(node);
  };
  useKeys((key) => {
    const n = Number(key);
    if (n >= 1 && n <= options.length) choose(options[n - 1]);
  });
  const info = focus ? NODE_INFO[focus.type] : null;
  return (
    <div className={styles.map}>
      <div className={styles.mapTrack} role="list" aria-label="Camino de la selva">
        {map.rows.map((nodes, r) => (
          <div key={r} className={styles.mapCol} role="listitem">
            {nodes.map((node) => {
              const { Icon, label } = NODE_INFO[node.type];
              const available = r === row + 1 && !chosen;
              const done = path.includes(node.id) || node.id === chosen;
              const state = done ? "done" : available ? "open" : r <= row + (chosen ? 1 : 0) ? "skipped" : "locked";
              const number = available ? options.indexOf(node) + 1 : null;
              return (
                <button
                  key={node.id}
                  type="button"
                  className={styles.node}
                  data-state={state}
                  data-type={node.type}
                  disabled={!available}
                  onClick={() => choose(node)}
                  onMouseEnter={() => available && setFocus(node)}
                  onFocus={() => available && setFocus(node)}
                  aria-label={`${label}${available ? `, opción ${number}` : done ? ", hecho" : ""}`}
                >
                  <Icon size={22} aria-hidden="true" />
                  <span className={styles.nodeLabel}>{label}</span>
                  {number && <kbd className={styles.nodeKey}>{number}</kbd>}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <p className={styles.mapInfo}>{info ? <><b>{info.label}:</b> {info.text}</> : "Elige tu camino."}</p>
    </div>
  );
}

// ---------------------------------------------------------------- Pregunta

type QuestionView = { card: QuestionCard; opciones: string[]; chosen: string | null; result: AnswerResult | null; netError: boolean; startedAt: number; critMs: number; calma: boolean; enemigo: string; aplicar: boolean; auto?: number; espera?: string };

export function QuestionPanel({ view, paused, timerMs, temas, onPick, onRetry, onContinue }: {
  view: QuestionView; paused: boolean; timerMs: number; temas: Record<string, string>; onPick: (option: string) => void; onRetry: () => void; onContinue: () => void;
}) {
  const { card, opciones, chosen, result, netError, calma, critMs, espera } = view;
  // Lo que se puede hacer lo decide la partida (espera); los clics de más se ignoran solos.
  const canPick = espera === "pick";
  const canContinue = espera === "continue";
  const locked = !canPick;

  const pick = (option: string) => { if (canPick) onPick(option); };
  const go = () => { if (canContinue) onContinue(); };

  useKeys((key, event) => {
    if (netError && espera === "retry" && (key === "Enter" || key === " ")) { event.preventDefault(); onRetry(); return; }
    if (result && (key === "Enter" || key === " ")) { event.preventDefault(); go(); return; }
    const n = Number(key);
    if (canPick && n >= 1 && n <= opciones.length) pick(opciones[n - 1]);
  });

  const verdict = !result ? null : result.correcta ? "¡Correcto!" : result.tiempoAgotado ? "Se acabó el tiempo" : "No era esa";
  return (
    <div className={styles.question} data-aplicar={view.aplicar}>
      <div className={styles.questionHead}>
        <span className={styles.chip}>{temas[card.tema] ?? card.tema}</span>
        {view.aplicar && <span className={styles.chip} data-tone="gold">Aplicar</span>}
        <span className={styles.vs}>contra {view.enemigo}</span>
      </div>
      {!calma && (
        <div className={styles.timer} data-paused={paused || locked} style={{ ["--t" as string]: `${timerMs}ms`, ["--c" as string]: `${critMs}ms` }} aria-hidden="true">
          <span className={styles.timerBar} />
          <span className={styles.timerCrit} />
        </div>
      )}
      <p className={styles.prompt}>{card.pregunta}</p>
      <div className={styles.options}>
        {opciones.map((option, i) => {
          let state = "idle";
          if (result) {
            if (option === result.respuesta) state = "right";
            else if (option === chosen) state = "wrong";
            else state = "dim";
          } else if (option === chosen) state = "pending";
          return (
            <button key={option} type="button" className={styles.option} data-state={state} disabled={locked} onClick={() => pick(option)}>
              <kbd>{i + 1}</kbd>
              <span>{option}</span>
            </button>
          );
        })}
      </div>
      {netError && (
        <div className={styles.result} data-tone="error">
          <p>No hay conexión con el servidor. Tu respuesta sigue guardada aquí.</p>
          <button type="button" className={styles.primary} onClick={onRetry} disabled={espera !== "retry"}>Reintentar</button>
        </div>
      )}
      {result && (
        <div className={styles.result} data-tone={result.correcta ? "ok" : "bad"}>
          <div>
            <p className={styles.verdict}>{verdict}</p>
            {!result.correcta && <p className={styles.answer}>Era: <b>{result.respuesta}</b></p>}
            <p className={styles.explain}>{result.explicacion}</p>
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

export function ChestPanel({ offer, onPick }: { offer: string[]; onPick: (id: string) => void }) {
  const picked = useRef(false);
  const choose = (id: string) => {
    if (picked.current) return;
    picked.current = true;
    onPick(id);
  };
  const items = [...offer, "pocion"];
  useKeys((key) => {
    const n = Number(key);
    if (n >= 1 && n <= items.length) choose(items[n - 1]);
  });
  return (
    <div className={styles.chest}>
      <h2 className={styles.panelTitle}>Un cofre entre las raíces</h2>
      <p className={styles.note}>Escoge una sola cosa. Los amuletos duran toda la partida.</p>
      <div className={styles.chestGrid}>
        {items.map((id, i) => {
          const amulet = AMULETS[id as keyof typeof AMULETS];
          return (
            <button key={id} type="button" className={styles.loot} onClick={() => choose(id)}>
              <kbd>{i + 1}</kbd>
              {amulet ? <Sparkles size={22} aria-hidden="true" /> : <FlaskConical size={22} aria-hidden="true" />}
              <span className={styles.lootName}>{amulet ? amulet.nombre : "Poción"}</span>
              <span className={styles.lootText}>{amulet ? amulet.texto : "Cura 35 de vida cuando la bebas."}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Resumen

export function SummaryPanel({ victoria, stats, dominados, total, onAgain, onTitle }: { victoria: boolean; stats: RunStats; dominados: number; total: number; onAgain: () => void; onTitle: () => void }) {
  const answered = stats.aciertos + stats.fallos;
  const accuracy = answered ? Math.round((stats.aciertos / answered) * 100) : 0;
  useKeys((key) => { if (key === "Enter") onAgain(); });
  return (
    <div className={styles.summary}>
      <h2 className={styles.panelTitle}>{victoria ? "Saber de la Vida recuperado" : "La niebla te alcanzó"}</h2>
      <dl className={styles.stats}>
        <div><dt>Aciertos</dt><dd>{stats.aciertos}</dd></div>
        <div><dt>Precisión</dt><dd>{accuracy} %</dd></div>
        <div><dt>Críticos</dt><dd>{stats.criticos}</dd></div>
        <div><dt>Ideas acertadas</dt><dd>{stats.conceptos.length}</dd></div>
        <div><dt>Esquirlas doradas</dt><dd>{dominados} / {total}</dd></div>
      </dl>
      <p className={styles.note}>Una esquirla se vuelve dorada cuando aciertas esa idea en días distintos: así se queda en la memoria de verdad. Vuelve mañana y las que te tocan estarán esperándote.</p>
      {stats.repasar.length > 0 && (
        <div className={styles.review}>
          <h3>Para repasar</h3>
          <ul>
            {stats.repasar.slice(0, 8).map((item) => (
              <li key={item.id}><span>{item.pregunta}</span> <b>{item.respuesta}</b></li>
            ))}
          </ul>
        </div>
      )}
      <div className={styles.flashActions}>
        <button type="button" className={styles.secondary} onClick={onTitle}>Volver al inicio</button>
        <button type="button" className={styles.primary} onClick={onAgain}>Jugar otra vez</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- HUD

export function Hud({ hud, onPotion, canDrink }: { hud: HudState; onPotion: () => void; canDrink: boolean }) {
  return (
    <div className={styles.hud}>
      <div className={styles.hudSide}>
        <div className={styles.bar} data-tone="hero" role="meter" aria-valuemin={0} aria-valuemax={hud.max} aria-valuenow={hud.hp} aria-label="Tu vida">
          <Heart size={14} fill="currentColor" aria-hidden="true" />
          <span className={styles.barTrack}><span style={{ width: `${(hud.hp / hud.max) * 100}%` }} /></span>
          <span className={styles.barNum}>{hud.hp}</span>
        </div>
        <div className={styles.hudRow}>
          <button type="button" className={styles.potion} onClick={onPotion} disabled={!canDrink} title="Beber poción (+35)">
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
          <span className={styles.enemyName}>{hud.enemigo.nombre}</span>
        </div>
      )}
    </div>
  );
}

