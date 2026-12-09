"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/browser";

type ChannelItem = {
  id: string;
  title: string;
  description: string | null;
  content_type: "course";
  subject: string;
  created_at: string;
  published_at: string | null;
  thumbnail_url: string | null;
  view_count: number;
};

type ChannelMode = "recent" | "popular";

function CreatorChannelThumbnail({ item }: { item: ChannelItem }) {
  return (
    <div
      role="group"
      aria-label={item.subject + ": " + item.title}
      className="group/thumbnail relative aspect-video overflow-hidden rounded-[24px] bg-[#111714]"
    >
      {item.thumbnail_url ? (
        <Image
          src={item.thumbnail_url}
          alt=""
          fill
          sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw"
          unoptimized
          className="object-cover"
        />
      ) : (
        <div className="absolute inset-0 bg-[linear-gradient(135deg,#202823,#101512_55%,#171d19)]" />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3.5 pb-7 text-white sm:p-4 sm:pb-8">
        <p className="text-[9px] font-bold uppercase tracking-[.12em] text-white/80 sm:text-[10px]">
          {item.subject}
        </p>
        <p className="mt-0.5 line-clamp-2 text-[14px] font-extrabold leading-snug text-white sm:text-[15px]">
          {item.title}
        </p>
      </div>
    </div>
  );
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
      setItems([]);
      setLoading(false);
      return;
    }

    const { data: contentRows, error: contentError } = await supabase
      .from("creator_contents")
      .select("id,title,description,content_type,subject,created_at,published_at")
      .eq("owner_id", authData.user.id)
      .eq("publication_status", "published")
      .eq("visibility", "public")
      .eq("content_type", "course")
      .order("published_at", { ascending: false })
      .limit(100);

    if (contentError) {
      setError("No se pudo cargar el contenido publicado.");
      setItems([]);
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
        .select("content_id,object_path,created_at,asset_type")
        .eq("owner_id", authData.user.id)
        .eq("upload_status", "uploaded")
        .eq("asset_type", "thumbnail")
        .in("content_id", ids)
        .order("created_at", { ascending: false }),
      supabase.rpc("get_creator_content_public_metrics", { p_content_ids: ids }),
    ]);

    const thumbnailPathByContent = new Map<string, string>();
    for (const asset of assets ?? []) {
      if (asset.asset_type === "thumbnail" && !thumbnailPathByContent.has(asset.content_id)) {
        thumbnailPathByContent.set(asset.content_id, asset.object_path);
      }
    }

    const metricByContent = new Map<string, number>();
    const typedMetrics = (metricRows ?? []) as Array<{
      content_id: string;
      view_count: number | string | null;
    }>;
    typedMetrics.forEach((row) => metricByContent.set(row.content_id, Number(row.view_count ?? 0)));

    const channelItems = await Promise.all(rows.map(async (row) => {
      const thumbnailPath = thumbnailPathByContent.get(row.id);
      let thumbnailUrl: string | null = null;

      // Read the original uploaded thumbnail from the private Creator bucket.
      // The public catalogue copy is best-effort and may not exist for older uploads.
      if (thumbnailPath) {
        const { data: signedThumbnail } = await supabase.storage
          .from("creator-content")
          .createSignedUrl(thumbnailPath, 60 * 60);
        thumbnailUrl = signedThumbnail?.signedUrl ?? null;
      }

      return {
        ...row,
        content_type: "course" as const,
        thumbnail_url: thumbnailUrl,
        view_count: metricByContent.get(row.id) ?? 0,
      };
    }));

    setItems(channelItems);
    setLoading(false);
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      void loadChannelItems();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [loadChannelItems]);

  const visibleItems = useMemo(() => items.slice().sort((a, b) => {
    if (mode === "popular") return b.view_count - a.view_count;
    return new Date(b.published_at ?? b.created_at).getTime()
      - new Date(a.published_at ?? a.created_at).getTime();
  }), [items, mode]);

  return (
    <section className="mt-2 pb-9" aria-label="Vídeos del canal">
      <div className="border-b border-[#303030]">
        <div className="flex items-center gap-7">
          <button
            type="button"
            onClick={() => setMode("recent")}
            aria-pressed={mode === "recent"}
            className={"relative -mb-px min-h-12 border-b-2 px-1 text-sm font-bold transition " + (mode === "recent" ? "border-white text-white" : "border-transparent text-[#989f99] hover:text-white")}
          >
            Contenido
          </button>
          <button
            type="button"
            onClick={() => setMode("popular")}
            aria-pressed={mode === "popular"}
            className={"relative -mb-px min-h-12 border-b-2 px-1 text-sm font-bold transition " + (mode === "popular" ? "border-white text-white" : "border-transparent text-[#989f99] hover:text-white")}
          >
            Popular
          </button>
        </div>
      </div>

      <div className="min-h-[280px] pt-6">
        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-label="Cargando vídeos">
            {[0, 1, 2].map((key) => (
              <div key={key} className="animate-pulse">
                <div className="aspect-video rounded-[24px] bg-[#1d1d1d]" />
              </div>
            ))}
          </div>
        ) : error ? (
          <p role="alert" className="py-10 text-center text-sm text-[#d49b9b]">{error}</p>
        ) : visibleItems.length === 0 ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center px-5 text-center">
            <h2 className="text-base font-bold text-[#e5e9e5]">
              {mode === "recent" ? "Todavía no hay vídeos publicados" : "Todavía no hay vídeos populares"}
            </h2>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
            {visibleItems.map((item) => (
              <Link
                key={item.id}
                href={"/explorador/" + item.id}
                className="group block min-w-0"
              >
                <CreatorChannelThumbnail item={item} />
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
