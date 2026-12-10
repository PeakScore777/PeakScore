"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, FileText, Upload } from "lucide-react";
import { ModularCubeLoader } from "@/components/loading-ui/modular-cube-loader";
import { supabase } from "@/lib/supabase/browser";

type MaterialAccess = "free" | "premium";

type MaterialCard = {
  id: string;
  title: string;
  subject: string;
  material_type: string;
  original_filename: string;
  mime_type: string;
};

const MATERIALS_PER_SECTION = 50;

function MaterialCarousel({
  label,
  items,
}: {
  label: string;
  items: MaterialCard[];
}) {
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
    const viewport = viewportRef.current;
    if (!viewport) return;
    updateArrows();
    viewport.addEventListener("scroll", updateArrows, { passive: true });
    const observer = new ResizeObserver(updateArrows);
    observer.observe(viewport);
    return () => {
      viewport.removeEventListener("scroll", updateArrows);
      observer.disconnect();
    };
  }, [items.length, updateArrows]);

  const scroll = (direction: -1 | 1) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    viewport.scrollBy({ left: direction * Math.max(260, viewport.clientWidth * 0.82), behavior: "smooth" });
  };

  return (
    <section aria-label={label} className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-extrabold text-[#eef2ee]">{label}</h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scroll(-1)}
            disabled={!canGoBack}
            aria-label={`Ver ${label.toLowerCase()} anteriores`}
            className="flex size-8 items-center justify-center rounded-full border border-[#343434] bg-[#151515] text-[#dedede] transition hover:bg-[#242424] disabled:cursor-not-allowed disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scroll(1)}
            disabled={!canGoForward}
            aria-label={`Ver más ${label.toLowerCase()}`}
            className="flex size-8 items-center justify-center rounded-full border border-[#343434] bg-[#151515] text-[#dedede] transition hover:bg-[#242424] disabled:cursor-not-allowed disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={viewportRef}
        className="flex gap-3 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => {
          const extension = item.original_filename.split(".").pop()?.trim().toUpperCase().slice(0, 5) || "ARCHIVO";
          return (
            <Link
              key={item.id}
              href={`/explorador/${item.id}`}
              prefetch={false}
              className="group block w-[calc((100%_-_12px)_/_2)] min-w-[150px] shrink-0 snap-start sm:w-[calc((100%_-_24px)_/_3)] lg:w-[calc((100%_-_36px)_/_4)] xl:w-[calc((100%_-_48px)_/_5)]"
            >
              <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#303030] bg-[#111111] transition group-hover:border-[#5a5a5a] group-hover:bg-[#171717]">
                <div className="flex flex-col items-center justify-center gap-3">
                  <span className="flex size-14 items-center justify-center rounded-xl border border-[#383838] bg-[#202020] text-[#e7e7e7]">
                    <FileText className="h-7 w-7" strokeWidth={1.7} />
                  </span>
                  <span className="rounded-md border border-[#444444] bg-[#202020] px-2.5 py-1 text-[9px] font-black tracking-[.12em] text-[#d9ded9]">
                    {extension}
                  </span>
                </div>
              </div>
              <div className="mt-2 min-w-0 px-0.5">
                <h3 className="truncate text-[12px] font-bold text-[#eef2ee] group-hover:text-white" title={item.title}>
                  {item.title}
                </h3>
                <p className="mt-1 truncate text-[10px] text-[#8d968f]">
                  {item.subject} · {item.material_type}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default function CreatorChannelMaterialLibrary({
  onUploadDocument,
}: {
  onUploadDocument: () => void;
}) {
  const [freeMaterials, setFreeMaterials] = useState<MaterialCard[]>([]);
  const [premiumMaterials, setPremiumMaterials] = useState<MaterialCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    const refresh = () => setRefreshVersion((value) => value + 1);
    window.addEventListener("peakscore:creator-materials-refresh", refresh);
    return () => window.removeEventListener("peakscore:creator-materials-refresh", refresh);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadMaterials = async () => {
      setLoading(true);
      setLoadError("");

      try {
        const { data: userData, error: userError } = await supabase.auth.getUser();
        if (userError || !userData.user) {
          throw new Error("Tu sesión no está disponible. Inicia sesión nuevamente.");
        }

        const loadAccess = async (access: MaterialAccess) => {
          return supabase
            .from("creator_contents")
            .select("id,title,subject,material_type")
            .eq("owner_id", userData.user.id)
            .eq("content_type", "material")
            .eq("access_type", access)
            .eq("publication_status", "published")
            .eq("visibility", "public")
            .order("published_at", { ascending: false })
            .limit(MATERIALS_PER_SECTION);
        };

        const [freeResult, premiumResult] = await Promise.all([
          loadAccess("free"),
          loadAccess("premium"),
        ]);
        if (freeResult.error) throw freeResult.error;
        if (premiumResult.error) throw premiumResult.error;

        const rows = [
          ...(freeResult.data ?? []),
          ...(premiumResult.data ?? []),
        ];
        const contentIds = rows.map((row) => row.id);
        if (contentIds.length === 0) {
          if (!cancelled) {
            setFreeMaterials([]);
            setPremiumMaterials([]);
          }
          return;
        }

        const { data: assets, error: assetsError } = await supabase
          .from("creator_content_assets")
          .select("content_id,original_filename,mime_type,created_at")
          .eq("owner_id", userData.user.id)
          .eq("asset_type", "material_file")
          .eq("upload_status", "uploaded")
          .in("content_id", contentIds)
          .order("created_at", { ascending: false });

        if (assetsError) throw assetsError;
        if (cancelled) return;

        const assetByContentId = new Map<string, { original_filename: string; mime_type: string }>();
        for (const asset of assets ?? []) {
          if (!assetByContentId.has(asset.content_id)) {
            assetByContentId.set(asset.content_id, {
              original_filename: asset.original_filename,
              mime_type: asset.mime_type,
            });
          }
        }

        const toCards = (sourceRows: typeof rows): MaterialCard[] => sourceRows.flatMap((row) => {
          const asset = assetByContentId.get(row.id);
          if (!asset) return [];
          return [{
            id: row.id,
            title: row.title,
            subject: row.subject,
            material_type: row.material_type || "Documento",
            original_filename: asset.original_filename,
            mime_type: asset.mime_type,
          }];
        });

        if (!cancelled) {
          setFreeMaterials(toCards(freeResult.data ?? []));
          setPremiumMaterials(toCards(premiumResult.data ?? []));
        }
      } catch (error) {
        if (!cancelled) {
          console.error("[CreatorChannelMaterialLibrary] Could not load published documents.", error);
          setLoadError(error instanceof Error ? error.message : "No se pudieron cargar los documentos.");
          setFreeMaterials([]);
          setPremiumMaterials([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadMaterials();
    return () => {
      cancelled = true;
    };
  }, [refreshVersion]);

  return (
    <div className="w-full min-w-0 text-[#f1f3f1]">
      <div className="flex min-h-12 items-center justify-between gap-4 border-b border-[#303030]">
        <span className="relative -mb-px flex min-h-12 items-center border-b-2 border-white px-1 text-sm font-bold text-white">
          Material
        </span>
        <button
          type="button"
          onClick={onUploadDocument}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-4 text-xs font-extrabold text-[#111] transition hover:bg-[#e7e7e7]"
        >
          <Upload className="h-4 w-4" /> Subir documentos
        </button>
      </div>

      <div className="space-y-9 pt-7">
        {loadError && (
          <p role="alert" className="rounded-xl border border-[#70403c] bg-[#291b1a] px-4 py-3 text-sm text-[#e7b6b1]">
            {loadError}
          </p>
        )}

        {loading ? (
          <div className="flex min-h-[280px] items-center justify-center" role="status" aria-label="Cargando material">
            <ModularCubeLoader />
          </div>
        ) : (
          <>
            <MaterialCarousel label="Gratuitos" items={freeMaterials} />
            <MaterialCarousel label="Premium" items={premiumMaterials} />
            {!loadError && freeMaterials.length === 0 && premiumMaterials.length === 0 && (
              <div className="flex min-h-[180px] flex-col items-center justify-center px-5 text-center">
                <FileText className="h-10 w-10 text-[#656565]" strokeWidth={1.4} />
                <h2 className="mt-3 text-base font-bold text-[#e5e9e5]">Aún no hay documentos</h2>
                <p className="mt-2 text-sm text-[#8d968f]">Los documentos publicados aparecerán aquí.</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
