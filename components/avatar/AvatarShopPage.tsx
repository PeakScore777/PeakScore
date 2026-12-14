"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, Lock, RotateCcw, Search, Shirt, X } from "lucide-react";
import AvatarCanvas from "@/components/avatar/AvatarCanvas";
import ItemThumbnail from "@/components/avatar/ItemThumbnail";
import styles from "@/components/avatar/avatar-studio.module.css";
import { ANIMATION_LABELS, addonLabel, type AvatarAnimation, type AvatarConfig, type AvatarDirection, type BodyType, type LpcCatalog } from "@/lib/avatar/lpc-catalog";
import { loadCatalog } from "@/lib/avatar/lpc-renderer";
import {
  RARITY_LABELS,
  formatCoins,
  loadShop,
  pieceOfferId,
  pieceRarity,
  type AvatarShop,
  type OwnershipResponse,
  type ShopCharacter,
  type ShopRarity,
} from "@/lib/avatar/avatar-shop";

const DRAFT_KEY = "peakscore.avatar.draft.v1";
const TABS = [
  { id: "personajes", label: "Personajes" },
  { id: "cabello", label: "Cabello" },
  { id: "ropa", label: "Ropa" },
  { id: "accesorios", label: "Accesorios" },
  { id: "equipo", label: "Equipo" },
  { id: "cuerpo", label: "Cuerpo" },
] as const;
type TabId = (typeof TABS)[number]["id"];
const PAGE_SIZE = 48;
const SORTS = [
  { id: "featured", label: "Destacados primero" },
  { id: "cheap", label: "Más baratos" },
  { id: "expensive", label: "Más caros" },
  { id: "name", label: "Por nombre" },
] as const;
type SortId = (typeof SORTS)[number]["id"];
const RARITY_ORDER: Record<ShopRarity, number> = { common: 0, rare: 1, epic: 2, legendary: 3 };

function RarityTag({ rarity }: { rarity: ShopRarity }) {
  return (
    <span className={styles.rarity} data-rarity={rarity}>
      <span aria-hidden="true" />
      {RARITY_LABELS[rarity]}
    </span>
  );
}

function CoinAmount({ value, struck }: { value: number; struck?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${struck ? "text-[var(--sage)] line-through decoration-2" : ""}`}>
      {!struck && <Image src="/images/currency/peakcoin.webp" alt="" width={18} height={18} unoptimized style={{ imageRendering: "pixelated" }} />}
      {formatCoins(value)}
    </span>
  );
}

export default function AvatarShopPage() {
  const router = useRouter();
  const [catalog, setCatalog] = useState<LpcCatalog | null>(null);
  const [shop, setShop] = useState<AvatarShop | null>(null);
  const [ownership, setOwnership] = useState<OwnershipResponse>({ coins: 0, ownedOffers: [], ownedItems: [], shopReady: false });
  const [signedIn, setSignedIn] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useState<TabId>("personajes");
  const [groupId, setGroupId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState("all");
  const [race, setRace] = useState("all");
  const [sort, setSort] = useState<SortId>("featured");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [hovered, setHovered] = useState<string | null>(null);
  const [rarity, setRarity] = useState<ShopRarity | "all">("all");
  const [openCharacter, setOpenCharacter] = useState<ShopCharacter | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [buying, setBuying] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [loadedCatalog, loadedShop] = await Promise.all([loadCatalog(), loadShop()]);
        if (cancelled) return;
        setCatalog(loadedCatalog);
        setShop(loadedShop);
      } catch {
        if (!cancelled) setLoadError("No se pudo abrir la tienda. Revisa tu conexión y recarga la página.");
        return;
      }
      try {
        const res = await fetch("/api/profile/avatar", { cache: "no-store" });
        if (res.status === 401) { if (!cancelled) setSignedIn(false); return; }
        if (!res.ok) return;
        const body = (await res.json()) as Partial<OwnershipResponse>;
        if (!cancelled) {
          setOwnership({
            coins: Number(body.coins ?? 0),
            ownedOffers: body.ownedOffers ?? [],
            ownedItems: body.ownedItems ?? [],
            shopReady: Boolean(body.shopReady),
          });
        }
      } catch {
        /* sin conexión: la tienda se muestra pero no se puede comprar */
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!message) return;
    const id = window.setTimeout(() => setMessage(null), 4500);
    return () => window.clearTimeout(id);
  }, [message]);

  const ownedOffers = new Set(ownership.ownedOffers);
  const ownedItems = new Set([...(shop?.free ?? []), ...ownership.ownedItems]);

  const category = catalog?.categories.find((c) => c.id === tab);
  const activeGroup = category?.groups.find((g) => g.id === groupId) ?? category?.groups[0];

  const term = query.trim().toLocaleLowerCase("es");
  const pieceSource = !catalog || !shop || tab === "personajes"
    ? []
    : term
      ? catalog.categories.flatMap((c) => c.groups.flatMap((g) => g.items))
      : activeGroup?.items ?? [];
  const pieces = pieceSource.filter((id) => shop?.piecePrices[id] !== undefined && (!term || catalog?.items[id].n.toLocaleLowerCase("es").includes(term)));

  const characterFamilies = [...new Set((shop?.characters ?? []).map((c) => c.family).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
  const characterRaces = [...new Set((shop?.characters ?? []).map((c) => c.race).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
  const characters = (shop?.characters ?? [])
    .filter((c) => (family === "all" || c.family === family) && (race === "all" || c.race === race))
    .filter((c) => !term || `${c.name} ${c.family ?? ""} ${c.race ?? ""} ${c.tagline}`.toLocaleLowerCase("es").includes(term))
    .sort((a, b) => {
      if (sort === "cheap") return a.price - b.price;
      if (sort === "expensive") return b.price - a.price;
      if (sort === "name") return a.name.localeCompare(b.name, "es");
      return Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity] || 0;
    });
  const resetPaging = () => setVisible(PAGE_SIZE);

  const purchase = async (offerId: string, label: string) => {
    setBuying(offerId);
    setConfirming(null);
    try {
      const res = await fetch("/api/shop/avatar/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offerId }),
      });
      const body = (await res.json().catch(() => ({}))) as Partial<OwnershipResponse> & { error?: string; alreadyOwned?: boolean };
      if (!res.ok) {
        setMessage({ tone: "error", text: body.error ?? "No se pudo completar la compra." });
        return;
      }
      setOwnership({
        coins: Number(body.coins ?? ownership.coins),
        ownedOffers: body.ownedOffers ?? ownership.ownedOffers,
        ownedItems: body.ownedItems ?? ownership.ownedItems,
        shopReady: true,
      });
      setMessage({ tone: "ok", text: body.alreadyOwned ? `${label} ya era tuyo.` : `${label} ya es tuyo. Sus piezas están desbloqueadas en tu Avatar.` });
    } catch {
      setMessage({ tone: "error", text: "Sin conexión. No se descontaron PeakCoins." });
    } finally {
      setBuying(null);
    }
  };

  const tryOn = (character: ShopCharacter) => {
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(character.preview));
    } catch {
      /* sin almacenamiento: se abre el editor normal */
    }
    router.push("/perfil/avatar");
  };

  if (loadError) {
    return (
      <main className={`${styles.studio} mx-auto max-w-xl px-6 py-24 text-center`}>
        <p className={`${styles.display} text-lg`}>La tienda no abrió</p>
        <p className="mt-3 text-[var(--sage)]">{loadError}</p>
      </main>
    );
  }

  if (!catalog || !shop) {
    return (
      <main className={`${styles.studio} grid min-h-[70vh] place-items-center`} aria-busy="true">
        <p className={`${styles.display} text-sm text-[var(--sage)]`}>Abriendo la tienda…</p>
      </main>
    );
  }

  const canBuy = signedIn && ownership.shopReady;

  const rarityOk = (r: ShopRarity) => rarity === "all" || r === rarity;
  const visibleCharacters = characters.filter((c) => rarityOk(c.rarity));
  const visiblePieces = pieces.filter((id) => rarityOk(pieceRarity(shop.piecePrices[id])));
  const sparks = [[18, 70], [74, 64], [62, 82], [30, 84], [84, 40]];

  return (
    <main className={`${styles.studio} ${styles.shop} px-4 pb-12 pt-6 sm:px-6 lg:px-8`}>
      <div className="mx-auto grid max-w-[1400px] gap-6 lg:grid-cols-[260px_1fr]">
        {/* ------------------------------------------------ Barra lateral */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          <div className={`${styles.sideBox} flex items-center justify-between gap-3 px-5 py-4`}>
            <span className={`${styles.display} inline-flex items-center gap-2 text-xl text-[var(--cyan)]`} aria-label={`${formatCoins(ownership.coins)} PeakCoins`}>
              <Image src="/images/currency/peakcoin.webp" alt="" width={22} height={22} unoptimized style={{ imageRendering: "pixelated" }} />
              {formatCoins(ownership.coins)}
            </span>
            <Link href="/perfil/avatar" className="inline-flex items-center gap-1.5 text-sm text-[var(--ink-soft)] hover:text-white">
              <Shirt size={15} aria-hidden="true" /> Mi avatar
            </Link>
          </div>

          <nav className={styles.sideBox} aria-label="Categoría">
            <h2 className={styles.sideTitle}>Categoría</h2>
            <div className="flex flex-col gap-1 p-2">
              {TABS.map((t) => (
                <button key={t.id} type="button" className={styles.sideItem} aria-pressed={tab === t.id}
                  onClick={() => { setTab(t.id); setGroupId(null); setQuery(""); resetPaging(); }}>
                  {t.label}
                </button>
              ))}
            </div>
          </nav>

          <div className={styles.sideBox} role="group" aria-label="Rareza">
            <h2 className={styles.sideTitle}>Rareza</h2>
            <div className="flex flex-col gap-1 p-2">
              {(["all", "common", "rare", "epic", "legendary"] as const).map((r) => (
                <button key={r} type="button" className={styles.sideItem} aria-pressed={rarity === r} onClick={() => { setRarity(r); resetPaging(); }}>
                  {r === "all" ? "Todas" : <span className="pl-4">{RARITY_LABELS[r]}</span>}
                </button>
              ))}
            </div>
          </div>

          {tab === "personajes" && (
            <div className={`${styles.sideBox} flex flex-col gap-3 p-4`}>
              <label className="flex flex-col gap-1.5 text-sm text-[var(--ink-soft)]">
                Estilo
                <select className={styles.shopSelect} value={family} onChange={(e) => { setFamily(e.target.value); resetPaging(); }}>
                  <option value="all">Todos</option>
                  {characterFamilies.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-sm text-[var(--ink-soft)]">
                Raza
                <select className={styles.shopSelect} value={race} onChange={(e) => { setRace(e.target.value); resetPaging(); }}>
                  <option value="all">Todas</option>
                  {characterRaces.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-sm text-[var(--ink-soft)]">
                Orden
                <select className={styles.shopSelect} value={sort} onChange={(e) => { setSort(e.target.value as SortId); resetPaging(); }}>
                  {SORTS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                </select>
              </label>
            </div>
          )}
        </aside>

        {/* ------------------------------------------------ Contenido */}
        <section className="min-w-0">
          <div className="flex flex-wrap items-center gap-4">
            <h1 className={`${styles.display} text-2xl sm:text-3xl`}>Tienda</h1>
            <label className="relative ml-auto flex min-w-[220px] flex-1 items-center sm:max-w-[320px]">
              <span className="sr-only">{tab === "personajes" ? "Buscar personajes" : "Buscar piezas"}</span>
              <Search size={16} className="pointer-events-none absolute left-3 text-[var(--ink-soft)]" aria-hidden="true" />
              <input type="search" value={query} className={styles.shopSearch}
                onChange={(e) => { setQuery(e.target.value); resetPaging(); }}
                placeholder={tab === "personajes" ? "Buscar: pirata, orco, carmesí…" : "Buscar: alas, katana, corona…"} />
            </label>
          </div>

          <div aria-live="polite" className="mt-2 min-h-6 text-sm">
            {!signedIn && <p className="text-[var(--ink-soft)]">Inicia sesión para comprar con tus PeakCoins.</p>}
            {message && <p className={message.tone === "ok" ? "text-[#7fd1a1]" : "text-[#ffb4a9]"}>{message.text}</p>}
          </div>

          {tab !== "personajes" && !query && category && (
            <div className={`${styles.scroll} -mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1`} role="group" aria-label={`Secciones de ${category.label}`}>
              {category.groups.map((group) => (
                <button key={group.id} type="button" className={styles.sideItem} style={{ width: "auto", whiteSpace: "nowrap" }} aria-pressed={group.id === activeGroup?.id} onClick={() => setGroupId(group.id)}>
                  {group.label}
                </button>
              ))}
            </div>
          )}

          {tab === "personajes" ? (
            <>
              <p className="mb-4 text-sm text-[var(--ink-soft)]">
                {visibleCharacters.length === shop.characters.length ? `${formatCoins(visibleCharacters.length)} personajes` : `${formatCoins(visibleCharacters.length)} de ${formatCoins(shop.characters.length)} personajes`}
              </p>
              {visibleCharacters.length === 0 && <p className="py-10 text-center text-[var(--ink-soft)]">Ningún personaje coincide. Quita un filtro o prueba otra palabra.</p>}
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-5">
                {visibleCharacters.slice(0, visible).map((character) => {
                  const owned = ownedOffers.has(character.id);
                  return (
                    <li key={character.id}>
                      <article className={styles.shopCard} data-owned={owned}
                        onPointerEnter={() => setHovered(character.id)}
                        onPointerLeave={() => setHovered((h) => (h === character.id ? null : h))}>
                        <h2 className={styles.shopName} title={character.name}>{character.name}</h2>
                        <button type="button" className={styles.shopStage} data-rarity={character.rarity} onClick={() => setOpenCharacter(character)} aria-label={`Ver ${character.name}`}>
                          {character.featured && <span className={styles.ribbon}>Destacado</span>}
                          {sparks.map(([x, y], i) => <span key={i} className={styles.spark} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.3}s` }} aria-hidden="true" />)}
                          <AvatarCanvas catalog={catalog} config={character.preview} animation={hovered === character.id ? "walk" : "idle"} paused={hovered !== character.id} direction={2} scale={2} label={character.name} />
                        </button>
                        <div className={styles.shopMeta}>
                          <span className={styles.rarityText} data-rarity={character.rarity}>{RARITY_LABELS[character.rarity]}</span>
                          <span>{character.items.length} pzas</span>
                        </div>
                        <button type="button" className={styles.priceButton} data-owned={owned} onClick={() => setOpenCharacter(character)}>
                          {owned ? <><Check size={16} aria-hidden="true" /> Tuyo</> : <CoinAmount value={character.price} />}
                        </button>
                      </article>
                    </li>
                  );
                })}
              </ul>
              {visible < visibleCharacters.length && (
                <div className="mt-8 flex justify-center">
                  <button type="button" className={styles.priceButton} style={{ width: "auto", padding: "0 28px" }} onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                    Ver {Math.min(PAGE_SIZE, visibleCharacters.length - visible)} más
                  </button>
                </div>
              )}
            </>
          ) : visiblePieces.length === 0 ? (
            <p className="py-10 text-center text-[var(--ink-soft)]">
              {query ? "Ninguna pieza se llama así. Prueba otra palabra." : rarity !== "all" ? "No hay piezas de esa rareza en esta sección." : "Todo lo de esta sección ya viene gratis con tu personaje."}
            </p>
          ) : (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-4">
              {visiblePieces.map((id) => {
                const item = catalog.items[id];
                const price = shop.piecePrices[id];
                const r = pieceRarity(price);
                const owned = ownedItems.has(id);
                const offerId = pieceOfferId(id);
                const bodyType: BodyType = item.b.includes("male") ? "male" : item.b[0];
                const context: AvatarConfig = { ...shop.starter, bodyType };
                return (
                  <li key={id}>
                    <article className={styles.shopCard} data-owned={owned}>
                      <h2 className={styles.shopName} title={item.n}>{item.n}</h2>
                      <div className={styles.shopStage} data-rarity={r} style={{ cursor: "default" }}>
                        {sparks.slice(0, 3).map(([x, y], i) => <span key={i} className={styles.spark} style={{ left: `${x}%`, top: `${y}%` }} aria-hidden="true" />)}
                        <ItemThumbnail catalog={catalog} config={context} itemId={id} size={88} />
                      </div>
                      <div className={styles.shopMeta}>
                        <span className={styles.rarityText} data-rarity={r}>{RARITY_LABELS[r]}</span>
                        {item.nd && <span title={addonLabel(item) ?? undefined}>Complemento</span>}
                      </div>
                      {owned ? (
                        <span className={styles.priceButton} data-owned="true"><Check size={16} aria-hidden="true" /> Tuya</span>
                      ) : (
                        <button type="button" className={styles.priceButton} data-confirm={confirming === offerId}
                          disabled={!canBuy || buying !== null || ownership.coins < price}
                          title={item.nd ? addonLabel(item) ?? undefined : ownership.coins < price ? `Te faltan ${formatCoins(price - ownership.coins)} PeakCoins` : undefined}
                          onClick={() => (confirming === offerId ? void purchase(offerId, item.n) : setConfirming(offerId))}>
                          {buying === offerId ? "Comprando…" : confirming === offerId ? "Confirmar" : <CoinAmount value={price} />}
                        </button>
                      )}
                    </article>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {openCharacter && (
        <CharacterDialog
          catalog={catalog}
          character={openCharacter}
          owned={ownedOffers.has(openCharacter.id)}
          ownedItems={ownedItems}
          coins={ownership.coins}
          canBuy={canBuy}
          buying={buying === openCharacter.id}
          onBuy={() => void purchase(openCharacter.id, openCharacter.name)}
          onTryOn={() => tryOn(openCharacter)}
          onClose={() => setOpenCharacter(null)}
        />
      )}
    </main>
  );
}

type CharacterDialogProps = {
  catalog: LpcCatalog;
  character: ShopCharacter;
  owned: boolean;
  ownedItems: Set<string>;
  coins: number;
  canBuy: boolean;
  buying: boolean;
  onBuy: () => void;
  onTryOn: () => void;
  onClose: () => void;
};

function CharacterDialog({ catalog, character, owned, ownedItems, coins, canBuy, buying, onBuy, onTryOn, onClose }: CharacterDialogProps) {
  const [animation, setAnimation] = useState<AvatarAnimation>("walk");
  const [direction, setDirection] = useState<AvatarDirection>(2);
  const [confirming, setConfirming] = useState(false);
  const missing = coins < character.price ? character.price - coins : 0;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-[#050b09cc] p-4" role="dialog" aria-modal="true" aria-labelledby="shop-character-title" onClick={onClose}>
      <div className={`${styles.frame} ${styles.scroll} grid max-h-[90vh] w-full max-w-4xl gap-6 overflow-y-auto p-5 sm:p-6 md:grid-cols-[320px_1fr]`} onClick={(e) => e.stopPropagation()}>
        <div>
          <div className={`${styles.stage} flex h-[300px] items-end justify-center`}>
            <span className={styles.stars} aria-hidden="true" />
            <span className={styles.floor} aria-hidden="true" />
            <span className={styles.lanternGlow} aria-hidden="true" />
            <div className="relative z-[1] mb-[4%]">
              <AvatarCanvas catalog={catalog} config={character.preview} animation={animation} direction={direction} scale={3} label={character.name} />
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {(["idle", "walk", "run"] as AvatarAnimation[]).map((anim) => (
              <button key={anim} type="button" aria-pressed={animation === anim} className={`${styles.button} ${animation === anim ? styles.toggleOn : ""} px-3 text-[11px]`} onClick={() => setAnimation(anim)}>
                {ANIMATION_LABELS[anim]}
              </button>
            ))}
            <button type="button" className={`${styles.button} px-3`} aria-label="Girar" onClick={() => setDirection((d) => (((d + 1) % 4) as AvatarDirection))}>
              <RotateCcw size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex min-w-0 flex-col">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <RarityTag rarity={character.rarity} />
                {character.season && <span className={styles.season}>{character.season}</span>}
              </div>
              <h2 id="shop-character-title" className={`${styles.display} mt-2 text-xl`}>{character.name}</h2>
              <p className="mt-1 text-[15px] text-[var(--sage)]">{character.tagline}</p>
            </div>
            <button type="button" className={styles.button} aria-label="Cerrar" onClick={onClose} autoFocus>
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          <h3 className={`${styles.display} mb-3 mt-6 text-xs text-[var(--sage)]`}>Incluye</h3>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-3">
            {character.items.map((id) => (
              <li key={id}>
                <div className={`${styles.slot} h-full`} data-equipped={ownedItems.has(id)}>
                  <span className={styles.slotArt}>
                    <ItemThumbnail catalog={catalog} config={character.preview} itemId={id} variant={Object.values(character.preview.pieces).find((p) => p.id === id)?.variant} colors={Object.values(character.preview.pieces).find((p) => p.id === id)?.colors} size={56} />
                  </span>
                  <span className={styles.slotName}>{catalog.items[id]?.n ?? id}</span>
                  {catalog.items[id]?.nd && <span className={styles.addon}>Complemento</span>}
                  {ownedItems.has(id) && <span className={styles.owned}><Check size={11} aria-hidden="true" /> Tuya</span>}
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-6">
            {owned ? (
              <span className={styles.owned}><Check size={12} aria-hidden="true" /> Ya es tuyo</span>
            ) : (
              <div className={`${styles.display} text-[var(--lantern)]`}>
                <CoinAmount value={character.price} />
                <p className="mt-1 text-[11px] text-[var(--sage)]">
                  Sueltas valen <CoinAmount value={character.fullPrice} struck />
                </p>
              </div>
            )}
            <div className="flex flex-wrap gap-3">
              <button type="button" className={styles.button} onClick={onTryOn}>
                <Shirt size={16} aria-hidden="true" /> {owned ? "Ponérmelo" : "Probármelo"}
              </button>
              {!owned && (
                <button
                  type="button"
                  className={`${styles.button} ${styles.primary}`}
                  disabled={!canBuy || buying || missing > 0}
                  onClick={() => (confirming ? onBuy() : setConfirming(true))}
                >
                  {missing > 0 ? (
                    <><Lock size={14} aria-hidden="true" /> Te faltan {formatCoins(missing)}</>
                  ) : buying ? "Comprando…" : confirming ? `Confirmar compra` : "Comprar personaje"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
