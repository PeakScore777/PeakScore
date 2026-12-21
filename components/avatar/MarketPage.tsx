"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { useDeferredValue, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, RotateCcw, Search, Shirt, X } from "lucide-react";
import AvatarCanvas from "@/components/avatar/AvatarCanvas";
import MobileAvatarStage from "@/components/avatar/MobileAvatarStage";
import { cameraFocus, type CameraFocus } from "@/lib/avatar/camera-focus";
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
  type EquippedPiece,
  type LpcCatalog,
} from "@/lib/avatar/lpc-catalog";
import { loadCatalog } from "@/lib/avatar/lpc-renderer";
import {
  RARITIES,
  RARITY_LABELS,
  allColorsPrice,
  bundleDiscount,
  colorOfferId,
  colorOptions,
  formatCoins,
  generatedCharacter,
  generatedIndexOf,
  loadMarketIndex,
  loadShop,
  pieceOfferId,
  pieceRarity,
  type AvatarShop,
  type BundleDiscount,
  type ColorOption,
  type MarketIndex,
  type OwnershipResponse,
  type ShopCharacter,
  type ShopRarity,
} from "@/lib/avatar/avatar-shop";

const TRYON_KEY = "peakscore.avatar.tryon.v1";
const PAGE_SIZE = 30;
const CATEGORIES = [
  { id: "personajes", label: "Personajes" },
  { id: "linajes", label: "Linajes" },
  { id: "cabello", label: "Cabello" },
  { id: "ropa", label: "Ropa" },
  { id: "accesorios", label: "Accesorios" },
  { id: "equipo", label: "Equipo" },
  { id: "cuerpo", label: "Cuerpo" },
] as const;
type CategoryId = (typeof CATEGORIES)[number]["id"];
const SORTS = [
  { id: "relevance", label: "Ordenar por relevancia" },
  { id: "cheap", label: "Precio: menor a mayor" },
  { id: "expensive", label: "Precio: mayor a menor" },
  { id: "name", label: "Ordenar por nombre" },
] as const;
type SortId = (typeof SORTS)[number]["id"];
const PRICES = [
  { id: "all", label: "Cualquier precio", min: 0, max: Infinity },
  { id: "low", label: "Hasta 50", min: 0, max: 50 },
  { id: "mid", label: "50 a 200", min: 50, max: 200 },
  { id: "high", label: "200 a 700", min: 200, max: 700 },
  { id: "top", label: "Más de 700", min: 700, max: Infinity },
] as const;
type PriceId = (typeof PRICES)[number]["id"];

type Selection =
  | { kind: "piece"; id: string; color: string | null }
  | { kind: "character"; id: string }
  | null;

// ------------------------------------------------------------------ Utilidades

const colorCache = new Map<string, ColorOption[]>();
function colorsOf(catalog: LpcCatalog, itemId: string) {
  let options = colorCache.get(itemId);
  if (!options) {
    options = colorOptions(catalog, itemId);
    colorCache.set(itemId, options);
  }
  return options;
}

const characterCache = new Map<number, ShopCharacter | null>();
function characterAt(catalog: LpcCatalog, shop: AvatarShop, index: number) {
  if (!characterCache.has(index)) characterCache.set(index, generatedCharacter(catalog, shop, index));
  return characterCache.get(index) ?? null;
}

function findCharacter(catalog: LpcCatalog, shop: AvatarShop, id: string) {
  const index = generatedIndexOf(id);
  return index !== null ? characterAt(catalog, shop, index) : [...shop.characters, ...(shop.lineages ?? [])].find((c) => c.id === id) ?? null;
}

/** "capa~red" → { id: "capa", key: "red" } */
const splitListing = (listing: string) => {
  const [id, key] = listing.split("~");
  return { id, key: key ?? null };
};

/** Cómo se ve la pieza en ese color. */
function pieceLook(catalog: LpcCatalog, itemId: string, key: string | null): Omit<EquippedPiece, "id"> {
  const item = catalog.items[itemId];
  const option = key ? colorsOf(catalog, itemId).find((o) => o.key === key) : undefined;
  if (option?.variant) return { variant: option.variant };
  if (option?.palette && option.channel) return { colors: { [option.channel]: option.palette }, ...(item.v ? { variant: item.v[0].id } : {}) };
  return item.v ? { variant: item.v[0].id } : {};
}

function ownsListing(owned: Set<string>, itemId: string, key: string | null) {
  return owned.has(itemId) || (key !== null && owned.has(`${itemId}~${key}`));
}

function selectionFromUrl(): Selection {
  const params = new URLSearchParams(window.location.search);
  const piece = params.get("pieza");
  const character = params.get("personaje");
  if (piece) return { kind: "piece", id: piece, color: params.get("color") };
  if (character) return { kind: "character", id: character };
  return null;
}

/** Pone una pieza sobre el avatar del estudiante (con una base de muestra si es un complemento). */
function wearPiece(catalog: LpcCatalog, base: AvatarConfig, itemId: string, key: string | null) {
  const item = catalog.items[itemId];
  const bodyType: BodyType = item.b.includes(base.bodyType) ? base.bodyType : item.b.includes("male") ? "male" : item.b[0];
  const config: AvatarConfig = { ...base, bodyType, animation: "idle", pieces: { ...base.pieces } };
  let sampleBase = false;
  if (item.nd && !config.pieces[item.nd]) {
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
  config.pieces[item.t] = { id: itemId, ...pieceLook(catalog, itemId, key) };
  return { config, sampleBase };
}

function CoinAmount({ value, struck }: { value: number; struck?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${struck ? "line-through opacity-60" : ""}`}>
      {!struck && <Image src="/images/currency/peakcoin.webp" alt="" width={18} height={18} unoptimized style={{ imageRendering: "pixelated" }} />}
      {formatCoins(value)}
    </span>
  );
}

function FilterSelect<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { id: T; label: string }[]; onChange: (value: T) => void }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number; width: number } | null>(null);
  const controlId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const selectedOptionRef = useRef<HTMLButtonElement | null>(null);
  const selectedLabel = options.find((option) => option.id === value)?.label ?? label;

  useEffect(() => {
    if (!open) return;
    selectedOptionRef.current?.focus();

    function closeOutside(event: PointerEvent) {
      if (!(event.target instanceof Node)) return;
      if (rootRef.current?.contains(event.target) || menuRef.current?.contains(event.target)) return;
      setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    }
    function closeOnViewportChange() {
      setOpen(false);
    }

    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("scroll", closeOnViewportChange);
    window.addEventListener("resize", closeOnViewportChange);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("scroll", closeOnViewportChange);
      window.removeEventListener("resize", closeOnViewportChange);
    };
  }, [open]);

  function toggleMenu() {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const width = Math.min(Math.max(rect.width, 216), window.innerWidth - 24);
    const maxHeight = Math.max(160, Math.min(340, window.innerHeight - 32));
    const estimatedHeight = Math.min(options.length * 42 + 12, maxHeight);
    const opensUp = rect.bottom + estimatedHeight + 8 > window.innerHeight - 12;
    const top = opensUp
      ? Math.max(12, rect.top - estimatedHeight - 8)
      : Math.min(rect.bottom + 8, window.innerHeight - estimatedHeight - 12);
    const left = Math.min(Math.max(12, rect.left), window.innerWidth - width - 12);

    setPosition({ top, left, width });
    setOpen(true);
  }

  const menu = open && position ? createPortal(
    <div
      ref={menuRef}
      id={controlId}
      className={styles.filterMenu}
      role="listbox"
      aria-label={label}
      style={{ top: position.top, left: position.left, width: position.width }}
    >
      {options.map((option) => (
        <button
          key={option.id}
          ref={option.id === value ? selectedOptionRef : undefined}
          type="button"
          role="option"
          aria-selected={option.id === value}
          className={option.id === value ? styles.filterOptionSelected : styles.filterOption}
          onClick={() => {
            onChange(option.id);
            setOpen(false);
            triggerRef.current?.focus();
          }}
          onKeyDown={(event) => {
            if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
            const buttons = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []);
            const currentIndex = buttons.indexOf(event.currentTarget);
            if (!buttons.length || currentIndex < 0) return;
            event.preventDefault();
            const nextIndex = event.key === "Home"
              ? 0
              : event.key === "End"
                ? buttons.length - 1
                : event.key === "ArrowDown"
                  ? (currentIndex + 1) % buttons.length
                  : (currentIndex - 1 + buttons.length) % buttons.length;
            buttons[nextIndex]?.focus();
          }}
        >
          <span>{option.label}</span>
        </button>
      ))}
    </div>,
    document.body
  ) : null;

  return (
    <>
      <div ref={rootRef} className={styles.filterSelect}>
        <button
          ref={triggerRef}
          type="button"
          className={styles.filterTrigger}
          aria-label={label}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={controlId}
          onClick={toggleMenu}
        >
          <span>{selectedLabel}</span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </div>
      {menu}
    </>
  );
}

/** Paginación numerada: ‹ 1 … 4 5 6 … 1.668 › */
function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }) {
  const [jump, setJump] = useState("");
  if (pages <= 1) return null;
  const numbers: (number | "gap")[] = [];
  const add = (n: number) => { if (n >= 1 && n <= pages && !numbers.includes(n)) numbers.push(n); };
  add(1);
  if (page - 2 > 2) numbers.push("gap");
  for (let n = page - 2; n <= page + 2; n++) add(n);
  if (page + 2 < pages - 1) numbers.push("gap");
  add(pages);
  return (
    <nav className="mt-10 flex flex-wrap items-center justify-center gap-2" aria-label="Páginas">
      <button type="button" className={styles.pageButton} disabled={page === 1} onClick={() => onChange(page - 1)} aria-label="Página anterior">
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      {numbers.map((n, i) => n === "gap" ? (
        <span key={`gap-${i}`} className="px-1 text-[var(--ink-soft)]" aria-hidden="true">…</span>
      ) : (
        <button key={n} type="button" className={styles.pageButton} aria-current={n === page ? "page" : undefined} onClick={() => onChange(n)}>
          {formatCoins(n)}
        </button>
      ))}
      <button type="button" className={styles.pageButton} disabled={page === pages} onClick={() => onChange(page + 1)} aria-label="Página siguiente">
        <ChevronRight size={18} aria-hidden="true" />
      </button>
      <form
        className="ml-2 flex items-center gap-2 text-sm text-[var(--ink-soft)]"
        onSubmit={(e) => {
          e.preventDefault();
          const n = Number(jump);
          if (Number.isInteger(n) && n >= 1 && n <= pages) onChange(n);
          setJump("");
        }}
      >
        <label htmlFor="market-page-jump">Ir a</label>
        <input id="market-page-jump" inputMode="numeric" value={jump} onChange={(e) => setJump(e.target.value.replace(/\D/g, ""))} className={styles.pageJump} placeholder={String(page)} />
      </form>
    </nav>
  );
}

// From Uiverse.io by vinodjangid07 - https://uiverse.io/vinodjangid07/polite-rat-20
// MIT License, Copyright (c) vinodjangid07 (Vinod Jangid)
function MarketCookingLoader() {
  return (
    <main
      className={`${styles.studio} ${styles.shop} min-h-[calc(100vh-64px)] grid place-items-center px-6`}
      role="status"
      aria-live="polite"
      aria-label="Preparando el Mercado"
      aria-busy="true"
    >
      <div className="ps-market-cooking-loader">
        <div className="ps-market-pan-wrapper" aria-hidden="true">
          <div className="ps-market-pan">
            <div className="ps-market-food" />
            <div className="ps-market-pan-base" />
            <div className="ps-market-pan-handle" />
          </div>
          <div className="ps-market-pan-shadow" />
        </div>
        <p className={styles.display}>cooking...</p>
      </div>
      <style jsx>{`
        .ps-market-cooking-loader {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 12px;
          width: 100%;
          min-height: 260px;
        }
        .ps-market-pan-wrapper {
          width: 200px;
          height: fit-content;
          position: relative;
          display: flex;
          align-items: flex-start;
          justify-content: flex-end;
          flex-direction: column;
          gap: 20px;
        }
        .ps-market-pan {
          display: flex;
          align-items: flex-start;
          justify-content: flex-start;
          width: 100%;
          height: fit-content;
          animation: psMarketCooking 1.7s infinite;
        }
        @keyframes psMarketCooking {
          0% { transform: rotate(0deg); transform-origin: top right; }
          10% { transform: rotate(-4deg); transform-origin: top right; }
          50% { transform: rotate(20deg); }
          100% { transform: rotate(0deg); }
        }
        .ps-market-food {
          position: absolute;
          width: 40%;
          height: 6px;
          background: linear-gradient(to bottom, rgb(82, 33, 33), rgb(200, 106, 106));
          left: 10px;
          border-radius: 50%;
          animation: psMarketFlip 1.7s infinite;
          z-index: 2;
        }
        @keyframes psMarketFlip {
          0% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(-100px) rotate(180deg); }
          100% { transform: translateY(0) rotate(360deg); }
        }
        .ps-market-pan-base {
          z-index: 3;
          width: 50%;
          height: 22px;
          border-bottom-left-radius: 40px;
          border-bottom-right-radius: 40px;
          background: linear-gradient(to top, rgb(3, 156, 156), rgb(10, 191, 191));
        }
        .ps-market-pan-handle {
          width: 40%;
          background: linear-gradient(to bottom, rgb(18, 18, 18), rgb(74, 74, 74));
          height: 10px;
          border-radius: 10px;
        }
        .ps-market-pan-shadow {
          width: 70px;
          height: 8px;
          background-color: rgba(0, 0, 0, 0.21);
          margin-left: 15px;
          border-radius: 10px;
          animation: psMarketShadow 1.7s infinite;
          filter: blur(5px);
        }
        @keyframes psMarketShadow {
          0%, 100% { transform: scaleX(0.7); }
          50% { transform: scaleX(1); }
        }
        .ps-market-cooking-loader p {
          margin: 0;
          color: var(--ink-soft);
          font-size: 14px;
          font-weight: 700;
          letter-spacing: .16em;
          text-transform: lowercase;
        }
        @media (prefers-reduced-motion: reduce) {
          .ps-market-pan,
          .ps-market-food,
          .ps-market-pan-shadow {
            animation: none;
          }
        }
      `}</style>
    </main>
  );
}

// ------------------------------------------------------------------ Página

export default function MarketPage() {
  const router = useRouter();
  const [catalog, setCatalog] = useState<LpcCatalog | null>(null);
  const [shop, setShop] = useState<AvatarShop | null>(null);
  const [index, setIndex] = useState<MarketIndex | null>(null);
  const [myAvatar, setMyAvatar] = useState<AvatarConfig | null>(null);
  const [ownership, setOwnership] = useState<OwnershipResponse>({ coins: 0, ownedOffers: [], ownedItems: [], infiniteCoins: false, shopReady: false });
  const [signedIn, setSignedIn] = useState(true);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [category, setCategory] = useState<CategoryId>("personajes");
  const [groupId, setGroupId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchControlRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [family, setFamily] = useState("all");
  const [race, setRace] = useState("all");
  const [rarity, setRarity] = useState<ShopRarity | "all">("all");
  const [price, setPrice] = useState<PriceId>("all");
  const [sort, setSort] = useState<SortId>("relevance");
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState<Selection>(null);
  const [buying, setBuying] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [insufficientBalance, setInsufficientBalance] = useState<{ available: number; required: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [loadedCatalog, loadedShop, loadedIndex] = await Promise.all([loadCatalog(), loadShop(), loadMarketIndex()]);
        if (cancelled) return;
        setCatalog(loadedCatalog);
        setShop(loadedShop);
        setIndex(loadedIndex);
        setSelection(selectionFromUrl());
        {
          const params = new URLSearchParams(window.location.search);
          const wanted = params.get("categoria");
          if (wanted && CATEGORIES.some((c) => c.id === wanted)) {
            setCategory(wanted as CategoryId);
            const section = params.get("seccion");
            if (section && loadedCatalog.categories.find((c) => c.id === wanted)?.groups.some((g) => g.id === section)) setGroupId(section);
          }
        }
        try {
          const res = await fetch("/api/profile/avatar", { cache: "no-store" });
          if (res.status === 401) { if (!cancelled) setSignedIn(false); return; }
          if (!res.ok) return;
          const body = (await res.json()) as Partial<OwnershipResponse> & { config?: unknown };
          if (cancelled) return;
          setOwnership({ coins: Number(body.coins ?? 0), ownedOffers: body.ownedOffers ?? [], ownedItems: body.ownedItems ?? [], infiniteCoins: body.infiniteCoins === true, shopReady: Boolean(body.shopReady) });
          if (body.config) setMyAvatar(sanitizeAvatarConfig(loadedCatalog, body.config));
        } catch {
          /* sin conexión: se puede mirar pero no comprar */
        }
      } catch {
        if (!cancelled) setLoadError("No se pudo abrir el Mercado. Revisa tu conexión y recarga la página.");
      } finally {
        // The loader remains visible until catalog, shop, market index and the
        // account ownership request have all settled.
        if (!cancelled) setIsInitialLoading(false);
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

  useEffect(() => {
    if (!insufficientBalance) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setInsufficientBalance(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [insufficientBalance]);

  useEffect(() => {
    if (!searchOpen) return;
    function closeSearchOutside(event: PointerEvent) {
      if (event.target instanceof Node && !searchControlRef.current?.contains(event.target)) {
        setSearchOpen(false);
      }
    }
    function closeSearchOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setSearchOpen(false);
    }
    document.addEventListener("pointerdown", closeSearchOutside);
    document.addEventListener("keydown", closeSearchOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeSearchOutside);
      document.removeEventListener("keydown", closeSearchOnEscape);
    };
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    searchInputRef.current?.focus();
  }, [searchOpen]);

  const open = (next: Selection) => {
    let url = window.location.pathname;
    if (next?.kind === "piece") url += `?pieza=${encodeURIComponent(next.id)}${next.color ? `&color=${encodeURIComponent(next.color)}` : ""}`;
    if (next?.kind === "character") url += `?personaje=${encodeURIComponent(next.id)}`;
    window.history.pushState(null, "", url);
    setSelection(next);
    window.scrollTo({ top: 0 });
  };

  const goToPage = (n: number) => {
    setPage(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const purchase = async (offerId: string, label: string) => {
    setBuying(offerId);
    try {
      const res = await fetch("/api/shop/avatar/purchase", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ offerId }) });
      const body = (await res.json().catch(() => ({}))) as Partial<OwnershipResponse> & { error?: string; alreadyOwned?: boolean };
      if (!res.ok) {
        setMessage({ tone: "error", text: body.error ?? "No se pudo completar la compra." });
        return;
      }
      setOwnership({
        coins: Number(body.coins ?? ownership.coins),
        ownedOffers: body.ownedOffers ?? ownership.ownedOffers,
        ownedItems: body.ownedItems ?? ownership.ownedItems,
        infiniteCoins: body.infiniteCoins ?? ownership.infiniteCoins,
        shopReady: true,
      });

      // Confirma únicamente una compra nueva completada por el servidor.
      if (!body.alreadyOwned) {
        try {
          const audio = new Audio("/sounds/transaction-success.mp3");
          audio.volume = 0.65;
          void audio.play().catch(() => {
            // Si el navegador bloquea el audio, la compra sigue confirmada.
          });
        } catch {
          // La falta de soporte de audio no afecta el resultado de la compra.
        }
      }

      setMessage({ tone: "ok", text: body.alreadyOwned ? `${label} ya era tuyo.` : `${label} ya es tuyo. Lo encuentras en tu Avatar.` });
    } catch {
      setMessage({ tone: "error", text: "Sin conexión. No se descontaron PeakCoins." });
    } finally {
      setBuying(null);
    }
  };

  const showInsufficientBalance = (required: number) => {
    setInsufficientBalance({ available: ownership.coins, required });

    // El efecto solo se reproduce al intentar una compra sin saldo suficiente.
    try {
      const audio = new Audio("/sounds/insufficient-balance.wav");
      audio.volume = 0.7;
      void audio.play().catch(() => {
        // Si el navegador bloquea el audio, el modal sigue funcionando.
      });
    } catch {
      // La falta de soporte de audio no debe impedir abrir el aviso.
    }
  };

  const useInEditor = (config: AvatarConfig) => {
    try {
      window.sessionStorage.setItem(TRYON_KEY, JSON.stringify(config));
    } catch {
      /* sin almacenamiento: se abre el editor normal */
    }
    router.push("/perfil/avatar");
  };

  if (loadError) {
    return (
      <main className={`${styles.studio} ${styles.shop} min-h-[calc(100vh-64px)] px-6 py-24 text-center`}>
        <p className={`${styles.display} text-lg`}>El Mercado no abrió</p>
        <p className="mt-3 text-[var(--ink-soft)]">{loadError}</p>
      </main>
    );
  }

  if (isInitialLoading || !catalog || !shop || !index) {
    return <MarketCookingLoader />;
  }

  const ownedOffers = new Set(ownership.ownedOffers);
  const ownedItems = new Set([...shop.free, ...ownership.ownedItems]);
  const canBuy = signedIn && ownership.shopReady;
  const baseAvatar = myAvatar ?? shop.starter;
  const term = deferredQuery.trim().toLocaleLowerCase("es");
  const priceRange = PRICES.find((p) => p.id === price) ?? PRICES[0];
  const rarityIndex = rarity === "all" ? -1 : RARITIES.indexOf(rarity);
  const inPrice = (value: number) => value >= priceRange.min && value < priceRange.max;

  // ------------------------------------------------ Personajes (destacados + generados)
  let characterKeys: number[] = [];
  if (category === "personajes") {
    const familyIndex = family === "all" ? -1 : index.families.indexOf(family);
    const raceIndex = race === "all" ? -1 : index.races.indexOf(race);
    const featuredKeys = shop.characters
      .map((c, i) => ({ c, key: -(i + 1) }))
      .filter(({ c }) => (family === "all" || c.family === family) && (race === "all" || c.race === race) && (rarity === "all" || c.rarity === rarity) && inPrice(c.price))
      .filter(({ c }) => !term || c.name.toLocaleLowerCase("es").includes(term))
      .map(({ key }) => key);
    const generated: number[] = [];
    for (let i = 0; i < index.count; i++) {
      if (index.p[i] < 0) continue;
      if (familyIndex >= 0 && index.f[i] !== familyIndex) continue;
      if (raceIndex >= 0 && index.r[i] !== raceIndex) continue;
      if (rarityIndex >= 0 && index.y[i] !== rarityIndex) continue;
      if (!inPrice(index.p[i])) continue;
      if (term && !index.n[i].toLocaleLowerCase("es").includes(term)) continue;
      generated.push(i);
    }
    characterKeys = [...featuredKeys, ...generated];
    const priceOf = (key: number) => (key < 0 ? shop.characters[-key - 1].price : index.p[key]);
    const nameOf = (key: number) => (key < 0 ? shop.characters[-key - 1].name : index.n[key]);
    if (sort === "cheap") characterKeys.sort((a, b) => priceOf(a) - priceOf(b));
    if (sort === "expensive") characterKeys.sort((a, b) => priceOf(b) - priceOf(a));
    if (sort === "name") characterKeys.sort((a, b) => nameOf(a).localeCompare(nameOf(b), "es"));
  }

  // ------------------------------------------------ Linajes (razas y complexiones)
  const lineageList = category !== "linajes" ? [] : (shop.lineages ?? [])
    .filter((c) => (race === "all" || c.race === race) && (rarity === "all" || c.rarity === rarity) && inPrice(c.price))
    .filter((c) => !term || `${c.name} ${c.race} ${c.tagline}`.toLocaleLowerCase("es").includes(term))
    .sort((a, b) => (sort === "expensive" ? b.price - a.price : sort === "name" ? a.name.localeCompare(b.name, "es") : a.price - b.price));

  // ------------------------------------------------ Piezas, un artículo por color
  const catalogCategory = catalog.categories.find((c) => c.id === category);
  const activeGroup = catalogCategory?.groups.find((g) => g.id === groupId);
  let listings: string[] = [];
  if (category !== "personajes" && category !== "linajes") {
    const groups = activeGroup ? [activeGroup] : catalogCategory?.groups ?? [];
    const rounds: string[][] = [];
    // Las piezas exclusivas de los Pases no se listan en el Mercado.
    const hidden = new Set([...(shop.hidden ?? []), ...(shop.reserved ?? [])]);
    for (const id of new Set(groups.flatMap((g) => g.items))) {
      if (hidden.has(id)) continue;
      const unit = shop.piecePrices[id];
      if (unit === undefined || !inPrice(unit) || (rarity !== "all" && pieceRarity(unit) !== rarity)) continue;
      const name = catalog.items[id].n.toLocaleLowerCase("es");
      const options = colorsOf(catalog, id);
      if (options.length === 0) {
        if (!term || name.includes(term)) listings.push(id);
        continue;
      }
      options.forEach((option, round) => {
        if (term && !name.includes(term) && !option.label.toLocaleLowerCase("es").includes(term)) return;
        (rounds[round] ??= []).push(`${id}~${option.key}`);
      });
    }
    // Relevancia: primero un color de cada pieza, luego el segundo… para que no salgan 30 iguales seguidos.
    listings = [...listings, ...rounds.flat()];
    const unitOf = (listing: string) => shop.piecePrices[splitListing(listing).id];
    if (sort === "cheap") listings = listings.sort((a, b) => unitOf(a) - unitOf(b));
    if (sort === "expensive") listings = listings.sort((a, b) => unitOf(b) - unitOf(a));
    if (sort === "name") listings = listings.sort((a, b) => catalog.items[splitListing(a).id].n.localeCompare(catalog.items[splitListing(b).id].n, "es"));
  }

  const total = category === "personajes" ? characterKeys.length : category === "linajes" ? lineageList.length : listings.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const from = (currentPage - 1) * PAGE_SIZE;
  const resetPage = () => setPage(1);

  // ------------------------------------------------ Ficha abierta
  const selectedCharacter = selection?.kind === "character" ? findCharacter(catalog, shop, selection.id) : null;
  const selectedPiece = selection?.kind === "piece" && catalog.items[selection.id] && shop.piecePrices[selection.id] !== undefined ? selection : null;
  const shared = { catalog, shop, index, baseAvatar, ownedItems, ownedOffers, coins: ownership.coins, infiniteCoins: ownership.infiniteCoins, canBuy, signedIn, buying, onBuy: purchase, onInsufficient: showInsufficientBalance, onUse: useInEditor, onOpen: open };

  return (
    <main className={`${styles.studio} ${styles.shop} min-h-[calc(100vh-64px)] px-4 pb-16 pt-6 sm:px-6 lg:px-10`}>
      <div className="mx-auto max-w-[1440px]">
        <div aria-live="polite" className="fixed bottom-6 left-1/2 z-[90] -translate-x-1/2">
          {message && <p className={styles.toast} data-tone={message.tone}>{message.text}</p>}
        </div>

        {insufficientBalance && (
          <div
            className={styles.insufficientOverlay}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setInsufficientBalance(null);
            }}
          >
            <section
              className={styles.insufficientDialog}
              role="dialog"
              aria-modal="true"
              aria-labelledby="market-insufficient-title"
              aria-describedby="market-insufficient-description"
            >
              <header className={styles.insufficientHeader}>
                <h2 id="market-insufficient-title" className={styles.insufficientTitle}>Sin saldo suficiente</h2>
                <button
                  type="button"
                  className={styles.insufficientClose}
                  onClick={() => setInsufficientBalance(null)}
                  aria-label="Cerrar aviso"
                >
                  <X size={19} aria-hidden="true" />
                </button>
              </header>
              <div className={styles.insufficientBalance}>
                <Image
                  src="/images/currency/peakcoin.webp"
                  alt=""
                  aria-hidden="true"
                  width={25}
                  height={25}
                  unoptimized
                  style={{ imageRendering: "pixelated" }}
                />
                <strong className={styles.insufficientAvailable}>{formatCoins(insufficientBalance.available)}</strong>
                <span className={styles.insufficientSeparator}>de</span>
                <strong className={styles.insufficientRequired}>{formatCoins(insufficientBalance.required)}</strong>
              </div>
              <p id="market-insufficient-description" className={styles.insufficientCopy}>
                No tienes suficientes PeakCoins para adquirir este artículo. Completa misiones y simulacros para conseguir más PeakCoins.
              </p>
              <button
                type="button"
                className={styles.insufficientButton}
                onClick={() => setInsufficientBalance(null)}
              >
                Entendido
              </button>
            </section>
          </div>
        )}

        {selectedPiece ? (
          <PieceDetail key={`${selectedPiece.id}~${selectedPiece.color}`} {...shared} itemId={selectedPiece.id} colorKey={selectedPiece.color ?? colorsOf(catalog, selectedPiece.id)[0]?.key ?? null} />
        ) : selectedCharacter ? (
          <CharacterDetail key={selectedCharacter.id} {...shared} character={selectedCharacter} />
        ) : (
          <>
            {/* Celular: tu avatar arriba (estilo Roblox); la cámara se acerca según la categoría. */}
            <div className={styles.mobileStageWrap}>
              <MobileAvatarStage catalog={catalog} config={baseAvatar} focus={cameraFocus(category === "personajes" || category === "linajes" ? null : category, groupId)}
                coins={ownership.infiniteCoins ? null : ownership.coins} mode="mercado" label="Tu avatar" />
            </div>
            <header className="flex flex-wrap items-center gap-3">
              <h1 className={`${styles.display} mr-auto text-3xl sm:text-4xl`}>Mercado</h1>
              <div
                ref={searchControlRef}
                className={`${styles.marketSearchControl} ${searchOpen ? styles.marketSearchControlOpen : ""} ${query.trim() ? styles.marketSearchHasQuery : ""}`}
                data-state={searchOpen ? "open" : "closed"}
              >
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className={styles.marketSearchTrigger}
                  aria-label={query.trim() ? "Reabrir búsqueda activa" : "Abrir búsqueda"}
                  aria-expanded={searchOpen}
                  title={query.trim() ? "Reabrir búsqueda" : "Buscar en el Mercado"}
                  tabIndex={searchOpen ? -1 : 0}
                >
                  <Search size={19} aria-hidden="true" />
                </button>
                <Search size={18} className={styles.marketSearchIcon} aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="search"
                  tabIndex={searchOpen ? 0 : -1}
                  value={query}
                  onChange={(event) => { setQuery(event.target.value); resetPage(); }}
                  placeholder="Buscar en el Mercado"
                  aria-label="Buscar artículos y personajes"
                  className={styles.marketSearchInput}
                />
                <button
                  type="button"
                  className={styles.marketSearchClose}
                  onClick={() => setSearchOpen(false)}
                  aria-label="Cerrar búsqueda"
                  data-tooltip="Cerrar búsqueda"
                  tabIndex={searchOpen ? 0 : -1}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
              <FilterSelect label="Tipo" value={category} options={CATEGORIES}
                onChange={(v) => { setCategory(v); setGroupId(null); setRace("all"); resetPage(); }} />
              <span className={styles.coinPill} aria-label={ownership.infiniteCoins ? "PeakCoins ilimitados" : `${formatCoins(ownership.coins)} PeakCoins`}>
                <Image src="/images/currency/peakcoin.webp" alt="" width={20} height={20} unoptimized style={{ imageRendering: "pixelated" }} />
                {ownership.infiniteCoins ? "∞" : formatCoins(ownership.coins)}
              </span>
            </header>

            <div className={`${styles.scroll} mt-5 flex items-center gap-3 overflow-x-auto pb-1`}>
              {category !== "personajes" && category !== "linajes" && (activeGroup ? (
                <button type="button" className={styles.chipActive} onClick={() => { setGroupId(null); resetPage(); }} aria-label={`Quitar filtro ${activeGroup.label}`}>
                  {activeGroup.label} <X size={15} aria-hidden="true" />
                </button>
              ) : (
                <FilterSelect label="Sección" value="" options={[{ id: "", label: `Todo en ${catalogCategory?.label ?? ""}` }, ...(catalogCategory?.groups ?? []).map((g) => ({ id: g.id, label: g.label }))]}
                  onChange={(v) => { setGroupId(v || null); resetPage(); }} />
              ))}
              {category === "linajes" && (
                <FilterSelect label="Tipo" value={race} options={[{ id: "all", label: "Razas y complexiones" }, ...[...new Set((shop.lineages ?? []).map((l) => l.race))].map((r) => ({ id: r, label: r }))]} onChange={(v) => { setRace(v); resetPage(); }} />
              )}
              {category === "personajes" && (
                <>
                  <FilterSelect label="Estilo" value={family} options={[{ id: "all", label: "Todos los estilos" }, ...[...index.families].sort((a, b) => a.localeCompare(b, "es")).map((f) => ({ id: f, label: f }))]} onChange={(v) => { setFamily(v); resetPage(); }} />
                  <FilterSelect label="Raza" value={race} options={[{ id: "all", label: "Todas las razas" }, ...[...index.races].sort((a, b) => a.localeCompare(b, "es")).map((r) => ({ id: r, label: r }))]} onChange={(v) => { setRace(v); resetPage(); }} />
                </>
              )}
              <FilterSelect label="Precio" value={price} options={PRICES} onChange={(v) => { setPrice(v); resetPage(); }} />
              <FilterSelect<ShopRarity | "all"> label="Rareza" value={rarity} options={[{ id: "all", label: "Cualquier rareza" }, ...RARITIES.map((r) => ({ id: r, label: RARITY_LABELS[r] }))]} onChange={(v) => { setRarity(v); resetPage(); }} />
              <FilterSelect label="Ordenar" value={sort} options={SORTS} onChange={(v) => { setSort(v); resetPage(); }} />
            </div>

            <p className="mt-4 text-sm text-[var(--ink-soft)]">
              {!signedIn ? "Inicia sesión para comprar con tus PeakCoins. " : ""}
              {formatCoins(total)} {category === "personajes" ? "personajes" : category === "linajes" ? "linajes" : "artículos"}
              {pages > 1 ? `, página ${formatCoins(currentPage)} de ${formatCoins(pages)}` : ""}
            </p>

            {total === 0 ? (
              <p className="py-16 text-center text-[var(--ink-soft)]">Nada coincide con esos filtros. Quita alguno o busca otra palabra.</p>
            ) : (
              <ul className={`${styles.itemGrid} mt-4 grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-x-5 gap-y-7`}>
                {category === "linajes"
                  ? lineageList.slice(from, from + PAGE_SIZE).map((c) => (
                    <li key={c.id}>
                      <CharacterTile catalog={catalog} character={c} owned={ownedOffers.has(c.id)} deal={bundleDiscount(c, shop, ownedItems)} onOpen={() => open({ kind: "character", id: c.id })} />
                    </li>
                  ))
                  : category === "personajes"
                  ? characterKeys.slice(from, from + PAGE_SIZE).map((key) => {
                    const character = key < 0 ? shop.characters[-key - 1] : characterAt(catalog, shop, key);
                    if (!character) return null;
                    return (
                      <li key={character.id}>
                        <CharacterTile catalog={catalog} character={character} owned={ownedOffers.has(character.id)} deal={bundleDiscount(character, shop, ownedItems)} onOpen={() => open({ kind: "character", id: character.id })} />
                      </li>
                    );
                  })
                  : listings.slice(from, from + PAGE_SIZE).map((listing) => {
                    const { id, key } = splitListing(listing);
                    return (
                      <li key={listing}>
                        <PieceTile catalog={catalog} shop={shop} itemId={id} colorKey={key} owned={ownsListing(ownedItems, id, key)} onOpen={() => open({ kind: "piece", id, color: key })} />
                      </li>
                    );
                  })}
              </ul>
            )}
            <Pagination page={currentPage} pages={pages} onChange={goToPage} />
          </>
        )}
      </div>
    </main>
  );
}

// ------------------------------------------------------------------ Mosaicos

function CharacterTile({ catalog, character, owned, onOpen, compact, deal }: { catalog: LpcCatalog; character: ShopCharacter; owned: boolean; onOpen: () => void; compact?: boolean; deal?: BundleDiscount }) {
  const [hover, setHover] = useState(false);
  const rebajado = Boolean(deal && !owned && deal.price < deal.listPrice);
  return (
    <button type="button" className={styles.tile} onClick={onOpen} onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}>
      <span className={styles.tileArt} data-rarity={character.rarity}>
        {character.featured && !compact && <span className={styles.ribbon}>Destacado</span>}
        <AvatarCanvas catalog={catalog} config={character.preview} animation={hover ? "walk" : "idle"} paused={!hover} direction={2} scale={compact ? 2 : 3} label={character.name} />
      </span>
      <span className={styles.tileName}>{character.name}</span>
      <span className={styles.tileSub}>
        <span className={styles.rarityText} data-rarity={character.rarity}>{RARITY_LABELS[character.rarity]}</span>
        {` ${character.family}`}
      </span>
      <span className={styles.tilePrice}>
        {owned ? <><Check size={15} aria-hidden="true" /> Tuyo</>
          : deal?.ownedAll ? <span className="text-[#7fd1a1]">Ya tienes sus piezas</span>
            : rebajado ? <><CoinAmount value={deal!.listPrice} struck /> <CoinAmount value={deal!.price} /></>
              : <CoinAmount value={character.price} />}
      </span>
    </button>
  );
}

function PieceTile({ catalog, shop, itemId, colorKey, owned, onOpen }: { catalog: LpcCatalog; shop: AvatarShop; itemId: string; colorKey: string | null; owned: boolean; onOpen: () => void }) {
  const item = catalog.items[itemId];
  const price = shop.piecePrices[itemId];
  const rarity = pieceRarity(price);
  const bodyType: BodyType = item.b.includes("male") ? "male" : item.b[0];
  const look = pieceLook(catalog, itemId, colorKey);
  const colorLabel = colorKey ? colorsOf(catalog, itemId).find((o) => o.key === colorKey)?.label : undefined;
  return (
    <button type="button" className={styles.tile} onClick={onOpen}>
      <span className={styles.tileArt} data-rarity={rarity}>
        <ItemThumbnail catalog={catalog} config={{ ...shop.starter, bodyType }} itemId={itemId} variant={look.variant} colors={look.colors} size={112} />
      </span>
      <span className={styles.tileName}>{colorLabel ? `${item.n} ${colorLabel.toLocaleLowerCase("es")}` : item.n}</span>
      <span className={styles.tileSub}>
        <span className={styles.rarityText} data-rarity={rarity}>{RARITY_LABELS[rarity]}</span>
        {item.nd ? " Complemento" : ""}
      </span>
      <span className={styles.tilePrice}>{owned ? <><Check size={15} aria-hidden="true" /> Tuya</> : <CoinAmount value={price} />}</span>
    </button>
  );
}

// ------------------------------------------------------------------ Fichas

type DetailShared = {
  catalog: LpcCatalog;
  shop: AvatarShop;
  index: MarketIndex;
  baseAvatar: AvatarConfig;
  ownedItems: Set<string>;
  ownedOffers: Set<string>;
  coins: number;
  infiniteCoins: boolean;
  canBuy: boolean;
  signedIn: boolean;
  buying: string | null;
  onBuy: (offerId: string, label: string) => Promise<void>;
  onInsufficient: (required: number) => void;
  onUse: (config: AvatarConfig) => void;
  onOpen: (selection: Selection) => void;
};

function Stage({ catalog, config, label, rarity, focus, children }: { catalog: LpcCatalog; config: AvatarConfig; label: string; rarity: ShopRarity; focus?: CameraFocus; children?: ReactNode }) {
  const [animation, setAnimation] = useState<AvatarAnimation>("idle");
  const [direction, setDirection] = useState<AvatarDirection>(2);
  return (
    <div className={styles.detailStage} data-rarity={rarity}>
      {/* En el celular la cámara se acerca a la pieza (cabeza, torso, pies…). */}
      <div className={`relative z-[1] mb-[6%] ${styles.detailCam}`} data-zone={focus?.zone ?? "full"}
        style={focus ? ({ "--cam-scale": focus.scale, "--cam-y": `${focus.y}%` } as React.CSSProperties) : undefined}>
        <AvatarCanvas catalog={catalog} config={config} animation={animation} direction={direction} scale={4} label={label} />
      </div>
      <div className={styles.stageBar}>
        <div className={styles.stageAnims}>
        {(["idle", "walk", "run"] as AvatarAnimation[]).map((anim) => (
          <button key={anim} type="button" className={styles.stageButton} aria-pressed={animation === anim} onClick={() => setAnimation(anim)}>
            {ANIMATION_LABELS[anim]}
          </button>
        ))}
        <button type="button" className={styles.stageButton} aria-label="Girar" onClick={() => setDirection((d) => (((d + 1) % 4) as AvatarDirection))}>
          <RotateCcw size={15} aria-hidden="true" />
        </button>
        </div>
        {children && <div className={styles.stageExtra}>{children}</div>}
      </div>
    </div>
  );
}

function BuyButton({ label, price, coins, infiniteCoins, canBuy, signedIn, busy, onBuy, onInsufficient, primary = true }: { label: string; price: number; coins: number; infiniteCoins: boolean; canBuy: boolean; signedIn: boolean; busy: boolean; onBuy: () => void; onInsufficient: () => void; primary?: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const missing = infiniteCoins ? 0 : Math.max(0, price - coins);

  const handleClick = () => {
    if (missing > 0) {
      onInsufficient();
      return;
    }
    if (confirming) onBuy();
    else setConfirming(true);
  };

  return (
    <button type="button" className={primary ? styles.buyButton : styles.secondaryButton} disabled={!canBuy || busy}
      onClick={handleClick}>
      {!signedIn ? "Inicia sesión para comprar" : busy ? "Comprando…" : confirming ? "Confirmar compra" : label}
    </button>
  );
}

/** Oferta secundaria discreta: la pieza en todos sus colores. */
function AllColorsOffer({ count, price, coins, infiniteCoins, canBuy, busy, onBuy, onInsufficient }: { count: number; price: number; coins: number; infiniteCoins: boolean; canBuy: boolean; busy: boolean; onBuy: () => void; onInsufficient: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const affordable = infiniteCoins || coins >= price;

  const handleClick = () => {
    if (!affordable) {
      onInsufficient();
      return;
    }
    if (confirming) onBuy();
    else setConfirming(true);
  };

  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      <span>{formatCoins(count)} colores por <CoinAmount value={price} /></span>
      {canBuy && (
        <button type="button" className="font-semibold text-[var(--cyan)] underline-offset-4 hover:underline disabled:opacity-50" disabled={busy} onClick={handleClick}>
          {busy ? "Comprando…" : confirming ? "Confirmar" : "Comprar todos"}
        </button>
      )}
    </span>
  );
}

function PieceDetail({ catalog, shop, baseAvatar, ownedItems, coins, infiniteCoins, canBuy, signedIn, buying, onBuy, onInsufficient, onUse, onOpen, itemId, colorKey }: DetailShared & { itemId: string; colorKey: string | null }) {
  const item = catalog.items[itemId];
  const unit = shop.piecePrices[itemId];
  const options = colorsOf(catalog, itemId);
  const option = options.find((o) => o.key === colorKey);
  const fullPrice = allColorsPrice(catalog, itemId, unit);
  const rarity = pieceRarity(unit);
  const ownsAll = ownedItems.has(itemId);
  const ownsThis = ownsListing(ownedItems, itemId, option ? option.key : null);
  const [trying, setTrying] = useState(true);
  const { config: worn, sampleBase } = wearPiece(catalog, baseAvatar, itemId, option?.key ?? null);
  const group = catalog.categories.flatMap((c) => c.groups.map((g) => ({ ...g, category: c }))).find((g) => g.items.includes(itemId));
  const hiddenIds = new Set([...(shop.hidden ?? []), ...(shop.reserved ?? [])]);
  const passOnly = (shop.reserved ?? []).includes(itemId);
  const recommended = (group?.items ?? []).filter((id) => id !== itemId && shop.piecePrices[id] !== undefined && !hiddenIds.has(id)).slice(0, 18);
  const others = Object.keys(shop.piecePrices).filter((id) => catalog.items[id].g !== item.g && !catalog.items[id].nd && !hiddenIds.has(id));
  const seed = [...itemId].reduce((n, ch) => n + ch.charCodeAt(0), 0) + (colorKey?.length ?? 0);
  const moreLikeThis = [...new Set(Array.from({ length: 18 }, (_, i) => others[(seed * 31 + i * 97) % others.length]))];
  const name = option ? `${item.n} ${option.label.toLocaleLowerCase("es")}` : item.n;
  const bodyType: BodyType = item.b.includes("male") ? "male" : item.b[0];
  const thisOffer = option ? colorOfferId(itemId, option.key) : pieceOfferId(itemId);

  return (
    <article>
      <BackLink onOpen={onOpen} />
      <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,560px)_1fr]">
        <Stage catalog={catalog} config={trying ? worn : baseAvatar} label={name} rarity={rarity} focus={cameraFocus(null, item.g)}>
          <button type="button" className={styles.stageButton} data-strong="true" onClick={() => setTrying((t) => !t)}>
            {trying ? "Quitar" : "Probar"}
          </button>
        </Stage>
        <div className="min-w-0">
          <h1 className={styles.detailTitle}>{name}</h1>
          <p className="mt-2 text-[var(--ink-soft)]">De PeakScore</p>
          <hr className="my-5 border-[var(--navy-line)]" />
          <dl className={styles.detailList}>
            <dt>Precio</dt>
            <dd className={`${styles.display} text-2xl text-[var(--cyan)]`}>{ownsThis ? <span className={styles.ownedText}>Ya es tuya</span> : <CoinAmount value={option ? unit : fullPrice} />}</dd>
            <dd className="col-span-full flex flex-col gap-3 sm:col-start-2">
              {!ownsThis && passOnly && (
                <p className={styles.ownedText}>Exclusiva del Pase de Batalla: se gana en el pase, no se vende con PeakCoins.</p>
              )}
              {!ownsThis && !passOnly && (
                <BuyButton key={thisOffer} label={option ? `Comprar en ${option.label.toLocaleLowerCase("es")}` : "Comprar"} price={option ? unit : fullPrice} coins={coins} infiniteCoins={infiniteCoins} canBuy={canBuy} signedIn={signedIn} busy={buying === thisOffer} onBuy={() => void onBuy(thisOffer, name)} onInsufficient={() => onInsufficient(option ? unit : fullPrice)} />
              )}
              {ownsThis && (
                <button type="button" className={styles.secondaryButton} onClick={() => onUse(worn)}>
                  <Shirt size={17} aria-hidden="true" /> Ponérmela en el avatar
                </button>
              )}
            </dd>
            <dt>Tipo</dt><dd>{group?.category.label ?? "—"}</dd>
            <dt>Ubicación</dt><dd>{group ? `${group.category.label} | ${group.label}` : "—"}</dd>
            {option && !ownsAll && !passOnly && options.length > 1 && (
              <>
                <dt>Todos los colores</dt>
                <dd>
                  <AllColorsOffer count={options.length} price={fullPrice} coins={coins} infiniteCoins={infiniteCoins} canBuy={canBuy} busy={buying === pieceOfferId(itemId)} onBuy={() => void onBuy(pieceOfferId(itemId), `${item.n} en todos los colores`)} onInsufficient={() => onInsufficient(fullPrice)} />
                </dd>
              </>
            )}
            <dt>Rareza</dt><dd><span className={styles.rarityText} data-rarity={rarity}>{RARITY_LABELS[rarity]}</span></dd>
            {item.nd && <><dt>Complemento</dt><dd>{addonLabel(item)}.{sampleBase ? " Para que la veas, te pusimos una base de muestra." : ""}</dd></>}
          </dl>
        </div>
      </div>

      {options.length > 1 && (
        <section className={styles.shelf}>
          <h2 className={`${styles.display} text-xl`}>{formatCoins(options.length)} colores</h2>
          <ul className={`${styles.scroll} mt-4 grid max-h-[260px] grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-3 overflow-y-auto pr-1`}>
            {options.map((o) => {
              const look = pieceLook(catalog, itemId, o.key);
              return (
                <li key={o.key}>
                  <button type="button" className={styles.swatch2} aria-pressed={o.key === option?.key} title={o.label} onClick={() => onOpen({ kind: "piece", id: itemId, color: o.key })}>
                    <ItemThumbnail catalog={catalog} config={{ ...shop.starter, bodyType }} itemId={itemId} variant={look.variant} colors={look.colors} size={56} />
                    <span>{o.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <Shelf title="Recomendaciones">
        {recommended.map((id) => {
          const key = colorsOf(catalog, id)[0]?.key ?? null;
          return <PieceTile key={id} catalog={catalog} shop={shop} itemId={id} colorKey={key} owned={ownsListing(ownedItems, id, key)} onOpen={() => onOpen({ kind: "piece", id, color: key })} />;
        })}
      </Shelf>
      <Shelf title="También te puede gustar">
        {moreLikeThis.map((id) => {
          const options2 = colorsOf(catalog, id);
          const key = options2.length ? options2[(seed + id.length) % options2.length].key : null;
          return <PieceTile key={id} catalog={catalog} shop={shop} itemId={id} colorKey={key} owned={ownsListing(ownedItems, id, key)} onOpen={() => onOpen({ kind: "piece", id, color: key })} />;
        })}
      </Shelf>
    </article>
  );
}

function CharacterDetail({ catalog, shop, index, baseAvatar, ownedItems, ownedOffers, coins, infiniteCoins, canBuy, signedIn, buying, onBuy, onInsufficient, onUse, onOpen, character }: DetailShared & { character: ShopCharacter }) {
  const [trying, setTrying] = useState(true);
  const owned = ownedOffers.has(character.id);
  const deal = bundleDiscount(character, shop, ownedItems);
  // Retirado del Mercado (p = -2 en el índice): se puede ver, no comprar.
  const genIndex = generatedIndexOf(character.id);
  const archived = genIndex !== null && index.p[genIndex] === -2;
  const rebajado = !owned && deal.price < deal.listPrice && !deal.ownedAll;
  const start = (generatedIndexOf(character.id) ?? 0) + 1;
  const similar: ShopCharacter[] = [];
  const sameRace: ShopCharacter[] = [];
  for (let step = 0; step < 4000 && (similar.length < 18 || sameRace.length < 18); step++) {
    const i = (start + step * 7) % index.count;
    if (index.p[i] < 0) continue;
    const fam = index.families[index.f[i]];
    const rc = index.races[index.r[i]];
    if (similar.length < 18 && fam === character.family) { const c = characterAt(catalog, shop, i); if (c && c.id !== character.id) similar.push(c); }
    else if (sameRace.length < 18 && rc === character.race && fam !== character.family) { const c = characterAt(catalog, shop, i); if (c && c.id !== character.id) sameRace.push(c); }
  }

  return (
    <article>
      <BackLink onOpen={onOpen} />
      <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,560px)_1fr]">
        <Stage catalog={catalog} config={trying ? character.preview : baseAvatar} label={character.name} rarity={character.rarity}>
          <button type="button" className={styles.stageButton} data-strong="true" onClick={() => setTrying((t) => !t)}>
            {trying ? "Quitar" : "Probar"}
          </button>
        </Stage>
        <div className="min-w-0">
          <h1 className={styles.detailTitle}>{character.name}</h1>
          <p className="mt-2 text-[var(--ink-soft)]">{character.tagline}</p>
          <hr className="my-5 border-[var(--navy-line)]" />
          <dl className={styles.detailList}>
            <dt>Precio</dt>
            <dd className={`${styles.display} text-2xl text-[var(--cyan)]`}>
              {owned ? <span className={styles.ownedText}>Ya es tuyo</span>
                : deal.ownedAll ? <span className={styles.ownedText}>Ya tienes todas sus piezas</span>
                  : rebajado ? <span className="inline-flex flex-wrap items-center gap-3"><CoinAmount value={deal.listPrice} struck /> <CoinAmount value={deal.price} /></span>
                    : <CoinAmount value={character.price} />}
            </dd>
            {rebajado && (
              <dd className="col-span-full text-[15px] text-[#7fd1a1] sm:col-start-2">
                Rebaja: ya tienes {deal.ownedCount} de sus {character.items.length} piezas, así que no te las cobramos otra vez.
              </dd>
            )}
            <dd className="col-span-full flex flex-col gap-3 sm:col-start-2">
              {!owned && archived && <p className={styles.ownedText}>Guardado para un evento o un pase futuro: por ahora no está a la venta.</p>}
              {!owned && !deal.ownedAll && !archived && <BuyButton label="Comprar" price={deal.price} coins={coins} infiniteCoins={infiniteCoins} canBuy={canBuy} signedIn={signedIn} busy={buying === character.id} onBuy={() => void onBuy(character.id, character.name)} onInsufficient={() => onInsufficient(deal.price)} />}
              {owned && (
                <button type="button" className={styles.secondaryButton} onClick={() => onUse(character.preview)}>
                  <Shirt size={17} aria-hidden="true" /> Ponérmelo en el avatar
                </button>
              )}
            </dd>
            {!character.lineage && character.fullPrice > deal.price && (
              <><dt>Piezas sueltas</dt><dd><CoinAmount value={character.fullPrice} struck /> <span className="text-[var(--ink-soft)]">(ahorras {formatCoins(character.fullPrice - deal.price)})</span></dd></>
            )}
            {character.lineage ? (
              <><dt>Qué desbloquea</dt><dd>{character.id.startsWith("char:cuerpo-") ? "Una complexión nueva en tu editor, con toda tu ropa compatible." : "Las cabezas y rasgos de esta raza para combinarlos con lo que quieras."}</dd></>
            ) : (
              <><dt>Estilo</dt><dd>{character.family}</dd></>
            )}
            <dt>{character.lineage ? "Tipo" : "Raza"}</dt><dd>{character.race}</dd>
            <dt>Rareza</dt><dd><span className={styles.rarityText} data-rarity={character.rarity}>{RARITY_LABELS[character.rarity]}</span></dd>
          </dl>
        </div>
      </div>

      {character.items.some((id) => catalog.items[id]) && (
      <Shelf title={`Incluye ${character.items.filter((id) => catalog.items[id]).length} piezas`}>
        {character.items.filter((id) => catalog.items[id]).map((id) => {
          const piece = Object.values(character.preview.pieces).find((p) => p.id === id);
          const key = piece ? (colorsOf(catalog, id).find((o) => (o.variant && o.variant === piece.variant) || (o.palette && o.channel && piece.colors?.[o.channel] === o.palette))?.key ?? null) : null;
          return <PieceTile key={id} catalog={catalog} shop={shop} itemId={id} colorKey={key} owned={ownsListing(ownedItems, id, key)} onOpen={() => onOpen({ kind: "piece", id, color: key })} />;
        })}
      </Shelf>
      )}
      {character.lineage && (
        <Shelf title="Otros linajes">
          {(shop.lineages ?? []).filter((c) => c.id !== character.id).map((c) => <CharacterTile key={c.id} compact catalog={catalog} character={c} owned={ownedOffers.has(c.id)} deal={bundleDiscount(c, shop, ownedItems)} onOpen={() => onOpen({ kind: "character", id: c.id })} />)}
        </Shelf>
      )}
      {similar.length > 0 && (
      <Shelf title="Recomendaciones">
        {similar.map((c) => <CharacterTile key={c.id} compact catalog={catalog} character={c} owned={ownedOffers.has(c.id)} deal={bundleDiscount(c, shop, ownedItems)} onOpen={() => onOpen({ kind: "character", id: c.id })} />)}
      </Shelf>
      )}
      {sameRace.length > 0 && (
        <Shelf title={`Más ${character.race.toLocaleLowerCase("es")}`}>
          {sameRace.map((c) => <CharacterTile key={c.id} compact catalog={catalog} character={c} owned={ownedOffers.has(c.id)} deal={bundleDiscount(c, shop, ownedItems)} onOpen={() => onOpen({ kind: "character", id: c.id })} />)}
        </Shelf>
      )}
    </article>
  );
}

function BackLink({ onOpen }: { onOpen: (selection: Selection) => void }) {
  return (
    <button
      type="button"
      className={`${styles.display} inline-flex items-center text-lg sm:text-xl tracking-[0.12em] text-[var(--ink-soft)] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-4 focus-visible:ring-offset-[#080b13]`}
      onClick={() => onOpen(null)}
      aria-label="Volver al Mercado"
    >
      MERCADO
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
