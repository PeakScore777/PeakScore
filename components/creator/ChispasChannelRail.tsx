"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Play } from "lucide-react";
import { supabase } from "@/lib/supabase/browser";
import CreatorChispasUploader from "./CreatorChispasUploader";

type ChispaCard = {
  id: string;
  title: string;
  subject: string;
  thumbnailUrl: string | null;
};

export default function ChispasChannelRail({ creatorId }: { creatorId: string | null }) {
  const [items, setItems] = useState<ChispaCard[]>([]);
  const [loading, setLoading] = useState(Boolean(creatorId));
  const [isOwnChannel, setIsOwnChannel] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!creatorId) return;
    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const { data: authData } = await supabase.auth.getUser();
        if (!cancelled) setIsOwnChannel(authData.user?.id === creatorId);
        const { data, error } = await supabase
          .from("creator_contents")
          .select("id,title,subject")
          .eq("owner_id", creatorId)
          .eq("is_short", true)
          .eq("content_type", "course")
          .eq("publication_status", "published")
          .eq("access_type", "free")
          .eq("visibility", "public")
          .order("published_at", { ascending: false })
          .limit(12);
        if (error) throw error;
        const rows = data ?? [];
        if (!rows.length) {
          if (!cancelled) setItems([]);
          return;
        }
        const ids = rows.map((row) => row.id);
        const { data: assets, error: assetError } = await supabase
          .from("creator_content_assets")
          .select("content_id,object_path")
          .eq("owner_id", creatorId)
          .eq("asset_type", "thumbnail")
          .eq("upload_status", "uploaded")
          .in("content_id", ids)
          .order("created_at", { ascending: false });
        if (assetError) throw assetError;
        const pathById = new Map<string, string>();
        for (const asset of assets ?? []) if (!pathById.has(asset.content_id)) pathById.set(asset.content_id, asset.object_path);
        const paths = Array.from(new Set(pathById.values()));
        const { data: signedAssets } = paths.length
          ? await supabase.storage.from("creator-content").createSignedUrls(paths, 60 * 60)
          : { data: [] };
        const urlByPath = new Map<string, string>();
        (signedAssets ?? []).forEach((asset, index) => {
          const objectPath = asset.path || paths[index];
          if (objectPath && asset.signedUrl) urlByPath.set(objectPath, asset.signedUrl);
        });
        if (cancelled) return;
        setItems(rows.map((row) => ({
          id: row.id,
          title: row.title,
          subject: row.subject,
          thumbnailUrl: pathById.has(row.id) ? urlByPath.get(pathById.get(row.id)!) ?? null : null,
        })));
      } catch (error) {
        if (!cancelled) {
          console.warn("[ChispasChannelRail] Could not load channel short videos.", error);
          setItems([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [creatorId, refreshKey]);

  if (!creatorId || (!loading && items.length === 0 && !isOwnChannel)) return null;

  return (
    <section aria-label="Chispas" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-extrabold text-[#eef2ee]">Chispas</h2>
        <div className="flex items-center gap-3">
          {isOwnChannel ? (
            <CreatorChispasUploader onCreated={() => setRefreshKey((value) => value + 1)} />
          ) : (
            <span className="text-[10px] text-white/40">{items.length > 0 ? items.length + " videos" : "Cargando..."}</span>
          )}
        </div>
      </div>
      <div className="flex snap-x gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {loading && items.length === 0 ? Array.from({length:5},(_,index)=>(
          <div key={index} className="aspect-[9/16] w-[118px] shrink-0 animate-pulse rounded-xl bg-[#1d1d1d] sm:w-[136px]"/>
        )) : items.length > 0 ? items.map((item)=>(
          <Link key={item.id} href={"/chispas?video="+encodeURIComponent(item.id)} className="group relative aspect-[9/16] w-[118px] shrink-0 snap-start overflow-hidden rounded-xl border border-white/10 bg-[#151515] outline-none transition hover:-translate-y-1 hover:border-white/35 sm:w-[136px]">
            {item.thumbnailUrl ? <Image src={item.thumbnailUrl} alt={item.title} fill unoptimized sizes="(max-width: 640px) 118px, 136px" className="object-cover transition duration-300 group-hover:scale-[1.035]"/> : <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#443026,#101010_60%)]"/>}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent"/>
            <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-1 text-[9px] font-bold text-white/80">CHISPA</span>
            <span className="absolute inset-0 flex items-center justify-center opacity-0 transition group-hover:opacity-100">
              <span className="flex size-10 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur"><Play className="ml-0.5 size-4 fill-white"/></span>
            </span>
            <span className="absolute inset-x-2 bottom-2 line-clamp-3 text-[11px] font-bold leading-4 text-white">{item.title}</span>
          </Link>
        )) : isOwnChannel ? (
          <div className="flex min-h-[150px] w-full items-center justify-center rounded-xl border border-dashed border-white/15 bg-white/[.025] px-5 text-center">
            <p className="max-w-sm text-xs leading-5 text-white/55">Todavía no has publicado Chispas. Sube tu primer video vertical desde aquí.</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
