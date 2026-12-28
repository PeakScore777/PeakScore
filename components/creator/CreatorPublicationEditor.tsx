"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import {
  Check,
  ChevronDown,
  FileText,
  ImagePlus,
  LoaderCircle,
  Undo2,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase/browser";
import { createBlurredPremiumThumbnail } from "@/lib/creator/premium-thumbnail";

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
  premium_preview_path: string | null;
  video_preview_url: string | null;
  thumbnail_preview_generated?: boolean;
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

async function extractVideoFrameBlob(videoUrl: string): Promise<Blob> {
  const video = document.createElement("video");
  video.crossOrigin = "anonymous";
  video.preload = "metadata";
  video.muted = true;
  video.playsInline = true;

  const waitFor = (eventName: string, message: string, timeoutMs = 12000) => new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error(message));
    }, timeoutMs);
    const cleanup = () => {
      window.clearTimeout(timeout);
      video.removeEventListener(eventName, onReady);
      video.removeEventListener("error", onError);
    };
    const onReady = () => { cleanup(); resolve(); };
    const onError = () => { cleanup(); reject(new Error(message)); };
    video.addEventListener(eventName, onReady, { once: true });
    video.addEventListener("error", onError, { once: true });
  });

  try {
    video.src = videoUrl;
    video.load();
    if (video.readyState < HTMLMediaElement.HAVE_METADATA) {
      await waitFor("loadedmetadata", "No se pudo leer el vídeo para extraer un fotograma.");
    }
    if (!Number.isFinite(video.duration) || video.duration <= 0) {
      throw new Error("El vídeo no tiene una duración válida.");
    }

    const point = Math.min(Math.max(video.duration * 0.2, 0.1), Math.max(video.duration - 0.05, 0.1));
    const seeked = waitFor("seeked", "El vídeo tardó demasiado en preparar la miniatura.");
    video.currentTime = point;
    await seeked;

    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      await waitFor("loadeddata", "No se pudo cargar el fotograma del vídeo.");
    }
    if (!video.videoWidth || !video.videoHeight) {
      throw new Error("No se pudo obtener una imagen del vídeo.");
    }

    const scale = Math.min(1, 960 / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No se pudo preparar la miniatura.");
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("No se pudo crear la miniatura.")), "image/jpeg", 0.9);
    });
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("No se pudo preparar la vista previa."));
    reader.onerror = () => reject(new Error("No se pudo preparar la vista previa."));
    reader.readAsDataURL(blob);
  });
}

export default function CreatorPublicationEditor({ item, onClose, onSaved }: Props) {
  const [savedValues, setSavedValues] = useState(() => ({
    title: item.title,
    description: item.description,
    visibility: item.visibility,
    access_type: item.access_type,
  }));
  const [savedThumbnailPreview, setSavedThumbnailPreview] = useState<string | null>(item.thumbnail_url);
  const [savedPremiumPreviewPath, setSavedPremiumPreviewPath] = useState<string | null>(item.premium_preview_path);
  const [premiumPreviewPath, setPremiumPreviewPath] = useState<string | null>(item.premium_preview_path);
  const [title, setTitle] = useState(item.title);
  const [description, setDescription] = useState(item.description);
  const [visibility, setVisibility] = useState<Publication["visibility"]>(item.visibility);
  const [accessType, setAccessType] = useState<Publication["access_type"]>(item.access_type);
  const [publicationStatus, setPublicationStatus] = useState(item.publication_status);
  const [savedPublicationStatus, setSavedPublicationStatus] = useState(item.publication_status);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(item.thumbnail_url);
  const [autoPosterPreview, setAutoPosterPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [attemptedExit, setAttemptedExit] = useState(false);
  const [visibilityMenuOpen, setVisibilityMenuOpen] = useState(false);
  const [accessMenuOpen, setAccessMenuOpen] = useState(false);
  const visibilityMenuRef = useRef<HTMLDivElement>(null);
  const accessMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!thumbnailFile) return;
    const url = URL.createObjectURL(thumbnailFile);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- make the selected thumbnail File previewable.
    setThumbnailPreview(url);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- an uploaded thumbnail supersedes the generated video poster.
    setAutoPosterPreview(null);
    return () => URL.revokeObjectURL(url);
  }, [thumbnailFile]);

  useEffect(() => {
    if (thumbnailPreview || thumbnailFile || item.content_type !== "course" || !item.video_preview_url) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear the generated poster when the source no longer qualifies.
      setAutoPosterPreview(null);
      return;
    }

    let cancelled = false;
    void extractVideoFrameBlob(item.video_preview_url)
      .then(blobToDataUrl)
      .then((dataUrl) => {
        if (!cancelled) setAutoPosterPreview(dataUrl);
      })
      .catch(() => {
        // La reproducción del vídeo sigue disponible aunque falle el fotograma automático.
      });

    return () => { cancelled = true; };
  }, [item.content_type, item.video_preview_url, thumbnailFile, thumbnailPreview]);

  const hasChanges = title !== savedValues.title
    || description !== savedValues.description
    || visibility !== savedValues.visibility
    || accessType !== savedValues.access_type
    || Boolean(thumbnailFile)
    || (item.content_type === "course" && accessType === "premium" && !premiumPreviewPath);

  function resetChanges() {
    setTitle(savedValues.title);
    setDescription(savedValues.description);
    setVisibility(savedValues.visibility);
    setAccessType(savedValues.access_type);
    setPremiumPreviewPath(savedPremiumPreviewPath);
    setPublicationStatus(savedPublicationStatus);
    setThumbnailFile(null);
    setThumbnailPreview(savedThumbnailPreview);
    setAutoPosterPreview(null);
    setError("");
    setAttemptedExit(false);
    setVisibilityMenuOpen(false);
    setAccessMenuOpen(false);
  }

  function requestClose() {
    if (saving) return;
    if (hasChanges) {
      setAttemptedExit(true);
      setVisibilityMenuOpen(false);
      setAccessMenuOpen(false);
      return;
    }
    onClose();
  }

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      if (visibilityMenuOpen || accessMenuOpen) {
        setVisibilityMenuOpen(false);
        setAccessMenuOpen(false);
        return;
      }
      if (saving) return;
      if (hasChanges) {
        setAttemptedExit(true);
        return;
      }
      onClose();
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [accessMenuOpen, hasChanges, onClose, saving, visibilityMenuOpen]);

  useEffect(() => {
    function handleOutsidePointer(event: PointerEvent) {
      if (!visibilityMenuRef.current?.contains(event.target as Node)) {
        setVisibilityMenuOpen(false);
      }
      if (!accessMenuRef.current?.contains(event.target as Node)) {
        setAccessMenuOpen(false);
      }
    }
    document.addEventListener("pointerdown", handleOutsidePointer);
    return () => document.removeEventListener("pointerdown", handleOutsidePointer);
  }, []);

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

  async function uploadReplacementThumbnail(
    userId: string,
    nextAccessType: Publication["access_type"],
    nextPublicationStatus: string,
  ): Promise<string> {
    if (!thumbnailFile) {
      throw new Error("Selecciona una miniatura antes de guardarla.");
    }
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

    const isPublicFreePublication = nextPublicationStatus === "published"
      && nextAccessType === "free"
      && visibility === "public";

    let previewUrl: string;
    if (isPublicFreePublication) {
      const { error: publicCopyError } = await supabase.storage
        .from("creator-public-thumbnails")
        .upload(path, thumbnailFile, {
          contentType: thumbnailFile.type,
          cacheControl: "31536000",
          upsert: false,
        });
      if (publicCopyError) {
        throw new Error("La miniatura privada se guardó, pero no se pudo preparar su copia rápida.");
      }
      previewUrl = supabase.storage.from("creator-public-thumbnails").getPublicUrl(path).data.publicUrl;
    } else {
      const { data: previewData, error: previewError } = await supabase.storage
        .from("creator-content")
        .createSignedUrl(path, 60 * 60);
      if (previewError || !previewData?.signedUrl) {
        throw previewError ?? new Error("La miniatura se subió, pero no se pudo preparar la vista previa.");
      }
      previewUrl = previewData.signedUrl;
    }

    await supabase.rpc("prune_creator_content_thumbnails", {
      p_content_id: item.id,
      p_keep_asset_id: assetId,
    });
    return previewUrl;
  }

  async function ensureExistingThumbnailInPublicCdn(
    userId: string,
    nextAccessType: Publication["access_type"],
    nextPublicationStatus: string,
  ) {
    if (
      nextPublicationStatus !== "published"
      || nextAccessType !== "free"
      || visibility !== "public"
    ) {
      return item.thumbnail_url;
    }

    const { data: assets, error: assetError } = await supabase
      .from("creator_content_assets")
      .select("object_path,mime_type")
      .eq("content_id", item.id)
      .eq("owner_id", userId)
      .eq("asset_type", "thumbnail")
      .eq("upload_status", "uploaded")
      .order("created_at", { ascending: false })
      .limit(1);

    if (assetError) throw assetError;
    const asset = assets?.[0];
    if (!asset?.object_path) return item.thumbnail_url;

    const { data: imageFile, error: downloadError } = await supabase.storage
      .from("creator-content")
      .download(asset.object_path);
    if (downloadError || !imageFile) {
      throw downloadError ?? new Error("No se pudo recuperar la miniatura original.");
    }

    const { error: publicCopyError } = await supabase.storage
      .from("creator-public-thumbnails")
      .upload(asset.object_path, imageFile, {
        contentType: asset.mime_type || imageFile.type || "image/webp",
        cacheControl: "31536000",
        upsert: true,
      });
    if (publicCopyError) throw publicCopyError;

    return supabase.storage.from("creator-public-thumbnails").getPublicUrl(asset.object_path).data.publicUrl;
  }

  async function removePublicThumbnailCopies(userId: string) {
    const { data: assets, error: assetsError } = await supabase
      .from("creator_content_assets")
      .select("object_path,mime_type")
      .eq("content_id", item.id)
      .eq("owner_id", userId)
      .eq("asset_type", "thumbnail")
      .eq("upload_status", "uploaded");

    if (assetsError) throw assetsError;

    const publicAssets = (assets ?? []).filter((asset) => Boolean(asset.object_path));
    const paths = Array.from(new Set(publicAssets.map((asset) => asset.object_path)));
    if (paths.length === 0) return [];

    // Storage files must be deleted through the Storage API. The existing
    // database trigger only attempts its legacy DELETE after these rows are gone.
    const { error: removeError } = await supabase.storage
      .from("creator-public-thumbnails")
      .remove(paths);
    if (removeError) {
      // Storage may report a failed batch after processing some objects. Restore
      // every source so the still-public publication keeps its thumbnail intact.
      const restoreErrors = await restorePublicThumbnailCopies(publicAssets);
      const detail = typeof removeError.message === "string" ? removeError.message : "Error de Storage";
      throw new Error(restoreErrors.length > 0
        ? detail + " No se pudieron restaurar todas las miniaturas públicas."
        : detail);
    }
    return publicAssets;
  }

  async function restorePublicThumbnailCopies(
    assets: Array<{ object_path: string; mime_type: string | null }>,
  ) {
    const restorationErrors: string[] = [];

    for (const asset of assets) {
      const { data: sourceFile, error: downloadError } = await supabase.storage
        .from("creator-content")
        .download(asset.object_path);
      if (downloadError || !sourceFile) {
        restorationErrors.push(asset.object_path);
        continue;
      }

      const { error: uploadError } = await supabase.storage
        .from("creator-public-thumbnails")
        .upload(asset.object_path, sourceFile, {
          contentType: asset.mime_type || sourceFile.type || "image/jpeg",
          cacheControl: "31536000",
          upsert: true,
        });
      if (uploadError) restorationErrors.push(asset.object_path);
    }

    return restorationErrors;
  }

  async function uploadBlurredPremiumPreview(userId: string, source: Blob): Promise<string> {
    const blurredFile = await createBlurredPremiumThumbnail(source);
    const path = [userId, item.id, "premium-preview", crypto.randomUUID() + ".webp"].join("/");
    const { error: uploadError } = await supabase.storage
      .from("creator-public-thumbnails")
      .upload(path, blurredFile, {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: false,
      });
    if (uploadError) throw uploadError;
    return path;
  }

  async function getPremiumPreviewSource(): Promise<Blob> {
    if (thumbnailFile) return thumbnailFile;
    const sourceUrl = thumbnailPreview ?? autoPosterPreview ?? item.thumbnail_url;
    if (sourceUrl) {
      const response = await fetch(sourceUrl, { cache: "no-store" });
      if (!response.ok) throw new Error("No se pudo recuperar la miniatura para crear su vista Premium.");
      return response.blob();
    }
    if (item.video_preview_url) return extractVideoFrameBlob(item.video_preview_url);
    throw new Error("Sube una miniatura para mostrar la vista previa Premium del video.");
  }

  function getPublicationSaveError(error: unknown) {
    if (error && typeof error === "object") {
      const candidate = error as { message?: unknown; code?: unknown };
      const code = typeof candidate.code === "string" ? candidate.code : "";
      if (code === "42501" || code === "PGRST301") {
        return "No tienes permiso para editar esta publicación. Recarga Creator e inténtalo de nuevo.";
      }
      if (code === "creator_visibility_locked") {
        return "La visibilidad está bloqueada mientras se completa la revisión comercial.";
      }
      if (code === "premium_preview_required") {
        return "No se pudo preparar la miniatura desenfocada. Vuelve a guardar la publicación.";
      }
      if (typeof candidate.message === "string" && candidate.message.trim()) {
        return candidate.message;
      }
    }
    if (error instanceof Error && error.message.trim()) return error.message;
    return "No se pudieron guardar los cambios. Comprueba tu conexión e inténtalo de nuevo.";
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
    let removedPublicThumbnailAssets: Array<{ object_path: string; mime_type: string | null }> = [];
    let newlyUploadedPremiumPreviewPath: string | null = null;
    try {
      const { data: userData, error: authError } = await supabase.auth.getUser();
      if (authError || !userData.user) throw new Error("Tu sesión no está disponible. Inicia sesión nuevamente.");

      const wasPublicFreePublication = savedPublicationStatus === "published"
        && savedValues.access_type === "free"
        && savedValues.visibility === "public";
      const willRemainPublicFree = accessType === "free" && visibility === "public";
      if (wasPublicFreePublication && !willRemainPublicFree) {
        removedPublicThumbnailAssets = await removePublicThumbnailCopies(userData.user.id);
      }

      let nextThumbnailPreview = thumbnailPreview;
      if (thumbnailFile) {
        nextThumbnailPreview = await uploadReplacementThumbnail(userData.user.id, accessType, "draft");
      }

      let nextPremiumPreviewPath = accessType === "premium" && item.content_type === "course"
        ? item.premium_preview_path
        : null;
      if (accessType === "premium" && item.content_type === "course" && (thumbnailFile || !nextPremiumPreviewPath)) {
        const source = await getPremiumPreviewSource();
        newlyUploadedPremiumPreviewPath = await uploadBlurredPremiumPreview(userData.user.id, source);
        nextPremiumPreviewPath = newlyUploadedPremiumPreviewPath;
        const { error: previewPathError } = await supabase.rpc("set_creator_premium_preview_path", {
          p_content_id: item.id,
          p_preview_path: nextPremiumPreviewPath,
        });
        if (previewPathError) throw previewPathError;
      }

      const { data: savedPublication, error: updateError } = await supabase.rpc("update_creator_publication_details", {
        p_content_id: item.id,
        p_title: title.trim(),
        p_description: description.trim(),
        p_visibility: visibility,
        p_access_type: accessType,
      });
      if (updateError) throw updateError;

      const savedResult = (Array.isArray(savedPublication) ? savedPublication[0] : savedPublication) as {
        publication_status?: string;
      } | null;
      const nextPublicationStatus = savedResult?.publication_status ?? publicationStatus;
      setPublicationStatus(nextPublicationStatus);

      if (
        nextPublicationStatus === "published"
        && accessType === "free"
        && visibility === "public"
      ) {
        nextThumbnailPreview = await ensureExistingThumbnailInPublicCdn(userData.user.id, accessType, nextPublicationStatus);
      }

      if (accessType === "free" && item.premium_preview_path) {
        const { error: oldPreviewCleanupError } = await supabase.storage
          .from("creator-public-thumbnails")
          .remove([item.premium_preview_path]);
        if (oldPreviewCleanupError) {
          console.warn("[CreatorPublicationEditor] Could not remove an unused blurred Premium preview.", oldPreviewCleanupError);
        }
      }

      setSavedValues({ title: title.trim(), description: description.trim(), visibility, access_type: accessType });
      setSavedPublicationStatus(nextPublicationStatus);
      setSavedPremiumPreviewPath(nextPremiumPreviewPath);
      setPremiumPreviewPath(nextPremiumPreviewPath);
      setSavedThumbnailPreview(nextThumbnailPreview);
      if (thumbnailFile) {
        setThumbnailFile(null);
        setThumbnailPreview(nextThumbnailPreview);
      }
      setAttemptedExit(false);
      onSaved();
    } catch (saveError) {
      let message = getPublicationSaveError(saveError);
      if (newlyUploadedPremiumPreviewPath) {
        await supabase.rpc("set_creator_premium_preview_path", {
          p_content_id: item.id,
          p_preview_path: item.premium_preview_path ?? null,
        });
        await supabase.storage.from("creator-public-thumbnails").remove([newlyUploadedPremiumPreviewPath]);
      }
      if (removedPublicThumbnailAssets.length > 0) {
        const restoreErrors = await restorePublicThumbnailCopies(removedPublicThumbnailAssets);
        if (restoreErrors.length > 0) {
          message += " No se pudo restaurar alguna miniatura pública; vuelve a subirla desde el editor si no aparece en Mira y aprende.";
        }
      }
      setError(message);
    } finally {
      setSaving(false);
    }
  }

  const visibilityDisabled = saving || accessType === "premium" || publicationStatus === "pending_review" || publicationStatus === "private";
  const visibilityOptions: Array<{ value: Publication["visibility"]; label: string; detail: string }> = [
    ...(publicationStatus !== "scheduled" ? [{ value: "private" as const, label: "Privado", detail: "Solo tú puedes acceder" }] : []),
    { value: "unlisted", label: "Solo con enlace", detail: "Acceso mediante enlace" },
    { value: "public", label: "Público", detail: "Visible en Mira y aprende" },
  ];

  const visibilityDescription = accessType === "premium"
    ? item.content_type === "course"
      ? "El video aparecerá en la sección Premium del perfil del profesor y no se mostrará en Explorador."
      : "El material Premium conserva su acceso protegido para estudiantes."
    : visibility === "private"
      ? "Solo tú puedes abrir esta publicación desde Creator Studio."
      : visibility === "unlisted"
        ? "No aparecerá en Mira y aprende. Comparte el enlace directo."
        : "Los estudiantes podrán encontrarla en Mira y aprende.";

  return (
    <div className="fixed inset-0 z-[10010] flex items-center justify-center bg-black/80 p-2 backdrop-blur-[3px] sm:p-5">
      <style>{`
        @keyframes ps-unsaved-shake {
          0%, 100% { transform: translateX(0); }
          18%, 54%, 86% { transform: translateX(-5px); }
          36%, 70% { transform: translateX(5px); }
        }
        @keyframes peakscore-premium-border-shift {
          0% { background-position: 0 0, 0% 50%; }
          50% { background-position: 0 0, 100% 50%; }
          100% { background-position: 0 0, 0% 50%; }
        }
        @keyframes peakscore-premium-text-shift {
          0% { background-position: 0% 50%; }
          100% { background-position: 300% 50%; }
        }
        .creator-premium-word {
          background-image: linear-gradient(90deg, #b17c11, #d84e84, #805bd3, #238ec2, #168d6a, #bb8b1b, #b17c11);
          background-size: 300% 100%;
          animation: peakscore-premium-text-shift 5s linear infinite;
          background-clip: text;
          -webkit-background-clip: text;
          color: transparent;
          -webkit-text-fill-color: transparent;
        }
        @media (prefers-reduced-motion: reduce) {
          .ps-unsaved-shake,
          .creator-premium-word,
          .creator-premium-access { animation: none !important; }
        }
      `}</style>
      <section role="dialog" aria-modal="true" aria-labelledby="creator-publication-editor-title" className={"flex h-[min(820px,calc(100dvh-24px))] w-[min(1320px,calc(100vw-24px))] flex-col overflow-hidden rounded-[20px] border bg-[#080808] text-[#edf1ed] shadow-[0_32px_110px_rgba(0,0,0,.7)] transition-[border-color,box-shadow] duration-200 " + (attemptedExit ? "border-[#e34b4b] shadow-[0_0_0_1px_rgba(227,75,75,.45),0_0_28px_rgba(227,75,75,.13),0_32px_110px_rgba(0,0,0,.7)] ps-unsaved-shake animate-[ps-unsaved-shake_480ms_ease-in-out]" : "border-[#3e3e3e]") + " sm:h-[min(820px,calc(100dvh-48px))]"}>
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-[#292929] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h1 id="creator-publication-editor-title" className="mt-1 truncate text-lg font-extrabold tracking-[-.025em]">Detalles de la publicación</h1>
          </div>
          <button type="button" onClick={requestClose} disabled={saving} aria-label="Cerrar editor" className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-[#b3bdb5] transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto bg-transparent px-4 py-4 sm:px-5 sm:py-5 [scrollbar-width:thin] [scrollbar-color:#777_transparent] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#777] [&::-webkit-scrollbar-thumb:hover]:bg-[#999]">
          <div className="mx-auto grid max-w-[1180px] items-start gap-5 xl:grid-cols-[minmax(0,1fr)_390px]">
            <section className="min-w-0 space-y-4">
              <div>
                <label htmlFor="creator-edit-title" className="mb-2 block text-xs font-bold text-[#cbd3cc]">Título (obligatorio)</label>
                <input id="creator-edit-title" value={title} maxLength={100} onChange={(event) => setTitle(event.target.value.slice(0, 100))} className="h-[62px] w-full rounded-xl border border-[#3c3c3c] bg-[#101010] px-4 text-[17px] font-semibold text-white outline-none transition-colors placeholder:text-[#707a72] focus:border-[#9ba79d]" />
                <p className="mt-1.5 text-right text-[10px] tabular-nums text-[#778179]">{title.length}/100</p>
              </div>

              <div>
                <label htmlFor="creator-edit-description" className="mb-2 block text-xs font-bold text-[#cbd3cc]">Descripción</label>
                <textarea id="creator-edit-description" value={description} maxLength={5000} onChange={(event) => setDescription(event.target.value.slice(0, 5000))} rows={5} placeholder="Cuéntales a los estudiantes de qué trata este contenido..." className="min-h-[145px] w-full resize-y rounded-xl border border-[#3c3c3c] bg-[#101010] px-4 py-3 text-sm leading-6 text-white outline-none transition-colors placeholder:text-[#707a72] focus:border-[#9ba79d]" />
                <p className="mt-1.5 text-right text-[10px] tabular-nums text-[#778179]">{description.length}/5000</p>
              </div>

              <div>
                <div className="mb-3">
                  <h2 className="text-sm font-extrabold text-[#e9eee9]">Miniatura</h2>
                  <p className="mt-1 text-xs text-[#89948c]">Elige una portada clara que identifique esta publicación.</p>
                </div>
                <div className="grid gap-3">
                  <label className="group flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-[#444444] bg-[#111111] px-4 py-4 text-center transition-colors hover:border-[#a9b4aa] hover:bg-[#1b1b1b]">
                    <ImagePlus className="h-6 w-6 text-[#d5ddd6]" strokeWidth={1.7} />
                    <span className="text-xs font-semibold text-[#e0e6e0]">Subir miniatura</span>
                    <span className="text-[10px] text-[#859087]">JPG, PNG o WebP · Máximo 2 MB</span>
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleThumbnailChange} disabled={saving} className="sr-only" />
                  </label>
                </div>
                {(thumbnailPreview || autoPosterPreview) && (
                  <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-[#303030] bg-[#111111] p-3">
                    <img
                      src={thumbnailPreview ?? autoPosterPreview ?? ""}
                      alt="Vista previa de la miniatura"
                      onError={() => {
                        if (!thumbnailFile && thumbnailPreview) {
                          setSavedThumbnailPreview(null);
                          setThumbnailPreview(null);
                        }
                      }}
                      className="aspect-video w-[170px] rounded-lg border border-[#3d3d3d] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[#e2e8e2]">{thumbnailFile?.name ?? (thumbnailPreview ? (item.thumbnail_preview_generated ? "Fotograma recuperado del vídeo" : "Miniatura actual") : "Fotograma del vídeo")}</p>
                      <p className="mt-1 text-[10px] text-[#87938a]">{thumbnailFile ? formatBytes(thumbnailFile.size) + " · Lista para guardar" : thumbnailPreview && !item.thumbnail_preview_generated ? "Portada que verán los estudiantes" : "Vista previa automática · Aún no guardada como miniatura"}</p>
                      {thumbnailFile && <button type="button" onClick={() => { setThumbnailFile(null); setThumbnailPreview(savedThumbnailPreview); setAutoPosterPreview(null); }} className="mt-2 text-[10px] font-semibold text-[#c2c9c3] hover:text-white">Descartar nueva miniatura</button>}
                    </div>
                  </div>
                )}
              </div>

            </section>

            <aside className="min-w-0 space-y-4">
              <div className="overflow-hidden rounded-xl border border-[#3b433c] bg-[#151515]">
                <div className="aspect-video bg-black">
                  {item.content_type === "course" && item.video_preview_url ? (
                    <video
                      src={item.video_preview_url}
                      poster={thumbnailPreview ?? autoPosterPreview ?? undefined}
                      controls
                      playsInline
                      preload="metadata"
                      onError={() => setError("No se pudo cargar el vídeo. Cierra los detalles y vuelve a abrirlos para renovar el enlace temporal.")}
                      className="h-full w-full object-contain"
                      aria-label="Vista previa del vídeo"
                    />
                  ) : thumbnailPreview ? (
                    <img src={thumbnailPreview} alt="Portada del contenido" className="h-full w-full object-contain" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[#727d74]"><FileText className="h-10 w-10" /></div>
                  )}
                </div>
                <div className="space-y-3 p-4">
                  <h2 className="line-clamp-2 text-sm font-bold text-white">{title.trim() || "Título de la publicación"}</h2>
                  <p className="line-clamp-2 text-xs leading-5 text-[#98a29a]">{description.trim() || "La descripción aparecerá aquí."}</p>
                  <div className="flex items-center gap-2 border-t border-[#303030] pt-3 text-[10px] text-[#a3ada4]">
                    <span>{item.subject}</span><span className="text-[#5c675e]">·</span><span>{accessType === "premium" ? "Premium" : "Gratis"}</span>
                  </div>
                </div>
              </div>

              <section className="min-w-0 space-y-3">
                <div>
                  <h2 className="text-xs font-bold text-[#cbd3cc]">Acceso</h2>
                  <p className="mt-1 text-[10px] leading-4 text-[#89948c]">Elige si los estudiantes podrán entrar gratis o con Premium.</p>
                </div>
                <div ref={accessMenuRef} className="relative mt-2">
                  <button
                    id="creator-edit-access"
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={accessMenuOpen}
                    disabled={saving}
                    onClick={() => {
                      setVisibilityMenuOpen(false);
                      setAccessMenuOpen((open) => !open);
                    }}
                    className="flex h-11 w-full items-center justify-between rounded-lg border border-[#505050] bg-[#111111] px-3 text-left text-xs font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,.035)] outline-none transition-all hover:border-[#a8a8a8] hover:bg-[#171717] focus-visible:border-[#d4d4d4] focus-visible:ring-1 focus-visible:ring-[#d4d4d4]/50 disabled:cursor-not-allowed disabled:opacity-55"
                  >
                    <span className={accessType === "premium" ? "creator-premium-word font-bold" : "text-white"}>
                      {accessType === "premium" ? "Premium" : "Gratis"}
                    </span>
                    <ChevronDown className={"h-4 w-4 text-[#b9b9b9] transition-transform duration-200 " + (accessMenuOpen ? "rotate-180" : "")} />
                  </button>
                  {accessMenuOpen && (
                    <div role="listbox" aria-label="Acceso para estudiantes" className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-[#555555] bg-[#0b0b0b] p-1.5 shadow-[0_16px_44px_rgba(0,0,0,.72),0_0_0_1px_rgba(255,255,255,.035)]">
                      {[
                        { value: "free" as const, label: "Gratis", detail: "Los estudiantes podrán acceder sin pagar." },
                        { value: "premium" as const, label: "Premium", detail: "Contenido sujeto a aprobación comercial." },
                      ].map((option) => {
                        const selected = accessType === option.value;
                        const isPremiumOption = option.value === "premium";
                        return (
                          <button
                            key={option.value}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            onClick={() => {
                              setAccessType(option.value);
                              setAccessMenuOpen(false);
                              setError("");
                            }}
                            className={"group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left transition-all duration-150 " + (selected && isPremiumOption
                              ? "bg-[#fbfbfa] text-[#111111] shadow-[inset_0_0_0_1px_rgba(255,255,255,.9)]"
                              : selected
                                ? "bg-[#050505] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,.85)]"
                                : "text-[#d5d5d5] hover:bg-[#202020] hover:text-white")}
                          >
                            <span className="flex min-w-0 flex-col gap-0.5">
                              <span className={"text-xs font-semibold " + (isPremiumOption ? "creator-premium-word" : "")}>{option.label}</span>
                              <span className={"text-[9px] " + (selected && isPremiumOption ? "text-[#555555]" : selected ? "text-[#b8b8b8]" : "text-[#858585]")}>{option.detail}</span>
                            </span>
                            {selected && <Check className={"ml-3 h-4 w-4 shrink-0 " + (isPremiumOption ? "text-[#c69b22]" : "text-white")} />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <p className="text-[10px] leading-4 text-[#929e94]">{visibilityDescription}</p>
              </section>

              <div className="min-w-0">
                <label htmlFor="creator-edit-visibility" className="block text-xs font-bold text-[#cbd3cc]">Quién puede ver esta publicación</label>
                <div ref={visibilityMenuRef} className="relative mt-2">
                  <button
                    id="creator-edit-visibility"
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={visibilityMenuOpen}
                    disabled={visibilityDisabled}
                    onClick={() => {
                      setAccessMenuOpen(false);
                      setVisibilityMenuOpen((open) => !open);
                    }}
                    className="flex h-11 w-full items-center justify-between rounded-lg border border-[#505050] bg-[#111111] px-3 text-left text-xs font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,.035)] outline-none transition-all hover:border-[#a8a8a8] hover:bg-[#171717] focus-visible:border-[#d4d4d4] focus-visible:ring-1 focus-visible:ring-[#d4d4d4]/50 disabled:cursor-not-allowed disabled:opacity-55"
                  >
                    <span>{visibilityOptions.find((option) => option.value === visibility)?.label ?? "Público"}</span>
                    <ChevronDown className={"h-4 w-4 text-[#b9b9b9] transition-transform duration-200 " + (visibilityMenuOpen ? "rotate-180" : "")} />
                  </button>
                  {visibilityMenuOpen && !visibilityDisabled && (
                    <div role="listbox" aria-label="Visibilidad de la publicación" className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-[#555555] bg-[#0b0b0b] p-1.5 shadow-[0_16px_44px_rgba(0,0,0,.72),0_0_0_1px_rgba(255,255,255,.035)]">
                      {visibilityOptions.map((option) => {
                        const selected = visibility === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            onClick={() => {
                              setVisibility(option.value);
                              setVisibilityMenuOpen(false);
                              setError("");
                            }}
                            className={"group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left transition-all duration-150 " + (selected ? "bg-white text-[#111111] shadow-[inset_0_0_0_1px_rgba(255,255,255,.9)]" : "text-[#d5d5d5] hover:bg-[#202020] hover:text-white")}
                          >
                            <span className="flex min-w-0 flex-col gap-0.5">
                              <span className="text-xs font-semibold">{option.label}</span>
                              <span className={"text-[9px] " + (selected ? "text-[#555555]" : "text-[#858585]")}>{option.detail}</span>
                            </span>
                            {selected && <Check className="ml-3 h-4 w-4 shrink-0 text-[#111111]" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <p className="mt-3 text-[11px] leading-5 text-[#929e94]">{publicationStatus === "private" ? "Esta publicación se guardó como privada. Para hacerla visible, vuelve a iniciar el proceso de publicación." : publicationStatus === "pending_review" && item.content_type !== "course" ? "La visibilidad del material se mantiene bloqueada durante su revisión." : accessType === "premium" && item.content_type === "course" ? "El video Premium aparecerá debajo de Gratuitos en este perfil y no se mostrará en Explorador." : visibilityDescription}</p>
              </div>
            </aside>
          </div>

          {error && (
            <div className="mx-auto mt-4 max-w-[1180px]">
              <p role="alert" className="rounded-lg border border-[#70403c] bg-[#291b1a] px-4 py-3 text-xs text-[#efb7b0]">{error}</p>
            </div>
          )}
        </div>
        <footer className={"flex shrink-0 items-center justify-between gap-3 border-t bg-[#080808] px-4 py-2.5 sm:px-5 transition-colors duration-200 " + (attemptedExit ? "border-[#e34b4b]" : "border-[#282828]")}>
          <p className="hidden text-[10px] text-[#7e897f] sm:block">Los cambios se aplican a esta publicación.</p>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={resetChanges} disabled={!hasChanges || saving} className={"inline-flex h-10 items-center gap-2 rounded-full border px-5 text-xs font-semibold text-[#d0d0d0] transition-colors hover:bg-[#171717] disabled:cursor-not-allowed disabled:opacity-35 " + (attemptedExit ? "border-[#e34b4b] shadow-[0_0_12px_rgba(227,75,75,.14)]" : "border-[#414141]")}>
              <Undo2 className="h-3.5 w-3.5" /> Deshacer cambios
            </button>
            <button type="button" onClick={() => void saveChanges()} disabled={!hasChanges || saving} className={"inline-flex h-10 items-center gap-2 rounded-full border-2 px-6 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-35 " + (attemptedExit ? "border-[#e34b4b] bg-white text-[#151515] shadow-[0_0_14px_rgba(227,75,75,.18)] hover:bg-[#fff0f0]" : "border-white bg-white text-[#151515] hover:bg-[#e7e7e7]")}>
              {saving && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
              Guardar cambios
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
