"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Lock, Sparkles, Star } from "lucide-react";
import AvatarCanvas from "@/components/avatar/AvatarCanvas";
import styles from "@/components/battle-pass/battle-pass.module.css";
import BattlePassMobile from "@/components/battle-pass/BattlePassMobile";
import { sanitizeAvatarConfig, type AvatarConfig, type EquippedPiece, type LpcCatalog } from "@/lib/avatar/lpc-catalog";
import { loadCatalog } from "@/lib/avatar/lpc-renderer";
import { RARITY_LABELS, formatCoins, loadShop, type ShopRarity } from "@/lib/avatar/avatar-shop";
import battlePass from "@/lib/avatar/battle-pass.json";

type Track = "free" | "premium";
type Reward = {
  kind: "coins" | "offer";
  amount?: number;
  name: string;
  rarity: string;
  value?: number;
  offerId?: string;
  piece?: EquippedPiece;
  preview?: unknown;
};
type Level = { level: number; stars: number; free: Reward; premium: Reward };
type Mission = { id: "sims" | "icfes" | "chests" | "days"; title: string; goal: number; stars: number };
type Status = {
  signedIn: boolean;
  ready: boolean;
  stars: number;
  premium: boolean;
  claims: { level: number; track: Track }[];
  week?: number;
  missions?: Partial<Record<Mission["id"], number>>;
  /** Premio que de verdad te toca en cada casilla ("nivel:camino") si ya tenías el original. */
  swaps?: Record<string, Reward>;
};

const LEVELS = battlePass.levels as Level[];
const MISSIONS = battlePass.missions as Mission[];
const SEASON = battlePass.season;
const PER_PAGE = 10;
/** Un fondo por página: al pasar de página la escena cambia (como en el video de gamecode). */
const SCENES = [
  "/images/battle-pass/el-dorado-lagoon.webp",
  "/images/battle-pass/el-dorado-temple.webp",
  "/images/battle-pass/el-dorado-expedition.webp",
  "/images/battle-pass/el-dorado-sunset.webp",
  "/images/battle-pass/el-dorado-storm.webp",
];
const LAST = LEVELS[LEVELS.length - 1];
const STAR_SOURCES = [
  { label: "Simulacro corto (5 a 10 preguntas)", xp: "25 a 40 XP" },
  { label: "Simulacro largo (25 a 50 preguntas)", xp: "70 a 100 XP" },
  { label: "Simulacro ICFES completo", xp: "250 XP" },
  { label: "Cofres de los juegos", xp: "según el cofre" },
];

function timeLeft(now: number, until: string) {
  const ms = Math.max(0, new Date(until).getTime() - now);
  return {
    days: Math.floor(ms / 86_400_000),
    hours: Math.floor((ms % 86_400_000) / 3_600_000),
    minutes: Math.floor((ms % 3_600_000) / 60_000),
  };
}

/** Lo que se ve en el escenario: siempre tu personaje (con la pieza puesta, o el personaje del premio). */
function stageConfig(catalog: LpcCatalog, reward: Reward, base: AvatarConfig): AvatarConfig {
  if (reward.preview) return sanitizeAvatarConfig(catalog, reward.preview) ?? base;
  if (reward.piece && catalog.items[reward.piece.id]) {
    const item = catalog.items[reward.piece.id];
    const bodyType = item.b.includes(base.bodyType) ? base.bodyType : "male";
    return sanitizeAvatarConfig(catalog, { ...base, bodyType, pieces: { ...base.pieces, [item.t]: reward.piece } }) ?? base;
  }
  return base;
}

function Coin({ size }: { size: number }) {
  return <Image src="/images/currency/peakcoin.webp" alt="" width={size} height={size} unoptimized style={{ imageRendering: "pixelated" }} />;
}

function TileArt({ catalog, reward, base }: { catalog: LpcCatalog | null; reward: Reward; base: AvatarConfig | null }) {
  if (reward.kind === "coins") {
    return (
      <span className={styles.tileArt}>
        <Coin size={44} />
        <span className={styles.coinCount}>x{formatCoins(reward.amount ?? 0)}</span>
      </span>
    );
  }
  if (!catalog || !base) return null;
  if (reward.piece && catalog.items[reward.piece.id]) {
    const item = catalog.items[reward.piece.id];
    const bodyType = item.b.includes(base.bodyType) ? base.bodyType : item.b.includes("male") ? "male" : item.b[0];
    // Se ve puesto, como en gamecode: el personaje con la pieza encima llena el recuadro.
    return (
      <span className={styles.tileWorn}>
        <AvatarCanvas catalog={catalog} config={stageConfig(catalog, { ...reward, piece: { ...reward.piece, id: reward.piece.id } }, { ...base, bodyType })} animation="idle" direction={2} scale={1} paused label={`${reward.name}, puesto`} />
      </span>
    );
  }
  const config = reward.preview ? sanitizeAvatarConfig(catalog, reward.preview) : null;
  return config ? (
    <span className={styles.tileArt}>
      <AvatarCanvas catalog={catalog} config={config} animation="idle" direction={2} scale={2} paused label={reward.name} />
    </span>
  ) : null;
}

export default function BattlePassPage() {
  const [catalog, setCatalog] = useState<LpcCatalog | null>(null);
  const [base, setBase] = useState<AvatarConfig | null>(null);
  const [status, setStatus] = useState<Status>({ signedIn: true, ready: false, stars: 0, premium: false, claims: [] });
  const [view, setView] = useState<"rewards" | "stars" | "missions">("rewards");
  const [page, setPage] = useState(0);
  const [veil, setVeil] = useState(false);
  const [tilesOut, setTilesOut] = useState(false);
  const [anim, setAnim] = useState(0);
  const [loaded, setLoaded] = useState(() => new Set([0, 1]));
  const timers = useRef<number[]>([]);
  const [selected, setSelected] = useState<{ level: number; track: Track }>({ level: 1, track: "free" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [loadedCatalog, shop] = await Promise.all([loadCatalog(), loadShop()]).catch(() => [null, null] as const);
      if (cancelled || !loadedCatalog || !shop) return;
      setCatalog(loadedCatalog);
      setBase(sanitizeAvatarConfig(loadedCatalog, shop.starter));
      try {
        const [passRes, avatarRes] = await Promise.all([
          fetch("/api/battle-pass", { cache: "no-store" }),
          fetch("/api/profile/avatar", { cache: "no-store" }),
        ]);
        if (passRes.ok) {
          const body = (await passRes.json()) as Status;
          if (cancelled) return;
          setStatus(body);
          const next = LEVELS.find((l) => !body.claims.some((c) => c.level === l.level && c.track === "free")) ?? LEVELS[0];
          setSelected({ level: next.level, track: "free" });
          const startPage = Math.floor((next.level - 1) / PER_PAGE);
          setPage(startPage);
          setLoaded((s) => new Set([...s, startPage, startPage + 1, startPage - 1].filter((i) => i >= 0 && i < SCENES.length)));
        }
        if (avatarRes.ok) {
          const body = (await avatarRes.json()) as { config?: unknown };
          const mine = body.config ? sanitizeAvatarConfig(loadedCatalog, body.config) : null;
          if (!cancelled && mine) setBase(mine);
        }
      } catch {
        /* sin conexión: se puede mirar el pase */
      }
    })();
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => { cancelled = true; window.clearInterval(id); };
  }, []);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  useEffect(() => {
    if (!message) return;
    const id = window.setTimeout(() => setMessage(null), 4500);
    return () => window.clearTimeout(id);
  }, [message]);

  /** Oscurece la escena, cambia el fondo y los premios entran desde abajo. */
  const goToPage = (next: number) => {
    if (next === page || next < 0 || next >= Math.ceil(LEVELS.length / PER_PAGE)) return;
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setVeil(true);
    setTilesOut(true);
    setLoaded((s) => new Set([...s, next, next + 1, next - 1].filter((i) => i >= 0 && i < SCENES.length)));
    timers.current.push(window.setTimeout(() => { setPage(next); setTilesOut(false); setAnim((a) => a + 1); }, 260));
    timers.current.push(window.setTimeout(() => setVeil(false), 430));
  };

  const claimed = (lv: number, track: Track) => status.claims.some((c) => c.level === lv && c.track === track);
  const reached = (l: Level) => status.stars >= l.stars;
  const level = LEVELS[selected.level - 1];
  const reward = status.swaps?.[`${selected.level}:${selected.track}`] ?? level[selected.track];
  const left = timeLeft(now, SEASON.endsAt);
  const weekEnds = new Date(new Date(SEASON.startsAt).getTime() + ((status.week ?? 0) + 1) * 7 * 86_400_000).toISOString();
  const weekLeft = timeLeft(now, weekEnds);
  const pages = Math.ceil(LEVELS.length / PER_PAGE);
  const shown = LEVELS.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);

  const claim = async (target: { level: number; track: Track } = selected) => {
    setBusy(true);
    const wanted = status.swaps?.[`${target.level}:${target.track}`] ?? LEVELS[target.level - 1][target.track];
    try {
      const res = await fetch("/api/battle-pass/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ level: target.level, track: target.track }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; alreadyOwned?: boolean; coinsGranted?: number; offerName?: string | null };
      if (!res.ok) {
        setMessage({ tone: "error", text: body.error ?? "No se pudo reclamar." });
        return;
      }
      setStatus((s) => ({ ...s, claims: [...s.claims, { level: target.level, track: target.track }] }));
      const name = body.offerName ?? wanted.name;
      setMessage({
        tone: "ok",
        text: body.coinsGranted ? `Recibiste ${formatCoins(body.coinsGranted)} PeakCoins.` : body.alreadyOwned ? `${name} ya era tuyo: queda como obtenido.` : `${name} ya es tuyo. Búscalo en tu Avatar.`,
      });
    } catch {
      setMessage({ tone: "error", text: "Sin conexión. Intenta de nuevo." });
    } finally {
      setBusy(false);
    }
  };

  const isClaimed = claimed(selected.level, selected.track);
  const locked = !reached(level);
  const needsPremium = selected.track === "premium" && !status.premium;
  const previousPending = selected.level > 1 && !claimed(selected.level - 1, selected.track);
  let action: string;
  if (!status.signedIn) action = "Inicia sesión para reclamar";
  else if (!status.ready) action = "El pase se activa pronto";
  else if (isClaimed) action = "Obtenido";
  else if (locked) action = `Te faltan ${level.stars - status.stars} estrellas`;
  else if (needsPremium) action = "Requiere Premium";
  else if (previousPending) action = `Reclama antes el nivel ${selected.level - 1}`;
  else action = busy ? "Reclamando…" : "Reclamar";
  const canClaim = status.signedIn && status.ready && !isClaimed && !locked && !needsPremium && !previousPending && !busy;

  return (
    <main className={styles.page}>
      <BattlePassMobile
        catalog={catalog}
        base={base}
        levels={LEVELS}
        missions={MISSIONS}
        missionProgress={status.missions ?? {}}
        scenes={SCENES}
        stars={status.stars}
        premium={status.premium}
        signedIn={status.signedIn}
        ready={status.ready}
        claimed={claimed}
        swaps={status.swaps}
        daysLeft={left.days}
        hoursLeft={left.hours}
        busy={busy}
        onClaim={(lv, track) => void claim({ level: lv, track })}
      />
      <div className={styles.desktop}>
      <section className={styles.hero} aria-label="Pase Estelar">
        {SCENES.map((src, i) => (loaded.has(i) ? (
          <Image key={src} src={src} alt="" fill priority={i === 0} sizes="100vw" className={styles.heroBg} style={{ opacity: i === page ? 1 : 0 }} />
        ) : null))}
        <div className={styles.heroShade} aria-hidden="true" />
        <div className={styles.veil} data-on={veil} aria-hidden="true" />

        <nav className={styles.tabs} role="tablist" aria-label="Secciones del pase">
          <button type="button" role="tab" aria-selected={view === "rewards"} className={styles.tab} onClick={() => setView("rewards")}>Premios</button>
          <button type="button" role="tab" aria-selected={view === "stars"} className={styles.tab} onClick={() => setView("stars")}>Cómo ganar estrellas</button>
          <button type="button" role="tab" aria-selected={view === "missions"} className={styles.tab} onClick={() => setView("missions")}>Misiones</button>
        </nav>

        <div className={styles.heroLeft}>
          <p className={styles.countdown}>El pase termina en {left.days} días {left.hours} horas {left.minutes} minutos</p>
          <h1 className={styles.title}>{SEASON.name}</h1>
          <p className={styles.lede}>
            Gana <b>estrellas</b> estudiando y cumpliendo <b>misiones</b>. Cada nivel abre un premio gratis y otro premium.
          </p>

          {view === "rewards" && (
            <div className={styles.rewardCard}>
              <div className="flex flex-wrap items-center gap-2">
                <span className={styles.rarity} data-rarity={reward.rarity}>{RARITY_LABELS[reward.rarity as ShopRarity] ?? reward.rarity}</span>
                <span className={styles.trackLabel} data-track={selected.track}>{selected.track === "premium" ? "Premium" : "Gratis"}</span>
                <span className={styles.levelLabel}>Nivel {level.level}</span>
              </div>
              <h2 className={styles.rewardName}>
                {reward.kind === "coins" && <Coin size={30} />} {reward.name}
              </h2>
              {reward.kind === "coins" && <p className={styles.rewardText}>Para gastar en el Mercado.</p>}
              <button type="button" className={styles.claim} data-state={isClaimed ? "done" : canClaim ? "ready" : "locked"} disabled={!canClaim} onClick={() => void claim()}>
                {isClaimed ? <Check size={18} aria-hidden="true" /> : !canClaim ? <Lock size={16} aria-hidden="true" /> : <Sparkles size={16} aria-hidden="true" />} {action}
              </button>
            </div>
          )}
        </div>

        <div className={styles.heroArt}>
          {catalog && base && <AvatarCanvas catalog={catalog} config={view === "rewards" ? stageConfig(catalog, reward, base) : base} animation="idle" direction={2} scale={5} label="Tu personaje" />}
        </div>

        <aside className={styles.heroRight}>
          <div className={styles.starPanel}>
            <Star size={22} fill="currentColor" aria-hidden="true" />
            <span>{formatCoins(status.stars)}</span>
          </div>

          {!status.premium && (
            <div className={styles.premiumCard}>
              <div className={styles.premiumArt} aria-hidden="true">
                <div className={styles.premiumCharacter}>
                  <TileArt catalog={catalog} reward={LAST.premium} base={base} />
                </div>
              </div>
              <p className={styles.premiumTitle}>Ruta premium</p>
              <p className={styles.premiumText}>
                Alas, armas, armaduras y el <b>{LAST.premium.name}</b> al final, más toda la fila dorada.
              </p>
              <Link href="/precios" className={styles.upgrade}>Mejorar</Link>
            </div>
          )}
        </aside>
      </section>

      {view === "rewards" && (
        <section className={styles.trackWrap} aria-label="Niveles del pase">
          <div className={styles.rows}>
            <div className={styles.rowHead}>
              <span>Gratis</span>
              <span data-track="premium">Premium</span>
            </div>
            <ol className={styles.track} data-out={tilesOut} key={anim}>
              {shown.map((l, i) => (
                <li key={l.level} className={styles.column} data-reached={reached(l)} style={{ "--i": i } as React.CSSProperties}>
                  {(["free", "premium"] as Track[]).map((track, i) => {
                    const r = l[track];
                    const done = claimed(l.level, track);
                    const isSelected = selected.level === l.level && selected.track === track;
                    return (
                      <div key={track} className="contents">
                        <button type="button" className={styles.tile} data-track={track} aria-pressed={isSelected} data-done={done}
                          aria-label={`Nivel ${l.level}, ${track === "premium" ? "premium" : "gratis"}: ${r.name}${done ? ", obtenido" : ""}`}
                          onClick={() => setSelected({ level: l.level, track })}>
                          {track === "premium" && !status.premium && <span className={styles.lockBadge}><Lock size={11} aria-hidden="true" /></span>}
                          {done && <span className={styles.doneBadge}><Check size={12} strokeWidth={3} aria-hidden="true" /></span>}
                          <TileArt catalog={catalog} reward={r} base={base} />
                        </button>
                        {i === 0 && <span className={styles.cost}><Star size={12} fill="currentColor" aria-hidden="true" /> {l.stars}</span>}
                      </div>
                    );
                  })}
                </li>
              ))}
            </ol>
          </div>
          <nav className="mt-5 flex items-center justify-center gap-4" aria-label="Páginas del pase">
            <button type="button" className={styles.pager} disabled={page === 0} onClick={() => goToPage(page - 1)}><ChevronLeft size={16} aria-hidden="true" /> Anterior</button>
            <span className="flex gap-1.5">
              {Array.from({ length: pages }, (_, i) => (
                <button key={i} type="button" className={styles.dot} data-active={i === page} aria-label={`Niveles ${i * PER_PAGE + 1} a ${Math.min(LEVELS.length, (i + 1) * PER_PAGE)}`} onClick={() => goToPage(i)} />
              ))}
            </span>
            <button type="button" className={styles.pager} disabled={page === pages - 1} onClick={() => goToPage(page + 1)}>Siguiente <ChevronRight size={16} aria-hidden="true" /></button>
          </nav>
        </section>
      )}

      {view === "stars" && (
        <section className={styles.panel} aria-labelledby="stars-title">
          <h2 id="stars-title" className={styles.sectionTitle}>Cada {SEASON.starXp} XP es una estrella</h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {STAR_SOURCES.map((s) => (
              <li key={s.label} className={styles.mission}>
                <span className="font-bold">{s.label}</span>
                <span className={styles.missionReward}>{s.xp}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {view === "missions" && (
        <section className={styles.panel} aria-labelledby="missions-title">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="missions-title" className={styles.sectionTitle}>Misiones de la semana {(status.week ?? 0) + 1}</h2>
            <span className="text-sm text-[var(--bp-soft)]">Se renuevan en {weekLeft.days} d {weekLeft.hours} h</span>
          </div>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {MISSIONS.map((m) => {
              const progress = Math.min(m.goal, Number(status.missions?.[m.id] ?? 0));
              const done = progress >= m.goal;
              return (
                <li key={m.id} className={styles.mission} data-done={done}>
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-bold">{m.title}</span>
                    <span className={styles.missionReward}><Star size={14} fill="currentColor" aria-hidden="true" /> +{m.stars}</span>
                  </div>
                  <div className={styles.missionBar} role="progressbar" aria-valuemin={0} aria-valuemax={m.goal} aria-valuenow={progress} aria-label={m.title}>
                    <span style={{ width: `${(progress / m.goal) * 100}%` }} />
                  </div>
                  <span className="text-sm text-[var(--bp-soft)]">{done ? "Cumplida" : `${progress} de ${m.goal}`}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-5 text-sm text-[var(--bp-soft)]">Las estrellas de misiones también cuentan dentro del máximo de {SEASON.dailyStarCap} por día.</p>
          <Link href="/simulacros" className={`${styles.claim} mt-5 inline-flex w-auto px-6`} data-state="ready">Hacer un simulacro</Link>
        </section>
      )}

      </div>

      <div aria-live="polite" className="fixed bottom-24 left-1/2 z-[90] -translate-x-1/2 md:bottom-6">
        {message && <p className={styles.toast} data-tone={message.tone}>{message.text}</p>}
      </div>
    </main>
  );
}
