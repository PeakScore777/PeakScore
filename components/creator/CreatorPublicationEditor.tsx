"use client";

import { useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import {
  Check,
  ChevronDown,
  Eye,
  FileText,
  ImagePlus,
  LoaderCircle,
  LockKeyhole,
  Save,
  Undo2,
  Video,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase/browser";

type Publication = {
  id: string;
  title: string;
  description: string;
  content_type: "course" | "material";
  subject: string;
  access_type: "free" | "premium";
  visibility: "private" | "unlisted" | "public";
  publication_status: string;
  course_name: string | null;
  material_type: string | null;
  thumbnail_url: string | null;
  video_preview_url: string | null;
};

type Props = {
  item: Publication;
  onClose: () => void;
  onSaved: () => void;
};

const MAX_THUMBNAIL_BYTES = 2 * 1024 * 1024;
const ALLOWED_THUMBNAIL_TYPES = ["image/jpeg", "image/png", "image/webp"];

function createFilename(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const safeBase = file.name
    .replace(/\.[^.]+$/, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90) || "peakscore-thumbnail";
  return safeBase + "." + extension;
}

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function makeFrameFile(blob: Blob, title: string) {
  const safeTitle = title.trim().replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 70) || "peakscore-video";
  return new File([blob], safeTitle + "-miniatura.jpg", { type: "image/jpeg" });
}

export default function CreatorPublicationEditor({ item, onClose, onSaved }: Props) {
  const [savedValues, setSavedValues] = useState(() => ({
    title: item.title,
    description: item.description,
    visibility: item.visibility,
  }));
  const [savedThumbnailPreview, setSavedThumbnailPreview] = useState<string | null>(item.thumbnail_url);
  const [title, setTitle] = useState(item.title);
  const [description, setDescription] = useState(item.description);
  const [visibility, setVisibility] = useState<Publication["visibility"]>(item.visibility);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(item.thumbnail_url);
  const [saving, setSaving] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!thumbnailFile) return;
    const url = URL.createObjectURL(thumbnailFile);
    setThumbnailPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [thumbnailFile]);

  const hasChanges = title !== savedValues.title
    || description !== savedValues.description
    || visibility !== savedValues.visibility
    || Boolean(thumbnailFile);

  function resetChanges() {
    setTitle(savedValues.title);
    setDescription(savedValues.description);
    setVisibility(savedValues.visibility);
    setThumbnailFile(null);
    setThumbnailPreview(savedThumbnailPreview);
    setError("");
    setNotice("");
  }

  function handleThumbnailChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!file) return;
    if (!ALLOWED_THUMBNAIL_TYPES.includes(file.type) || file.size <= 0 || file.size > MAX_THUMBNAIL_BYTES) {
      setError("La miniatura debe ser JPG, PNG o WebP y pesar máximo 2 MB.");
      return;
    }
    setError("");
    setThumbnailFile(file);
  }

  async function captureVideoFrame() {
    if (!item.video_preview_url || capturing) return;
    setCapturing(true);
    setError("");
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    try {
      video.src = item.video_preview_url;
      video.load();
      await new Promise<void>((resolve, reject) => {
        if (video.readyState >= HTMLMediaElement.HAVE_METADATA) return resolve();
        video.addEventListener("loadedmetadata", () => resolve(), { once: true });
        video.addEventListener("error", () => reject(new Error("No se pudo leer el vídeo para extraer un fotograma.")), { once: true });
      });
      if (!Number.isFinite(video.duration) || video.duration <= 0) {
        throw new Error("El vídeo no tiene una duración válida.");
      }
      const point = Math.min(Math.max(video.duration * 0.2, 0.1), Math.max(video.duration - 0.05, 0.1));
      await new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("El vídeo tardó demasiado en preparar la miniatura.")), 12000);
        video.addEventListener("seeked", () => { window.clearTimeout(timeout); resolve(); }, { once: true });
        video.addEventListener("error", () => { window.clearTimeout(timeout); reject(new Error("No se pudo capturar el fotograma.")); }, { once: true });
        video.currentTime = point;
      });
      if (!video.videoWidth || !video.videoHeight) throw new Error("No se pudo obtener una imagen del vídeo.");
      const scale = Math.min(1, 960 / video.videoWidth);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("No se pudo preparar la miniatura.");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((value) => value ? resolve(value) : reject(new Error("No se pudo crear la miniatura.")), "image/jpeg", 0.9);
      });
      const file = makeFrameFile(blob, title);
      setThumbnailFile(file);
    } catch (captureError) {
      setError(captureError instanceof Error ? captureError.message : "No se pudo generar la miniatura.");
    } finally {
      video.pause();
      video.removeAttribute("src");
      video.load();
      setCapturing(false);
    }
  }

  async function uploadReplacementThumbnail(userId: string) {
    if (!thumbnailFile) return;
    const assetId = crypto.randomUUID();
    const filename = createFilename(thumbnailFile);
    const path = [userId, item.id, "thumbnail", assetId + "-" + filename].join("/");
    const { error: insertError } = await supabase.from("creator_content_assets").insert({
      id: assetId,
      content_id: item.id,
      owner_id: userId,
      asset_type: "thumbnail",
      bucket_id: "creator-content",
      object_path: path,
      original_filename: filename,
      mime_type: thumbnailFile.type,
      file_size_bytes: thumbnailFile.size,
    });
    if (insertError) throw insertError;

    const { error: reserveError } = await supabase.rpc("reserve_creator_content_upload", { p_asset_id: assetId });
    if (reserveError) throw reserveError;

    const { data: signedUpload, error: signedError } = await supabase.storage
      .from("creator-content")
      .createSignedUploadUrl(path);
    if (signedError || !signedUpload?.token) {
      throw signedError ?? new Error("No se pudo preparar la subida de la miniatura.");
    }

    const { error: uploadError } = await supabase.storage
      .from("creator-content")
      .uploadToSignedUrl(path, signedUpload.token, thumbnailFile, {
        contentType: thumbnailFile.type,
        upsert: false,
      });
    if (uploadError) throw uploadError;

    const { error: completeError } = await supabase.rpc("complete_creator_content_upload", { p_asset_id: assetId });
    if (completeError) throw completeError;

    const { data: previewData, error: previewError } = await supabase.storage
      .from("creator-content")
      .createSignedUrl(path, 60 * 60);
    if (previewError || !previewData?.signedUrl) {
      throw previewError ?? new Error("La miniatura se subió, pero no se pudo preparar la vista previa.");
    }

    await supabase.rpc("prune_creator_content_thumbnails", {
      p_content_id: item.id,
      p_keep_asset_id: assetId,
    });
    return previewData.signedUrl;
  }

  async function saveChanges() {
    if (saving || !hasChanges) return;
    if (title.trim().length < 3) {
      setError("El título debe tener al menos 3 caracteres.");
      return;
    }
    if (description.trim().length < 3) {
      setError("La descripción debe tener al menos 3 caracteres.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { data: userData, error: authError } = await supabase.auth.getUser();
      if (authError || !userData.user) throw new Error("Tu sesión no está disponible. Inicia sesión nuevamente.");
      const { error: updateError } = await supabase
        .from("creator_contents")
        .update({
          title: title.trim(),
          description: description.trim(),
          visibility,
        })
        .eq("id", item.id)
        .eq("owner_id", userData.user.id);
      if (updateError) throw updateError;

      let nextThumbnailPreview = thumbnailPreview;
      if (thumbnailFile) {
        nextThumbnailPreview = await uploadReplacementThumbnail(userData.user.id);
      }

      setSavedValues({ title: title.trim(), description: description.trim(), visibility });
      setSavedThumbnailPreview(nextThumbnailPreview);
      if (thumbnailFile) {
        setThumbnailFile(null);
        setThumbnailPreview(nextThumbnailPreview);
      }
      setNotice("Cambios guardados correctamente.");
      onSaved();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudieron guardar los cambios.");
    } finally {
      setSaving(false);
    }
  }

  const visibilityDescription = visibility === "private"
    ? "Solo tú puedes abrir esta publicación desde Creator Studio."
    : visibility === "unlisted"
      ? "No aparecerá en el Explorador. Comparte el enlace directo."
      : "Los estudiantes podrán encontrarla en el Explorador de PeakScore.";

  return (
    <div className="fixed inset-0 z-[10010] flex items-center justify-center bg-black/80 p-2 backdrop-blur-[3px] sm:p-5">
      <section role="dialog" aria-modal="true" aria-labelledby="creator-publication-editor-title" className="flex h-[min(900px,calc(100dvh-16px))] w-[min(1440px,calc(100vw-16px))] flex-col overflow-hidden rounded-[20px] border border-[#3b403c] bg-[#0b0d0b] text-[#edf1ed] shadow-[0_32px_110px_rgba(0,0,0,.7)] sm:h-[min(900px,calc(100dvh-40px))]">
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-[#292e2a] px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#8c988f]">PeakScore Creator</p>
            <h1 id="creator-publication-editor-title" className="mt-1 truncate text-lg font-extrabold tracking-[-.025em]">Detalles de la publicación</h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={resetChanges} disabled={!hasChanges || saving} className="hidden h-9 items-center gap-2 rounded-full border border-[#363d37] px-4 text-[11px] font-semibold text-[#c5cdc6] transition-colors hover:bg-[#1a201b] disabled:cursor-not-allowed disabled:opacity-35 sm:inline-flex">
              <Undo2 className="h-3.5 w-3.5" /> Deshacer cambios
            </button>
            <button type="button" onClick={() => void saveChanges()} disabled={!hasChanges || saving} className="inline-flex h-9 items-center gap-2 rounded-full bg-white px-5 text-[11px] font-bold text-[#151815] transition-colors hover:bg-[#e7ebe7] disabled:cursor-not-allowed disabled:opacity-35">
              {saving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {saving ? "Guardando" : "Guardar"}
            </button>
            <button type="button" onClick={onClose} disabled={saving} aria-label="Cerrar editor" className="inline-flex size-9 items-center justify-center rounded-lg text-[#b3bdb5] transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40">
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6">
          <div className="mx-auto grid max-w-[1240px] items-start gap-7 xl:grid-cols-[minmax(0,1fr)_390px]">
            <section className="min-w-0 space-y-6">
              <div>
                <label htmlFor="creator-edit-title" className="mb-2 block text-xs font-bold text-[#cbd3cc]">Título (obligatorio)</label>
                <input id="creator-edit-title" value={title} maxLength={100} onChange={(event) => setTitle(event.target.value.slice(0, 100))} className="h-[76px] w-full rounded-xl border border-[#3c433d] bg-[#101310] px-4 text-[17px] font-semibold text-white outline-none transition-colors placeholder:text-[#707a72] focus:border-[#9ba79d]" />
                <p className="mt-1.5 text-right text-[10px] tabular-nums text-[#778179]">{title.length}/100</p>
              </div>

              <div>
                <label htmlFor="creator-edit-description" className="mb-2 block text-xs font-bold text-[#cbd3cc]">Descripción</label>
                <textarea id="creator-edit-description" value={description} maxLength={5000} onChange={(event) => setDescription(event.target.value.slice(0, 5000))} rows={7} placeholder="Cuéntales a los estudiantes de qué trata este contenido..." className="min-h-[190px] w-full resize-y rounded-xl border border-[#3c433d] bg-[#101310] px-4 py-3 text-sm leading-6 text-white outline-none transition-colors placeholder:text-[#707a72] focus:border-[#9ba79d]" />
                <p className="mt-1.5 text-right text-[10px] tabular-nums text-[#778179]">{description.length}/5000</p>
              </div>

              <div>
                <div className="mb-3">
                  <h2 className="text-sm font-extrabold text-[#e9eee9]">Miniatura</h2>
                  <p className="mt-1 text-xs text-[#89948c]">Elige una portada clara que identifique esta publicación.</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="group flex min-h-[112px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#58615a] bg-[#111512] px-4 py-4 text-center transition-colors hover:border-[#a9b4aa] hover:bg-[#171d18]">
                    <ImagePlus className="h-6 w-6 text-[#d5ddd6]" strokeWidth={1.7} />
                    <span className="text-xs font-semibold text-[#e0e6e0]">Subir miniatura</span>
                    <span className="text-[10px] text-[#859087]">JPG, PNG o WebP · Máximo 2 MB</span>
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleThumbnailChange} disabled={saving} className="sr-only" />
                  </label>
                  <button type="button" onClick={() => void captureVideoFrame()} disabled={!item.video_preview_url || capturing || saving} className="flex min-h-[112px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#58615a] bg-[#111512] px-4 py-4 text-center transition-colors hover:border-[#a9b4aa] hover:bg-[#171d18] disabled:cursor-not-allowed disabled:opacity-35">
                    {capturing ? <LoaderCircle className="h-6 w-6 animate-spin text-white" /> : <Video className="h-6 w-6 text-[#d5ddd6]" strokeWidth={1.7} />}
                    <span className="text-xs font-semibold text-[#e0e6e0]">Capturar fotograma del vídeo</span>
                    <span className="text-[10px] text-[#859087]">Crear portada desde la clase</span>
                  </button>
                </div>
                {thumbnailPreview && (
                  <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-[#303832] bg-[#111512] p-3">
                    <img src={thumbnailPreview} alt="Vista previa de la miniatura" className="aspect-video w-[170px] rounded-lg border border-[#3a433c] object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[#e2e8e2]">{thumbnailFile?.name ?? "Miniatura actual"}</p>
                      <p className="mt-1 text-[10px] text-[#87938a]">{thumbnailFile ? formatBytes(thumbnailFile.size) + " · Lista para guardar" : "Portada que verán los estudiantes"}</p>
                      {thumbnailFile && <button type="button" onClick={() => { setThumbnailFile(null); setThumbnailPreview(item.thumbnail_url); }} className="mt-2 text-[10px] font-semibold text-[#c2c9c3] hover:text-white">Descartar nueva miniatura</button>}
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#303832] bg-[#111512] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[#e8eee8]">Información del contenido</h2>
                    <p className="mt-1 text-xs text-[#8c978e]">{item.content_type === "course" ? item.course_name || "Curso en vídeo" : item.material_type || "Material ICFES"} · {item.subject}</p>
                  </div>
                  <span className="rounded-full border border-[#424a43] px-3 py-1 text-[10px] font-semibold text-[#b7c0b8]">{item.access_type === "premium" ? "Premium" : "Gratis"}</span>
                </div>
              </div>
            </section>

            <aside className="min-w-0 space-y-4">
              <div className="overflow-hidden rounded-xl border border-[#3b433c] bg-[#151a16]">
                <div className="aspect-video bg-black">
                  {item.content_type === "course" && item.video_preview_url ? (
                    <video src={item.video_preview_url} poster={thumbnailPreview ?? undefined} controls playsInline preload="metadata" className="h-full w-full object-contain" aria-label="Vista previa del vídeo" />
                  ) : thumbnailPreview ? (
                    <img src={thumbnailPreview} alt="Portada del contenido" className="h-full w-full object-contain" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[#727d74]"><FileText className="h-10 w-10" /></div>
                  )}
                </div>
                <div className="space-y-3 p-4">
                  <p className="text-[9px] font-bold uppercase tracking-[.16em] text-[#849087]">Vista previa</p>
                  <h2 className="line-clamp-2 text-sm font-bold text-white">{title.trim() || "Título de la publicación"}</h2>
                  <p className="line-clamp-2 text-xs leading-5 text-[#98a29a]">{description.trim() || "La descripción aparecerá aquí."}</p>
                  <div className="flex items-center gap-2 border-t border-[#303832] pt-3 text-[10px] text-[#a3ada4]">
                    <span>{item.subject}</span><span className="text-[#5c675e]">·</span><span>{item.access_type === "premium" ? "Premium" : "Gratis"}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#3b433c] bg-[#111512] p-4">
                <div className="flex items-center gap-2">
                  <Eye className="h-4 w-4 text-[#c6cec7]" />
                  <h2 className="text-sm font-bold text-[#e8eee8]">Visibilidad</h2>
                </div>
                <label htmlFor="creator-edit-visibility" className="mt-4 block text-[10px] font-semibold text-[#98a49a]">Quién puede ver esta publicación</label>
                <div className="relative mt-2">
                  <select id="creator-edit-visibility" value={visibility} onChange={(event) => setVisibility(event.target.value as Publication["visibility"])} disabled={saving || item.publication_status === "pending_review" || item.publication_status === "private"} className="h-11 w-full appearance-none rounded-lg border border-[#3c443d] bg-[#171d18] px-3 pr-9 text-xs font-semibold text-white outline-none transition-colors focus:border-[#a5b0a6]">
                    {item.publication_status !== "scheduled" && <option value="private">Privado</option>}
                    <option value="unlisted">No listado</option>
                    <option value="public">Público</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9ca69d]" />
                </div>
                <p className="mt-3 text-[11px] leading-5 text-[#929e94]">{item.publication_status === "private" ? "Esta publicación se guardó como privada. Para hacerla visible, vuelve a iniciar el proceso de publicación." : item.publication_status === "pending_review" ? "La visibilidad está bloqueada mientras se completa la revisión comercial." : visibilityDescription}</p>
                <div className="mt-4 flex items-start gap-2 border-t border-[#2d352e] pt-3 text-[10px] leading-4 text-[#7f8a81]">
                  <LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  La visibilidad no cambia el estado de aprobación comercial ni publica un borrador automáticamente.
                </div>
              </div>
            </aside>
          </div>

          {(error || notice) && (
            <div className="mx-auto mt-5 max-w-[1240px]">
              {error && <p role="alert" className="rounded-lg border border-[#70403c] bg-[#291b1a] px-4 py-3 text-xs text-[#efb7b0]">{error}</p>}
              {notice && <p role="status" className="rounded-lg border border-[#435a47] bg-[#151d17] px-4 py-3 text-xs text-[#cad9cc]">{notice}</p>}
            </div>
          )}
        </div>
        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-[#292e2a] bg-[#090b09] px-5 py-3 sm:px-7">
          <p className="hidden text-[10px] text-[#7e897f] sm:block">Los cambios se aplican a esta publicación.</p>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={resetChanges} disabled={!hasChanges || saving} className="inline-flex h-10 items-center gap-2 rounded-full border border-[#3a423b] px-4 text-xs font-semibold text-[#c3ccc4] transition-colors hover:bg-[#171d18] disabled:opacity-35 sm:hidden">
              <Undo2 className="h-3.5 w-3.5" /> Deshacer
            </button>
            <button type="button" onClick={onClose} disabled={saving} className="inline-flex h-10 items-center rounded-full border border-[#3d453e] px-5 text-xs font-semibold text-[#c7d0c8] transition-colors hover:bg-[#171d18] disabled:opacity-35">Cerrar</button>
            <button type="button" onClick={() => void saveChanges()} disabled={!hasChanges || saving} className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-6 text-xs font-bold text-[#151815] transition-colors hover:bg-[#e7ebe7] disabled:cursor-not-allowed disabled:opacity-35">
              {saving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              Guardar cambios
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
