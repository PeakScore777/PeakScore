"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Lock, RotateCcw, RotateCw, Search, ShoppingBag, Shuffle, Undo2, X, ZoomIn, ZoomOut, ScrollText } from "lucide-react";
import AvatarCanvas from "@/components/avatar/AvatarCanvas";
import ItemThumbnail from "@/components/avatar/ItemThumbnail";
import styles from "@/components/avatar/avatar-studio.module.css";
import {
  ANIMATION_LABELS,
  BODY_TYPE_LABELS,
  DEFAULT_AVATAR,
  REQUIRED_SLOTS,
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
import { formatCoins, loadShop, lockedPieces, pieceOfferId, usableItems, type AvatarShop } from "@/lib/avatar/avatar-shop";

const DRAFT_KEY = "peakscore.avatar.draft.v1";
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

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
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
  const [categoryId, setCategoryId] = useState("cuerpo");
  const [groupId, setGroupId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selectedSlot, setSelectedSlot] = useState<string | null>("body");
  const [saveState, setSaveState] = useState<SaveState>({ kind: "idle" });
  const [notice, setNotice] = useState("");
  const [creditsOpen, setCreditsOpen] = useState(false);
  // El borrador local solo se escribe después de leer el que ya existía.
  const [hydrated, setHydrated] = useState(false);
  const [credits, setCredits] = useState<LpcCredits | null>(null);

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
        try {
          const res = await fetch("/api/profile/avatar", { cache: "no-store" });
          if (res.ok) {
            const body = (await res.json()) as { config: unknown; storage?: string; ownedItems?: string[]; coins?: number; shopReady?: boolean };
            if (body.storage === "unavailable") setStorageReady(false);
            setOwnedItems(body.ownedItems ?? []);
            setCoins(Number(body.coins ?? 0));
            setShopReady(Boolean(body.shopReady));
            remote = body.config ? sanitizeAvatarConfig(loaded, body.config) : null;
          } else if (res.status === 503) {
            setStorageReady(false);
          }
        } catch {
          setStorageReady(false);
        }
        const draft = sanitizeAvatarConfig(loaded, readDraft());
        initial = draft ?? remote ?? sanitizeAvatarConfig(loaded, DEFAULT_AVATAR);
        if (cancelled || !initial) return;
        setConfig(initial);
        setHydrated(true);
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
  const buyPiece = async (itemId: string) => {
    setBuying(itemId);
    try {
      const res = await fetch("/api/shop/avatar/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offerId: pieceOfferId(itemId) }),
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
  }, [catalog, config]);

  const removeSlot = useCallback((slot: string) => {
    if ((REQUIRED_SLOTS as readonly string[]).includes(slot)) return;
    setConfig((current) => {
      const pieces = { ...current.pieces };
      delete pieces[slot];
      return { ...current, pieces };
    });
    setSelectedSlot(null);
  }, []);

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

  const randomize = () => {
    if (!catalog) return;
    const byGroup = (groupKey: string) =>
      Object.entries(catalog.items)
        .filter(([id, item]) => item.g === groupKey && item.b.includes(config.bodyType) && !item.rq && usable.has(id))
        .map(([id]) => id);
    const randomPiece = (id: string): EquippedPiece => {
      const item = catalog.items[id];
      const piece: EquippedPiece = { id };
      if (item.v) piece.variant = pick(item.v).id;
      const colors: Record<string, string> = {};
      for (const channel of item.ch ?? []) if (!channel.g) colors[channel.k] = pick(catalog.paletteSets[channel.o]);
      if (Object.keys(colors).length) piece.colors = colors;
      return piece;
    };
    const pieces: Record<string, EquippedPiece> = {
      shadow: { id: "shadow" },
      body: { id: "body" },
      head: config.pieces.head ?? DEFAULT_AVATAR.pieces.head,
      expression: { id: "face_neutral" },
    };
    for (const slot of ["hair", "clothes", "legs", "belt"]) {
      if (config.pieces[slot] && usable.has(config.pieces[slot].id)) pieces[slot] = config.pieces[slot];
    }
    const add = (groupKey: string, chance = 1) => {
      const options = byGroup(groupKey);
      if (!options.length || Math.random() > chance) return;
      const piece = randomPiece(pick(options));
      pieces[catalog.items[piece.id].t] = piece;
    };
    add(pick(["corto", "largo", "recogido", "afro"]));
    add(pick(["camisas", "camisas", "abrigos", "vestidos"]));
    add(pick(["pantalones", "pantalones", "faldas"]));
    add("calzado");
    add("cintura", 0.4);
    add(pick(["sombreros", "cascos", "tocados"]), 0.45);
    add("alas", 0.3);
    add("capas", 0.25);
    add(pick(["escudos", "espadas", "magia"]), 0.35);
    const skinOptions = catalog.paletteSets[catalog.items.body.ch?.[0]?.o ?? 0] ?? [config.skin];
    // Tonos de piel naturales (los primeros de la paleta); los de fantasía se eligen a mano.
    const next = sanitizeAvatarConfig(catalog, { ...config, skin: pick(skinOptions.slice(0, 7)), pieces });
    if (next) setConfig(next);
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

  return (
    <main className={`${styles.studio} px-4 pb-10 pt-6 sm:px-6 lg:px-8`}>
      <header className="mx-auto flex max-w-[1320px] flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={`${styles.display} text-2xl sm:text-3xl`}>Avatar</h1>
          <p className="mt-1 max-w-[60ch] text-[15px] text-[var(--sage)]">
            Arma tu personaje pieza por pieza. Todo lo que equipes se mueve con él.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/mercado" className={styles.button}>
            <ShoppingBag size={16} aria-hidden="true" /> Mercado
          </Link>
          <span className={`${styles.coins}`} aria-label={`${formatCoins(coins)} PeakCoins`}>
            <Image src="/images/currency/peakcoin.webp" alt="" width={20} height={20} unoptimized />
            {formatCoins(coins)}
          </span>
          <button type="button" className={styles.button} onClick={randomize}>
            <Shuffle size={16} aria-hidden="true" /> Combinación al azar
          </button>
          {savedConfig && dirty && (
            <button type="button" className={styles.button} onClick={restoreSaved}>
              <Undo2 size={16} aria-hidden="true" /> Volver al guardado
            </button>
          )}
          <button
            type="button"
            className={`${styles.button} ${styles.primary}`}
            onClick={save}
            disabled={saveState.kind === "saving" || trying.length > 0 || (!dirty && saveState.kind !== "error")}
          >
            {saveState.kind === "saving" ? "Guardando…" : saveState.kind === "saved" ? "Avatar guardado" : "Guardar avatar"}
          </button>
        </div>
      </header>

      <div aria-live="polite" className="mx-auto mt-3 min-h-6 max-w-[1320px] text-sm">
        {saveState.kind === "error" && <p className="text-[#ffb4a9]">{saveState.message}</p>}
        {!storageReady && saveState.kind !== "error" && (
          <p className="text-[var(--sage)]">El guardado en tu cuenta aún no está activo. Tus cambios se conservan en este navegador.</p>
        )}
        {notice && <p className="text-[var(--lantern)]">{notice}</p>}
        {trying.length > 0 && (
          <p className="text-[var(--parchment)]">
            Te estás probando {trying.length === 1 ? "una pieza que aún no tienes" : `${trying.length} piezas que aún no tienes`}. Cómprala{trying.length === 1 ? "" : "s"} para poder guardar.
          </p>
        )}
      </div>

      <div className="mx-auto mt-2 grid max-w-[1320px] gap-8 lg:grid-cols-[minmax(340px,430px)_1fr]">
        {/* ------------------------------------------------------------ Tarima */}
        <section aria-label="Vista previa" className="min-w-0 lg:sticky lg:top-[84px] lg:self-start">
          <div className={`${styles.stage} flex h-[340px] items-end justify-center sm:h-[420px]`}>
            <span className={styles.stars} aria-hidden="true" />
            <span className={styles.floor} aria-hidden="true" />
            <span className={styles.lanternGlow} aria-hidden="true" />
            <div className="relative z-[1] mb-[6%] max-w-full">
              <AvatarCanvas
                catalog={catalog}
                config={config}
                animation={animation}
                direction={direction}
                scale={zoom}
                label={`Tu avatar, ${ANIMATION_LABELS[animation].toLowerCase()}, ${DIRECTION_LABELS[direction].toLowerCase()}`}
              />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex gap-3" role="group" aria-label="Animación">
              {(["idle", "walk", "run"] as AvatarAnimation[]).map((anim) => (
                <button
                  key={anim}
                  type="button"
                  aria-pressed={animation === anim}
                  className={`${styles.button} ${animation === anim ? styles.toggleOn : ""}`}
                  onClick={() => setAnimation(anim)}
                >
                  {ANIMATION_LABELS[anim]}
                </button>
              ))}
            </div>
            <div className="flex gap-3">
              <button type="button" className={styles.button} aria-label="Girar a la izquierda" onClick={() => setDirection((d) => (((d + 1) % 4) as AvatarDirection))}>
                <RotateCcw size={16} aria-hidden="true" />
              </button>
              <button type="button" className={styles.button} aria-label="Girar a la derecha" onClick={() => setDirection((d) => (((d + 3) % 4) as AvatarDirection))}>
                <RotateCw size={16} aria-hidden="true" />
              </button>
              <button type="button" className={styles.button} aria-label="Alejar" disabled={zoom <= 2} onClick={() => setZoom((z) => z - 1)}>
                <ZoomOut size={16} aria-hidden="true" />
              </button>
              <button type="button" className={styles.button} aria-label="Acercar" disabled={zoom >= 5} onClick={() => setZoom((z) => z + 1)}>
                <ZoomIn size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          <fieldset className="mt-6">
            <legend className={`${styles.display} mb-3 text-xs text-[var(--sage)]`}>Complexión</legend>
            <div className="grid grid-cols-3 gap-3">
              {catalog.bodyTypes.map((bt) => (
                <button
                  key={bt}
                  type="button"
                  aria-pressed={config.bodyType === bt}
                  className={`${styles.button} ${config.bodyType === bt ? styles.toggleOn : ""} px-2 text-[11px]`}
                  onClick={() => changeBodyType(bt)}
                >
                  {BODY_TYPE_LABELS[bt]}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="mt-7">
            <h2 className={`${styles.display} mb-3 text-xs text-[var(--sage)]`}>Puesto ahora</h2>
            <ul className="flex flex-wrap gap-2">
              {equippedList.map(({ slot, item }) => (
                <li key={slot}>
                  <button
                    type="button"
                    className={styles.chip}
                    aria-pressed={selectedSlot === slot}
                    onClick={() => {
                      setSelectedSlot(slot);
                      setCategoryId(item.c);
                      setGroupId(item.g);
                      setQuery("");
                    }}
                  >
                    {item.n}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <button type="button" className="mt-6 inline-flex items-center gap-2 text-sm text-[var(--sage)] underline-offset-4 hover:text-[var(--parchment)] hover:underline" onClick={() => setCreditsOpen(true)}>
            <ScrollText size={15} aria-hidden="true" /> Créditos de arte de tu personaje
          </button>
        </section>

        {/* ---------------------------------------------------------- Catálogo */}
        <section aria-label="Catálogo de piezas" className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div role="tablist" aria-label="Categorías" className={`${styles.scroll} -mx-1 flex gap-1 overflow-x-auto px-1 pt-1`}>
              {catalog.categories.map((cat) => (
                <button
                  key={cat.id}
                  role="tab"
                  type="button"
                  aria-selected={!query && cat.id === category.id}
                  className={styles.tab}
                  onClick={() => {
                    setCategoryId(cat.id);
                    setGroupId(null);
                    setQuery("");
                  }}
                >
                  {cat.label}
                </button>
              ))}
            </div>
            <label className="relative flex min-w-[220px] flex-1 items-center sm:max-w-[280px]">
              <span className="sr-only">Buscar piezas</span>
              <Search size={16} className="pointer-events-none absolute left-3 text-[var(--sage)]" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar: alas, capa, katana…"
                className="h-10 w-full bg-[var(--pine-deep)] pl-9 pr-3 text-[15px] text-[var(--parchment)] shadow-[inset_0_0_0_2px_#2a4d41] placeholder:text-[#7f8f78] focus:shadow-[inset_0_0_0_2px_#f6c453] focus:outline-none"
              />
            </label>
          </div>

          <div className={`${styles.frame} mt-[3px] p-4 sm:p-5`}>
            {!query && (
              <div className={`${styles.scroll} -mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1`} role="group" aria-label={`Secciones de ${category.label}`}>
                {category.groups.map((group) => (
                  <button
                    key={group.id}
                    type="button"
                    className={styles.chip}
                    aria-pressed={group.id === activeGroup?.id}
                    onClick={() => setGroupId(group.id)}
                  >
                    {group.label}
                  </button>
                ))}
              </div>
            )}

            {query && (
              <p className="mb-4 text-sm text-[var(--sage)]">
                {visibleItems.length} {visibleItems.length === 1 ? "pieza" : "piezas"} para «{query.trim()}»
              </p>
            )}

            {visibleItems.length === 0 ? (
              <p className="py-10 text-center text-[var(--sage)]">
                {query
                  ? `Ninguna pieza se llama así para la complexión ${BODY_TYPE_LABELS[config.bodyType].toLowerCase()}. Prueba otra palabra.`
                  : "Esta sección no tiene piezas para la complexión elegida. Cambia de complexión para verlas."}
              </p>
            ) : (
              <ul className={`${styles.scroll} grid max-h-[min(62vh,640px)] grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-3 overflow-y-auto pr-1`}>
                {visibleItems.map((id) => {
                  const item = catalog.items[id];
                  const equipped = equippedIds.has(id);
                  const locked = missingRequirements(catalog, config, id).length > 0;
                  const owned = usable.has(id) || [...usable].some((key) => key.startsWith(`${id}~`));
                  const price = shop?.piecePrices[id];
                  const piece = equipped ? config.pieces[item.t] : undefined;
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        className={`${styles.slot} w-full`}
                        data-equipped={equipped}
                        data-locked={locked}
                        data-owned={owned}
                        aria-pressed={equipped}
                        title={locked ? `Se pone sobre ${missingRequirements(catalog, config, id).map(requirementLabel).join(" y ")}` : owned ? item.n : `${item.n}: ${formatCoins(price ?? 0)} PeakCoins (puedes probártela)`}
                        onClick={() => (equipped ? setSelectedSlot(item.t) : equip(id))}
                      >
                        <span className={styles.slotArt}>
                          <ItemThumbnail catalog={catalog} config={config} itemId={id} variant={piece?.variant} colors={piece?.colors} />
                        </span>
                        <span className={styles.slotName}>{item.n}</span>
                        {item.nd && <span className={styles.addon}>Complemento</span>}
                        {!owned && price !== undefined && (
                          <span className={styles.price}>
                            <Lock size={11} aria-hidden="true" />
                            {formatCoins(price)}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* --------------------------------------------------- Pieza elegida */}
          {selectedItem && selectedPiece && selectedSlot && (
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
              owned={usable.has(selectedPiece.id)}
              price={shop?.piecePrices[selectedPiece.id]}
              coins={coins}
              shopReady={shopReady}
              buying={buying === selectedPiece.id}
              onBuy={() => void buyPiece(selectedPiece.id)}
              inCharacters={shop?.characters.filter((c) => c.items.includes(selectedPiece.id)).map((c) => c.name) ?? []}
            />
          )}
        </section>
      </div>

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
  owned: boolean;
  price?: number;
  coins: number;
  shopReady: boolean;
  buying: boolean;
  onBuy: () => void;
  inCharacters: string[];
};

function PaletteGrid({ catalog, options, value, onPick, label }: { catalog: LpcCatalog; options: string[]; value?: string; onPick: (id: string) => void; label: string }) {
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
            aria-label={palette.n}
            title={palette.n}
            onClick={() => onPick(id)}
          >
            {bands.map((color, i) => <span key={i} style={{ background: color }} />)}
          </button>
        );
      })}
    </div>
  );
}

function PieceEditor({ catalog, config, slot, item, piece, skinSet, eyeSet, onChange, onSkin, onEyes, onRemove, owned, price, coins, shopReady, buying, onBuy, inCharacters }: PieceEditorProps) {
  // El editor se monta con key={pieza}: al cambiar de pieza se reinicia la confirmación.
  const [confirming, setConfirming] = useState(false);
  const required = (REQUIRED_SLOTS as readonly string[]).includes(slot);
  const ownChannels = (item.ch ?? []).filter((ch) => !ch.g);
  const usesSkin = (item.ch ?? []).some((ch) => ch.g === "skin");
  const usesEyes = (item.ch ?? []).some((ch) => ch.g === "eyes");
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
        {!required && (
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
                <span className={styles.slotArt}>
                  <ItemThumbnail catalog={catalog} config={config} itemId={piece.id} variant={variant.id} size={56} />
                </span>
                <span className={styles.slotName}>{variant.n}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {ownChannels.map((channel) => (
        <div key={channel.k} className="mt-6">
          <h3 className={`${styles.display} mb-3 text-xs text-[var(--sage)]`}>{channel.l}</h3>
          <PaletteGrid
            catalog={catalog}
            label={channel.l}
            options={catalog.paletteSets[channel.o] ?? []}
            value={piece.colors?.[channel.k]}
            onPick={(id) => onChange({ colors: { ...(piece.colors ?? {}), [channel.k]: id } })}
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
