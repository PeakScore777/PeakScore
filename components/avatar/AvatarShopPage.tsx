"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, Check, ChevronDown, Lock, RotateCcw, Search, Shirt, X } from "lucide-react";
import AvatarCanvas from "@/components/avatar/AvatarCanvas";
import ItemThumbnail from "@/components/avatar/ItemThumbnail";
import styles from "@/components/avatar/avatar-studio.module.css";
import {
  ANIMATION_LABELS,
  addonLabel,
  sanitizeAvatarConfig,
  type AvatarAnimation,
  type AvatarConfig,
  type AvatarDirection,
  type BodyType,
  type LpcCatalog,
} from "@/lib/avatar/lpc-catalog";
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
const CATEGORIES = [
  { id: "personajes", label: "Personajes" },
  { id: "cabello", label: "Cabello" },
  { id: "ropa", label: "Ropa" },
  { id: "accesorios", label: "Accesorios" },
  { id: "equipo", label: "Equipo" },
  { id: "cuerpo", label: "Cuerpo" },
] as const;
type CategoryId = (typeof CATEGORIES)[number]["id"];
const PAGE_SIZE = 48;
const SORTS = [
  { id: "relevance", label: "Ordenar por relevancia" },
  { id: "cheap", label: "Precio: menor a mayor" },
  { id: "expensive", label: "Precio: mayor a menor" },
  { id: "name", label: "Ordenar por nombre" },
] as const;
type SortId = (typeof SORTS)[number]["id"];
const PRICES = [
  { id: "all", label: "Cualquier precio", min: 0, max: Infinity },
  { id: "low", label: "Hasta 100", min: 0, max: 100 },
  { id: "mid", label: "100 a 500", min: 100, max: 500 },
  { id: "high", label: "500 a 1.000", min: 500, max: 1000 },
  { id: "top", label: "Más de 1.000", min: 1000, max: Infinity },
] as const;
type PriceId = (typeof PRICES)[number]["id"];
const RARITY_ORDER: Record<ShopRarity, number> = { common: 0, rare: 1, epic: 2, legendary: 3 };

type Selection = { kind: "piece" | "character"; id: string } | null;

function CoinAmount({ value, struck }: { value: number; struck?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${struck ? "line-through opacity-60" : ""}`}>
      {!struck && <Image src="/images/currency/peakcoin.webp" alt="" width={18} height={18} unoptimized style={{ imageRendering: "pixelated" }} />}
      {formatCoins(value)}
    </span>
  );
}

/** Filtro en forma de pastilla, como los del mercado. */
function FilterSelect<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { id: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <label className={styles.pill}>
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
      <ChevronDown size={16} aria-hidden="true" />
    </label>
  );
}

/** Lee ?pieza= o ?personaje= de la dirección. */
function selectionFromUrl(): Selection {
  const params = new URLSearchParams(window.location.search);
  const piece = params.get("pieza");
  const character = params.get("personaje");
  if (piece) return { kind: "piece", id: piece };
  if (character) return { kind: "character", id: character };
  return null;
}

/** Pone una pieza sobre el avatar del estudiante (con una base de muestra si es un complemento). */
function wearPiece(catalog: LpcCatalog, base: AvatarConfig, itemId: string): { config: AvatarConfig; sampleBase: boolean } {
  const item = catalog.items[itemId];
  const bodyType: BodyType = item.b.includes(base.bodyType) ? base.bodyType : item.b.includes("male") ? "male" : item.b[0];
  const config: AvatarConfig = { ...base, bodyType, animation: "idle", pieces: { ...base.pieces } };
  let sampleBase = false;
  if (item.nd && !config.pieces[item.nd]) {
    // La base cuyo nombre más se parece al del complemento (p. ej. el ribete dentado va con el escudo dentado).
    const shared = (id: string) => { let n = 0; while (n < id.length && id[n] === itemId[n]) n++; return n; };
    const baseId = Object.keys(catalog.items)
      .filter((id) => {
        const candidate = catalog.items[id];
        return candidate.t === item.nd && candidate.b.includes(bodyType) && !candidate.nd && (!item.rq || item.rq.every((tag) => candidate.tg?.includes(tag)));
      })
      .sort((x, y) => shared(y) - shared(x))[0];
    if (baseId) {
      const baseItem = catalog.items[baseId];
      config.pieces[item.nd] = { id: baseId, ...(baseItem.v ? { variant: baseItem.v[0].id } : {}) };
      sampleBase = true;
    }
  }
  config.pieces[item.t] = { id: itemId, ...(item.v ? { variant: item.v[0].id } : {}) };
  return { config, sampleBase };
}

export default function AvatarShopPage() {
  const router = useRouter();
  const [catalog, setCatalog] = useState<LpcCatalog | null>(null);
  const [shop, setShop] = useState<AvatarShop | null>(null);
  const [myAvatar, setMyAvatar] = useState<AvatarConfig | null>(null);
  const [ownership, setOwnership] = useState<OwnershipResponse>({ coins: 0, ownedOffers: [], ownedItems: [], shopReady: false });
  const [signedIn, setSignedIn] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [category, setCategory] = useState<CategoryId>("personajes");
  const [groupId, setGroupId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState("all");
  const [race, setRace] = useState("all");
  const [rarity, setRarity] = useState<ShopRarity | "all">("all");
  const [price, setPrice] = useState<PriceId>("all");
  const [sort, setSort] = useState<SortId>("relevance");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [selection, setSelection] = useState<Selection>(null);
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
        setSelection(selectionFromUrl());
        try {
          const res = await fetch("/api/profile/avatar", { cache: "no-store" });
          if (res.status === 401) { if (!cancelled) setSignedIn(false); return; }
          if (!res.ok) return;
          const body = (await res.json()) as Partial<OwnershipResponse> & { config?: unknown };
          if (cancelled) return;
          setOwnership({
            coins: Number(body.coins ?? 0),
            ownedOffers: body.ownedOffers ?? [],
            ownedItems: body.ownedItems ?? [],
            shopReady: Boolean(body.shopReady),
          });
          if (body.config) setMyAvatar(sanitizeAvatarConfig(loadedCatalog, body.config));
        } catch {
          /* sin conexión: se puede mirar pero no comprar */
        }
      } catch {
        if (!cancelled) setLoadError("No se pudo abrir la tienda. Revisa tu conexión y recarga la página.");
      }
    })();
    const onPop = () => setSelection(selectionFromUrl());
    window.addEventListener("popstate", onPop);
    return () => { cancelled = true; window.removeEventListener("popstate", onPop); };
  }, []);

  useEffect(() => {
    if (!message) return;
    const id = window.setTimeout(() => setMessage(null), 4500);
    return () => window.clearTimeout(id);
  }, [message]);

  const open = (next: Selection) => {
    const url = next ? `?${next.kind === "piece" ? "pieza" : "personaje"}=${encodeURIComponent(next.id)}` : window.location.pathname;
    window.history.pushState(null, "", url);
    setSelection(next);
    window.scrollTo({ top: 0 });
  };

  const purchase = async (offerId: string, label: string) => {
    setBuying(offerId);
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
      setMessage({ tone: "ok", text: body.alreadyOwned ? `${label} ya era tuyo.` : `${label} ya es tuyo. Lo encuentras en tu Avatar.` });
    } catch {
      setMessage({ tone: "error", text: "Sin conexión. No se descontaron PeakCoins." });
    } finally {
      setBuying(null);
    }
  };

  const useInEditor = (config: AvatarConfig) => {
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(config));
    } catch {
      /* sin almacenamiento: se abre el editor normal */
    }
    router.push("/perfil/avatar");
  };

  if (loadError) {
    return (
      <main className={`${styles.studio} ${styles.shop} mx-auto max-w-xl px-6 py-24 text-center`}>
        <p className={`${styles.display} text-lg`}>La tienda no abrió</p>
        <p className="mt-3 text-[var(--ink-soft)]">{loadError}</p>
      </main>
    );
  }

  if (!catalog || !shop) {
    return (
      <main className={`${styles.studio} ${styles.shop} grid min-h-[70vh] place-items-center`} aria-busy="true">
        <p className={`${styles.display} text-sm text-[var(--ink-soft)]`}>Abriendo la tienda…</p>
      </main>
    );
  }

  const ownedOffers = new Set(ownership.ownedOffers);
  const ownedItems = new Set([...shop.free, ...ownership.ownedItems]);
  const canBuy = signedIn && ownership.shopReady;
  const baseAvatar = myAvatar ?? shop.starter;
  const term = query.trim().toLocaleLowerCase("es");
  const priceRange = PRICES.find((p) => p.id === price) ?? PRICES[0];
  const passes = (r: ShopRarity, value: number) => (rarity === "all" || r === rarity) && value >= priceRange.min && value < priceRange.max;

  // Listado
  const catalogCategory = catalog.categories.find((c) => c.id === category);
  const activeGroup = catalogCategory?.groups.find((g) => g.id === groupId);
  const families = [...new Set(shop.characters.map((c) => c.family).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
  const races = [...new Set(shop.characters.map((c) => c.race).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));

  const characters = category !== "personajes" ? [] : shop.characters
    .filter((c) => (family === "all" || c.family === family) && (race === "all" || c.race === race) && passes(c.rarity, c.price))
    .filter((c) => !term || `${c.name} ${c.family ?? ""} ${c.race ?? ""} ${c.tagline}`.toLocaleLowerCase("es").includes(term))
    .sort((a, b) => {
      if (sort === "cheap") return a.price - b.price;
      if (sort === "expensive") return b.price - a.price;
      if (sort === "name") return a.name.localeCompare(b.name, "es");
      return Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity];
    });

  const groupsToShow = category === "personajes" ? [] : term ? catalog.categories.flatMap((c) => c.groups) : activeGroup ? [activeGroup] : catalogCategory?.groups ?? [];
  const pieceIds = [...new Set(groupsToShow.flatMap((g) => g.items))]
    .filter((id) => shop.piecePrices[id] !== undefined && passes(pieceRarity(shop.piecePrices[id]), shop.piecePrices[id]))
    .filter((id) => !term || catalog.items[id].n.toLocaleLowerCase("es").includes(term))
    .sort((a, b) => {
      if (sort === "cheap") return shop.piecePrices[a] - shop.piecePrices[b];
      if (sort === "expensive") return shop.piecePrices[b] - shop.piecePrices[a];
      if (sort === "name") return catalog.items[a].n.localeCompare(catalog.items[b].n, "es");
      return 0;
    });

  const resultCount = category === "personajes" ? characters.length : pieceIds.length;
  const reset = () => setVisible(PAGE_SIZE);

  // Ficha
  const selectedCharacter = selection?.kind === "character" ? shop.characters.find((c) => c.id === selection.id) : undefined;
  const selectedPiece = selection?.kind === "piece" && catalog.items[selection.id] && shop.piecePrices[selection.id] !== undefined ? selection.id : undefined;
  const shared = { catalog, shop, baseAvatar, ownedItems, coins: ownership.coins, canBuy, signedIn, onUse: useInEditor, onOpen: open };

  return (
    <main className={`${styles.studio} ${styles.shop} px-4 pb-16 pt-6 sm:px-6 lg:px-8`}>
      <div className="mx-auto max-w-[1400px]">
        <div aria-live="polite" className="fixed bottom-6 left-1/2 z-[90] -translate-x-1/2">
          {message && <p className={styles.toast} data-tone={message.tone}>{message.text}</p>}
        </div>

        {selectedPiece ? (
          <PieceDetail
            key={selectedPiece}
            {...shared}
            itemId={selectedPiece}
            owned={ownedItems.has(selectedPiece)}
            buying={buying === pieceOfferId(selectedPiece)}
            onBuy={() => void purchase(pieceOfferId(selectedPiece), catalog.items[selectedPiece].n)}
          />
        ) : selectedCharacter ? (
          <CharacterDetail
            key={selectedCharacter.id}
            {...shared}
            character={selectedCharacter}
            owned={ownedOffers.has(selectedCharacter.id)}
            ownedOffers={ownedOffers}
            buying={buying === selectedCharacter.id}
            onBuy={() => void purchase(selectedCharacter.id, selectedCharacter.name)}
          />
        ) : (
          <>
            <header className="flex flex-wrap items-center gap-3">
              <h1 className={`${styles.display} mr-auto text-3xl sm:text-4xl`}>Tienda</h1>
              <label className="relative flex min-w-[220px] flex-1 items-center sm:max-w-[380px]">
                <span className="sr-only">Buscar</span>
                <Search size={17} className="pointer-events-none absolute left-3.5 text-[var(--ink-soft)]" aria-hidden="true" />
                <input type="search" value={query} className={styles.shopSearch} placeholder="Buscar"
                  onChange={(e) => { setQuery(e.target.value); reset(); }} />
              </label>
              <FilterSelect label="Categoría" value={category} options={CATEGORIES}
                onChange={(v) => { setCategory(v); setGroupId(null); reset(); }} />
              <span className={styles.coinPill} aria-label={`${formatCoins(ownership.coins)} PeakCoins`}>
                <Image src="/images/currency/peakcoin.webp" alt="" width={20} height={20} unoptimized style={{ imageRendering: "pixelated" }} />
                {formatCoins(ownership.coins)}
              </span>
              <Link href="/perfil/avatar" className={styles.pillLink}><Shirt size={16} aria-hidden="true" /> Mi avatar</Link>
            </header>

            <div className={`${styles.scroll} mt-5 flex items-center gap-3 overflow-x-auto pb-1`}>
              {category !== "personajes" && (activeGroup ? (
                <button type="button" className={styles.chipActive} onClick={() => { setGroupId(null); reset(); }} aria-label={`Quitar filtro ${activeGroup.label}`}>
                  {activeGroup.label} <X size={15} aria-hidden="true" />
                </button>
              ) : (
                <FilterSelect label="Sección" value="" options={[{ id: "", label: `Todo en ${catalogCategory?.label ?? ""}` }, ...(catalogCategory?.groups ?? []).map((g) => ({ id: g.id, label: g.label }))]}
                  onChange={(v) => { setGroupId(v || null); reset(); }} />
              ))}
              {category === "personajes" && (
                <>
                  <FilterSelect label="Estilo" value={family} options={[{ id: "all", label: "Todos los estilos" }, ...families.map((f) => ({ id: f, label: f }))]} onChange={(v) => { setFamily(v); reset(); }} />
                  <FilterSelect label="Raza" value={race} options={[{ id: "all", label: "Todas las razas" }, ...races.map((r) => ({ id: r, label: r }))]} onChange={(v) => { setRace(v); reset(); }} />
                </>
              )}
              <FilterSelect label="Precio" value={price} options={PRICES} onChange={(v) => { setPrice(v); reset(); }} />
              <FilterSelect<ShopRarity | "all"> label="Rareza" value={rarity} options={[{ id: "all", label: "Cualquier rareza" }, ...(["common", "rare", "epic", "legendary"] as const).map((r) => ({ id: r, label: RARITY_LABELS[r] }))]} onChange={(v) => { setRarity(v); reset(); }} />
              <FilterSelect label="Ordenar" value={sort} options={SORTS} onChange={(v) => { setSort(v); reset(); }} />
            </div>

            <p className="mt-4 text-sm text-[var(--ink-soft)]">
              {!signedIn ? "Inicia sesión para comprar con tus PeakCoins. " : ""}
              {formatCoins(resultCount)} {category === "personajes" ? "personajes" : "piezas"}
            </p>

            {resultCount === 0 ? (
              <p className="py-16 text-center text-[var(--ink-soft)]">Nada coincide con esos filtros. Quita alguno o busca otra palabra.</p>
            ) : (
              <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-x-5 gap-y-7">
                {category === "personajes"
                  ? characters.slice(0, visible).map((c) => (
                    <li key={c.id}>
                      <CharacterTile catalog={catalog} character={c} owned={ownedOffers.has(c.id)} onOpen={() => open({ kind: "character", id: c.id })} />
                    </li>
                  ))
                  : pieceIds.slice(0, visible).map((id) => (
                    <li key={id}>
                      <PieceTile catalog={catalog} shop={shop} itemId={id} owned={ownedItems.has(id)} onOpen={() => open({ kind: "piece", id })} />
                    </li>
                  ))}
              </ul>
            )}
            {visible < resultCount && (
              <div className="mt-10 flex justify-center">
                <button type="button" className={styles.pillLink} onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                  Ver {Math.min(PAGE_SIZE, resultCount - visible)} más
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}

// Mosaicos

function CharacterTile({ catalog, character, owned, onOpen, compact }: { catalog: LpcCatalog; character: ShopCharacter; owned: boolean; onOpen: () => void; compact?: boolean }) {
  const [hover, setHover] = useState(false);
  return (
    <button type="button" className={styles.tile} onClick={onOpen} onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}>
      <span className={styles.tileArt} data-rarity={character.rarity}>
        {character.featured && !compact && <span className={styles.ribbon}>Destacado</span>}
        <AvatarCanvas catalog={catalog} config={character.preview} animation={hover ? "walk" : "idle"} paused={!hover} direction={2} scale={compact ? 2 : 3} label={character.name} />
      </span>
      <span className={styles.tileName}>{character.name}</span>
      <span className={styles.tileSub}>{character.family}{character.race && character.race !== "Humanos" ? `, ${character.race.toLocaleLowerCase("es")}` : ""}</span>
      <span className={styles.tilePrice}>{owned ? <><Check size={15} aria-hidden="true" /> Tuyo</> : <CoinAmount value={character.price} />}</span>
    </button>
  );
}

function PieceTile({ catalog, shop, itemId, owned, onOpen }: { catalog: LpcCatalog; shop: AvatarShop; itemId: string; owned: boolean; onOpen: () => void }) {
  const item = catalog.items[itemId];
  const price = shop.piecePrices[itemId];
  const bodyType: BodyType = item.b.includes("male") ? "male" : item.b[0];
  return (
    <button type="button" className={styles.tile} onClick={onOpen}>
      <span className={styles.tileArt} data-rarity={pieceRarity(price)}>
        <ItemThumbnail catalog={catalog} config={{ ...shop.starter, bodyType }} itemId={itemId} size={112} />
      </span>
      <span className={styles.tileName}>{item.n}</span>
      <span className={styles.tileSub}>{item.nd ? "Complemento" : RARITY_LABELS[pieceRarity(price)]}</span>
      <span className={styles.tilePrice}>{owned ? <><Check size={15} aria-hidden="true" /> Tuya</> : <CoinAmount value={price} />}</span>
    </button>
  );
}

// Fichas

type DetailShared = {
  catalog: LpcCatalog;
  shop: AvatarShop;
  baseAvatar: AvatarConfig;
  owned: boolean;
  ownedItems: Set<string>;
  coins: number;
  canBuy: boolean;
  signedIn: boolean;
  buying: boolean;
  onBuy: () => void;
  onUse: (config: AvatarConfig) => void;
  onOpen: (selection: Selection) => void;
};

function Stage({ catalog, config, label, children }: { catalog: LpcCatalog; config: AvatarConfig; label: string; children?: ReactNode }) {
  const [animation, setAnimation] = useState<AvatarAnimation>("idle");
  const [direction, setDirection] = useState<AvatarDirection>(2);
  return (
    <div className={styles.detailStage}>
      <span className={styles.stars} aria-hidden="true" />
      <span className={styles.floor} aria-hidden="true" />
      <div className="relative z-[1] mb-[8%]">
        <AvatarCanvas catalog={catalog} config={config} animation={animation} direction={direction} scale={4} label={label} />
      </div>
      <div className="absolute bottom-4 left-4 z-[2] flex flex-wrap gap-2">
        {(["idle", "walk", "run"] as AvatarAnimation[]).map((anim) => (
          <button key={anim} type="button" className={styles.stageButton} aria-pressed={animation === anim} onClick={() => setAnimation(anim)}>
            {ANIMATION_LABELS[anim]}
          </button>
        ))}
        <button type="button" className={styles.stageButton} aria-label="Girar" onClick={() => setDirection((d) => (((d + 1) % 4) as AvatarDirection))}>
          <RotateCcw size={15} aria-hidden="true" />
        </button>
      </div>
      <div className="absolute bottom-4 right-4 z-[2] flex gap-2">{children}</div>
    </div>
  );
}

function BuyBox({ price, owned, coins, canBuy, signedIn, buying, onBuy, onUse, ownedLabel }: { price: number; owned: boolean; coins: number; canBuy: boolean; signedIn: boolean; buying: boolean; onBuy: () => void; onUse: () => void; ownedLabel: string }) {
  const [confirming, setConfirming] = useState(false);
  const missing = Math.max(0, price - coins);
  return (
    <>
      <dt>Precio</dt>
      <dd className={`${styles.display} text-2xl text-[var(--cyan)]`}>{owned ? <span className="text-[#7fd1a1]">{ownedLabel}</span> : <CoinAmount value={price} />}</dd>
      <dd className="col-span-full flex flex-col gap-3 sm:col-start-2">
        {!owned && (
          <button type="button" className={styles.buyButton} disabled={!canBuy || buying || missing > 0}
            onClick={() => (confirming ? onBuy() : setConfirming(true))}>
            {!signedIn ? "Inicia sesión para comprar" : missing > 0 ? <><Lock size={16} aria-hidden="true" /> Te faltan {formatCoins(missing)}</> : buying ? "Comprando…" : confirming ? "Confirmar compra" : "Comprar"}
          </button>
        )}
        <button type="button" className={styles.secondaryButton} onClick={onUse}>
          <Shirt size={17} aria-hidden="true" /> {owned ? "Ponérmelo en el avatar" : "Abrir en el editor"}
        </button>
      </dd>
    </>
  );
}

function PieceDetail({ catalog, shop, itemId, baseAvatar, owned, ownedItems, coins, canBuy, signedIn, buying, onBuy, onUse, onOpen }: DetailShared & { itemId: string }) {
  const item = catalog.items[itemId];
  const price = shop.piecePrices[itemId];
  const [trying, setTrying] = useState(true);
  const { config: worn, sampleBase } = wearPiece(catalog, baseAvatar, itemId);
  const group = catalog.categories.flatMap((c) => c.groups.map((g) => ({ ...g, category: c }))).find((g) => g.items.includes(itemId));
  const recommended = (group?.items ?? []).filter((id) => id !== itemId && shop.piecePrices[id] !== undefined).slice(0, 16);
  const others = Object.keys(shop.piecePrices).filter((id) => catalog.items[id].g !== item.g && !catalog.items[id].nd);
  const seed = [...itemId].reduce((n, ch) => n + ch.charCodeAt(0), 0);
  const moreLikeThis = [...new Set(Array.from({ length: 16 }, (_, i) => others[(seed * 31 + i * 97) % others.length]))];

  return (
    <article>
      <BackLink onOpen={onOpen} />
      <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,560px)_1fr]">
        <Stage catalog={catalog} config={trying ? worn : baseAvatar} label={item.n}>
          <button type="button" className={styles.stageButton} data-strong="true" onClick={() => setTrying((t) => !t)}>
            {trying ? "Quitar" : "Probar"}
          </button>
        </Stage>
        <div className="min-w-0">
          <h1 className={styles.detailTitle}>{item.n}</h1>
          <p className="mt-2 text-[var(--ink-soft)]">De PeakScore</p>
          <hr className="my-5 border-[var(--navy-line)]" />
          <dl className={styles.detailList}>
            <BuyBox price={price} owned={owned} coins={coins} canBuy={canBuy} signedIn={signedIn} buying={buying} onBuy={onBuy} onUse={() => onUse(worn)} ownedLabel="Ya es tuya" />
            <dt>Categoría</dt><dd>{group?.category.label ?? "—"}</dd>
            <dt>Colocación</dt><dd>{group ? `${group.category.label} | ${group.label}` : "—"}</dd>
            <dt>Rareza</dt><dd><span className={styles.rarityText} data-rarity={pieceRarity(price)}>{RARITY_LABELS[pieceRarity(price)]}</span></dd>
            {item.v && item.v.length > 1 && <><dt>Colores</dt><dd>{item.v.length} estilos incluidos</dd></>}
            {item.nd && <><dt>Complemento</dt><dd>{addonLabel(item)}.{sampleBase ? " Para que la veas, te pusimos una base de muestra." : ""}</dd></>}
          </dl>
        </div>
      </div>

      <Shelf title="Recomendaciones">
        {recommended.map((id) => <PieceTile key={id} catalog={catalog} shop={shop} itemId={id} owned={ownedItems.has(id)} onOpen={() => onOpen({ kind: "piece", id })} />)}
      </Shelf>
      <Shelf title="También te puede gustar">
        {moreLikeThis.map((id) => <PieceTile key={id} catalog={catalog} shop={shop} itemId={id} owned={ownedItems.has(id)} onOpen={() => onOpen({ kind: "piece", id })} />)}
      </Shelf>
    </article>
  );
}

function CharacterDetail({ catalog, shop, character, baseAvatar, owned, ownedOffers, ownedItems, coins, canBuy, signedIn, buying, onBuy, onUse, onOpen }: DetailShared & { character: ShopCharacter; ownedOffers: Set<string> }) {
  const [trying, setTrying] = useState(true);
  const similar = shop.characters.filter((c) => c.id !== character.id && c.family === character.family).slice(0, 16);
  const sameRace = shop.characters.filter((c) => c.id !== character.id && c.race === character.race && c.family !== character.family).slice(0, 16);

  return (
    <article>
      <BackLink onOpen={onOpen} />
      <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,560px)_1fr]">
        <Stage catalog={catalog} config={trying ? character.preview : baseAvatar} label={character.name}>
          <button type="button" className={styles.stageButton} data-strong="true" onClick={() => setTrying((t) => !t)}>
            {trying ? "Quitar" : "Probar"}
          </button>
        </Stage>
        <div className="min-w-0">
          <h1 className={styles.detailTitle}>{character.name}</h1>
          <p className="mt-2 text-[var(--ink-soft)]">{character.tagline}</p>
          <hr className="my-5 border-[var(--navy-line)]" />
          <dl className={styles.detailList}>
            <BuyBox price={character.price} owned={owned} coins={coins} canBuy={canBuy} signedIn={signedIn} buying={buying} onBuy={onBuy} onUse={() => onUse(character.preview)} ownedLabel="Ya es tuyo" />
            <dt>Piezas sueltas</dt><dd><CoinAmount value={character.fullPrice} struck /> <span className="text-[var(--ink-soft)]">(ahorras {formatCoins(character.fullPrice - character.price)})</span></dd>
            <dt>Estilo</dt><dd>{character.family}</dd>
            <dt>Raza</dt><dd>{character.race}</dd>
            <dt>Rareza</dt><dd><span className={styles.rarityText} data-rarity={character.rarity}>{RARITY_LABELS[character.rarity]}</span></dd>
          </dl>
        </div>
      </div>

      <Shelf title={`Incluye ${character.items.length} piezas`}>
        {character.items.map((id) => <PieceTile key={id} catalog={catalog} shop={shop} itemId={id} owned={ownedItems.has(id)} onOpen={() => onOpen({ kind: "piece", id })} />)}
      </Shelf>
      <Shelf title="Recomendaciones">
        {similar.map((c) => <CharacterTile key={c.id} compact catalog={catalog} character={c} owned={ownedOffers.has(c.id)} onOpen={() => onOpen({ kind: "character", id: c.id })} />)}
      </Shelf>
      {sameRace.length > 0 && (
        <Shelf title={`Más ${character.race.toLocaleLowerCase("es")}`}>
          {sameRace.map((c) => <CharacterTile key={c.id} compact catalog={catalog} character={c} owned={ownedOffers.has(c.id)} onOpen={() => onOpen({ kind: "character", id: c.id })} />)}
        </Shelf>
      )}
    </article>
  );
}

function BackLink({ onOpen }: { onOpen: (selection: Selection) => void }) {
  return (
    <button type="button" className="inline-flex items-center gap-2 text-sm text-[var(--ink-soft)] hover:text-white" onClick={() => onOpen(null)}>
      <ArrowLeft size={16} aria-hidden="true" /> Volver a la tienda
    </button>
  );
}

function Shelf({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.shelf}>
      <h2 className={`${styles.display} text-xl`}>{title}</h2>
      <div className={`${styles.scroll} mt-4 grid auto-cols-[156px] grid-flow-col gap-4 overflow-x-auto pb-2`}>{children}</div>
    </section>
  );
}
