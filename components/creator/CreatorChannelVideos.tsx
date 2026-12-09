"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, Eye, FileText, Play, Video } from "lucide-react";
import { supabase } from "@/lib/supabase/browser";

type ChannelItem = {
  id: string;
  title: string;
  description: string | null;
  content_type: "course" | "material";
  subject: string;
  created_at: string;
  published_at: string | null;
  thumbnail_url: string | null;
  view_count: number;
};

type ChannelMode = "recent" | "popular";

function formatCount(value: number) {
  return new Intl.NumberFormat("es-CO", { notation: value >= 10000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(value);
}

function formatDate(value: string | null) {
  if (!value) return "Publicado recientemente";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Publicado recientemente";
  return new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export default function CreatorChannelVideos() {
  const [items, setItems] = useState<ChannelItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<ChannelMode>("recent");

  const loadChannelItems = useCallback(async () => {
    setLoading(true);
    setError("");

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      setError("No se pudo cargar el contenido del canal.");
      setLoading(false);
      return;
    }

    const { data: contentRows, error: contentError } = await supabase
      .from("creator_contents")
      .select("id,title,description,content_type,subject,created_at,published_at")
      .eq("owner_id", authData.user.id)
      .eq("publication_status", "published")
      .eq("visibility", "public")
      .in("content_type", ["course", "material"])
      .order("published_at", { ascending: false })
      .limit(100);

    if (contentError) {
      setError("No se pudo cargar el contenido publicado.");
      setLoading(false);
      return;
    }

    const rows = contentRows ?? [];
    if (rows.length === 0) {
      setItems([]);
      setLoading(false);
      return;
    }

    const ids = rows.map((row) => row.id);
    const [{ data: assets }, { data: metricRows }] = await Promise.all([
      supabase
        .from("creator_content_assets")
        .select("content_id,object_path,created_at")
        .eq("owner_id", authData.user.id)
        .eq("asset_type", "thumbnail")
        .eq("upload_status", "uploaded")
        .in("content_id", ids)
        .order("created_at", { ascending: false }),
      supabase.rpc("get_creator_content_public_metrics", { p_content_ids: ids }),
    ]);

    const pathByContent = new Map<string, string>();
    for (const asset of assets ?? []) {
      if (!pathByContent.has(asset.content_id)) pathByContent.set(asset.content_id, asset.object_path);
    }

    const paths = Array.from(new Set(Array.from(pathByContent.values())));
    const { data: signedImages } = paths.length
      ? await supabase.storage.from("creator-content").createSignedUrls(paths, 60 * 60)
      : { data: [] };

    const urlByPath = new Map<string, string>();
    (signedImages ?? []).forEach((image) => {
      if (image.path && image.signedUrl) urlByPath.set(image.path, image.signedUrl);
    });

    const metricByContent = new Map<string, number>();
    const typedMetrics = (metricRows ?? []) as Array<{
      content_id: string;
      view_count: number | string | null;
    }>;
    typedMetrics.forEach((row) => metricByContent.set(row.content_id, Number(row.view_count ?? 0)));

    setItems(rows.map((row) => ({
      ...row,
      thumbnail_url: pathByContent.has(row.id) ? urlByPath.get(pathByContent.get(row.id) as string) ?? null : null,
      view_count: metricByContent.get(row.id) ?? 0,
    })));
    setLoading(false);
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      void loadChannelItems();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [loadChannelItems]);

  const visibleItems = useMemo(() => {
    const filtered = items.filter((item) => mode === "recent" ? item.content_type === "course" : item.content_type === "material");
    return filtered.sort((a, b) => {
      if (mode === "popular") return b.view_count - a.view_count;
      return new Date(b.published_at ?? b.created_at).getTime() - new Date(a.published_at ?? a.created_at).getTime();
    });
  }, [items, mode]);

  return (
    <section className="mt-2 pb-9" aria-label="Contenido del canal">
      <div className="border-b border-[#303030]">
        <div className="flex items-center gap-7">
          <button type="button" onClick={() => setMode("recent")} aria-pressed={mode === "recent"} className={"relative -mb-px min-h-12 border-b-2 px-1 text-sm font-bold transition " + (mode === "recent" ? "border-white text-white" : "border-transparent text-[#989f99] hover:text-white")}>
            Más recientes
          </button>
          <button type="button" onClick={() => setMode("popular")} aria-pressed={mode === "popular"} className={"relative -mb-px min-h-12 border-b-2 px-1 text-sm font-bold transition " + (mode === "popular" ? "border-white text-white" : "border-transparent text-[#989f99] hover:text-white")}>
            Popular
          </button>
        </div>
      </div>

      <div className="min-h-[280px] pt-6">
        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-label="Cargando contenido">
            {[0, 1, 2, 3].map((key) => (
              <div key={key} className="animate-pulse">
                <div className="aspect-video rounded-xl bg-[#1d1d1d]" />
                <div className="mt-3 h-3 w-3/4 rounded bg-[#1d1d1d]" />
                <div className="mt-2 h-2.5 w-1/2 rounded bg-[#181818]" />
              </div>
            ))}
          </div>
        ) : error ? (
          <p role="alert" className="py-10 text-center text-sm text-[#d49b9b]">{error}</p>
        ) : visibleItems.length === 0 ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center px-5 text-center">
            {mode === "recent" ? <Video className="h-8 w-8 text-[#6f7871]" /> : <BookOpen className="h-8 w-8 text-[#6f7871]" />}
            <h2 className="mt-4 text-base font-bold text-[#e5e9e5]">{mode === "recent" ? "Todavía no hay vídeos publicados" : "Todavía no hay materiales populares"}</h2>
            <p className="mt-2 max-w-sm text-xs leading-5 text-[#89928b]">
              {mode === "recent" ? "Los vídeos públicos del canal aparecerán aquí cuando los publiques." : "Los materiales públicos aparecerán aquí ordenados por visualizaciones."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleItems.map((item) => (
              <Link key={item.id} href={"/explorador/" + item.id} className="group min-w-0">
                <div className="relative aspect-video overflow-hidden rounded-xl bg-[#1b1b1b]">
                  {item.thumbnail_url ? (
                    <Image src={item.thumbnail_url} alt={item.title} fill unoptimized sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw" className="object-cover transition duration-300 group-hover:scale-[1.025]" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#69736c]">
                      {item.content_type === "course" ? <Play className="h-8 w-8" /> : <FileText className="h-8 w-8" />}
                    </div>
                  )}
                  <span className="absolute bottom-2 right-2 rounded bg-black/85 px-1.5 py-1 text-[10px] font-semibold text-white">
                    {item.content_type === "course" ? "VÍDEO" : "MATERIAL"}
                  </span>
                </div>
                <div className="mt-3 flex gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="line-clamp-2 text-sm font-semibold leading-5 text-[#eef1ee] group-hover:text-white">{item.title}</h3>
                    <p className="mt-1 truncate text-[11px] text-[#8e9890]">{item.subject}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#8e9890]">
                      <Eye className="h-3 w-3" /> {formatCount(item.view_count)} visualizaciones · {formatDate(item.published_at)}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
