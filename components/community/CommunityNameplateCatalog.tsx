"use client";

import { createPortal } from "react-dom";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Check, Film, LoaderCircle, Pause, Play, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { PencilLoader } from "@/components/loading-ui/pencil-loader";

type Plate = {
  id: string; name: string; description: string; category: string;
  assetPath: string | null; previewPath: string | null; priceCoins: number;
  rarity: "common" | "rare" | "epic" | "legendary";
  metadata: Record<string, unknown>; limited: boolean;
};
type CatalogPayload = {
  profile?: { coins?: number; canManageNameplates?: boolean };
  catalog?: Plate[];
  inventory?: { cosmeticId: string }[];
  equipped?: { slot: string; cosmeticId: string }[];
  error?: string;
};

export type CommunityNameplateSelection = {
  id: string; name: string; assetUrl: string; previewUrl: string; metadata: Record<string, unknown>;
};

function NameplateVideoPreview({
  src,
  title,
  metadata,
  eager = false,
  active = false,
  onReady,
}: {
  src: string;
  title: string;
  metadata?: Record<string, unknown>;
  eager?: boolean;
  active?: boolean;
  onReady?: () => void;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [near, setNear] = useState(false);
  const shouldLoad = eager || near;
  const [failed, setFailed] = useState(false);
  const [frameReady, setFrameReady] = useState(false);
  const reportedRef = useRef(false);
  const isVideo = /\.(mp4|webm)(?:[?#].*)?$/i.test(src);
  const trimStart = typeof metadata?.trimStartSeconds === "number" && Number.isFinite(metadata.trimStartSeconds)
    ? Math.max(0, metadata.trimStartSeconds)
    : 0;
  const cropX = typeof metadata?.cropX === "number" && Number.isFinite(metadata.cropX) ? Math.min(100, Math.max(0, metadata.cropX)) : 50;
  const cropY = typeof metadata?.cropY === "number" && Number.isFinite(metadata.cropY) ? Math.min(100, Math.max(0, metadata.cropY)) : 80;
  const cropZoom = typeof metadata?.cropZoom === "number" && Number.isFinite(metadata.cropZoom) ? Math.min(3, Math.max(1, metadata.cropZoom)) : 1;

  const reportReady = () => {
    if (reportedRef.current) return;
    reportedRef.current = true;
    onReady?.();
  };

  useEffect(() => {
    if (!isVideo || eager) return;
    const video = ref.current;
    if (!video) return;
    if (typeof IntersectionObserver === "undefined") {
      const frame = window.requestAnimationFrame(() => setNear(true));
      return () => window.cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver((entries) => {
      setNear(entries.some((entry) => entry.isIntersecting));
    }, { rootMargin: "160px 0px", threshold: 0.01 });
    observer.observe(video);
    return () => observer.disconnect();
  }, [eager, isVideo, src]);

  useEffect(() => {
    const video = ref.current;
    if (!video || !isVideo || !shouldLoad) return;
    video.muted = true;
    video.defaultMuted = true;
    video.volume = 0;
    if (active && frameReady) void video.play().catch(() => undefined);
    else video.pause();
  }, [active, frameReady, isVideo, shouldLoad, src]);

  if (!isVideo) {
    return <>
      <Image
        src={src}
        alt=""
        width={480}
        height={270}
        unoptimized
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={eager ? "high" : "auto"}
        aria-label={"Miniatura de " + title}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
        onLoad={(event) => {
          const image = event.currentTarget;
          if (typeof image.decode === "function") {
            void image.decode().catch(() => undefined).finally(reportReady);
          } else reportReady();
        }}
        onError={() => { setFailed(true); reportReady(); }}
      />
      {failed && <span className="ps-community-nameplate-video-error" role="status">No se pudo cargar la miniatura</span>}
    </>;
  }

  return <>
    <video
      ref={ref}
      src={shouldLoad ? src : undefined}
      muted
      playsInline
      preload={shouldLoad ? "auto" : "none"}
      disablePictureInPicture
      style={{
        "--ps-nameplate-crop-position": cropX + "% " + cropY + "%",
        "--ps-nameplate-crop-transform": "scale(" + cropZoom + ")",
      } as CSSProperties}
      aria-label={"Miniatura animada de " + title}
      onLoadedMetadata={(event) => {
        const video = event.currentTarget;
        video.pause();
        if (trimStart > 0 && Number.isFinite(video.duration) && video.duration > trimStart) {
          try { video.currentTime = Math.min(trimStart, Math.max(0, video.duration - 0.05)); } catch { /* Wait for the browser seek. */ }
        } else if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
          setFrameReady(true);
          reportReady();
        }
      }}
      onLoadedData={(event) => {
        const video = event.currentTarget;
        video.pause();
        if (
          trimStart <= 0
          || !Number.isFinite(video.duration)
          || video.duration <= trimStart
          || Math.abs(video.currentTime - trimStart) < 0.12
          || !video.seeking
        ) {
          setFrameReady(true);
          reportReady();
        }
      }}
      onSeeked={(event) => {
        const video = event.currentTarget;
        if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
          video.pause();
          setFrameReady(true);
          reportReady();
        }
      }}
      onError={() => { setFailed(true); reportReady(); }}
    />
    {failed && <span className="ps-community-nameplate-video-error" role="status">No se pudo cargar la miniatura</span>}
  </>;
}

export default function CommunityNameplateCatalog({ displayName, accountName, initialEquippedPlate, onClose, onEquipped, deferEquip = false }: {
  displayName: string;
  accountName: string;
  initialEquippedPlate?: CommunityNameplateSelection | null;
  onClose: () => void;
  onEquipped?: (plate: CommunityNameplateSelection | null) => void;
  deferEquip?: boolean;
}) {
  const initialPlateRef = useRef<Plate | null>(initialEquippedPlate?.assetUrl ? {
    id: initialEquippedPlate.id,
    name: initialEquippedPlate.name,
    description: "",
    category: "nameplate",
    assetPath: initialEquippedPlate.assetUrl,
    previewPath: initialEquippedPlate.previewUrl || initialEquippedPlate.assetUrl,
    priceCoins: 0,
    rarity: "common",
    metadata: initialEquippedPlate.metadata ?? {},
    limited: false,
  } : null);
  const [plates, setPlates] = useState<Plate[]>([]);
  const [equippedId, setEquippedId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadUnavailable, setLoadUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadRarity, setUploadRarity] = useState<Plate["rarity"]>("rare");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadPreviewVideoRef = useRef<HTMLVideoElement | null>(null);
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState<string | null>(null);
  const [uploadDuration, setUploadDuration] = useState(0);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [uploadCropX, setUploadCropX] = useState(50);
  const [uploadCropY, setUploadCropY] = useState(80);
  const [uploadCropZoom, setUploadCropZoom] = useState(1);
  const [uploadPreviewPlaying, setUploadPreviewPlaying] = useState(true);
  const cropDragRef = useRef<{ pointerId: number; startX: number; startY: number; cropX: number; cropY: number } | null>(null);
  const onEquippedRef = useRef(onEquipped);
  const pendingPreviewIdsRef = useRef<Set<string>>(new Set());
  const readyPreviewIdsRef = useRef<Set<string>>(new Set());
  const previewWaitResolveRef = useRef<(() => void) | null>(null);
  const previewWaitTimeoutRef = useRef<number | null>(null);
  const refreshRequestRef = useRef(0);

  useEffect(() => {
    onEquippedRef.current = onEquipped;
  }, [onEquipped]);

  const handlePreviewReady = useCallback((id: string) => {
    readyPreviewIdsRef.current.add(id);
    const pending = pendingPreviewIdsRef.current;
    pending.delete(id);
    if (pending.size > 0) return;
    if (previewWaitTimeoutRef.current !== null) {
      window.clearTimeout(previewWaitTimeoutRef.current);
      previewWaitTimeoutRef.current = null;
    }
    const resolve = previewWaitResolveRef.current;
    previewWaitResolveRef.current = null;
    resolve?.();
  }, []);

  const refresh = useCallback(async (preserveSelection = true) => {
    const refreshStartedAt = performance.now();
    let catalogRequestTimeout: number | null = null;
    const catalogController = new AbortController();
    const requestId = ++refreshRequestRef.current;
    setLoading(true);
    setLoadUnavailable(false);
    setError("");

    if (previewWaitTimeoutRef.current !== null) {
      window.clearTimeout(previewWaitTimeoutRef.current);
      previewWaitTimeoutRef.current = null;
    }
    previewWaitResolveRef.current?.();
    previewWaitResolveRef.current = null;
    pendingPreviewIdsRef.current.clear();

    try {
      // One authenticated read returns catalogue, owned items, equipment and admin permission.
      catalogRequestTimeout = window.setTimeout(() => catalogController.abort(), 2400);
      const catalogResponse = await fetch("/api/profile/cosmetics", {
        credentials: "same-origin",
        cache: "no-store",
        signal: catalogController.signal,
      });
      const catalog = await catalogResponse.json().catch(() => null) as CatalogPayload | null;
      if (catalogRequestTimeout !== null) {
        window.clearTimeout(catalogRequestTimeout);
        catalogRequestTimeout = null;
      }
      if (requestId !== refreshRequestRef.current) return;
      if (!catalogResponse.ok) throw new Error(catalog?.error ?? "No se pudo cargar la colección de firmas visuales.");

      const catalogPlates = (catalog?.catalog ?? []).filter((item) =>
        item.category === "nameplate" && Boolean(item.previewPath || item.assetPath),
      );
      const cachedPlate = initialPlateRef.current;
      const nextPlates = cachedPlate && !catalogPlates.some((item) => item.id === cachedPlate.id)
        ? [cachedPlate, ...catalogPlates]
        : catalogPlates;
      const nextEquipped = (catalog?.equipped ?? []).find((item) => item.slot === "nameplate")?.cosmeticId ?? null;

      // Only the initial visible rows are a gate. Lower rows load on scroll to
      // avoid fetching every animation when a member opens the collection.
      const firstScreenIds = nextPlates.slice(0, 4)
        .map((item) => item.id)
        .filter((id) => !readyPreviewIdsRef.current.has(id));
      pendingPreviewIdsRef.current = new Set(firstScreenIds);
      let previewsReady: Promise<void> | null = null;
      const remainingLoadingMs = Math.max(0, 2400 - (performance.now() - refreshStartedAt));
      if (firstScreenIds.length && remainingLoadingMs > 0) {
        previewsReady = new Promise<void>((resolve) => {
          previewWaitResolveRef.current = resolve;
          previewWaitTimeoutRef.current = window.setTimeout(() => {
            previewWaitTimeoutRef.current = null;
            pendingPreviewIdsRef.current.clear();
            previewWaitResolveRef.current = null;
            resolve();
          }, remainingLoadingMs);
        });
      }

      // Commit data first: React mounts the real preview elements under the pencil.
      setPlates(nextPlates);
      setEquippedId(deferEquip ? initialEquippedPlate?.id ?? null : nextEquipped);
      setCanManage(catalog?.profile?.canManageNameplates === true);
      setLoadUnavailable(false);
      const equippedPlate = nextPlates.find((item) => item.id === nextEquipped);
      if (!deferEquip) {
        onEquippedRef.current?.(equippedPlate?.assetPath ? {
          id: equippedPlate.id,
          name: equippedPlate.name,
          assetUrl: equippedPlate.assetPath,
          previewUrl: equippedPlate.previewPath ?? equippedPlate.assetPath,
          metadata: equippedPlate.metadata ?? {},
        } : null);
      }
      setSelectedId((current) => preserveSelection && current && nextPlates.some((item) => item.id === current)
        ? current
        : deferEquip && initialEquippedPlate?.id && nextPlates.some((item) => item.id === initialEquippedPlate.id)
          ? initialEquippedPlate.id
          : nextEquipped && nextPlates.some((item) => item.id === nextEquipped)
            ? nextEquipped
            : nextPlates[0]?.id ?? null);

      if (previewsReady) await previewsReady;
    } catch {
      if (requestId === refreshRequestRef.current) {
        // Loading failures stay out of the red error channel; offer a quiet retry instead.
        setError("");
        setLoadUnavailable(true);
      }
    } finally {
      if (catalogRequestTimeout !== null) window.clearTimeout(catalogRequestTimeout);
      if (requestId === refreshRequestRef.current) {
        if (previewWaitTimeoutRef.current !== null) {
          window.clearTimeout(previewWaitTimeoutRef.current);
          previewWaitTimeoutRef.current = null;
        }
        previewWaitResolveRef.current = null;
        pendingPreviewIdsRef.current.clear();
        setLoading(false);
      }
    }
  }, [deferEquip, initialEquippedPlate]);

  useEffect(() => {
    const refreshTimer = window.setTimeout(() => { void refresh(false); }, 0);
    return () => {
      window.clearTimeout(refreshTimer);
      refreshRequestRef.current += 1;
      if (previewWaitTimeoutRef.current !== null) window.clearTimeout(previewWaitTimeoutRef.current);
      previewWaitResolveRef.current?.();
      previewWaitResolveRef.current = null;
      pendingPreviewIdsRef.current.clear();
    };
  }, [refresh]);

  function selectUploadFile(file: File | null) {
    setUploadFile(file);
    setUploadPreviewUrl(file ? URL.createObjectURL(file) : null);
    setUploadDuration(0);
    setTrimStart(0);
    setTrimEnd(0);
    setUploadCropX(50);
    setUploadCropY(80);
    setUploadCropZoom(1);
    setUploadPreviewPlaying(true);
    cropDragRef.current = null;
  }

  useEffect(() => {
    if (!uploadPreviewUrl) return;
    return () => URL.revokeObjectURL(uploadPreviewUrl);
  }, [uploadPreviewUrl]);

  async function sendAction(payload: { action: string; cosmeticId?: string; slot?: string; unlockIfFree?: boolean }) {
    const response = await fetch("/api/profile/cosmetics", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => null) as { error?: string } | null;
    if (!response.ok) throw new Error(result?.error ?? "No se pudo actualizar la firma visual.");
  }

  async function equipPlate(plate: Plate) {
    if (busy || applyingId || equippedId === plate.id) return;
    setApplyingId(plate.id); setBusy(true); setError(""); setNotice("");
    try {
      const selection = plate.assetPath ? {
        id: plate.id, name: plate.name, assetUrl: plate.assetPath,
        previewUrl: plate.previewPath ?? plate.assetPath, metadata: plate.metadata ?? {},
      } : null;
      if (deferEquip) {
        // The profile editor owns the final Save/Reset transaction.
        onEquippedRef.current?.(selection);
        setNotice("Firma visual seleccionada. Guarda el perfil para aplicar el cambio.");
        return;
      }
      // Other entry points keep their existing immediate equip behaviour.
      await sendAction({ action: "equip", cosmeticId: plate.id, slot: "nameplate", unlockIfFree: true });
      setEquippedId(plate.id);
      onEquippedRef.current?.(selection);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo activar la firma visual.");
    } finally { setApplyingId(null); setBusy(false); }
  }

  async function publishPlate() {
    if (!uploadFile || uploadTitle.trim().length < 2 || busy || uploadDuration <= 0 || trimEnd <= trimStart) {
      setError("Escribe un nombre y selecciona un vídeo MP4 o WebM.");
      return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      const form = new FormData();
      form.set("title", uploadTitle.trim());
      form.set("rarity", uploadRarity);
      form.set("trimStartSeconds", String(trimStart));
      form.set("trimEndSeconds", String(trimEnd));
      form.set("cropX", String(uploadCropX));
      form.set("cropY", String(uploadCropY));
      form.set("cropZoom", String(uploadCropZoom));
      form.set("file", uploadFile);
      const response = await fetch("/api/community/nameplate-collection", {
        method: "POST", credentials: "same-origin", body: form,
      });
      const result = await response.json().catch(() => null) as { cosmetic?: Plate; error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? "No se pudo publicar la firma visual.");
      const createdId = result?.cosmetic?.id ?? null;
      setUploadTitle(""); setUploadRarity("rare");
      selectUploadFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setUploadOpen(false);
      await refresh(false);
      if (createdId) setSelectedId(createdId);
      setNotice("Firma visual publicada en la colección.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo publicar la firma visual.");
    } finally { setBusy(false); }
  }

  async function deleteEquippedPlate() {
    if (!equippedId || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      if (deferEquip) {
        onEquippedRef.current?.(null);
        setNotice("Retirada seleccionada. Guarda el perfil para aplicar el cambio.");
        return;
      }
      await sendAction({ action: "unequip", slot: "nameplate" });
      setEquippedId(null);
      onEquippedRef.current?.(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo eliminar la firma visual.");
    } finally { setBusy(false); }
  }

  const closeCatalog = () => { if (!busy) onClose(); };
  return createPortal(
    <div className="ps-community-avatar-picker-overlay ps-community-poster-collection-overlay ps-community-nameplate-collection-overlay"
      onPointerDown={(event) => { if (event.target === event.currentTarget && !busy) closeCatalog(); }}>
      <section className={"ps-community-avatar-picker-modal ps-community-poster-collection-modal ps-community-nameplate-collection-modal" + (canManage ? " is-nameplate-admin" : "")}
        role="dialog" aria-modal="true" aria-labelledby="ps-community-nameplate-collection-title">
        <header className="ps-community-poster-collection-header">
          <div><h2 id="ps-community-nameplate-collection-title">Elegir firma visual</h2></div>
          <div className="ps-community-poster-header-actions">
            {canManage && <button type="button" className="ps-community-poster-add-trigger"
              onClick={() => setUploadOpen((current) => !current)} aria-expanded={uploadOpen}>
              <Plus size={16}/>{uploadOpen ? "Cerrar carga" : "Subir firma visual"}
            </button>}
            <button type="button" disabled={busy} onClick={closeCatalog} aria-label="Cerrar colección"><X size={20}/></button>
          </div>
        </header>

        {canManage && uploadOpen && (
          <div className="ps-community-poster-admin-panel ps-community-nameplate-admin-panel">
            <div className="ps-community-poster-admin-fields">
              <input type="text" value={uploadTitle} maxLength={36}
                onChange={(event) => setUploadTitle(event.target.value)}
                placeholder="Nombre de la firma visual" aria-label="Nombre de la firma visual" disabled={busy}/>
              <select value={uploadRarity} onChange={(event) => setUploadRarity(event.target.value as Plate["rarity"])}
                disabled={busy} aria-label="Rareza">
                <option value="common">Común</option><option value="rare">Rara</option>
                <option value="epic">Épica</option><option value="legendary">Legendaria</option>
              </select>
              <input ref={fileInputRef} type="file" accept="video/mp4,video/webm,.mp4,.webm" hidden
                onChange={(event) => selectUploadFile(event.target.files?.[0] ?? null)}/>
              <button type="button" className="ps-community-poster-file-button"
                onClick={() => fileInputRef.current?.click()} disabled={busy}>
                <Film size={16}/>{uploadFile?.name ?? "Elegir vídeo"}
              </button>
              <button type="button" className="ps-community-poster-publish-button"
                onClick={() => void publishPlate()} disabled={busy || !uploadFile || uploadTitle.trim().length < 2 || uploadDuration <= 0}>
                {busy ? <LoaderCircle size={15} className="animate-spin"/> : <Plus size={16}/>}Publicar
              </button>
            </div>
            {uploadPreviewUrl && (
              <div className="ps-community-nameplate-trim-editor">
                <div className="ps-community-nameplate-trim-heading">
                  <strong>Ajustar encuadre de la firma visual</strong>
                  <span>Ajusta cómo se verá el vídeo en la franja del nombre</span>
                </div>
                <div
                  className="ps-community-nameplate-frame-editor"
                  onPointerDown={(event) => {
                    if (busy || event.button !== 0) return;
                    event.preventDefault();
                    event.currentTarget.setPointerCapture(event.pointerId);
                    cropDragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, cropX: uploadCropX, cropY: uploadCropY };
                  }}
                  onPointerMove={(event) => {
                    const drag = cropDragRef.current;
                    if (!drag || drag.pointerId !== event.pointerId) return;
                    const rect = event.currentTarget.getBoundingClientRect();
                    if (!rect.width || !rect.height) return;
                    setUploadCropX(Math.min(100, Math.max(0, drag.cropX - ((event.clientX - drag.startX) / rect.width) * 100)));
                    setUploadCropY(Math.min(100, Math.max(0, drag.cropY - ((event.clientY - drag.startY) / rect.height) * 100)));
                  }}
                  onPointerUp={(event) => { if (cropDragRef.current?.pointerId === event.pointerId) cropDragRef.current = null; }}
                  onPointerCancel={() => { cropDragRef.current = null; }}
                  onLostPointerCapture={() => { cropDragRef.current = null; }}
                  aria-label="Arrastra el vídeo para ajustar el encuadre"
                >
                  <video
                    ref={uploadPreviewVideoRef}
                    src={uploadPreviewUrl}
                    autoPlay muted playsInline preload="metadata"
                    style={{ objectFit: "cover", objectPosition: uploadCropX + "% " + uploadCropY + "%", transform: "scale(" + uploadCropZoom + ")" }}
                    onLoadedMetadata={(event) => {
                      const video = event.currentTarget;
                      const duration = video.duration;
                      if (!Number.isFinite(duration) || duration <= 0) return;
                      setUploadDuration(duration);
                      setTrimStart(0);
                      setTrimEnd(duration);
                      video.currentTime = 0;
                      if (uploadPreviewPlaying) void video.play().catch(() => undefined);
                    }}
                    onPlay={() => setUploadPreviewPlaying(true)}
                    onPause={() => setUploadPreviewPlaying(false)}
                    onTimeUpdate={(event) => {
                      const video = event.currentTarget;
                      if (uploadDuration > 0 && trimEnd > trimStart && video.currentTime >= Math.min(trimEnd, video.duration) - 0.08) {
                        video.currentTime = Math.min(trimStart, Math.max(0, video.duration - 0.1));
                        if (!video.paused) void video.play().catch(() => undefined);
                      }
                    }}
                    aria-label="Previsualizar la firma visual animada"
                  />
                  <span className="ps-community-nameplate-frame-label">VISTA DE LA FIRMA · 120:31</span>
                  <span className="ps-community-nameplate-frame-hint">Arrastra para mover el encuadre</span>
                </div>
                <div className="ps-community-nameplate-preview-actions">
                  <button type="button" onClick={() => {
                    const video = uploadPreviewVideoRef.current;
                    if (!video) return;
                    if (video.paused) void video.play().catch(() => undefined); else video.pause();
                  }} disabled={busy || uploadDuration <= 0}>
                    {uploadPreviewPlaying ? <Pause size={14}/> : <Play size={14}/>}
                    {uploadPreviewPlaying ? "Pausar vista previa" : "Reproducir vista previa"}
                  </button>
                  <button type="button" onClick={() => { setUploadCropX(50); setUploadCropY(80); setUploadCropZoom(1); }} disabled={busy}>
                    <RotateCcw size={13}/> Restablecer encuadre
                  </button>
                </div>
                <div className="ps-community-nameplate-crop-controls">
                  <label>
                    <span>Zoom <b>{uploadCropZoom.toFixed(2)}×</b></span>
                    <input type="range" min={1} max={2.5} step={0.05} value={uploadCropZoom}
                      onChange={(event) => setUploadCropZoom(Number(event.target.value))} disabled={busy}/>
                  </label>
                  <label>
                    <span>Horizontal <b>{Math.round(uploadCropX)}%</b></span>
                    <input type="range" min={0} max={100} step={1} value={uploadCropX}
                      onChange={(event) => setUploadCropX(Number(event.target.value))} disabled={busy}/>
                  </label>
                  <label>
                    <span>Vertical <b>{Math.round(uploadCropY)}%</b></span>
                    <input type="range" min={0} max={100} step={1} value={uploadCropY}
                      onChange={(event) => setUploadCropY(Number(event.target.value))} disabled={busy}/>
                  </label>
                </div>
                {uploadDuration > 0 && (
                  <div className="ps-community-nameplate-trim-controls">
                    <div className="ps-community-nameplate-trim-heading is-duration">
                      <strong>Duración del fragmento</strong>
                      <span>Elige qué parte del vídeo se repetirá</span>
                    </div>
                    <label>
                      <span>Inicio <b>{trimStart.toFixed(1)} s</b></span>
                      <input type="range" min={0} max={Math.max(0, trimEnd - 0.25)} step={0.1}
                        value={Math.min(trimStart, Math.max(0, trimEnd - 0.25))}
                        onChange={(event) => {
                          const next = Number(event.target.value);
                          setTrimStart(next);
                          if (uploadPreviewVideoRef.current) uploadPreviewVideoRef.current.currentTime = next;
                        }}
                        disabled={busy || uploadDuration <= 0}/>
                    </label>
                    <label>
                      <span>Final <b>{trimEnd.toFixed(1)} s</b></span>
                      <input type="range" min={Math.min(uploadDuration, trimStart + 0.25)} max={uploadDuration} step={0.1}
                        value={Math.min(uploadDuration, Math.max(trimStart + 0.25, trimEnd))}
                        onChange={(event) => {
                          const next = Number(event.target.value);
                          setTrimEnd(next);
                          const video = uploadPreviewVideoRef.current;
                          if (video && video.currentTime > next) video.currentTime = trimStart;
                        }}
                        disabled={busy || uploadDuration <= 0}/>
                    </label>
                    <small>Se repetirá desde {trimStart.toFixed(1)} s hasta {trimEnd.toFixed(1)} s.</small>
                  </div>
                )}
              </div>
            )}
            <small className="ps-community-poster-admin-hint">MP4 o WebM · máximo 8 MB · firmas visuales disponibles</small>
          </div>
        )}

        {error && <p className="ps-community-poster-error ps-community-nameplate-feedback" role="alert">{error}</p>}
        {notice && <p className="ps-community-nameplate-notice" role="status">{notice}</p>}

        <div className="ps-community-nameplate-content">
          {plates.length > 0 && (
            <div className={"ps-community-poster-grid ps-community-nameplate-grid" + (loading ? " is-preparing" : "")}>
              {plates.map((plate, index) => {
                const equipped = equippedId === plate.id;
                const selected = selectedId === plate.id;
                return (
                  <article key={plate.id} className="ps-community-poster-card ps-community-nameplate-card">
                    <button type="button"
                      className={"ps-community-poster-tile ps-community-nameplate-tile" + (selected ? " is-selected" : "")}
                      onClick={() => {
                        setSelectedId(plate.id);
                        setError("");
                        setNotice("");
                        if (!equipped) void equipPlate(plate);
                      }}
                      disabled={busy || Boolean(applyingId) || equipped}
                      aria-label={equipped ? "Firma visual activa: " + plate.name : "Aplicar firma visual " + plate.name + " para " + displayName + (accountName ? ", cuenta @" + accountName : "")}
                      aria-pressed={equipped || selected}>
                      <NameplateVideoPreview
                        src={plate.previewPath ?? plate.assetPath ?? ""}
                        title={plate.name}
                        metadata={plate.metadata}
                        eager={index < 4}
                        active={!loading}
                        onReady={index < 4 ? () => handlePreviewReady(plate.id) : undefined}
                      />
                      <span className="ps-community-nameplate-tile-name">{plate.name}</span>
                      {equipped && (
                        <span className="ps-community-nameplate-equipped" role="img" aria-label="Firma visual activa" title="Firma visual activa">
                          <Check size={15} strokeWidth={3}/>
                        </span>
                      )}
                      {applyingId === plate.id && <span className="ps-community-poster-applying">
                        <LoaderCircle size={17} className="animate-spin"/> Aplicando…
                      </span>}
                    </button>
                  </article>
                );
              })}
            </div>
          )}
          {loading && (
            <div className="ps-community-poster-collection-empty ps-community-poster-collection-loading" role="status" aria-live="polite">
              <PencilLoader className="ps-community-pencil-loader" style={{ width: "8rem", height: "8rem", color: "#E8EBF2" }} aria-hidden="true"/>
              <strong>Preparando firmas visuales</strong>
              <span>Estamos cargando tu colección</span>
            </div>
          )}
          {!loading && loadUnavailable && !plates.length && (
            <div className="ps-community-poster-collection-empty ps-community-collection-connection-error" role="alert" aria-live="assertive">
              <Film size={34} aria-hidden="true"/>
              <strong>Error de conexión</strong>
              <span>No se pudo cargar la colección de firmas visuales.</span>
              <button type="button" className="ps-community-poster-back" onClick={() => void refresh(false)}>
                <RotateCcw size={15}/> Reintentar
              </button>
            </div>
          )}
          {!loading && !loadUnavailable && !plates.length && (
            <div className="ps-community-poster-collection-empty" role="status">
              <Film size={30}/><strong>La colección está vacía</strong>
              <p>{canManage ? "Pulsa «Subir firma visual» para publicar la primera animación." : "Todavía no hay firmas visuales publicadas. Vuelve cuando el administrador agregue diseños."}</p>
            </div>
          )}
        </div>

        <footer className="ps-community-nameplate-footer">
          <button type="button" className="ps-community-nameplate-delete ps-community-delete3d"
            onClick={() => void deleteEquippedPlate()} disabled={!equippedId || busy}
            aria-label="Retirar la firma visual de tu perfil">
            <span className="ps-community-delete3d-top">
              {busy && equippedId ? <LoaderCircle size={15} className="animate-spin"/> : <Trash2 size={14}/>}
              <span>Delete</span>
            </span>
            <span className="ps-community-delete3d-bottom" aria-hidden="true"/>
            <span className="ps-community-delete3d-base" aria-hidden="true"/>
          </button>
          <button type="button" className="ps-community-poster-back" disabled={busy} onClick={closeCatalog}>Volver</button>
        </footer>
      </section>

      <style>{`
        .ps-community-nameplate-collection-modal{
          width:min(600px,calc(100vw - 32px))!important;max-width:600px!important;
          max-height:min(90vh,900px)!important;min-height:0!important;
          background:#050607!important;border-color:#171717!important;color:#f0f2f5!important;
        }
        .ps-community-nameplate-collection-modal>.ps-community-poster-collection-header,
        .ps-community-nameplate-collection-modal>.ps-community-nameplate-footer {
          background:#050607!important;border-color:#171717!important;
        }
        .ps-community-nameplate-content,
        .ps-community-nameplate-content>.ps-community-nameplate-grid,
        .ps-community-nameplate-card {
          background:#050607!important;
        }
        .ps-community-nameplate-content>.ps-community-poster-collection-loading,
        .ps-community-nameplate-collection-modal>.ps-community-poster-collection-loading {
          background:#050607!important;
        }
        .ps-community-nameplate-collection-modal .ps-community-poster-header-actions button {
          background:#080808!important;border-color:#202020!important;color:#f0f2f5!important;
          white-space:nowrap!important;min-width:34px!important;
        }
        /* The close square stays white with a black outline and X in either theme. */
        .ps-community-nameplate-collection-modal .ps-community-poster-header-actions button[aria-label="Cerrar colección"],
        .ps-community-nameplate-collection-modal .ps-community-poster-header-actions button[aria-label="Cerrar colección"]:hover,
        .ps-community-nameplate-collection-modal .ps-community-poster-header-actions button[aria-label="Cerrar colección"]:focus-visible,
        .ps-community-nameplate-collection-modal .ps-community-poster-header-actions button[aria-label="Cerrar colección"]:active {
          display:grid!important;flex:0 0 34px!important;width:34px!important;min-width:34px!important;
          height:34px!important;min-height:34px!important;padding:0!important;place-items:center!important;
          background:#fff!important;background-color:#fff!important;background-image:none!important;
          border:1px solid #15171b!important;border-radius:7px!important;color:#111318!important;
          opacity:1!important;visibility:visible!important;box-shadow:none!important;filter:none!important;
        }
        .ps-community-nameplate-collection-modal .ps-community-poster-header-actions button[aria-label="Cerrar colección"] svg {
          display:block!important;color:#111318!important;stroke:#111318!important;opacity:1!important;
        }
        .ps-community-nameplate-collection-modal .ps-community-poster-add-trigger {
          min-width:116px!important;padding-inline:10px!important;
        }
        .ps-community-nameplate-collection-modal .ps-community-nameplate-card,
        .ps-community-nameplate-collection-modal .ps-community-nameplate-tile,
        .ps-community-nameplate-collection-modal .ps-community-nameplate-admin-panel,
        .ps-community-nameplate-collection-modal .ps-community-nameplate-trim-editor,
        .ps-community-nameplate-collection-modal .ps-community-nameplate-frame-editor,
        .ps-community-nameplate-collection-modal .ps-community-nameplate-footer {
          background:#050607!important;border-color:#181818!important;
        }
        .ps-community-nameplate-collection-modal .ps-community-nameplate-tile {
          background-color:#050607!important;
        }
        .ps-community-nameplate-collection-modal .ps-community-nameplate-tile.is-selected {
          border-color:#292929!important;
        }
        .ps-community-nameplate-collection-modal .ps-community-nameplate-admin-panel input,
        .ps-community-nameplate-collection-modal .ps-community-nameplate-admin-panel select,
        .ps-community-nameplate-collection-modal .ps-community-nameplate-preview-actions button,
        .ps-community-nameplate-collection-modal .ps-community-nameplate-footer>.ps-community-poster-back {
          background:#080808!important;border-color:#202020!important;color:#e8e8e8!important;
        }
        .ps-community-nameplate-collection-modal .ps-community-nameplate-content>.ps-community-nameplate-grid {
          scrollbar-color:#202020 transparent!important;
        }
        .ps-community-nameplate-content>.ps-community-nameplate-grid{
          flex:1 1 auto!important;min-height:0!important;max-height:none!important;
          grid-template-columns:repeat(2,minmax(0,1fr))!important;align-content:start!important;
          gap:14px!important;margin:0!important;padding:4px 22px 20px!important;
          overflow-y:auto!important;overscroll-behavior:contain!important;
          scrollbar-width:thin!important;scrollbar-color:#454a56 transparent!important;
        }
        .ps-community-nameplate-content{
          position:relative!important;display:flex!important;flex:1 1 auto!important;
          min-height:240px!important;overflow:hidden!important;isolation:isolate!important;
        }
        .ps-community-nameplate-content>.ps-community-nameplate-grid{
          position:relative!important;flex:1 1 auto!important;width:100%!important;
          min-height:240px!important;max-height:none!important;
        }
        .ps-community-nameplate-content>.ps-community-nameplate-grid.is-preparing{
          visibility:hidden!important;opacity:0!important;pointer-events:none!important;
        }
        .ps-community-nameplate-content>.ps-community-poster-collection-loading{
          position:absolute!important;inset:0!important;z-index:5!important;
          display:flex!important;flex:1 1 auto!important;min-height:240px!important;
          margin:0!important;border:0!important;border-radius:0!important;
          background:#111318!important;box-shadow:none!important;
        }
        .ps-community-nameplate-tile{
          position:relative!important;display:block!important;width:100%!important;
          height:auto!important;min-height:88px!important;aspect-ratio:16/5!important;
          box-sizing:border-box!important;padding:0!important;overflow:hidden!important;
        }
        .ps-community-nameplate-tile video,
        .ps-community-nameplate-tile img{
          position:absolute!important;z-index:1!important;inset:0!important;display:block!important;
          width:100%!important;height:100%!important;object-fit:cover!important;
          object-position:center center!important;background:transparent!important;opacity:1!important;
          object-fit:cover!important;transform:none!important;pointer-events:none!important;
        }
        .ps-community-nameplate-tile video{
          object-position:var(--ps-nameplate-crop-position,50% 80%)!important;
          transform:var(--ps-nameplate-crop-transform,none)!important;
        }
        .ps-community-nameplate-video-error{
          position:absolute!important;z-index:2!important;inset:0!important;display:grid!important;
          place-items:center!important;background:rgb(15 18 24 / 92%)!important;
          color:#f0c2c2!important;font-size:11px!important;
        }
        .ps-community-nameplate-tile-name{
          position:absolute!important;z-index:2!important;right:0!important;bottom:0!important;left:0!important;
          padding:18px 9px 7px!important;background:linear-gradient(180deg,transparent,rgba(0,0,0,.76))!important;
          color:#f3f4f6!important;font-size:10px!important;font-weight:750!important;text-align:left!important;
          opacity:0!important;transition:opacity .14s ease!important;
        }
        .ps-community-nameplate-tile:hover .ps-community-nameplate-tile-name,
        .ps-community-nameplate-tile:focus-visible .ps-community-nameplate-tile-name,
        .ps-community-nameplate-tile.is-selected .ps-community-nameplate-tile-name{opacity:1!important;}
        .ps-community-nameplate-tile,
        .ps-community-nameplate-tile:focus,
        .ps-community-nameplate-tile:focus-visible,
        .ps-community-nameplate-tile.is-selected{
          outline:0!important;outline-offset:0!important;box-shadow:none!important;
        }
        .ps-community-nameplate-tile.is-selected{
          border:1px solid #59616e!important;
        }
        .ps-community-nameplate-equipped{
          position:absolute!important;z-index:3!important;top:9px!important;left:9px!important;
          display:grid!important;place-items:center!important;flex:0 0 28px!important;
          width:28px!important;min-width:28px!important;height:28px!important;min-height:28px!important;
          padding:0!important;border:2px solid #102319!important;border-radius:50%!important;
          background:#25a56b!important;color:#fff!important;
          box-shadow:0 0 0 1px rgb(126 238 169 / 78%),0 3px 10px rgb(0 0 0 / 42%)!important;
        }
        .ps-community-nameplate-equipped svg{
          display:block!important;width:15px!important;height:15px!important;
          filter:drop-shadow(0 1px 1px rgb(0 0 0 / 22%))!important;
        }
        .ps-community-nameplate-unlock{
          position:absolute!important;z-index:4!important;right:8px!important;bottom:8px!important;
          display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:5px!important;
          min-height:29px!important;padding:0 9px!important;border:1px solid #4d885e!important;
          border-radius:7px!important;background:rgba(25,67,41,.96)!important;color:#e5ffea!important;
          font-size:9px!important;font-weight:750!important;cursor:pointer!important;
          box-shadow:0 3px 12px rgba(0,0,0,.28)!important;
        }
        .ps-community-nameplate-unlock:disabled{opacity:.55!important;cursor:not-allowed!important;}
        .ps-community-nameplate-card{position:relative!important;overflow:visible!important;}
        .ps-community-nameplate-admin-panel .ps-community-poster-admin-fields{
          grid-template-columns:minmax(0,1fr) 110px minmax(0,auto) auto!important;
        }
        .ps-community-nameplate-trim-editor{
          display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:10px!important;
          align-items:stretch!important;margin-top:12px!important;padding:12px!important;
          border:1px solid #343b47!important;border-radius:11px!important;
          background:linear-gradient(145deg,#171a21,#111318)!important;
        }
        .ps-community-nameplate-trim-heading{display:flex!important;flex-direction:column!important;gap:3px!important}
        .ps-community-nameplate-trim-heading strong{font-size:12px!important;color:#e8edf5!important}
        .ps-community-nameplate-trim-heading span{font-size:10px!important;color:#929dac!important}
        .ps-community-nameplate-frame-editor{
          position:relative!important;width:100%!important;aspect-ratio:120/31!important;min-height:72px!important;
          overflow:hidden!important;border:1px solid #50596a!important;border-radius:9px!important;
          background:radial-gradient(ellipse at center,#242a36,#080a0e 78%)!important;
          cursor:grab!important;touch-action:none!important;user-select:none!important;
          box-shadow:inset 0 0 0 1px rgb(255 255 255 / 4%),0 6px 18px rgb(0 0 0 / 24%)!important;
        }
        .ps-community-nameplate-frame-editor:active{cursor:grabbing!important}
        .ps-community-nameplate-frame-editor>video{
          position:absolute!important;inset:0!important;width:100%!important;height:100%!important;
          max-height:none!important;object-fit:cover!important;background:#08090b!important;pointer-events:none!important;
        }
        .ps-community-nameplate-frame-editor::after{
          content:"";position:absolute!important;inset:0!important;pointer-events:none!important;
          border:1px solid rgb(255 255 255 / 8%)!important;border-radius:8px!important;
          box-shadow:inset 0 0 30px rgb(0 0 0 / 16%)!important;
        }
        .ps-community-nameplate-frame-label,.ps-community-nameplate-frame-hint{
          position:absolute!important;z-index:2!important;top:7px!important;padding:4px 7px!important;
          border:1px solid rgb(255 255 255 / 13%)!important;border-radius:5px!important;
          background:rgb(7 9 13 / 66%)!important;color:#e6eaf2!important;font-size:8px!important;
          font-weight:750!important;letter-spacing:.07em!important;pointer-events:none!important;
          backdrop-filter:blur(5px)!important;
        }
        .ps-community-nameplate-frame-label{left:7px!important}
        .ps-community-nameplate-frame-hint{right:7px!important;color:#b7c1d3!important;letter-spacing:0!important;font-weight:550!important}
        .ps-community-nameplate-preview-actions{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;flex-wrap:wrap!important}
        .ps-community-nameplate-preview-actions button{
          display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:6px!important;
          min-height:28px!important;padding:0 9px!important;border:1px solid #353e4d!important;
          border-radius:7px!important;background:#202630!important;color:#c9d2df!important;font-size:9px!important;
          font-weight:700!important;cursor:pointer!important;
        }
        .ps-community-nameplate-preview-actions button:hover:not(:disabled){border-color:#6578e9!important;background:#292f3c!important;color:#fff!important}
        .ps-community-nameplate-preview-actions button:disabled{opacity:.45!important;cursor:not-allowed!important}
        .ps-community-nameplate-crop-controls{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:9px!important}
        .ps-community-nameplate-crop-controls label,.ps-community-nameplate-trim-controls label{display:grid!important;gap:4px!important;color:#bac3d0!important;font-size:10px!important;min-width:0!important}
        .ps-community-nameplate-crop-controls label span,.ps-community-nameplate-trim-controls label span{display:flex!important;justify-content:space-between!important;gap:5px!important}
        .ps-community-nameplate-crop-controls b,.ps-community-nameplate-trim-controls b{color:#f2f4f7!important;font-variant-numeric:tabular-nums!important}
        .ps-community-nameplate-crop-controls input,.ps-community-nameplate-trim-controls input{width:100%!important;accent-color:#91a0ff!important}
        .ps-community-nameplate-trim-controls{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px 14px!important;padding-top:9px!important;border-top:1px solid #2d3440!important}
        .ps-community-nameplate-trim-controls>small{grid-column:1/-1!important;font-size:9px!important;color:#8f9aaa!important}
        .ps-community-nameplate-trim-heading.is-duration{grid-column:1/-1!important;}
        .ps-community-nameplate-trim-controls small{font-size:9px!important;color:#8f9aaa!important}

        .ps-community-nameplate-admin-panel select{
          min-width:0!important;height:36px!important;padding:0 8px!important;
          border:1px solid #3d4656!important;border-radius:7px!important;
          background:#202630!important;color:#e6eaf1!important;font-size:10px!important;
        }
        .ps-community-nameplate-feedback,.ps-community-nameplate-notice{
          flex:0 0 auto!important;margin:0 20px 10px!important;padding:8px 10px!important;
          border-radius:7px!important;font-size:10px!important;
        }
        .ps-community-nameplate-notice{
          border:1px solid #315a40!important;background:rgb(28 48 35 / 82%)!important;color:#b6e9c1!important;
        }
        .ps-community-nameplate-footer{
          display:flex!important;flex:0 0 auto!important;align-items:center!important;
          justify-content:space-between!important;gap:10px!important;min-height:52px!important;
          padding:10px 20px!important;border-top:0!important;background:#15161b!important;
        }
        .ps-community-nameplate-collection-modal>.ps-community-poster-collection-loading{
          border:0!important;outline:0!important;border-radius:0!important;
          background:transparent!important;box-shadow:none!important;
        }
        .ps-community-nameplate-collection-modal>.ps-community-poster-collection-loading>span{
          color:#aeb7c8!important;font-size:14px!important;font-weight:500!important;
        }
        .ps-community-nameplate-footer>.ps-community-nameplate-delete,
        .ps-community-nameplate-footer>.ps-community-poster-back{
          display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:7px!important;
          min-width:84px!important;min-height:34px!important;padding:0 13px!important;
          border:1px solid #454954!important;border-radius:8px!important;background:#2b2d31!important;
          color:#e4e6eb!important;font-size:11px!important;font-weight:700!important;cursor:pointer!important;
        }
        .ps-community-nameplate-footer>.ps-community-nameplate-delete{
          border-color:rgb(237 119 125 / 34%)!important;background:rgb(127 29 29 / 18%)!important;color:#ffb5ba!important;
        }
        .ps-community-nameplate-footer>.ps-community-nameplate-delete:disabled,
        .ps-community-nameplate-footer>.ps-community-poster-back:disabled{opacity:.4!important;cursor:not-allowed!important;}
        .ps-community-nameplate-footer>.ps-community-poster-back:hover:not(:disabled){
          border-color:#687cf2!important;background:#343844!important;
        }
        @media(max-width:520px){
          .ps-community-nameplate-content>.ps-community-nameplate-grid{padding:4px 14px 16px!important;gap:10px!important;}
          .ps-community-nameplate-admin-panel .ps-community-poster-admin-fields{grid-template-columns:1fr 1fr!important;}
          .ps-community-nameplate-admin-panel input[type=text]{grid-column:1/-1!important;}
          .ps-community-nameplate-trim-editor{grid-template-columns:1fr!important;padding:9px!important;}
          .ps-community-nameplate-frame-editor{min-height:64px!important;}
          .ps-community-nameplate-crop-controls{grid-template-columns:1fr!important;gap:7px!important;}
          .ps-community-nameplate-trim-controls{grid-template-columns:1fr!important;}
          .ps-community-nameplate-trim-controls>small{grid-column:1!important;}
        }
        /* From Uiverse.io by njesenberger - https://uiverse.io/njesenberger/thin-owl-11
           MIT License, Copyright (c) njesenberger (Nicolas Jesenberger) */
        .ps-community-nameplate-footer>.ps-community-nameplate-delete.ps-community-delete3d{
          -webkit-appearance:none!important;appearance:none!important;position:relative!important;isolation:isolate!important;
          z-index:0!important;display:inline-flex!important;align-items:stretch!important;justify-content:center!important;
          min-width:10em!important;width:auto!important;max-width:100%!important;min-height:48px!important;height:auto!important;
          box-sizing:border-box!important;padding:0 8px 12px!important;border:0!important;border-radius:0!important;
          background:transparent!important;color:#fff!important;box-shadow:none!important;font:inherit!important;
          font-size:11px!important;font-weight:750!important;line-height:1!important;cursor:pointer!important;
          overflow:visible!important;transition:none!important;
        }
        .ps-community-nameplate-footer>.ps-community-nameplate-delete.ps-community-delete3d .ps-community-delete3d-top{
          position:relative!important;z-index:0!important;display:flex!important;align-items:center!important;justify-content:center!important;
          gap:8px!important;padding:8px 16px!important;transform:translateY(0)!important;text-align:center!important;
          color:#fff!important;-webkit-text-fill-color:#fff!important;text-shadow:0 -1px rgb(0 0 0 / 25%)!important;transition:transform .2s ease!important;
          user-select:none!important;-webkit-user-select:none!important;white-space:nowrap!important;
        }
        :root:has(.community-page[data-community-surface="light"]) .ps-community-nameplate-footer>.ps-community-nameplate-delete.ps-community-delete3d .ps-community-delete3d-top,
        :root:has(.community-page[data-community-surface="light"]) .ps-community-nameplate-footer>.ps-community-nameplate-delete.ps-community-delete3d .ps-community-delete3d-top span,
        :root:has(.community-page[data-community-surface="light"]) .ps-community-nameplate-footer>.ps-community-nameplate-delete.ps-community-delete3d .ps-community-delete3d-top svg{
          color:#111318!important;-webkit-text-fill-color:#111318!important;stroke:#111318!important;text-shadow:none!important;
        }
        .ps-community-nameplate-footer>.ps-community-nameplate-delete.ps-community-delete3d .ps-community-delete3d-top::after{
          content:"";position:absolute!important;z-index:-1!important;inset:0!important;width:100%!important;height:100%!important;
          box-sizing:content-box!important;border-radius:4px!important;background-image:radial-gradient(#cd3f64,#9d3656)!important;
          box-shadow:inset 0 0 0 1px rgb(255 255 255 / 20%),0 1px 2px 1px rgb(255 255 255 / 20%)!important;
          transition:border-radius .2s ease,padding .2s ease,width .2s ease,transform .2s ease!important;
        }
        .ps-community-nameplate-footer>.ps-community-nameplate-delete.ps-community-delete3d .ps-community-delete3d-bottom{
          position:absolute!important;z-index:-1!important;bottom:4px!important;left:4px!important;
          width:calc(100% - 8px)!important;height:calc(100% - 10px)!important;box-sizing:content-box!important;
          padding-top:6px!important;border-radius:8px / 16px 16px 8px 8px!important;background-color:#803!important;
          background-image:radial-gradient(4px 8px at 4px calc(100% - 8px),rgb(255 255 255 / 25%),transparent),
            radial-gradient(4px 8px at calc(100% - 4px) calc(100% - 8px),rgb(255 255 255 / 25%),transparent),
            radial-gradient(16px at -4px 0,#fff,transparent),
            radial-gradient(16px at calc(100% + 4px) 0,#fff,transparent)!important;
          box-shadow:0 2px 3px rgb(0 0 0 / 50%),inset 0 -1px 3px 3px rgb(0 0 0 / 40%)!important;
          transition:border-radius .2s ease,padding-top .2s ease!important;
        }
        .ps-community-nameplate-footer>.ps-community-nameplate-delete.ps-community-delete3d .ps-community-delete3d-base{
          position:absolute!important;z-index:-2!important;top:4px!important;left:0!important;width:100%!important;
          height:calc(100% - 4px)!important;border-radius:12px!important;background:rgb(0 0 0 / 15%)!important;
          box-shadow:0 1px 1px rgb(255 255 255 / 75%),inset 0 2px 2px rgb(0 0 0 / 25%)!important;
        }
        .ps-community-nameplate-footer>.ps-community-nameplate-delete.ps-community-delete3d:active:not(:disabled) .ps-community-delete3d-top{transform:translateY(6px)!important;}
        .ps-community-nameplate-footer>.ps-community-nameplate-delete.ps-community-delete3d:active:not(:disabled) .ps-community-delete3d-top::after{border-radius:6px!important;padding:0 2px!important;}
        .ps-community-nameplate-footer>.ps-community-nameplate-delete.ps-community-delete3d:active:not(:disabled) .ps-community-delete3d-bottom{border-radius:10px 10px 8px 8px / 8px!important;padding-top:0!important;}
        .ps-community-nameplate-footer>.ps-community-nameplate-delete.ps-community-delete3d:disabled{opacity:.4!important;cursor:not-allowed!important;}
        @media(prefers-reduced-motion:reduce){
          .ps-community-nameplate-footer>.ps-community-nameplate-delete.ps-community-delete3d,
          .ps-community-nameplate-footer>.ps-community-nameplate-delete.ps-community-delete3d *{transition:none!important;}
        }

        /* The signature card should fit the thumbnail; remove the empty poster-card block below it. */
        .ps-community-nameplate-collection-modal .ps-community-nameplate-card {
          display:block!important;
          min-height:0!important;
          height:auto!important;
          padding:0!important;
          gap:0!important;
          align-self:start!important;
          background:transparent!important;
        }
        .ps-community-nameplate-collection-modal .ps-community-nameplate-card > .ps-community-nameplate-tile {
          display:block!important;
          margin:0!important;
        }

        /* Keep the signature gallery and its loading veil pure black. */
        .ps-community-nameplate-collection-modal,
        .ps-community-nameplate-collection-modal > .ps-community-poster-collection-header,
        .ps-community-nameplate-collection-modal > .ps-community-nameplate-content,
        .ps-community-nameplate-collection-modal > .ps-community-nameplate-footer,
        .ps-community-nameplate-content,
        .ps-community-nameplate-content > .ps-community-nameplate-grid,
        .ps-community-nameplate-content > .ps-community-poster-collection-loading,
        .ps-community-nameplate-collection-modal > .ps-community-poster-collection-loading,
        .ps-community-nameplate-card,
        .ps-community-nameplate-tile,
        .ps-community-nameplate-admin-panel {
          background:#000!important;
        }

      `}
      </style>
    </div>,
    document.body,
  );
}
