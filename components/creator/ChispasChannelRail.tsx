"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, MoreHorizontal, Play } from "lucide-react";
import { supabase } from "@/lib/supabase/browser";

function shuffleItems<T>(values: T[]): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

type ChispaCard = {
  id: string;
  title: string;
  subject: string;
  thumbnailUrl: string | null;
};

function ChispaThumbnailCard({
  item,
  returnTo,
  mobile = false,
  gridMode = false,
}: {
  item: ChispaCard;
  returnTo: string;
  mobile?: boolean;
  gridMode?: boolean;
}) {
  return (
    <Link
      href={"/chispas?video=" + encodeURIComponent(item.id) + "&returnTo=" + encodeURIComponent(returnTo)}
      className={gridMode
        ? "group flex min-w-0 flex-col overflow-hidden bg-transparent outline-none"
        : "group relative block shrink-0 snap-start overflow-hidden bg-[#151515] outline-none " + (mobile
          ? "aspect-[2/3] w-full rounded-none border-0"
          : "aspect-[9/16] w-[calc((100%_-_12px)_/_2)] rounded-xl border border-white/10 sm:w-[calc((100%_-_24px)_/_3)] lg:w-[calc((100%_-_36px)_/_4)] xl:w-[calc((100%_-_48px)_/_5)]")}
      aria-label={gridMode ? "Ver Chispa: " + item.title : undefined}
    >
      <span className={"relative block w-full overflow-hidden bg-[#151515] " + (gridMode ? "aspect-[9/16] rounded-md sm:rounded-lg" : "h-full")}>
        {item.thumbnailUrl ? (
          <Image
            src={item.thumbnailUrl}
            alt={item.title}
            fill
            unoptimized
            sizes={gridMode
              ? "(max-width: 640px) 33vw, (max-width: 1280px) 25vw, 20vw"
              : mobile ? "(max-width: 640px) 50vw, 20vw" : "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw"}
            className="object-cover"
          />
        ) : (
          <>
            <span className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,#303030_0%,#171717_54%,#090909_100%)]" />
            <span className="absolute inset-0 animate-pulse bg-[linear-gradient(115deg,transparent_18%,rgba(255,255,255,.045)_48%,transparent_76%)]" />
            <span className="absolute inset-0 flex items-center justify-center text-white/35" aria-hidden="true">
              <Play className="size-7 fill-white/20" />
            </span>
          </>
        )}
        <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/5 to-transparent" />
        <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          <span className="flex size-10 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur">
            <Play className="ml-0.5 size-4 fill-white" />
          </span>
        </span>
        {!gridMode && <span className="absolute inset-x-3 bottom-3 line-clamp-3 text-xs font-bold leading-4 text-white">{item.title}</span>}
      </span>
      {gridMode && <span className="mt-2 line-clamp-2 px-0.5 text-[11px] font-semibold leading-4 text-white sm:text-xs">{item.title}</span>}
    </Link>
  );
}

export default function ChispasChannelRail({
  creatorId,
  mode = "channel",
  mobileInline = false,
  desktopOnly = false,
  gridMode = false,
}: {
  creatorId: string | null;
  mode?: "channel" | "explorer";
  mobileInline?: boolean;
  desktopOnly?: boolean;
  gridMode?: boolean;
}) {
  const [items, setItems] = useState<ChispaCard[]>([]);
  const [loadedCreatorId, setLoadedCreatorId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const scopeKey = mode === "explorer" ? "explorer" : creatorId;
  const loading = Boolean(scopeKey && loadedCreatorId !== scopeKey);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);

  const updateArrows = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    setCanGoBack(viewport.scrollLeft > 3);
    setCanGoForward(viewport.scrollLeft + viewport.clientWidth < viewport.scrollWidth - 3);
  }, []);

  useEffect(() => {
    if (!scopeKey) return;
    let cancelled = false;
    void (async () => {
      try {
        setLoadError("");
        const fetchedRows: Array<{ id: string; title: string; subject: string | null; owner_id: string }> = [];
        if (gridMode && mode === "channel" && creatorId) {
          const pageSize = 100;
          for (let offset = 0; ; offset += pageSize) {
            const { data, error } = await supabase
              .from("creator_contents")
              .select("id,title,subject,owner_id")
              .eq("owner_id", creatorId)
              .eq("is_short", true)
              .eq("content_type", "course")
              .eq("publication_status", "published")
              .eq("access_type", "free")
              .eq("visibility", "public")
              .order("published_at", { ascending: false })
              .range(offset, offset + pageSize - 1);
            if (error) throw error;
            const pageRows = data ?? [];
            fetchedRows.push(...pageRows);
            if (pageRows.length < pageSize) break;
          }
        } else {
          let contentQuery = supabase
            .from("creator_contents")
            .select("id,title,subject,owner_id")
            .eq("is_short", true)
            .eq("content_type", "course")
            .eq("publication_status", "published")
            .eq("access_type", "free")
            .eq("visibility", "public")
            .order("published_at", { ascending: false })
            .limit(mode === "explorer" ? (mobileInline ? 100 : 5) : 12);
          if (mode === "channel" && creatorId) contentQuery = contentQuery.eq("owner_id", creatorId);
          const { data, error } = await contentQuery;
          if (error) throw error;
          fetchedRows.push(...(data ?? []));
        }
        const rows = mode === "explorer" && mobileInline ? shuffleItems(fetchedRows).slice(0, 4) : fetchedRows;
        if (cancelled) return;

        // Paint every published Chispa immediately. Thumbnails are an optional
        // enhancement and must never decide whether the section itself appears.
        setItems(rows.map((row) => ({
          id: row.id,
          title: row.title,
          subject: row.subject ?? "",
          thumbnailUrl: null,
        })));
        setLoadedCreatorId(scopeKey);
        if (!rows.length) return;

        try {
          const ids = rows.map((row) => row.id);
          const assets: Array<{ content_id: string; object_path: string; owner_id: string }> = [];
          for (let offset = 0; offset < ids.length; offset += 100) {
            let assetsQuery = supabase
              .from("creator_content_assets")
              .select("content_id,object_path,owner_id")
              .eq("asset_type", "thumbnail")
              .eq("upload_status", "uploaded")
              .in("content_id", ids.slice(offset, offset + 100))
              .order("created_at", { ascending: false });
            if (mode === "channel" && creatorId) assetsQuery = assetsQuery.eq("owner_id", creatorId);
            const { data: assetBatch, error: assetError } = await assetsQuery;
            if (assetError) throw assetError;
            assets.push(...(assetBatch ?? []));
          }

          const pathById = new Map<string, string>();
          for (const asset of assets) {
            if (!pathById.has(asset.content_id)) pathById.set(asset.content_id, asset.object_path);
          }
          const paths = Array.from(new Set(pathById.values()));
          const urlByPath = new Map<string, string>();
          for (let offset = 0; offset < paths.length; offset += 100) {
            const pathBatch = paths.slice(offset, offset + 100);
            const { data: signedAssets, error: signedError } = await supabase.storage
              .from("creator-content")
              .createSignedUrls(pathBatch, 60 * 60);
            if (signedError) throw signedError;
            (signedAssets ?? []).forEach((asset, index) => {
              const objectPath = asset.path || pathBatch[index];
              if (objectPath && asset.signedUrl) urlByPath.set(objectPath, asset.signedUrl);
            });
          }
          if (cancelled) return;
          setItems(rows.map((row) => ({
            id: row.id,
            title: row.title,
            subject: row.subject ?? "",
            thumbnailUrl: pathById.has(row.id) ? urlByPath.get(pathById.get(row.id)!) ?? null : null,
          })));
        } catch (thumbnailError) {
          // A published Chispa remains visible with its branded fallback card.
          console.warn("[ChispasChannelRail] Thumbnail enhancement failed; keeping Chispa cards visible.", thumbnailError);
        }
      } catch (error) {
        if (!cancelled) {
          console.warn("[ChispasChannelRail] Could not load published Chispas.", error);
          setLoadError("No se pudieron cargar las Chispas. Inténtalo de nuevo.");
          setItems([]);
          setLoadedCreatorId(scopeKey);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [creatorId, mode, scopeKey, gridMode, mobileInline]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const frame = window.requestAnimationFrame(updateArrows);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateArrows) : null;
    observer?.observe(viewport);
    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [items, loading, updateArrows]);

  const move = (direction: -1 | 1) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    viewport.scrollBy({ left: direction * viewport.clientWidth, behavior: "smooth" });
  };

  if (!scopeKey) return null;
  const returnTo = mode === "explorer" ? "/aprender/mira-y-aprende" : "/canal/" + creatorId;

  if (mobileInline) {
    if (loading || loadError || items.length === 0) return null;
    return (
      <div className="grid grid-cols-2 gap-[3px] sm:hidden" aria-label="Chispas">
        {items.slice(0, 4).map((item) => (
          <ChispaThumbnailCard
            key={item.id}
            item={item}
            returnTo={returnTo}
            mobile
          />
        ))}
      </div>
    );
  }

  if (gridMode) {
    if (loading) {
      return (
        <section aria-label="Chispas" aria-busy="true" className="grid grid-cols-3 gap-1 sm:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 15 }, (_, index) => (
            <div key={"chispa-grid-loading-" + index} className="aspect-[9/16] animate-pulse rounded-md bg-[#181818]" />
          ))}
        </section>
      );
    }
    if (loadError) return <p role="alert" className="py-4 text-sm text-[#e7b6b1]">{loadError}</p>;
    if (items.length === 0) {
      return (
        <div className="flex min-h-[260px] flex-col items-center justify-center px-5 text-center">
          <h2 className="text-base font-bold text-[#e5e9e5]">Todavía no hay Chispas publicadas</h2>
        </div>
      );
    }
    return (
      <section aria-label="Chispas publicadas" className="grid grid-cols-3 gap-x-1 gap-y-5 sm:grid-cols-4 sm:gap-3 xl:grid-cols-5">
        {items.map((item) => (
          <ChispaThumbnailCard key={item.id} item={item} returnTo={returnTo} gridMode />
        ))}
      </section>
    );
  }

  if (loading) {
    if (mode !== "explorer") return null;
    return (
      <section aria-label="Chispas" aria-busy="true" className={(desktopOnly ? "hidden sm:block " : "") + "overflow-hidden rounded-[18px] bg-[#202020] sm:space-y-3 sm:overflow-visible sm:rounded-none sm:bg-transparent"}>
        <div className="flex items-center justify-between gap-3 px-4 py-6 sm:px-0 sm:py-0">
          <h2 className="text-[28px] leading-9 font-extrabold text-white sm:text-base sm:leading-normal sm:text-[#263329]">Chispas</h2>
          <MoreHorizontal className="size-6 text-white/70 sm:hidden" aria-hidden="true"/>
        </div>
        <div className="grid grid-cols-2 gap-[3px] sm:hidden" aria-hidden="true">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={"chispa-loading-grid-" + index}
              className="relative aspect-[2/3] overflow-hidden bg-[#151515]"
              style={{ animationDelay: (index * 65) + "ms" }}
            >
              <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#303030] via-[#1a1a1a] to-[#303030]" />
              <div className="absolute inset-x-0 bottom-0 h-20 animate-pulse bg-gradient-to-t from-black/80 to-transparent" />
            </div>
          ))}
        </div>
        <div className="hidden gap-3 overflow-hidden pb-1 sm:flex" aria-hidden="true">
          {Array.from({ length: 5 }, (_, index) => (
            <div
              key={"chispa-loading-" + index}
              className="relative aspect-[9/16] w-[calc((100%_-_12px)_/_2)] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#151515] sm:w-[calc((100%_-_24px)_/_3)] lg:w-[calc((100%_-_36px)_/_4)] xl:w-[calc((100%_-_48px)_/_5)]"
              style={{ animationDelay: (index * 65) + "ms" }}
            >
              <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#303030] via-[#1a1a1a] to-[#303030]" />
              <div className="absolute inset-x-0 bottom-0 h-16 animate-pulse bg-gradient-to-t from-black/80 to-transparent" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Chispas"
      className={(desktopOnly ? "hidden sm:block " : "") + (mode === "explorer"
        ? "overflow-hidden rounded-[18px] bg-[#202020] sm:space-y-3 sm:overflow-visible sm:rounded-none sm:bg-transparent"
        : "space-y-3")}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-6 sm:px-0 sm:py-0">
        <h2 className={"font-extrabold " + (mode === "explorer" ? "text-[28px] leading-9 text-white sm:text-base sm:leading-normal sm:text-[#263329]" : "text-[#eef2ee]")}>
          Chispas
        </h2>
        {mode === "explorer" && (
          <Link
            href={"/chispas?returnTo=" + encodeURIComponent(returnTo)}
            aria-label="Ver todas las Chispas"
            title="Ver todas las Chispas"
            className="grid size-8 place-items-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 sm:hidden"
          >
            <MoreHorizontal className="size-6"/>
          </Link>
        )}
      </div>
      {loadError ? (
        <p role="alert" className="mx-3 mb-3 rounded-xl border border-white/10 bg-[#151515] px-4 py-3 text-sm text-white/70 sm:mx-0">{loadError}</p>
      ) : items.length === 0 ? (
        <p className="mx-3 mb-3 rounded-xl border border-white/10 bg-[#151515] px-4 py-3 text-sm text-white/70 sm:mx-0">Todavía no hay Chispas publicadas.</p>
      ) : (
        <>

          <div className={mode === "explorer" ? "relative hidden sm:block" : "relative"}>
            <div
              ref={viewportRef}
              role="region"
              aria-label="Vídeos Chispas del canal"
              onScroll={updateArrows}
              className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {items.map((item) => (
                <ChispaThumbnailCard key={item.id} item={item} returnTo={returnTo}/>
              ))}
            </div>
            {canGoBack && (
              <button
                type="button"
                aria-label="Volver en Chispas"
                onClick={() => move(-1)}
                style={{ top: "calc(50% - 4px)", left: "-19px" }}
                className="absolute z-[40] isolate flex size-12 -translate-y-1/2 items-center justify-center rounded-full border border-[#333333] bg-[#080808] text-[#eef2ee] shadow-[0_4px_18px_rgba(0,0,0,0.6)] transition hover:bg-[#080808] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#888888]"
              >
                <ChevronRight className="h-6 w-6 rotate-180" strokeWidth={2.5} />
              </button>
            )}
            {canGoForward && (
              <button
                type="button"
                aria-label="Ver más en Chispas"
                onClick={() => move(1)}
                style={{ top: "calc(50% - 4px)", right: "-19px" }}
                className="absolute z-[40] isolate flex size-12 -translate-y-1/2 items-center justify-center rounded-full border border-[#333333] bg-[#080808] text-[#eef2ee] shadow-[0_4px_18px_rgba(0,0,0,0.6)] transition hover:bg-[#080808] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#888888]"
              >
                <ChevronRight className="h-6 w-6" strokeWidth={2.5} />
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
