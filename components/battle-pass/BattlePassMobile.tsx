"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { Check, Clock, Lock, Star } from "lucide-react";
import AvatarCanvas from "@/components/avatar/AvatarCanvas";
import styles from "@/components/battle-pass/battle-pass-mobile.module.css";
import { sanitizeAvatarConfig, type AvatarConfig, type EquippedPiece, type LpcCatalog } from "@/lib/avatar/lpc-catalog";
import { formatCoins } from "@/lib/avatar/avatar-shop";

type Track = "free" | "premium";
export type MobileReward = {
  kind: "coins" | "offer";
  amount?: number;
  name: string;
  rarity: string;
  value?: number;
  offerId?: string;
  piece?: EquippedPiece;
  preview?: unknown;
};
export type MobileLevel = { level: number; stars: number; free: MobileReward; premium: MobileReward };
type Mission = { id: string; title: string; goal: number; stars: number };

type Props = {
  catalog: LpcCatalog | null;
  base: AvatarConfig | null;
  levels: MobileLevel[];
  missions: Mission[];
  missionProgress: Partial<Record<string, number>>;
  scenes: string[];
  stars: number;
  premium: boolean;
  signedIn: boolean;
  ready: boolean;
  claimed: (level: number, track: Track) => boolean;
  /** Premios personalizados: si ya tienes la pieza, el servidor te da otra. */
  swaps?: Record<string, MobileReward>;
  daysLeft: number;
  hoursLeft: number;
  busy: boolean;
  onClaim: (level: number, track: Track) => void;
};

const PER_PAGE = 3;
const RARITY_EN: Record<string, string> = { common: "Common", uncommon: "Uncommon", rare: "Rare", epic: "Epic", legendary: "Legendary", mythic: "Mythic" };

function stageConfig(catalog: LpcCatalog, reward: MobileReward, base: AvatarConfig): AvatarConfig {
  if (reward.preview) return sanitizeAvatarConfig(catalog, reward.preview) ?? base;
  if (reward.piece && catalog.items[reward.piece.id]) {
    const item = catalog.items[reward.piece.id];
    const bodyType = item.b.includes(base.bodyType) ? base.bodyType : "male";
    return sanitizeAvatarConfig(catalog, { ...base, bodyType, pieces: { ...base.pieces, [item.t]: reward.piece } }) ?? base;
  }
  return base;
}

function describe(r: MobileReward) {
  if (r.kind === "coins") return `Consigue ${formatCoins(r.amount ?? 0)} PeakCoins para gastar en el Mercado.`;
  if (r.preview) return "Atuendo completo para tu avatar.";
  return "Pieza de avatar desbloqueada.";
}

function Tile({ catalog, base, reward, locked, done, selected, featured, stars, onClick, label }: {
  catalog: LpcCatalog | null; base: AvatarConfig | null; reward: MobileReward; locked: boolean; done: boolean; selected: boolean; featured: boolean; stars: number; onClick: () => void; label: string;
}) {
  let art: React.ReactNode = null;
  if (reward.kind === "coins") {
    art = (
      <span className={styles.coins}>
        <Image src="/images/currency/peakcoin.webp" alt="" width={40} height={40} unoptimized style={{ imageRendering: "pixelated" }} />
        <span>x{formatCoins(reward.amount ?? 0)}</span>
      </span>
    );
  } else if (catalog && base) {
    art = <AvatarCanvas catalog={catalog} config={stageConfig(catalog, reward, base)} animation="idle" direction={2} scale={1} paused label={reward.name} />;
  }
  return (
    <div className={styles.tileWrap}>
      <button type="button" className={styles.tile} data-rarity={reward.rarity} aria-pressed={selected} data-done={done} onClick={onClick} aria-label={label}>
        {locked && <span className={styles.lock}><Lock size={11} aria-hidden="true" /></span>}
        {done && <span className={styles.done}><Check size={12} strokeWidth={3} aria-hidden="true" /></span>}
        <span className={styles.tileArt}>{art}</span>
        {featured && <span className={styles.featured}>Destacado</span>}
      </button>
      <span className={styles.cost}><Star size={12} fill="currentColor" aria-hidden="true" /> {stars}</span>
    </div>
  );
}

/**
 * El pase en el celular, como en el video de gamecode: escenario con tu
 * personaje vistiendo el premio, nombre y rareza, una tira de 3 premios que
 * avanza con Anterior / Siguiente (la escena cambia por página) y el botón
 * grande de abajo (Reclamar, Desbloquear o Consigue Premium).
 */
export default function BattlePassMobile(props: Props) {
  const { catalog, base, levels, stars, premium, claimed } = props;
  // Todos los premios en una sola fila: por nivel, primero el gratis y luego el premium.
  const rail = useMemo(() => levels.flatMap((l) => (["free", "premium"] as Track[]).map((track) => ({ level: l, track }))), [levels]);
  const firstPending = Math.max(0, rail.findIndex((r) => !claimed(r.level.level, r.track) && (r.track === "free" || premium)));
  const [tab, setTab] = useState<"rewards" | "missions">("rewards");
  const [selected, setSelected] = useState(firstPending);
  const [page, setPage] = useState(Math.floor(firstPending / PER_PAGE));
  const [fading, setFading] = useState(false);
  const touch = useRef<number | null>(null);
  const pages = Math.ceil(rail.length / PER_PAGE);
  const current = rail[selected] ?? rail[0];
  const reward = props.swaps?.[`${current.level.level}:${current.track}`] ?? current.level[current.track];
  const scene = props.scenes[Math.floor((page / pages) * props.scenes.length) % props.scenes.length];
  const total = levels.length;
  const reachedLevels = levels.filter((l) => stars >= l.stars).length;

  const go = (next: number) => {
    if (next < 0 || next >= pages || next === page) return;
    setFading(true);
    window.setTimeout(() => {
      setPage(next);
      setSelected(next * PER_PAGE);
      setFading(false);
    }, 180);
  };

  const done = claimed(current.level.level, current.track);
  const reached = stars >= current.level.stars;
  const needsPremium = current.track === "premium" && !premium;
  const prevPending = current.level.level > 1 && !claimed(current.level.level - 1, current.track);
  let cta: { label: string; kind: "premium" | "claim" | "locked" | "done" };
  if (!props.signedIn) cta = { label: "Inicia sesión", kind: "locked" };
  else if (done) cta = { label: "Obtenido", kind: "done" };
  else if (needsPremium) cta = { label: "Consigue Premium", kind: "premium" };
  else if (!props.ready) cta = { label: "El pase se activa pronto", kind: "locked" };
  else if (!reached) cta = { label: `Desbloquear · faltan ${current.level.stars - stars} ★`, kind: "locked" };
  else if (prevPending) cta = { label: `Reclama antes el nivel ${current.level.level - 1}`, kind: "locked" };
  else cta = { label: props.busy ? "Reclamando…" : "Reclamar", kind: "claim" };

  // Dots: una ventana de 6 alrededor de la página actual.
  const dotStart = Math.min(Math.max(0, page - 2), Math.max(0, pages - 6));
  const dots = Array.from({ length: Math.min(6, pages) }, (_, i) => dotStart + i);
  const trackLabel = reward.preview ? "Atuendo" : current.track === "premium" ? "Premium" : "Gratis";

  return (
    <div className={styles.mobile}>
      <header className={styles.head}>
        <h1 className={styles.title}>Pase de batalla</h1>
        <div className={styles.segment} role="tablist">
          <button type="button" role="tab" aria-selected={tab === "rewards"} onClick={() => setTab("rewards")}>Recompensas</button>
          <button type="button" role="tab" aria-selected={tab === "missions"} onClick={() => setTab("missions")}>
            Misiones
            <span className={styles.badge}>{props.missions.filter((m) => Number(props.missionProgress[m.id] ?? 0) < m.goal).length}</span>
          </button>
        </div>
      </header>
      <div className={styles.meta}>
        <span><Clock size={12} aria-hidden="true" /> {props.daysLeft}d {props.hoursLeft}h</span>
        <span>{reachedLevels}/{total}</span>
      </div>

      {tab === "rewards" ? (
        <>
          <section className={styles.stage} data-fading={fading}
            onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
            onTouchEnd={(e) => {
              if (touch.current === null) return;
              const dx = e.changedTouches[0].clientX - touch.current;
              touch.current = null;
              if (Math.abs(dx) > 50) go(page + (dx < 0 ? 1 : -1));
            }}>
            <Image src={scene} alt="" fill sizes="100vw" className={styles.scene} priority />
            <div className={styles.stageShade} aria-hidden="true" />
            <div className={styles.starPill}><Star size={14} fill="currentColor" aria-hidden="true" /> {formatCoins(stars)}</div>
            <span className={styles.chips}>estrellas disponibles</span>
            <div className={styles.hero}>
              {catalog && base && <AvatarCanvas catalog={catalog} config={stageConfig(catalog, reward, base)} animation="idle" direction={2} scale={4} label={`Tu personaje con ${reward.name}`} />}
            </div>
          </section>

          <section className={styles.info} data-fading={fading}>
            <div className={styles.tags}>
              <span className={styles.rarity} data-rarity={reward.rarity}>{RARITY_EN[reward.rarity] ?? reward.rarity}</span>
              <span className={styles.trackTag} data-track={current.track}>{trackLabel}</span>
            </div>
            <h2 className={styles.name}>{reward.name}</h2>
            <p className={styles.desc}>{describe(reward)}</p>

            <div className={styles.rail} data-fading={fading}>
              {rail.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE).map((r, i) => {
                const index = page * PER_PAGE + i;
                const rw = props.swaps?.[`${r.level.level}:${r.track}`] ?? r.level[r.track];
                return (
                  <Tile key={`${r.level.level}-${r.track}`} catalog={catalog} base={base} reward={rw}
                    locked={r.track === "premium" && !premium} done={claimed(r.level.level, r.track)} selected={index === selected}
                    featured={rw.rarity === "legendary" && r.track === "premium"} stars={r.level.stars}
                    label={`Nivel ${r.level.level}, ${r.track === "premium" ? "premium" : "gratis"}: ${rw.name}`}
                    onClick={() => setSelected(index)} />
                );
              })}
            </div>

            <nav className={styles.pager} aria-label="Páginas del pase">
              <button type="button" disabled={page === 0} onClick={() => go(page - 1)}>Anterior</button>
              <span className={styles.dots}>
                {dots.map((d) => <button key={d} type="button" data-active={d === page} aria-label={`Página ${d + 1}`} onClick={() => go(d)} />)}
              </span>
              <button type="button" disabled={page === pages - 1} onClick={() => go(page + 1)}>Siguiente</button>
            </nav>

            {cta.kind === "premium" ? (
              <Link href="/precios" className={styles.cta} data-kind="premium">{cta.label}</Link>
            ) : (
              <button type="button" className={styles.cta} data-kind={cta.kind} disabled={cta.kind !== "claim" || props.busy} onClick={() => props.onClaim(current.level.level, current.track)}>
                {cta.label}
              </button>
            )}
          </section>
        </>
      ) : (
        <section className={styles.missions}>
          {props.missions.map((m) => {
            const progress = Math.min(m.goal, Number(props.missionProgress[m.id] ?? 0));
            return (
              <div key={m.id} className={styles.mission} data-done={progress >= m.goal}>
                <div className={styles.missionTop}>
                  <span>{m.title}</span>
                  <span className={styles.missionStars}><Star size={12} fill="currentColor" aria-hidden="true" /> +{m.stars}</span>
                </div>
                <div className={styles.bar}><span style={{ width: `${(progress / m.goal) * 100}%` }} /></div>
                <span className={styles.missionCount}>{progress >= m.goal ? "Cumplida" : `${progress} de ${m.goal}`}</span>
              </div>
            );
          })}
          <Link href="/simulacros" className={styles.cta} data-kind="claim">Hacer un simulacro</Link>
        </section>
      )}
    </div>
  );
}
