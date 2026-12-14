"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Clock, Lock, Sparkles, Star } from "lucide-react";
import AvatarCanvas from "@/components/avatar/AvatarCanvas";
import ItemThumbnail from "@/components/avatar/ItemThumbnail";
import styles from "@/components/battle-pass/battle-pass.module.css";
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
type Status = { signedIn: boolean; ready: boolean; stars: number; premium: boolean; claims: { level: number; track: Track }[]; coins?: number };

const LEVELS = battlePass.levels as Level[];
const SEASON = battlePass.season;
const PER_PAGE = 8;
const STAR_SOURCES = [
  { label: "Simulacro corto (5 a 10 preguntas)", xp: "25 a 40 XP", stars: "casi 1 estrella" },
  { label: "Simulacro largo (25 a 50 preguntas)", xp: "70 a 100 XP", stars: "1 a 2 estrellas" },
  { label: "Simulacro ICFES completo", xp: "250 XP", stars: "5 estrellas" },
  { label: "Cofres de los juegos", xp: "según el cofre", stars: "1 estrella por cada 50 XP" },
];

function timeLeft(now: number) {
  const ms = Math.max(0, new Date(SEASON.endsAt).getTime() - now);
  const days = Math.floor(ms / 86_400_000);
  const hours = Math.floor((ms % 86_400_000) / 3_600_000);
  return { days, hours };
}

function RewardArt({ catalog, reward, base, size }: { catalog: LpcCatalog | null; reward: Reward; base: AvatarConfig | null; size: "tile" | "hero" }) {
  if (reward.kind === "coins") {
    return (
      <span className="flex flex-col items-center gap-1">
        <Image src="/images/currency/peakcoin.webp" alt="" width={size === "hero" ? 120 : 56} height={size === "hero" ? 120 : 56} unoptimized style={{ imageRendering: "pixelated" }} />
        <span className={styles.coinCount}>x{formatCoins(reward.amount ?? 0)}</span>
      </span>
    );
  }
  if (!catalog) return null;
  // En las casillas, las piezas se ven solas y grandes (un anillo no se vería sobre el personaje).
  if (size === "tile" && reward.piece && base && catalog.items[reward.piece.id]) {
    const item = catalog.items[reward.piece.id];
    const bodyType = item.b.includes(base.bodyType) ? base.bodyType : item.b.includes("male") ? "male" : item.b[0];
    return <ItemThumbnail catalog={catalog} config={{ ...base, bodyType }} itemId={reward.piece.id} variant={reward.piece.variant} colors={reward.piece.colors} size={96} />;
  }
  let config: AvatarConfig | null = null;
  if (reward.preview) config = sanitizeAvatarConfig(catalog, reward.preview);
  else if (reward.piece && base) {
    const item = catalog.items[reward.piece.id];
    const bodyType = item?.b.includes(base.bodyType) ? base.bodyType : "male";
    config = sanitizeAvatarConfig(catalog, { ...base, bodyType, pieces: { ...base.pieces, [item.t]: reward.piece } });
  }
  if (!config) return null;
  return <AvatarCanvas catalog={catalog} config={config} animation="idle" direction={2} scale={size === "hero" ? 4 : 2} paused={size !== "hero"} label={reward.name} />;
}

export default function BattlePassPage() {
  const [catalog, setCatalog] = useState<LpcCatalog | null>(null);
  const [base, setBase] = useState<AvatarConfig | null>(null);
  const [status, setStatus] = useState<Status>({ signedIn: true, ready: false, stars: 0, premium: false, claims: [] });
  const [view, setView] = useState<"rewards" | "stars">("rewards");
  const [page, setPage] = useState(0);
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
          // Empieza en el primer nivel que aún no se ha reclamado.
          const next = LEVELS.find((l) => !body.claims.some((c) => c.level === l.level && c.track === "free")) ?? LEVELS[0];
          setSelected({ level: next.level, track: "free" });
          setPage(Math.floor((next.level - 1) / PER_PAGE));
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
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => { cancelled = true; window.clearInterval(id); };
  }, []);

  useEffect(() => {
    if (!message) return;
    const id = window.setTimeout(() => setMessage(null), 4500);
    return () => window.clearTimeout(id);
  }, [message]);

  const claimed = (level: number, track: Track) => status.claims.some((c) => c.level === level && c.track === track);
  const reached = (level: Level) => status.stars >= level.stars;
  const current = LEVELS.filter(reached).length;
  const nextLevel = LEVELS.find((l) => !reached(l));
  const level = LEVELS[selected.level - 1];
  const reward = level[selected.track];
  const { days, hours } = timeLeft(now);
  const pages = Math.ceil(LEVELS.length / PER_PAGE);
  const shown = LEVELS.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);

  const claim = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/battle-pass/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ level: selected.level, track: selected.track }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; alreadyOwned?: boolean; coinsGranted?: number; coins?: number };
      if (!res.ok) {
        setMessage({ tone: "error", text: body.error ?? "No se pudo reclamar." });
        return;
      }
      setStatus((s) => ({ ...s, claims: [...s.claims, { level: selected.level, track: selected.track }], coins: body.coins ?? s.coins }));
      setMessage({
        tone: "ok",
        text: body.coinsGranted ? `Recibiste ${formatCoins(body.coinsGranted)} PeakCoins.` : body.alreadyOwned ? `${reward.name} ya era tuyo: queda como obtenido.` : `${reward.name} ya es tuyo. Búscalo en tu Avatar.`,
      });
    } catch {
      setMessage({ tone: "error", text: "Sin conexión. Intenta de nuevo." });
    } finally {
      setBusy(false);
    }
  };

  const isClaimed = claimed(selected.level, selected.track);
  const previousPending = selected.level > 1 && !claimed(selected.level - 1, selected.track);
  const locked = !reached(level);
  const needsPremium = selected.track === "premium" && !status.premium;
  let action: string;
  if (!status.signedIn) action = "Inicia sesión para reclamar";
  else if (!status.ready) action = "El pase se activa pronto";
  else if (isClaimed) action = "Obtenido";
  else if (locked) action = `Te faltan ${level.stars - status.stars} estrellas`;
  else if (needsPremium) action = "Requiere Premium";
  else if (previousPending) action = `Reclama antes el nivel ${selected.level - 1}`;
  else action = busy ? "Reclamando…" : "Reclamar recompensa";
  const canClaim = status.signedIn && status.ready && !isClaimed && !locked && !needsPremium && !previousPending && !busy;

  return (
    <main className={styles.page}>
      {/* ------------------------------------------------ Cabecera */}
      <header className={styles.header}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <h1 className={styles.title}>{SEASON.name}</h1>
          <span className={styles.subtitle}>{SEASON.subtitle}</span>
          <div className="ml-auto flex gap-2" role="tablist" aria-label="Secciones del pase">
            <button type="button" role="tab" aria-selected={view === "rewards"} className={styles.tab} onClick={() => setView("rewards")}>Premios</button>
            <button type="button" role="tab" aria-selected={view === "stars"} className={styles.tab} onClick={() => setView("stars")}>Cómo ganar estrellas</button>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <span className={styles.timer} aria-label={`Quedan ${days} días y ${hours} horas`}>
            <Clock size={14} aria-hidden="true" /> <b>{days}</b> d <b>{String(hours).padStart(2, "0")}</b> h
          </span>
          <div className={styles.progress} role="progressbar" aria-valuemin={0} aria-valuemax={LEVELS.length} aria-valuenow={current} aria-label="Niveles alcanzados">
            <span style={{ width: `${(current / LEVELS.length) * 100}%` }} />
          </div>
          <span className={styles.progressText}>Nivel {current}/{LEVELS.length}</span>
        </div>
      </header>

      {view === "stars" ? (
        <section className={styles.starsPanel} aria-labelledby="stars-title">
          <h2 id="stars-title" className={styles.sectionTitle}>Cada {SEASON.starXp} XP es una estrella</h2>
          <p className="mt-2 max-w-2xl text-[15px] text-[var(--bp-soft)]">
            Gana XP practicando durante la temporada y los niveles se abren solos. Los premios gratis son para todos; los del camino premium se reclaman con una suscripción activa.
          </p>
          <ul className="mt-4 grid max-w-2xl gap-2 text-[15px] text-[var(--bp-soft)]">
            <li>Como máximo ganas <b className="text-[var(--bp-gold)]">{SEASON.dailyStarCap} estrellas al día</b>, por mucho que estudies: el pase es una carrera larga, no de un fin de semana.</li>
            <li>Cada nivel cuesta más estrellas que el anterior y se reclaman <b className="text-[var(--bp-gold)]">en orden</b>, uno por uno.</li>
            <li>El pase completo pide {formatCoins(LEVELS.at(-1)?.stars ?? 0)} estrellas: al menos {Math.ceil((LEVELS.at(-1)?.stars ?? 0) / SEASON.dailyStarCap)} días de práctica.</li>
          </ul>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {STAR_SOURCES.map((s) => (
              <li key={s.label} className={styles.mission}>
                <span className="font-bold">{s.label}</span>
                <span className="text-sm text-[var(--bp-soft)]">{s.xp}</span>
                <span className={styles.missionStars}><Star size={14} fill="currentColor" aria-hidden="true" /> {s.stars}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-[15px]">
            Llevas <b>{formatCoins(status.stars)} estrellas</b>.{" "}
            {nextLevel ? <>Te faltan <b>{nextLevel.stars - status.stars}</b> para el nivel {nextLevel.level}.</> : "Completaste el pase."}
          </p>
          <Link href="/simulacros" className={`${styles.claim} mt-6 inline-flex w-auto px-6`}>Hacer un simulacro</Link>
        </section>
      ) : (
        <>
          {/* ------------------------------------------------ Escenario */}
          <section className={styles.hero} aria-label="Recompensa seleccionada">
            <Image src="/images/ranks/ranks-library-bg.webp" alt="" fill priority sizes="100vw" className={styles.heroBg} />
            <div className={styles.heroShade} aria-hidden="true" />

            <div className={styles.heroInfo}>
              <div className="flex items-center gap-2">
                <span className={styles.rarity} data-rarity={reward.rarity}>{RARITY_LABELS[reward.rarity as ShopRarity] ?? reward.rarity}</span>
                <span className={styles.trackLabel} data-track={selected.track}>{selected.track === "premium" ? "Premium" : "Gratis"}</span>
                <span className={styles.levelLabel}>Nivel {level.level}</span>
              </div>
              <h2 className={styles.rewardName}>{reward.name}</h2>
              {reward.kind === "coins" && (
                <p className={styles.rewardText}>Consigue {formatCoins(reward.amount ?? 0)} PeakCoins para gastar en el Mercado.</p>
              )}
              <button type="button" className={styles.claim} data-state={isClaimed ? "done" : canClaim ? "ready" : "locked"} disabled={!canClaim} onClick={() => void claim()}>
                {isClaimed ? <Check size={18} aria-hidden="true" /> : !canClaim ? <Lock size={16} aria-hidden="true" /> : <Sparkles size={16} aria-hidden="true" />} {action}
              </button>
            </div>

            <div className={styles.heroArt}>
              <RewardArt catalog={catalog} reward={reward} base={base} size="hero" />
            </div>

            <div className={styles.heroSide}>
              <span className={styles.starBox} aria-label={`${status.stars} estrellas`}><Star size={18} fill="currentColor" aria-hidden="true" /> {formatCoins(status.stars)}</span>
              <span className={styles.starHint}>estrellas</span>
              {!status.premium && (
                <>
                  <span className={styles.premiumTag}><Lock size={12} aria-hidden="true" /> Camino premium bloqueado</span>
                  <Link href="/precios" className={styles.getPremium}>Obtener Premium</Link>
                </>
              )}
            </div>
          </section>

          {/* ------------------------------------------------ Niveles */}
          <section className={styles.trackWrap} aria-label="Niveles del pase">
            <div className={styles.trackRow}>
              <span className={styles.rowLabel}>Gratis</span>
              <span className={styles.rowLabel} data-track="premium">Premium</span>
            </div>
            <ol className={styles.track}>
              {shown.map((l) => (
                <li key={l.level} className={styles.column} data-reached={reached(l)}>
                  {(["free", "premium"] as Track[]).map((track) => {
                    const r = l[track];
                    const done = claimed(l.level, track);
                    const isSelected = selected.level === l.level && selected.track === track;
                    return (
                      <button key={track} type="button" className={styles.tile} data-track={track} aria-pressed={isSelected} data-done={done}
                        aria-label={`Nivel ${l.level}, ${track === "premium" ? "premium" : "gratis"}: ${r.name}${done ? ", obtenido" : ""}`}
                        onClick={() => setSelected({ level: l.level, track })}>
                        {track === "premium" && !status.premium && <span className={styles.lockBadge}><Lock size={11} aria-hidden="true" /></span>}
                        {done && <span className={styles.doneBadge}><Check size={12} strokeWidth={3} aria-hidden="true" /></span>}
                        <span className={styles.tileArt}><RewardArt catalog={catalog} reward={r} base={base} size="tile" /></span>
                      </button>
                    );
                  })}
                  <span className={styles.cost}><Star size={12} fill="currentColor" aria-hidden="true" /> {l.stars}</span>
                  <span className={styles.levelNum}>{l.level}</span>
                </li>
              ))}
            </ol>
            <nav className="mt-5 flex items-center justify-center gap-4" aria-label="Páginas del pase">
              <button type="button" className={styles.pager} disabled={page === 0} onClick={() => setPage((p) => p - 1)}><ChevronLeft size={16} aria-hidden="true" /> Anterior</button>
              <span className="flex gap-1.5" aria-hidden="true">
                {Array.from({ length: pages }, (_, i) => <span key={i} className={styles.dot} data-active={i === page} />)}
              </span>
              <button type="button" className={styles.pager} disabled={page === pages - 1} onClick={() => setPage((p) => p + 1)}>Siguiente <ChevronRight size={16} aria-hidden="true" /></button>
            </nav>
          </section>
        </>
      )}

      <div aria-live="polite" className="fixed bottom-6 left-1/2 z-[90] -translate-x-1/2">
        {message && <p className={styles.toast} data-tone={message.tone}>{message.text}</p>}
      </div>
    </main>
  );
}
