"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, ChevronDown, ChevronRight, Lock, Plus, RotateCcw, RotateCw, Search, Trash2, Undo2, X, ZoomIn, ZoomOut, ScrollText } from "lucide-react";
import AvatarCanvas from "@/components/avatar/AvatarCanvas";
import ItemThumbnail from "@/components/avatar/ItemThumbnail";
import styles from "@/components/avatar/avatar-studio.module.css";
import {
  ANIMATION_LABELS,
  BODY_TYPE_LABELS,
  DEFAULT_AVATAR,
  canRemoveSlot,
  missingRequirements,
  requirementLabel,
  sanitizeAvatarConfig,
  type AvatarAnimation,
  type AvatarConfig,
  type AvatarDirection,
  type BodyType,
  type CatalogItem,
  type EquippedPiece,
  type LpcCatalog,
  type LpcCredits,
} from "@/lib/avatar/lpc-catalog";
import { loadCatalog, loadCredits } from "@/lib/avatar/lpc-renderer";
import { colorKeyOf, equippedColorKey } from "@/lib/avatar/market.mjs";
import { bodyTypeUsable, formatCoins, generatedCharacter, generatedIndexOf, loadShop, lockedPieces, pieceOfferId, usableItems, type AvatarShop, type ShopCharacter } from "@/lib/avatar/avatar-shop";

const DRAFT_KEY = "peakscore.avatar.draft.v1";
/** Nombres propios de las pestañas del editor. */
const TAB_NAMES: Record<string, string> = { cuerpo: "Apariencia", cabello: "Peinados", ropa: "Vestuario", accesorios: "Adornos", equipo: "Arsenal" };
/** Lo que el Mercado manda a probar ("Abrir en el editor"); se usa una sola vez. */
const TRYON_KEY = "peakscore.avatar.tryon.v1";
const RECENT_KEY = "peakscore.avatar.recent.v1";
const OUTFITS_KEY = "peakscore.avatar.outfits.v1";

type Outfit = { id: string; name: string; config: AvatarConfig };

function readList<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeList(key: string, list: unknown[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(list));
  } catch {
    /* sin almacenamiento */
  }
}
const DIRECTION_LABELS = ["De espaldas", "Mirando a la izquierda", "De frente", "Mirando a la derecha"];

type SaveState =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved" }
  | { kind: "error"; message: string };

function readDraft(): unknown {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeDraft(config: AvatarConfig) {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(config));
  } catch {
    /* almacenamiento no disponible: el borrador simplemente no se conserva */
  }
}

function sameConfig(a: AvatarConfig | null, b: AvatarConfig | null) {
  return JSON.stringify(a) === JSON.stringify(b);
}


/** Conserva los colores de la pieza anterior de la ranura cuando son compatibles. */
function carryColors(catalog: LpcCatalog, item: CatalogItem, previous?: EquippedPiece) {
  if (!previous?.colors || !item.ch) return undefined;
  const colors: Record<string, string> = {};
  for (const channel of item.ch) {
    const value = previous.colors[channel.k];
    if (!channel.g && value && catalog.paletteSets[channel.o]?.includes(value)) colors[channel.k] = value;
  }
  return Object.keys(colors).length ? colors : undefined;
}

function bodyTypeLabel(bodyType: BodyType) {
  return bodyType === "male" ? "Hombre" : bodyType === "female" ? "Mujer" : BODY_TYPE_LABELS[bodyType];
}

function BodyTypeSelect({ value, options, onChange }: {
  value: BodyType;
  options: readonly BodyType[];
  onChange: (bodyType: BodyType) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const selectedOptionRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    selectedOptionRef.current?.focus();

    function closeOutside(event: PointerEvent) {
      if (!(event.target instanceof Node) || rootRef.current?.contains(event.target)) return;
      setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    }

    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={styles.bodyTypeSelect}>
      <button
        ref={triggerRef}
        type="button"
        className={styles.bodyTypeTrigger}
        aria-label={`Tipo de cuerpo: ${bodyTypeLabel(value)}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls="avatar-body-type-options"
        onClick={() => setOpen((current) => !current)}
      >
        <span>{bodyTypeLabel(value)}</span>
        <ChevronDown size={17} aria-hidden="true" />
      </button>
      {open && (
        <div id="avatar-body-type-options" className={styles.bodyTypeMenu} role="listbox" aria-label="Tipo de cuerpo">
          {options.map((option) => (
            <button
              key={option}
              ref={option === value ? selectedOptionRef : undefined}
              type="button"
              role="option"
              aria-selected={option === value}
              className={option === value ? styles.bodyTypeOptionSelected : styles.bodyTypeOption}
              onClick={() => {
                onChange(option);
                setOpen(false);
                triggerRef.current?.focus();
              }}
              onKeyDown={(event) => {
                if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
                const buttons = Array.from(rootRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []);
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
              <span>{bodyTypeLabel(option)}</span>
              {option === value ? <Check size={15} aria-hidden="true" /> : null}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AvatarStudio() {
  const [catalog, setCatalog] = useState<LpcCatalog | null>(null);
  const [loadError, setLoadError] = useState("");
  const [config, setConfig] = useState<AvatarConfig>(DEFAULT_AVATAR);
  const [savedConfig, setSavedConfig] = useState<AvatarConfig | null>(null);
  const [storageReady, setStorageReady] = useState(true);
  const [shop, setShop] = useState<AvatarShop | null>(null);
  const [ownedItems, setOwnedItems] = useState<string[]>([]);
  const [coins, setCoins] = useState(0);
  const [shopReady, setShopReady] = useState(false);
  const [buying, setBuying] = useState<string | null>(null);
  const [animation, setAnimation] = useState<AvatarAnimation>("idle");
  const [direction, setDirection] = useState<AvatarDirection>(2);
  const [zoom, setZoom] = useState(3);
  const [categoryId] = useState("cuerpo");
  const [groupId, setGroupId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchControlRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>("body");
  const [saveState, setSaveState] = useState<SaveState>({ kind: "idle" });
  const [notice, setNotice] = useState("");
  const [creditsOpen, setCreditsOpen] = useState(false);
  // El borrador local solo se escribe después de leer el que ya existía.
  const [hydrated, setHydrated] = useState(false);
  const [credits, setCredits] = useState<LpcCredits | null>(null);
  // Barra de pestañas estilo editor: "recientes", "avatares" o una categoría del catálogo.
  const [tab, setTab] = useState<string>("recientes");
  const [avatarSub, setAvatarSub] = useState<"comprados" | "creaciones">("creaciones");
  const [menuOpen, setMenuOpen] = useState(false);
  const [recents, setRecents] = useState<string[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [ownedOffers, setOwnedOffers] = useState<string[]>([]);
  const [naming, setNaming] = useState<string | null>(null);
  const [outfitsRemote, setOutfitsRemote] = useState(false);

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
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  // Catálogo + avatar guardado (o borrador local si la base de datos aún no está lista).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [loaded, loadedShop] = await Promise.all([loadCatalog(), loadShop()]);
        if (cancelled) return;
        setCatalog(loaded);
        setShop(loadedShop);

        let initial: AvatarConfig | null = null;
        let remote: AvatarConfig | null = null;
        let ownedNow: string[] = [];
        try {
          const res = await fetch("/api/profile/avatar", { cache: "no-store" });
          if (res.ok) {
            const body = (await res.json()) as { config: unknown; storage?: string; ownedItems?: string[]; coins?: number; shopReady?: boolean };
            if (body.storage === "unavailable") setStorageReady(false);
            setOwnedItems(body.ownedItems ?? []);
            ownedNow = body.ownedItems ?? [];
            setOwnedOffers((body as { ownedOffers?: string[] }).ownedOffers ?? []);
            setCoins(Number(body.coins ?? 0));
            setShopReady(Boolean(body.shopReady));
            remote = body.config ? sanitizeAvatarConfig(loaded, body.config) : null;
          } else if (res.status === 503) {
            setStorageReady(false);
          }
        } catch {
          setStorageReady(false);
        }
        // Prueba que llega del Mercado (se usa una vez); si no, el borrador solo
        // si todo lo que lleva ya es del estudiante; si no, lo guardado o el kit inicial.
        let tryOn: unknown = null;
        try {
          const raw = window.sessionStorage.getItem(TRYON_KEY);
          window.sessionStorage.removeItem(TRYON_KEY);
          tryOn = raw ? JSON.parse(raw) : null;
        } catch {
          tryOn = null;
        }
        const usableNow = usableItems(loadedShop, ownedNow);
        const fromMarket = sanitizeAvatarConfig(loaded, tryOn);
        const draft = sanitizeAvatarConfig(loaded, readDraft());
        const cleanDraft = draft && lockedPieces(draft, usableNow, loaded).length === 0 ? draft : null;
        const starter = sanitizeAvatarConfig(loaded, loadedShop.starter) ?? sanitizeAvatarConfig(loaded, DEFAULT_AVATAR);
        initial = fromMarket ?? cleanDraft ?? remote ?? starter;
        if (cancelled || !initial) return;
        setConfig(initial);
        setRecents(readList<string>(RECENT_KEY).filter((id) => typeof id === "string" && loaded.items[id]));
        setOutfits(readList<Outfit>(OUTFITS_KEY).flatMap((o) => {
          const cfg = o && typeof o.name === "string" ? sanitizeAvatarConfig(loaded, o.config) : null;
          return cfg ? [{ id: String(o.id), name: o.name.slice(0, 40), config: cfg }] : [];
        }));
        setHydrated(true);
        // Creaciones guardadas en la cuenta (si la base aún no las tiene, quedan las del navegador).
        fetch("/api/profile/avatar/outfits", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((body: { outfits?: Outfit[] } | null) => {
            if (!cancelled && body?.outfits) { setOutfits(body.outfits); setOutfitsRemote(true); }
          })
          .catch(() => undefined);
        setSavedConfig(remote);
        // En pantallas angostas la tarima usa un zoom menor para no desbordar.
        if (window.innerWidth < 480) setZoom(2);
        setAnimation(initial.animation);
      } catch {
        if (!cancelled) setLoadError("No se pudo abrir el catálogo de piezas. Revisa tu conexión y recarga la página.");
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (hydrated) writeDraft(config);
  }, [hydrated, config]);

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(""), 4200);
    return () => window.clearTimeout(id);
  }, [notice]);

  useEffect(() => {
    if (saveState.kind !== "saved") return;
    const id = window.setTimeout(() => setSaveState({ kind: "idle" }), 2600);
    return () => window.clearTimeout(id);
  }, [saveState]);

  useEffect(() => {
    if (creditsOpen && !credits) loadCredits().then(setCredits).catch(() => setNotice("No se pudieron cargar los créditos."));
  }, [creditsOpen, credits]);

  const category = catalog?.categories.find((c) => c.id === categoryId) ?? catalog?.categories[0];
  const activeGroup = category?.groups.find((g) => g.id === groupId) ?? category?.groups[0];

  const visibleItems = useMemo(() => {
    if (!catalog || !category) return [];
    const term = query.trim().toLocaleLowerCase("es");
    const source = term
      ? catalog.categories.flatMap((c) => c.groups.flatMap((g) => g.items))
      : activeGroup?.items ?? [];
    return source.filter((id) => {
      const item = catalog.items[id];
      if (!item.b.includes(config.bodyType)) return false;
      return !term || item.n.toLocaleLowerCase("es").includes(term);
    });
  }, [catalog, category, activeGroup, query, config.bodyType]);

  const equippedIds = useMemo(() => new Set(Object.values(config.pieces).map((p) => p.id)), [config.pieces]);
  const usable = useMemo(() => (shop ? usableItems(shop, ownedItems) : new Set<string>()), [shop, ownedItems]);
  // Piezas que se están probando pero aún no son del estudiante.
  const trying = useMemo(() => (shop && catalog ? lockedPieces(config, usable, catalog) : []), [shop, catalog, config, usable]);

  /** Compra una pieza suelta desde el editor. */
  const buyPiece = async (itemId: string, colorKey: string | null) => {
    setBuying(itemId);
    try {
      const res = await fetch("/api/shop/avatar/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offerId: colorKey ? `piece:${itemId}~${colorKey}` : pieceOfferId(itemId) }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; coins?: number; ownedItems?: string[] };
      if (!res.ok) {
        setNotice(body.error ?? "No se pudo completar la compra.");
        return;
      }
      setOwnedItems(body.ownedItems ?? []);
      setCoins(Number(body.coins ?? coins));
      setNotice(`${catalog?.items[itemId]?.n ?? "La pieza"} ya es tuya.`);
    } catch {
      setNotice("Sin conexión. No se descontaron PeakCoins.");
    } finally {
      setBuying(null);
    }
  };
  const dirty = !sameConfig({ ...config, animation }, savedConfig);

  const equip = useCallback((itemId: string) => {
    if (!catalog) return;
    const item = catalog.items[itemId];
    const missing = missingRequirements(catalog, config, itemId);
    if (missing.length > 0) {
      setNotice(`Esta pieza se pone sobre ${missing.map(requirementLabel).join(" y ")}.`);
      return;
    }
    setConfig((current) => {
      const previous = current.pieces[item.t];
      if (previous?.id === itemId) return current;
      const piece: EquippedPiece = { id: itemId };
      if (item.v) piece.variant = item.v[0].id;
      const colors = carryColors(catalog, item, previous);
      if (colors) piece.colors = colors;
      return { ...current, pieces: { ...current.pieces, [item.t]: piece } };
    });
    setSelectedSlot(item.t);
    setRecents((list) => {
      const next = [itemId, ...list.filter((id) => id !== itemId)].slice(0, 36);
      writeList(RECENT_KEY, next);
      return next;
    });
  }, [catalog, config]);

  const removeSlot = useCallback((slot: string) => {
    if (!canRemoveSlot(config, slot)) {
      setNotice("Tu avatar siempre lleva ropa: cambia esta pieza por otra en vez de quitarla.");
      return;
    }
    setConfig((current) => {
      const pieces = { ...current.pieces };
      delete pieces[slot];
      return { ...current, pieces };
    });
    setSelectedSlot(null);
  }, [config]);

  const updatePiece = useCallback((slot: string, patch: Partial<EquippedPiece>) => {
    setConfig((current) => {
      const piece = current.pieces[slot];
      if (!piece) return current;
      return { ...current, pieces: { ...current.pieces, [slot]: { ...piece, ...patch } } };
    });
  }, []);

  const changeBodyType = (bodyType: BodyType) => {
    if (!catalog || bodyType === config.bodyType) return;
    const removed: string[] = [];
    const pieces: Record<string, EquippedPiece> = {};
    for (const [slot, piece] of Object.entries(config.pieces)) {
      if (catalog.items[piece.id]?.b.includes(bodyType)) pieces[slot] = piece;
      else removed.push(catalog.items[piece.id]?.n ?? piece.id);
    }
    const next = sanitizeAvatarConfig(catalog, { ...config, bodyType, pieces });
    if (!next) return;
    setConfig(next);
    if (removed.length) setNotice(`Sin versión para esta complexión: ${removed.join(", ")}. Se quitaron del personaje.`);
  };

  const save = async () => {
    setSaveState({ kind: "saving" });
    const payload = { ...config, animation };
    try {
      const res = await fetch("/api/profile/avatar", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: payload }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; config?: AvatarConfig };
      if (!res.ok) {
        if (res.status === 503) setStorageReady(false);
        setSaveState({ kind: "error", message: body.error ?? "No se pudo guardar el avatar." });
        return;
      }
      setSavedConfig(body.config ?? payload);
      setStorageReady(true);
      setSaveState({ kind: "saved" });
    } catch {
      setSaveState({ kind: "error", message: "Sin conexión. Tu avatar sigue guardado en este navegador." });
    }
  };

  const restoreSaved = () => {
    if (!savedConfig) return;
    setConfig(savedConfig);
    setAnimation(savedConfig.animation);
  };

  if (loadError) {
    return (
      <main className={`${styles.studio} mx-auto max-w-xl px-6 py-24 text-center`}>
        <p className={`${styles.display} text-lg`}>El vestidor no abrió</p>
        <p className="mt-3 text-[var(--sage)]">{loadError}</p>
      </main>
    );
  }

  if (!catalog || !category) {
    return (
      <main className={`${styles.studio} grid min-h-[70vh] place-items-center`} aria-busy="true">
        <p className={`${styles.display} text-sm text-[var(--sage)]`}>Abriendo el vestidor…</p>
      </main>
    );
  }

  const selectedPiece = selectedSlot ? config.pieces[selectedSlot] : undefined;
  const selectedItem = selectedPiece ? catalog.items[selectedPiece.id] : undefined;
  const skinSet = catalog.paletteSets[catalog.items.body.ch?.[0]?.o ?? 0] ?? [];
  const eyeSet = catalog.paletteSets[catalog.items.heads_human_male?.ch?.find((c) => c.g === "eyes")?.o ?? 0] ?? [];
  const equippedList = Object.entries(config.pieces)
    .filter(([slot]) => slot !== "shadow")
    .map(([slot, piece]) => ({ slot, piece, item: catalog.items[piece.id] }))
    .filter((entry) => entry.item);

  const ownsAny = (id: string) => usable.has(id) || [...usable].some((key) => key.startsWith(`${id}~`));
  const tabCategory = catalog.categories.find((c) => c.id === tab);
  const tabGroup = tabCategory?.groups.find((g) => g.id === groupId);
  let gridItems: string[] = [];
  if (query.trim()) gridItems = visibleItems;
  else if (tab === "recientes") gridItems = recents.filter((id) => catalog.items[id]?.b.includes(config.bodyType));
  else if (tabCategory) gridItems = (tabGroup ? [tabGroup] : tabCategory.groups).flatMap((g) => g.items).filter((id) => catalog.items[id].b.includes(config.bodyType));
  // El inventario solo muestra lo que es del estudiante; lo demás aparece en Sugerencias.
  gridItems = gridItems.filter(ownsAny);
  const suggestionSource = tabCategory ? (tabGroup ? [tabGroup] : tabCategory.groups) : catalog.categories.filter((c) => c.id !== "cuerpo").flatMap((c) => c.groups);
  const suggestions = shop
    ? suggestionSource.flatMap((g) => g.items).filter((id) => !ownsAny(id) && !(shop.hidden ?? []).includes(id) && shop.piecePrices[id] !== undefined && catalog.items[id].b.includes(config.bodyType) && !catalog.items[id].nd).slice(0, 18)
    : [];
  const seeAllHref = tabCategory ? `/mercado?categoria=${tabCategory.id}${tabGroup ? `&seccion=${tabGroup.id}` : ""}` : "/mercado";
  const ownedCharacters: ShopCharacter[] = shop
    ? ownedOffers.flatMap((offerId) => {
      const index = generatedIndexOf(offerId);
      const character = index !== null ? generatedCharacter(catalog, shop, index) : [...shop.characters, ...(shop.lineages ?? [])].find((c) => c.id === offerId);
      return character && !character.id.startsWith("char:cuerpo-") ? [character] : [];
    })
    : [];
  const breadcrumb = query.trim()
    ? ["Búsqueda", `«${query.trim()}»`]
    : tab === "recientes" ? ["Lo último", "Usado hace poco"]
      : tab === "avatares" ? ["Mis looks", avatarSub === "comprados" ? "Adquiridos" : "Mis diseños"]
        : [TAB_NAMES[tabCategory?.id ?? ""] ?? tabCategory?.label ?? "", tabGroup?.label ?? "Todo"];

  const applyLook = (look: AvatarConfig) => {
    const next = sanitizeAvatarConfig(catalog, look);
    if (!next) return;
    setConfig(next);
    setAnimation(next.animation);
  };
  const saveOutfit = async (name: string) => {
    const look = { ...config, animation };
    const cleanName = name.trim().slice(0, 40) || "Mi personaje";
    setNaming(null);
    if (outfitsRemote) {
      try {
        const res = await fetch("/api/profile/avatar/outfits", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: cleanName, config: look }) });
        const body = (await res.json().catch(() => ({}))) as { outfit?: Outfit; error?: string };
        if (!res.ok || !body.outfit) { setNotice(body.error ?? "No se pudo guardar tu creación."); return; }
        setOutfits((list) => [body.outfit!, ...list]);
        setNotice(`Guardaste «${cleanName}» en tus creaciones.`);
      } catch {
        setNotice("Sin conexión. No se guardó la creación.");
      }
      return;
    }
    const next = [{ id: `${Date.now()}`, name: cleanName, config: look }, ...outfits].slice(0, 60);
    setOutfits(next);
    writeList(OUTFITS_KEY, next);
    setNotice(`Guardaste «${cleanName}» en este navegador.`);
  };
  const deleteOutfit = async (id: string) => {
    const next = outfits.filter((o) => o.id !== id);
    setOutfits(next);
    if (outfitsRemote) {
      const res = await fetch(`/api/profile/avatar/outfits?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
      if (!res?.ok) setNotice("No se pudo borrar la creación.");
    } else {
      writeList(OUTFITS_KEY, next);
    }
  };
  const tabs = [
    { id: "recientes", label: "Lo último" },
    { id: "avatares", label: "Mis looks" },
    ...catalog.categories.map((c) => ({ id: c.id, label: TAB_NAMES[c.id] ?? c.label })),
  ];

  return (
    <main className={`${styles.studio} ${styles.shop} ${styles.editor} px-4 pb-12 pt-6 sm:px-6 lg:px-10`}>
      <header className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-4">
        <h1 className={styles.editorTitle}>Editor de avatares</h1>
        <div className="flex flex-wrap items-center gap-3">
          <span className={styles.coinPill} aria-label={`${formatCoins(coins)} PeakCoins`}>
            <Image src="/images/currency/peakcoin.webp" alt="" width={20} height={20} unoptimized style={{ imageRendering: "pixelated" }} />
            {formatCoins(coins)}
          </span>
        </div>
      </header>

      <div aria-live="polite" className="mx-auto mt-2 min-h-6 max-w-[1380px] text-sm">
        {saveState.kind === "error" && <p className="text-[#d6453d]">{saveState.message}</p>}
        {!storageReady && saveState.kind !== "error" && <p className="text-[var(--ink-soft)]">El guardado en tu cuenta aún no está activo. Tus cambios se conservan en este navegador.</p>}
        {notice && <p className="font-semibold">{notice}</p>}
        {trying.length > 0 && (
          <p>
            Te estás probando {trying.length === 1 ? "una pieza que aún no tienes" : `${trying.length} piezas que aún no tienes`}. Cómprala{trying.length === 1 ? "" : "s"} para poder guardar.
          </p>
        )}
      </div>

      <div className="mx-auto mt-2 grid max-w-[1380px] gap-8 lg:grid-cols-[minmax(300px,380px)_1fr]">
        {/* ---------------------------------------------------- Vista previa */}
        <section aria-label="Vista previa" className="min-w-0 lg:sticky lg:top-[84px] lg:self-start">
          <div className={styles.editorStage}>
            <div className="relative z-[1] mb-[10%]">
              <AvatarCanvas catalog={catalog} config={config} animation={animation} direction={direction} scale={zoom}
                label={`Tu avatar, ${ANIMATION_LABELS[animation].toLowerCase()}, ${DIRECTION_LABELS[direction].toLowerCase()}`} />
            </div>
            <div className="absolute left-3 top-3 z-[2] flex gap-1.5">
              <button type="button" className={styles.stageButton} aria-label="Girar a la izquierda" onClick={() => setDirection((d) => (((d + 1) % 4) as AvatarDirection))}><RotateCcw size={15} aria-hidden="true" /></button>
              <button type="button" className={styles.stageButton} aria-label="Girar a la derecha" onClick={() => setDirection((d) => (((d + 3) % 4) as AvatarDirection))}><RotateCw size={15} aria-hidden="true" /></button>
            </div>
            <div className="absolute right-3 top-3 z-[2] flex gap-1.5">
              <button type="button" className={styles.stageButton} aria-label="Alejar" disabled={zoom <= 2} onClick={() => setZoom((z) => z - 1)}><ZoomOut size={15} aria-hidden="true" /></button>
              <button type="button" className={styles.stageButton} aria-label="Acercar" disabled={zoom >= 5} onClick={() => setZoom((z) => z + 1)}><ZoomIn size={15} aria-hidden="true" /></button>
            </div>
            <div className="absolute bottom-3 left-3 right-3 z-[2] flex justify-center gap-1.5" role="group" aria-label="Animación">
              {(["idle", "walk", "run"] as AvatarAnimation[]).map((anim) => (
                <button key={anim} type="button" aria-pressed={animation === anim} className={styles.stageButton} onClick={() => setAnimation(anim)}>
                  {ANIMATION_LABELS[anim]}
                </button>
              ))}
            </div>
          </div>

          <label className="mt-5 flex items-center justify-between gap-3 text-[15px]">
            <span>Tipo de cuerpo</span>
            <BodyTypeSelect
              value={config.bodyType}
              options={catalog.bodyTypes.filter((bt) => bodyTypeUsable(bt, usable) || bt === config.bodyType)}
              onChange={changeBodyType}
            />
          </label>

          <div className="mt-5 grid gap-3">
            <button type="button" className={styles.buyButton} style={{ minHeight: 46, fontSize: 15 }} onClick={save}
              disabled={saveState.kind === "saving" || trying.length > 0 || (!dirty && saveState.kind !== "error")}>
              {saveState.kind === "saving" ? "Guardando…" : saveState.kind === "saved" ? "Guardado" : "Guardar avatar"}
            </button>
          </div>
          {savedConfig && dirty && (
            <button type="button" className="mt-3 inline-flex items-center gap-2 text-sm text-[var(--ink-soft)] hover:underline" onClick={restoreSaved}>
              <Undo2 size={15} aria-hidden="true" /> Volver al guardado
            </button>
          )}

          <button
            type="button"
            className={styles.creditIconButton}
            aria-label="Créditos de arte"
            onClick={() => setCreditsOpen(true)}
          >
            <ScrollText size={16} aria-hidden="true" />
          </button>
        </section>

        {/* ---------------------------------------------------- Inventario */}
        <section aria-label="Catálogo de piezas" className="min-w-0">
          <div className={styles.editorTabs}>
            <div role="tablist" aria-label="Categorías" className={`${styles.scroll} flex overflow-x-auto`}>
              {tabs.map((t) => (
                <button key={t.id} role="tab" type="button" aria-selected={!query && tab === t.id} aria-expanded={tab === t.id && menuOpen} className={styles.editorTab}
                  onClick={() => {
                    setQuery("");
                    setSearchOpen(false);
                    if (tab === t.id) { setMenuOpen((o) => !o); return; }
                    setTab(t.id);
                    setGroupId(null);
                    setMenuOpen(t.id !== "recientes");
                  }}>
                  {t.label} {t.id !== "recientes" && <ChevronDown size={16} aria-hidden="true" />}
                </button>
              ))}
            </div>
            {menuOpen && !query && (tab === "avatares" || tabCategory) && (
              <div className={styles.editorMenu}>
                {tab === "avatares"
                  ? (["comprados", "creaciones"] as const).map((sub) => (
                    <button key={sub} type="button" className={styles.editorMenuItem} aria-pressed={avatarSub === sub} onClick={() => { setAvatarSub(sub); setMenuOpen(false); }}>
                      {sub === "comprados" ? "Adquiridos" : "Mis diseños"}
                    </button>
                  ))
                  : [{ id: null as string | null, label: "Todo" }, ...(tabCategory?.groups ?? []).map((g) => ({ id: g.id as string | null, label: g.label }))].map((g) => (
                    <button key={g.id ?? "all"} type="button" className={styles.editorMenuItem} aria-pressed={groupId === g.id} onClick={() => { setGroupId(g.id); setMenuOpen(false); }}>
                      {g.label}
                    </button>
                  ))}
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <p className="mr-auto flex items-center gap-1.5 text-[15px] text-[var(--ink-soft)]">
              {breadcrumb[0]} <ChevronRight size={15} aria-hidden="true" /> <span className="text-[var(--app-text)]">{breadcrumb[1]}</span>
            </p>
            {tab === "avatares" && avatarSub === "creaciones" && !query && (
              <button type="button" className={styles.smallButton} onClick={() => setNaming("")}>
                <Plus size={15} aria-hidden="true" /> Guardar este look
              </button>
            )}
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
                title={query.trim() ? "Reabrir búsqueda" : "Buscar piezas"}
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
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar"
                aria-label="Buscar piezas"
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
          </div>

          {tab === "avatares" && !query ? (
            avatarSub === "creaciones" ? (
              outfits.length === 0 ? (
                <p className="py-14 text-center text-[var(--ink-soft)]">Aún no tienes diseños. Arma un look y toca «Guardar este look».</p>
              ) : (
                <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-x-4 gap-y-6">
                  {outfits.map((outfit) => (
                    <li key={outfit.id}>
                      <div className={styles.edTileWrap}>
                        <button type="button" className={styles.edTile} onClick={() => applyLook(outfit.config)} aria-label={`Ponerme ${outfit.name}`}>
                          <span className={styles.edArt}><AvatarCanvas catalog={catalog} config={outfit.config} animation="idle" direction={2} scale={2} paused label={outfit.name} /></span>
                          <span className={styles.edName}>{outfit.name}</span>
                        </button>
                        <button type="button" className={styles.edCorner} aria-label={`Borrar ${outfit.name}`} onClick={() => void deleteOutfit(outfit.id)}><Trash2 size={14} aria-hidden="true" /></button>
                      </div>
                    </li>
                  ))}
                </ul>
              )
            ) : ownedCharacters.length === 0 ? (
              <p className="py-14 text-center text-[var(--ink-soft)]">Todavía no has comprado personajes. <Link href="/mercado" className="font-semibold underline">Búscalos en el Mercado</Link>.</p>
            ) : (
              <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-x-4 gap-y-6">
                {ownedCharacters.map((c) => (
                  <li key={c.id}>
                    <button type="button" className={styles.edTile} onClick={() => applyLook(c.preview)}>
                      <span className={styles.edArt}><AvatarCanvas catalog={catalog} config={c.preview} animation="idle" direction={2} scale={2} paused label={c.name} /></span>
                      <span className={styles.edName}>{c.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : gridItems.length === 0 ? (
            <p className="py-14 text-center text-[var(--ink-soft)]">
              {tab === "recientes" && !query ? "Aquí aparecen las piezas que te vayas poniendo."
                : query ? "No tienes ninguna pieza con ese nombre." : "Todavía no tienes nada en esta sección. Mira las sugerencias de abajo."}
            </p>
          ) : (
            <ul className={`${styles.scroll} mt-4 grid max-h-[min(70vh,760px)] grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-x-4 gap-y-6 overflow-y-auto pr-1`}>
              {gridItems.map((id) => {
                const item = catalog.items[id];
                const equipped = equippedIds.has(id);
                const missing = missingRequirements(catalog, config, id);
                const owned = ownsAny(id);
                const price = shop?.piecePrices[id];
                const piece = equipped ? config.pieces[item.t] : undefined;
                return (
                  <li key={id}>
                    <button type="button" className={styles.edTile} data-equipped={equipped} data-locked={missing.length > 0} aria-pressed={equipped}
                      title={missing.length ? `Se pone sobre ${missing.map(requirementLabel).join(" y ")}` : item.n}
                      onClick={() => (equipped ? canRemoveSlot(config, item.t) ? removeSlot(item.t) : setSelectedSlot(item.t) : equip(id))}>
                      <span className={styles.edArt}>
                        <ItemThumbnail catalog={catalog} config={config} itemId={id} variant={piece?.variant} colors={piece?.colors} size={96} />
                        {equipped && <span className={styles.edCheck} aria-hidden="true"><Check size={14} strokeWidth={3} /></span>}
                        {!owned && price !== undefined && <span className={styles.edPrice}><Lock size={11} aria-hidden="true" /> {formatCoins(price)}</span>}
                      </span>
                      <span className={styles.edName}>{item.n}</span>
                    </button>
                    {equipped && (item.v || item.ch?.some((c) => !c.g) || item.t === "body" || item.t === "head") && (
                      <button type="button" className="mt-1 text-xs font-semibold text-[var(--cyan)] hover:underline" onClick={() => setSelectedSlot(item.t)}>Colores</button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {tab !== "avatares" && suggestions.length > 0 && (
            <section className={styles.suggest} aria-labelledby="avatar-suggestions">
              <div className="flex items-center justify-between gap-3">
                <h2 id="avatar-suggestions" className="text-xl font-bold">Sugerencias para ti</h2>
                <Link href={seeAllHref} className={styles.smallButton}>Ver todo</Link>
              </div>
              <ul className={`${styles.scroll} mt-4 grid auto-cols-[150px] grid-flow-col gap-4 overflow-x-auto pb-2`}>
                {suggestions.map((id) => (
                  <li key={id}>
                    <Link href={`/mercado?pieza=${encodeURIComponent(id)}`} className={styles.edTile}>
                      <span className={styles.edArt}><ItemThumbnail catalog={catalog} config={config} itemId={id} size={96} /></span>
                      <span className={styles.edName}>{catalog.items[id].n}</span>
                      <span className="inline-flex items-center gap-1.5 text-[15px] font-semibold">
                        <Image src="/images/currency/peakcoin.webp" alt="" width={16} height={16} unoptimized style={{ imageRendering: "pixelated" }} />
                        {formatCoins(shop?.piecePrices[id] ?? 0)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {selectedItem && selectedPiece && selectedSlot && tab !== "avatares" && (
            <div className={styles.editorPanel}>
              <PieceEditor
                key={selectedPiece.id}
                catalog={catalog}
                config={config}
                slot={selectedSlot}
                item={selectedItem}
                piece={selectedPiece}
                skinSet={skinSet}
                eyeSet={eyeSet}
                onChange={(patch) => updatePiece(selectedSlot, patch)}
                onSkin={(skin) => setConfig((c) => ({ ...c, skin }))}
                onEyes={(eyes) => setConfig((c) => ({ ...c, eyes }))}
                onRemove={() => removeSlot(selectedSlot)}
                removable={canRemoveSlot(config, selectedSlot)}
                colorLocked={(key) => !usable.has(selectedPiece.id) && !usable.has(`${selectedPiece.id}~${key}`)}
                owned={usable.has(selectedPiece.id) || usable.has(`${selectedPiece.id}~${equippedColorKey(catalog, selectedPiece) ?? ""}`)}
                price={shop?.piecePrices[selectedPiece.id]}
                coins={coins}
                shopReady={shopReady}
                buying={buying === selectedPiece.id}
                onBuy={() => void buyPiece(selectedPiece.id, (equippedColorKey(catalog, selectedPiece) as string | null))}
                inCharacters={shop?.characters.filter((c) => c.items.includes(selectedPiece.id)).map((c) => c.name) ?? []}
              />
            </div>
          )}
        </section>
      </div>

      {naming !== null && (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-[#0008] p-4" role="dialog" aria-modal="true" aria-labelledby="new-outfit-title" onClick={() => setNaming(null)}>
          <form className={styles.editorDialog} onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); if (naming.trim()) void saveOutfit(naming); }}>
            <div className="flex items-start justify-between gap-4">
              <h2 id="new-outfit-title" className="text-lg font-bold">Guardar este look</h2>
              <button type="button" aria-label="Cerrar" onClick={() => setNaming(null)}><X size={18} aria-hidden="true" /></button>
            </div>
            <p className="mt-1 text-[15px] text-[var(--ink-soft)]">Se guarda tal como se ve ahora tu avatar.</p>
            <input autoFocus maxLength={40} value={naming} onChange={(e) => setNaming(e.target.value)} placeholder="Ponle un nombre" className={`${styles.shopSearch} mt-4`} style={{ paddingLeft: 14 }} />
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" className={styles.smallButton} onClick={() => setNaming(null)}>Cancelar</button>
              <button type="submit" className={styles.smallButton} data-primary="true" disabled={!naming.trim()}>Guardar</button>
            </div>
          </form>
        </div>
      )}

      {creditsOpen && (
        <CreditsDialog
          catalog={catalog}
          credits={credits}
          pieceIds={equippedList.map((e) => e.piece.id).concat(config.pieces.shadow ? ["shadow"] : [])}
          onClose={() => setCreditsOpen(false)}
        />
      )}
    </main>
  );
}

// ---------------------------------------------------------------------------
// Editor de la pieza seleccionada: variantes y colores
// ---------------------------------------------------------------------------
type PieceEditorProps = {
  catalog: LpcCatalog;
  config: AvatarConfig;
  slot: string;
  item: CatalogItem;
  piece: EquippedPiece;
  skinSet: string[];
  eyeSet: string[];
  onChange: (patch: Partial<EquippedPiece>) => void;
  onSkin: (paletteId: string) => void;
  onEyes: (paletteId: string) => void;
  onRemove: () => void;
  removable: boolean;
  /** Color (variante o paleta) que todavía no es del estudiante. */
  colorLocked: (key: string) => boolean;
  owned: boolean;
  price?: number;
  coins: number;
  shopReady: boolean;
  buying: boolean;
  onBuy: () => void;
  inCharacters: string[];
};

function PaletteGrid({ catalog, options, value, onPick, label, isLocked }: { catalog: LpcCatalog; options: string[]; value?: string; onPick: (id: string) => void; label: string; isLocked?: (paletteId: string) => boolean }) {
  return (
    <div role="group" aria-label={label} className={`${styles.scroll} flex max-h-[148px] flex-wrap gap-[10px] overflow-y-auto p-1`}>
      {options.map((id) => {
        const palette = catalog.palettes[id];
        if (!palette) return null;
        const c = palette.c;
        // Sombra, tono medio y luz: así se ve el color real del sprite.
        const bands = c.length >= 6 ? [c[4], c[3], c[1]] : [c[c.length - 1], c[Math.floor(c.length / 2)], c[0]];
        return (
          <button
            key={id}
            type="button"
            className={styles.swatch}
            aria-pressed={value === id}
            aria-label={isLocked?.(id) ? `${palette.n} (no comprado)` : palette.n}
            title={isLocked?.(id) ? `${palette.n}: cómpralo en el Mercado` : palette.n}
            data-locked={isLocked?.(id) || undefined}
            onClick={() => onPick(id)}
          >
            {bands.map((color, i) => <span key={i} style={{ background: color }} />)}
            {isLocked?.(id) && <Lock className={styles.swatchLock} size={11} aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

function PieceEditor({ catalog, config, slot, item, piece, skinSet, eyeSet, onChange, onSkin, onEyes, onRemove, removable, colorLocked, owned, price, coins, shopReady, buying, onBuy, inCharacters }: PieceEditorProps) {
  // El editor se monta con key={pieza}: al cambiar de pieza se reinicia la confirmación.
  const [confirming, setConfirming] = useState(false);

  const ownChannels = (item.ch ?? []).filter((ch) => !ch.g);
  const usesSkin = (item.ch ?? []).some((ch) => ch.g === "skin");
  const usesEyes = (item.ch ?? []).some((ch) => ch.g === "eyes");
  const currentKey = equippedColorKey(catalog, piece) as string | null;
  const lockedNow = !owned && currentKey !== null;
  const groupLabel = catalog.categories.flatMap((c) => c.groups).find((g) => g.id === item.g)?.label;

  return (
    <div className={`${styles.frame} mt-8 p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className={styles.slotArt}>
            <ItemThumbnail catalog={catalog} config={config} itemId={piece.id} variant={piece.variant} colors={piece.colors} />
          </span>
          <div>
            <p className="text-sm text-[var(--sage)]">{groupLabel}</p>
            <h2 className={`${styles.display} text-lg`}>{item.n}</h2>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
        {!owned && price !== undefined && (
          <button
            type="button"
            className={`${styles.button} ${styles.primary}`}
            disabled={!shopReady || buying || coins < price}
            onClick={() => (confirming ? onBuy() : setConfirming(true))}
          >
            <Image src="/images/currency/peakcoin.webp" alt="" width={16} height={16} unoptimized />
            {buying ? "Comprando…" : confirming ? `Confirmar: ${formatCoins(price)}` : `Comprar por ${formatCoins(price)}`}
          </button>
        )}
        {removable && (
          <button type="button" className={`${styles.button} ${styles.danger}`} onClick={onRemove}>
            <X size={16} aria-hidden="true" /> Quitar pieza
          </button>
        )}
        </div>
      </div>

      {!owned && (
        <p className="mt-4 text-sm text-[var(--sage)]">
          {!shopReady
            ? "El Mercado se activará pronto. Mientras tanto puedes probarte esta pieza."
            : price !== undefined && coins < price
              ? `Te faltan ${formatCoins(price - coins)} PeakCoins. Los ganas completando simulacros.`
              : "Te la estás probando. Cómprala para poder guardarla en tu avatar."}
          {inCharacters.length > 0 && ` También viene con ${inCharacters.join(", ")}.`}
        </p>
      )}

      {item.v && item.v.length > 1 && (
        <div className="mt-6">
          <h3 className={`${styles.display} mb-3 text-xs text-[var(--sage)]`}>Estilo</h3>
          <div className={`${styles.scroll} flex max-h-[220px] flex-wrap gap-3 overflow-y-auto p-1`}>
            {item.v.map((variant, index) => (
              <button
                key={`${variant.id}-${index}`}
                type="button"
                className={`${styles.slot} w-[92px]`}
                data-equipped={piece.variant === variant.id}
                aria-pressed={piece.variant === variant.id}
                onClick={() => onChange({ variant: variant.id })}
              >
                <span className={`${styles.slotArt} relative`}>
                  <ItemThumbnail catalog={catalog} config={config} itemId={piece.id} variant={variant.id} size={56} />
                  {colorLocked(colorKeyOf(variant.id)) && <Lock className={styles.swatchLock} size={12} aria-label="No comprado" />}
                </span>
                <span className={styles.slotName}>{variant.n}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {lockedNow && (
        <p className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          <span>Este color todavía no es tuyo. Puedes probarlo, pero para guardarlo tienes que comprarlo.</span>
          <Link href={`/mercado?pieza=${encodeURIComponent(piece.id)}${currentKey ? `&color=${encodeURIComponent(currentKey)}` : ""}`} className={styles.smallButton}>Ver en el Mercado</Link>
        </p>
      )}

      {ownChannels.map((channel, channelIndex) => (
        <div key={channel.k} className="mt-6">
          <h3 className={`${styles.display} mb-3 text-xs text-[var(--sage)]`}>{channel.l}</h3>
          <PaletteGrid
            catalog={catalog}
            label={channel.l}
            options={catalog.paletteSets[channel.o] ?? []}
            value={piece.colors?.[channel.k]}
            onPick={(id) => onChange({ colors: { ...(piece.colors ?? {}), [channel.k]: id } })}
            isLocked={channelIndex === 0 && !(item.v && item.v.length > 1) ? (paletteId) => colorLocked(colorKeyOf(paletteId)) : undefined}
          />
        </div>
      ))}

      {(usesSkin || slot === "body") && (
        <div className="mt-6">
          <h3 className={`${styles.display} mb-3 text-xs text-[var(--sage)]`}>Tono de piel</h3>
          <PaletteGrid catalog={catalog} label="Tono de piel" options={skinSet} value={config.skin} onPick={onSkin} />
          {slot !== "body" && <p className="mt-2 text-sm text-[var(--sage)]">Esta pieza comparte el tono de piel de todo el personaje.</p>}
        </div>
      )}

      {(usesEyes || slot === "body") && (
        <div className="mt-6">
          <h3 className={`${styles.display} mb-3 text-xs text-[var(--sage)]`}>Color de ojos</h3>
          <PaletteGrid catalog={catalog} label="Color de ojos" options={eyeSet} value={config.eyes} onPick={onEyes} />
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Créditos de las piezas equipadas (obligatorio por las licencias CC-BY / OGA-BY / GPL)
// ---------------------------------------------------------------------------
function CreditsDialog({ catalog, credits, pieceIds, onClose }: { catalog: LpcCatalog; credits: LpcCredits | null; pieceIds: string[]; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-[#050b09cc] p-4" role="dialog" aria-modal="true" aria-labelledby="avatar-credits-title" onClick={onClose}>
      <div className={`${styles.frame} ${styles.scroll} max-h-[82vh] w-full max-w-2xl overflow-y-auto p-6`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <h2 id="avatar-credits-title" className={`${styles.display} text-lg`}>Créditos de arte</h2>
          <button type="button" className={styles.button} aria-label="Cerrar créditos" onClick={onClose} autoFocus>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <p className="mt-2 text-sm text-[var(--sage)]">
          Las piezas vienen del proyecto Universal LPC Spritesheet Character Generator. Cada una conserva la autoría y la licencia de sus artistas.
        </p>
        {!credits ? (
          <p className="mt-6 text-sm text-[var(--sage)]">Cargando créditos…</p>
        ) : (
          <ul className="mt-6 space-y-5">
            {[...new Set(pieceIds)].map((id) => (
              <li key={id}>
                <p className={`${styles.display} text-sm`}>{catalog.items[id]?.n ?? id}</p>
                {(credits[id] ?? []).map((entry, index) => (
                  <div key={index} className="mt-1 text-sm leading-relaxed text-[var(--sage)]">
                    <p><span className="text-[var(--parchment)]">Autoría:</span> {entry.a.join(", ")}</p>
                    <p><span className="text-[var(--parchment)]">Licencias:</span> {entry.l.join(", ")}</p>
                    {entry.u[0] && (
                      <p className="break-all">
                        <a className="underline underline-offset-4 hover:text-[var(--parchment)]" href={entry.u[0]} target="_blank" rel="noopener noreferrer">{entry.u[0]}</a>
                      </p>
                    )}
                  </div>
                ))}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-6 text-sm text-[var(--sage)]">
          Lista completa de artistas y licencias:{" "}
          <a className="underline underline-offset-4 hover:text-[var(--parchment)]" href="/avatar-assets/lpc/CREDITS.csv" target="_blank" rel="noopener noreferrer">CREDITS.csv</a>
        </p>
      </div>
    </div>
  );
}
