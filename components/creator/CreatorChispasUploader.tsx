"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Image from "next/image";
import * as tus from "tus-js-client";
import { ArrowLeft, Bookmark, ChevronDown, Heart, LoaderCircle, MessageCircle, Plus, Share2, Upload, Volume2, VolumeX, X } from "lucide-react";
import CreatorChispaMobileEditor from "./CreatorChispaMobileEditor";
import CreatorUploadProgress from "./CreatorUploadProgress";
import { supabase } from "@/lib/supabase/browser";
import {
  compressCreatorVideo,
  CREATOR_VIDEO_LIMIT_BYTES,
  CREATOR_VIDEO_SOURCE_LIMIT_BYTES,
} from "@/lib/creator/compress-video";

const SUBJECTS = ["Matemáticas", "Lectura Crítica", "Ciencias Naturales", "Sociales y Ciudadanas", "Inglés"] as const;
const POSTER_LIMIT_BYTES = 2 * 1024 * 1024;
const SHORT_DURATION_SECONDS = 90;
type UploadKind = "course_video" | "thumbnail";
type PendingAsset = { id: string; path: string; fileSize: number; mimeType: string; filename: string };

function safeFilename(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-+/g, "-").replace(/^[.-]+|[.-]+$/g, "").slice(-120) || "chispas.mp4";
}

function uploadTus(file: File, path: string, token: string, accessToken: string, contentType: string, onProgress: (value: number) => void) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const apiKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !apiKey) return Promise.reject(new Error("Falta la configuración pública de Supabase."));
  let storageOrigin: string;
  try {
    const parsed = new URL(supabaseUrl);
    if (!parsed.hostname.endsWith(".supabase.co")) throw new Error("Host de Storage no válido.");
    storageOrigin = "https://" + parsed.hostname.replace(/\.supabase\.co$/, ".storage.supabase.co");
  } catch {
    return Promise.reject(new Error("No se pudo preparar la conexión segura de Storage."));
  }

  return new Promise<void>((resolve, reject) => {
    const upload = new tus.Upload(file, {
      endpoint: storageOrigin + "/storage/v1/upload/resumable",
      headers: {
        authorization: "Bearer " + accessToken,
        apikey: apiKey,
        "x-signature": token,
      },
      metadata: {
        bucketName: "creator-content",
        objectName: path,
        contentType,
        cacheControl: "3600",
      },
      chunkSize: 6 * 1024 * 1024,
      fingerprint: () => Promise.resolve("peakscore:chispas:" + path + ":" + file.size + ":" + file.lastModified),
      retryDelays: [0, 3000, 5000, 10000, 20000],
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      onError: reject,
      onProgress(bytesUploaded, bytesTotal) {
        if (bytesTotal > 0) onProgress(Math.min(100, Math.round(bytesUploaded / bytesTotal * 100)));
      },
      onSuccess() {
        onProgress(100);
        resolve();
      },
    });
    void upload.findPreviousUploads().then((previousUploads) => {
      if (previousUploads.length) upload.resumeFromPreviousUpload(previousUploads[0]);
      upload.start();
    }).catch(reject);
  });
}

function waitForVideoEvent(video: HTMLVideoElement, eventName: string, timeoutMs = 12000) {
  return new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error("El video tardó demasiado en prepararse."));
    }, timeoutMs);
    const cleanup = () => {
      window.clearTimeout(timeout);
      video.removeEventListener(eventName, onReady);
      video.removeEventListener("error", onError);
    };
    const onReady = () => { cleanup(); resolve(); };
    const onError = () => { cleanup(); reject(new Error("No se pudo leer el archivo de video.")); };
    video.addEventListener(eventName, onReady, { once: true });
    video.addEventListener("error", onError, { once: true });
  });
}

async function inspectVerticalVideo(file: File): Promise<void> {
  if (!["video/mp4", "video/webm"].includes(file.type)) {
    throw new Error("Usa un video MP4 o WebM.");
  }
  if (file.size <= 0 || file.size > CREATOR_VIDEO_SOURCE_LIMIT_BYTES) {
    throw new Error("El video supera el tamaño máximo permitido antes de comprimir.");
  }

  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "metadata";
  video.muted = true;
  video.playsInline = true;
  try {
    video.src = url;
    video.load();
    if (video.readyState < HTMLMediaElement.HAVE_METADATA) await waitForVideoEvent(video, "loadedmetadata");
    if (!Number.isFinite(video.duration) || video.duration <= 0 || video.duration > SHORT_DURATION_SECONDS) {
      throw new Error("Las Chispas deben durar máximo 90 segundos.");
    }
    if (!video.videoWidth || !video.videoHeight || video.videoHeight < video.videoWidth * 1.03) {
      throw new Error("El video debe ser vertical (formato 9:16 o similar).");
    }
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

async function createPoster(file: File) {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "metadata";
  video.muted = true;
  video.playsInline = true;
  try {
    video.src = url;
    video.load();
    if (video.readyState < HTMLMediaElement.HAVE_METADATA) await waitForVideoEvent(video, "loadedmetadata");
    const target = Math.min(0.1, Math.max(video.duration - 0.01, 0));
    const seeked = waitForVideoEvent(video, "seeked");
    video.currentTime = target;
    await seeked;
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) await waitForVideoEvent(video, "loadeddata");
    if (!video.videoWidth || !video.videoHeight) throw new Error("No se pudo crear la portada del video.");
    const scale = Math.min(1, 960 / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No se pudo preparar la portada.");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("No se pudo exportar la portada.")), "image/jpeg", 0.88);
    });
    if (blob.size > POSTER_LIMIT_BYTES) throw new Error("La portada generada supera 2 MB.");
    return new File([blob], "chispas-cover.jpg", { type: "image/jpeg" });
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

type CreatorChispasUploaderProps = {
  onCreated?: () => void;
  variant?: "studio" | "mobile";
  onClose?: () => void;
  onPublished?: (contentId: string) => void;
};

export default function CreatorChispasUploader({ onCreated, variant = "studio", onClose, onPublished }: CreatorChispasUploaderProps) {
  const mobileFlow = variant === "mobile";
  const [open, setOpen] = useState(mobileFlow);
  const [mobileStep, setMobileStep] = useState<"select" | "edit" | "details">("select");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMuted, setPreviewMuted] = useState(true);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState<(typeof SUBJECTS)[number]>(SUBJECTS[0]);
  const [subjectMenuOpen, setSubjectMenuOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [draftCreated, setDraftCreated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preparingFile, setPreparingFile] = useState(false);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const posterInputRef = useRef<HTMLInputElement>(null);
  const subjectDropdownRef = useRef<HTMLDivElement>(null);
  const pendingContentIdRef = useRef<string | null>(null);
  const pendingVideoAssetRef = useRef<PendingAsset | null>(null);
  const pendingThumbnailAssetRef = useRef<PendingAsset | null>(null);
  const busyRef = useRef(false);
  const preparedFilesRef = useRef<{ video: File; poster: File; cleanup: () => Promise<void> } | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const posterPreviewUrlRef = useRef<string | null>(null);
  const selectionRevisionRef = useRef(0);

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    if (posterPreviewUrlRef.current) URL.revokeObjectURL(posterPreviewUrlRef.current);
    previewUrlRef.current = null;
    posterPreviewUrlRef.current = null;
  }, []);

  useEffect(() => {
    if (!open) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && subjectMenuOpen) {
        setSubjectMenuOpen(false);
        return;
      }
      if (event.key === "Escape" && !busyRef.current) setOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (
        subjectMenuOpen &&
        subjectDropdownRef.current &&
        event.target instanceof Node &&
        !subjectDropdownRef.current.contains(event.target)
      ) {
        setSubjectMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onEscape);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onEscape);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, subjectMenuOpen]);

  function resetForm() {
    selectionRevisionRef.current += 1;
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setPreviewUrl(null);
    setPreviewMuted(true);
    if (posterPreviewUrlRef.current) URL.revokeObjectURL(posterPreviewUrlRef.current);
    posterPreviewUrlRef.current = null;
    setPosterPreviewUrl(null);
    setPosterFile(null);
    setPreparingFile(false);
    setRightsConfirmed(false);
    setFile(null);
    setTitle("");
    setDescription("");
    setSubject(SUBJECTS[0]);
    setSubjectMenuOpen(false);
    setProgress(0);
    setStage("");
    setError("");
    setDraftCreated(false);
    setMobileStep("select");
    pendingContentIdRef.current = null;
    pendingVideoAssetRef.current = null;
    pendingThumbnailAssetRef.current = null;
    preparedFilesRef.current = null;
  }

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!selected) return;
    setError("");
    setRightsConfirmed(false);
    setPreparingFile(true);
    setFile(null);
    setPreviewUrl(null);
    setPreviewMuted(true);
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setPosterFile(null);
    setPosterPreviewUrl(null);
    if (posterPreviewUrlRef.current) URL.revokeObjectURL(posterPreviewUrlRef.current);
    posterPreviewUrlRef.current = null;
    const revision = ++selectionRevisionRef.current;
    void (async () => {
      try {
        await inspectVerticalVideo(selected);
        if (revision !== selectionRevisionRef.current) return;
        const nextPreviewUrl = URL.createObjectURL(selected);
        previewUrlRef.current = nextPreviewUrl;
        setPreviewUrl(nextPreviewUrl);
        setFile(selected);
        try {
          const generatedPoster = await createPoster(selected);
          if (revision !== selectionRevisionRef.current) return;
          const nextPosterUrl = URL.createObjectURL(generatedPoster);
          posterPreviewUrlRef.current = nextPosterUrl;
          setPosterPreviewUrl(nextPosterUrl);
          setPosterFile(generatedPoster);
        } catch {
          setPosterFile(null);
        }
      } catch (inspectionError) {
        if (revision !== selectionRevisionRef.current) return;
        setError(inspectionError instanceof Error ? inspectionError.message : "No se pudo validar el video.");
      } finally {
        if (revision === selectionRevisionRef.current) setPreparingFile(false);
      }
    })();
  }

  function choosePoster(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!selected) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(selected.type)) {
      setError("La portada debe ser JPG, PNG o WebP.");
      return;
    }
    if (selected.size <= 0 || selected.size > POSTER_LIMIT_BYTES) {
      setError("La portada no puede superar 2 MB.");
      return;
    }
    setError("");
    const nextUrl = URL.createObjectURL(selected);
    if (posterPreviewUrlRef.current) URL.revokeObjectURL(posterPreviewUrlRef.current);
    posterPreviewUrlRef.current = nextUrl;
    setPosterPreviewUrl(nextUrl);
    setPosterFile(selected);
  }

  async function uploadAsset(args: {
    file: File;
    kind: UploadKind;
    contentId: string;
    ownerId: string;
    accessToken: string;
    onProgress: (value: number) => void;
  }) {
    const { file: assetFile, kind, contentId, ownerId, accessToken, onProgress } = args;
    const existing = kind === "course_video" ? pendingVideoAssetRef.current : pendingThumbnailAssetRef.current;
    const assetId = existing?.id ?? crypto.randomUUID();
    const filename = assetFile.name.slice(0, 180);
    const mimeType = assetFile.type;
    if (kind === "course_video" && !["video/mp4", "video/webm"].includes(mimeType)) throw new Error("Formato de video no permitido.");
    if (kind === "thumbnail" && !["image/jpeg", "image/png", "image/webp"].includes(mimeType)) throw new Error("Formato de portada no permitido.");
    const path = existing?.path ?? [ownerId, contentId, kind, assetId + "-" + safeFilename(filename)].join("/");
    const size = existing?.fileSize ?? assetFile.size;
    if (size !== assetFile.size) throw new Error("El archivo seleccionado cambió; inicia una nueva Chispa.");

    if (!existing) {
      const { error: insertError } = await supabase.from("creator_content_assets").insert({
        id: assetId,
        content_id: contentId,
        owner_id: ownerId,
        asset_type: kind,
        bucket_id: "creator-content",
        object_path: path,
        original_filename: filename,
        mime_type: mimeType,
        file_size_bytes: size,
      });
      if (insertError) throw insertError;
      const nextAsset = { id: assetId, path, fileSize: size, mimeType, filename };
      if (kind === "course_video") pendingVideoAssetRef.current = nextAsset;
      else pendingThumbnailAssetRef.current = nextAsset;
    }

    const { data: assetState, error: assetStateError } = await supabase
      .from("creator_content_assets")
      .select("upload_status")
      .eq("id", assetId)
      .eq("owner_id", ownerId)
      .maybeSingle();
    if (assetStateError || !assetState) throw assetStateError ?? new Error("No se encontró el archivo reservado.");
    if (assetState.upload_status === "uploaded") {
      onProgress(100);
      return assetId;
    }

    if (assetState.upload_status === "awaiting_upload") {
      const { error: reserveError } = await supabase.rpc("reserve_creator_content_upload", { p_asset_id: assetId });
      if (reserveError) {
        if (reserveError.message.includes("creator_storage_budget_exceeded")) {
          throw new Error("Se alcanzó el espacio reservado para Creator. Libera almacenamiento antes de subir otro video.");
        }
        throw reserveError;
      }
    } else if (assetState.upload_status !== "reserved") {
      throw new Error("La subida quedó en un estado no recuperable. Crea una nueva Chispa.");
    }

    const { data: signed, error: signedError } = await supabase.storage.from("creator-content").createSignedUploadUrl(path);
    if (signedError || !signed?.token) throw signedError ?? new Error("No se pudo preparar la subida segura.");
    await uploadTus(assetFile, path, signed.token, accessToken, mimeType, onProgress);
    const { error: completeError } = await supabase.rpc("complete_creator_content_upload", { p_asset_id: assetId });
    if (completeError) throw completeError;
    return assetId;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current) return;
    if (!file) {
      setError("Selecciona un video vertical para continuar.");
      return;
    }
    if (title.trim().length < 3) {
      setError("El título debe tener al menos 3 caracteres.");
      return;
    }
    if (description.trim().length < 3) {
      setError("La descripción debe tener al menos 3 caracteres.");
      return;
    }
    if (!rightsConfirmed) {
      setError("Confirma que tienes los derechos o permisos de todo el video, incluida la música y las imágenes.");
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError("");
    setProgress(0);
    let completed = false;
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      const accessToken = sessionData.session?.access_token;
      if (sessionError || !user || !accessToken) throw new Error("Tu sesión no está disponible. Inicia sesión nuevamente.");

      const { data: quota, error: quotaError } = await supabase.rpc("get_creator_video_daily_quota", {
        p_scope: "chispas",
        p_quota_date: null,
      });
      if (quotaError) throw quotaError;
      if (Number((quota as { remaining?: number } | null)?.remaining ?? 0) <= 0) {
        throw new Error("Ya publicaste tus 2 Chispas de hoy. Podrás subir otras 2 mañana.");
      }

      if (!pendingContentIdRef.current) {
        setStage("Validando el video vertical");
        await inspectVerticalVideo(file);
        setStage("Comprimiendo sin perder legibilidad");
        const compressed = await compressCreatorVideo(file, (value) => setProgress(Math.round(value * 20)));
        if (compressed.file.size > CREATOR_VIDEO_LIMIT_BYTES) {
          await compressed.cleanup().catch(() => undefined);
          throw new Error("El video comprimido supera el límite de Creator.");
        }
        setStage("Generando portada");
        let poster: File;
        try {
          poster = posterFile ?? await createPoster(compressed.file);
        } catch (posterError) {
          await compressed.cleanup().catch(() => undefined);
          throw posterError;
        }
        preparedFilesRef.current = { video: compressed.file, poster, cleanup: compressed.cleanup };

        const contentId = crypto.randomUUID();
        const { error: contentError } = await supabase.from("creator_contents").insert({
          id: contentId,
          owner_id: user.id,
          content_type: "course",
          title: title.trim(),
          description: description.trim(),
          subject,
          course_name: "Chispas",
          access_type: "free",
          is_short: true,
        });
        if (contentError) {
          await compressed.cleanup().catch(() => undefined);
          preparedFilesRef.current = null;
          throw contentError;
        }
        pendingContentIdRef.current = contentId;
        setDraftCreated(true);
      }

      const prepared = preparedFilesRef.current;
      if (!prepared || !pendingContentIdRef.current) {
        throw new Error("No se pudo recuperar el video preparado. Selecciona el archivo nuevamente.");
      }
      const contentId = pendingContentIdRef.current;

      setStage("Subiendo video");
      await uploadAsset({
        file: prepared.video,
        kind: "course_video",
        contentId,
        ownerId: user.id,
        accessToken,
        onProgress: (value) => setProgress(20 + Math.round(value * 0.62)),
      });
      setStage("Subiendo portada");
      await uploadAsset({
        file: prepared.poster,
        kind: "thumbnail",
        contentId,
        ownerId: user.id,
        accessToken,
        onProgress: (value) => setProgress(82 + Math.round(value * 0.12)),
      });

      const { data: videoAsset, error: assetQueryError } = await supabase
        .from("creator_content_assets")
        .select("id")
        .eq("content_id", contentId)
        .eq("owner_id", user.id)
        .eq("asset_type", "course_video")
        .eq("upload_status", "uploaded")
        .maybeSingle();
      if (assetQueryError || !videoAsset) throw assetQueryError ?? new Error("No se confirmó el video subido.");

      const { data: existingChapter, error: chapterQueryError } = await supabase
        .from("creator_content_chapters")
        .select("id")
        .eq("content_id", contentId)
        .eq("owner_id", user.id)
        .eq("asset_id", videoAsset.id)
        .maybeSingle();
      if (chapterQueryError) throw chapterQueryError;
      if (!existingChapter) {
        const { error: chapterError } = await supabase.from("creator_content_chapters").insert({
          content_id: contentId,
          owner_id: user.id,
          asset_id: videoAsset.id,
          title: "Video corto",
          sort_order: 1,
        });
        if (chapterError) throw chapterError;
      }


      setStage("Publicando Chispa");
      const { error: submitError } = await supabase.rpc("submit_creator_short_video", {
        p_content_id: pendingContentIdRef.current,
      });
      if (submitError) throw submitError;
      setProgress(100);
      setStage("Publicada");
      completed = true;
      onCreated?.();
      setOpen(false);
      if (mobileFlow) onPublished?.(contentId);
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : "No se pudo publicar la Chispa.";
      setError(message.includes("creator_daily_video_limit_reached")
        ? "Ya publicaste tus 2 Chispas de hoy. Podrás subir otras 2 mañana."
        : message);
      setStage("Puedes reintentar; la subida reanudable conserva el progreso.");
    } finally {
      if (completed && preparedFilesRef.current) {
        await preparedFilesRef.current.cleanup().catch(() => undefined);
        preparedFilesRef.current = null;
      }
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function handleMobileEditApplied(editedFile: File, editedThumbnail: File | null) {
    setPreparingFile(true);
    setError("");
    try {
      let nextPreviewUrl = previewUrlRef.current;
      if (editedFile !== file) {
        nextPreviewUrl = URL.createObjectURL(editedFile);
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = nextPreviewUrl;
        setPreviewUrl(nextPreviewUrl);
        setFile(editedFile);
      }

      const nextThumbnail = editedThumbnail ?? await createPoster(editedFile).catch(() => null);
      if (posterPreviewUrlRef.current) URL.revokeObjectURL(posterPreviewUrlRef.current);
      posterPreviewUrlRef.current = nextThumbnail ? URL.createObjectURL(nextThumbnail) : null;
      setPosterPreviewUrl(posterPreviewUrlRef.current);
      setPosterFile(nextThumbnail);
      setMobileStep("details");
    } catch (editError) {
      setError(editError instanceof Error ? editError.message : "No se pudo preparar la Chispa editada.");
    } finally {
      setPreparingFile(false);
    }
  }

  function closeMobileFlow() {
    if (busyRef.current || draftCreated || preparingFile) return;
    setError("");
    if (mobileStep === "details") {
      setMobileStep("edit");
      return;
    }
    if (mobileStep === "edit") {
      setMobileStep("select");
      return;
    }
    setOpen(false);
    onClose?.();
  }

  return (
    <>
      {!mobileFlow && <button type="button" onClick={() => { resetForm(); setOpen(true); }} className="inline-flex h-11 items-center gap-1 rounded-full border border-[#2e8b4d] bg-[#176b38] px-4 text-xs font-bold text-white transition hover:border-[#46a964] hover:bg-[#208246]">
        <Plus className="size-5 shrink-0" strokeWidth={2.4} aria-hidden="true" />
        Subir Chispa
      </button>}

      {open && mobileFlow && (
        <div className="fixed inset-0 z-[10080] flex min-h-[100dvh] flex-col bg-[#080808] text-white">
          <section role="dialog" aria-modal="true" aria-labelledby="creator-chispa-mobile-title" className="flex min-h-0 w-full flex-1 flex-col bg-[#080808]">
            <header className="flex shrink-0 items-center gap-3 border-b border-white/10 px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))]">
              <button type="button" onClick={closeMobileFlow} disabled={busy || draftCreated} aria-label={mobileStep === "details" ? "Volver a seleccionar video" : "Cerrar creación"} className="grid size-10 shrink-0 place-items-center rounded-full text-white/90 transition hover:bg-white/10 disabled:opacity-40">
                <ArrowLeft className="size-6" />
              </button>
              <div className="min-w-0 flex-1">
                <h2 id="creator-chispa-mobile-title" className="truncate text-[18px] font-extrabold tracking-[-.03em]">Crear Chispa</h2>
                
              </div>
              <span className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-bold tabular-nums text-white/65">{mobileStep === "select" ? "1 / 3" : mobileStep === "edit" ? "2 / 3" : "3 / 3"}</span>
            </header>

            <form onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col">
              <input ref={fileInputRef} type="file" accept="video/mp4,video/webm,.mp4,.webm" onChange={chooseFile} className="sr-only"/>
              <input ref={posterInputRef} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={choosePoster} className="sr-only"/>

              {mobileStep === "select" ? (
                <section className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-7 text-center">
                  {previewUrl ? (
                    <div className="w-full max-w-[270px]">
                      <div className="relative mx-auto aspect-[9/16] max-h-[min(56dvh,540px)] w-full overflow-hidden rounded-[24px] border border-white/15 bg-black shadow-[0_18px_55px_rgba(0,0,0,.45)]">
                        <video
                          src={previewUrl}
                          muted={previewMuted}
                          autoPlay
                          loop
                          playsInline
                          preload="metadata"
                          className="absolute inset-0 size-full object-cover"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-black/10" />

                        <button
                          type="button"
                          onClick={() => setPreviewMuted((value) => !value)}
                          aria-label={previewMuted ? "Activar sonido de la vista previa" : "Silenciar vista previa"}
                          className="absolute right-3 top-3 z-30 grid size-9 place-items-center rounded-full bg-black/55 text-white shadow-lg backdrop-blur transition active:scale-90"
                        >
                          {previewMuted ? <VolumeX className="size-[18px]" /> : <Volume2 className="size-[18px]" />}
                        </button>

                        <div aria-hidden="true" className="pointer-events-none absolute bottom-[76px] right-2 z-20 flex flex-col items-center gap-3.5 text-white drop-shadow-[0_1px_4px_rgba(0,0,0,.85)]">
                          <div className="flex flex-col items-center gap-0.5">
                            <Heart className="size-[25px]" />
                            <span className="text-[10px] font-extrabold">0</span>
                          </div>
                          <div className="flex flex-col items-center gap-0.5">
                            <MessageCircle className="size-[24px]" />
                            <span className="text-[10px] font-extrabold">0</span>
                          </div>
                          <Bookmark className="size-[23px]" />
                          <Share2 className="size-[23px]" />
                        </div>

                        <div className="pointer-events-none absolute bottom-5 left-3 right-[58px] z-20 text-left text-white drop-shadow-[0_1px_5px_rgba(0,0,0,.9)]">
                          <div className="mb-2.5 flex items-center gap-2">
                            <span className="grid size-8 shrink-0 place-items-center rounded-full border border-white/45 bg-black/35 text-[12px] font-black">T</span>
                            <span className="min-w-0">
                              <span className="block truncate text-[11px] font-extrabold">Tu perfil</span>
                              <span className="block truncate text-[9px] font-medium text-white/75">@tuusuario</span>
                            </span>
                          </div>
                          <p className="line-clamp-2 text-[12px] font-extrabold leading-4">{title.trim() || "Tu título aparecerá aquí"}</p>
                          <p className="mt-1 line-clamp-2 text-[10px] leading-4 text-white/90">{description.trim() || "Tu descripción aparecerá aquí"}</p>
                        </div>

                        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[2px] bg-white/25">
                          <div className="h-full w-[18%] bg-white/90" />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={preparingFile || busy || draftCreated}
                        className="mt-3 inline-flex h-10 w-full items-center justify-center rounded-full border border-white/20 px-5 text-xs font-semibold text-white/85 transition hover:bg-white/[.07] disabled:opacity-40"
                      >
                        Cambiar video
                      </button>
                    </div>
                  ) : (
                    <div className="flex w-full max-w-[330px] flex-col items-center">
                      {preparingFile && <LoaderCircle className="mb-5 size-7 animate-spin text-white/70" aria-label="Revisando video" />}
                      <h3 className="text-[20px] font-extrabold tracking-[-.035em]">Elige un video</h3>
                      <button type="button" onClick={() => fileInputRef.current?.click()} disabled={preparingFile || busy} className="mt-7 inline-flex min-h-[50px] w-full items-center justify-center rounded-full bg-white px-6 text-sm font-extrabold text-black transition active:scale-[.98] disabled:opacity-50">
                        {preparingFile ? "Revisando video..." : "Seleccionar de la galería"}
                      </button>
                    </div>
                  )}
                  {preparingFile && previewUrl && <p className="mt-3 text-xs text-white/55">Preparando video y portada...</p>}
                  {error && <p role="alert" aria-live="polite" className="mt-4 max-w-[340px] text-[11px] leading-5 text-white">{error}</p>}
                </section>
              ) : mobileStep === "edit" ? (
                <CreatorChispaMobileEditor
                  file={file!}
                  previewUrl={previewUrl!}
                  onBack={() => setMobileStep("select")}
                  onApply={(editedFile, editedThumbnail) => void handleMobileEditApplied(editedFile, editedThumbnail)}
                />
              ) : (
                <div className="creator-chispas-scroll min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-5 pb-7 [scrollbar-color:#777_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#666]">
                  <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_150px]">
                    <div className="min-w-0 space-y-4">
                      <label className="block text-xs font-semibold text-white/80">
                        Título
                        <input autoFocus value={title} disabled={draftCreated} onChange={(event) => setTitle(event.target.value.slice(0,100))} maxLength={100} placeholder="Ponle un título a tu Chispa" className="mt-2 h-12 w-full rounded-xl border border-white/12 bg-[#151515] px-3.5 text-sm font-medium text-white outline-none transition placeholder:text-white/30 focus:border-white/45 focus:bg-[#191919]"/>
                      </label>
                      <label className="block text-xs font-semibold text-white/80">
                        <span className="flex items-center justify-between gap-3"><span>Descripción</span><span className="text-[10px] font-medium tabular-nums text-white/40">{description.length}/250</span></span>
                        <textarea value={description} disabled={draftCreated} onChange={(event) => { const value=event.target.value.slice(0,250); setDescription(value); event.currentTarget.style.height="auto"; event.currentTarget.style.height=Math.min(event.currentTarget.scrollHeight,180)+"px"; }} maxLength={250} rows={3} placeholder="Describe tu video..." className="mt-2 min-h-24 max-h-[180px] w-full resize-none overflow-hidden rounded-xl border border-white/12 bg-[#151515] px-3.5 py-3 text-sm font-medium leading-6 text-white outline-none transition placeholder:text-white/30 focus:border-white/45 focus:bg-[#191919]"/>
                      </label>
                      <div className="space-y-2">
                        <label className="block text-xs font-semibold text-white/80">Materia</label>
                        <div className="relative" ref={subjectDropdownRef}>
                          <button type="button" disabled={draftCreated} aria-haspopup="listbox" aria-expanded={subjectMenuOpen} onClick={() => setSubjectMenuOpen((value)=>!value)} className="flex h-12 w-full items-center justify-between rounded-xl border border-white/12 bg-[#151515] px-3.5 text-left text-sm font-semibold text-white outline-none transition hover:border-white/35 hover:bg-[#191919] disabled:opacity-50">
                            <span>{subject}</span><ChevronDown className={"size-4 text-white/55 transition-transform "+(subjectMenuOpen?"rotate-180":"")}/>
                          </button>
                          {subjectMenuOpen && <div role="listbox" aria-label="Materias disponibles" className="absolute inset-x-0 bottom-[calc(100%+6px)] z-30 max-h-40 overflow-y-auto overscroll-contain rounded-xl border border-white/15 bg-[#111111] p-1 shadow-[0_18px_50px_rgba(0,0,0,.75)]">
                            {SUBJECTS.filter((item)=>item!==subject).map((item)=><button key={item} type="button" role="option" aria-selected={false} onClick={()=>{setSubject(item);setSubjectMenuOpen(false);}} className="flex min-h-10 w-full items-center rounded-lg px-3 text-left text-sm font-medium text-white/75 transition hover:bg-white/[.09] hover:text-white">{item}</button>)}
                          </div>}
                        </div>
                      </div>
                    </div>

                    <aside className="flex items-start gap-3 sm:block">
                      <div className="relative h-[150px] w-[84px] shrink-0 overflow-hidden rounded-xl border border-white/15 bg-[#151515] shadow-[0_12px_28px_rgba(0,0,0,.3)]">
                        {posterPreviewUrl ? <img src={posterPreviewUrl} alt="Miniatura de tu Chispa" className="size-full object-cover"/> : previewUrl ? <video src={previewUrl} muted playsInline preload="metadata" className="size-full object-cover"/> : null}
                      </div>
                      <div className="min-w-0 pt-1 sm:pt-0">
                        <p className="text-xs font-semibold text-white/80">Portada</p>
                        <p className="mt-1 text-[11px] leading-5 text-white/45">Elige la miniatura que representará tu Chispa.</p>
                        <button type="button" onClick={() => posterInputRef.current?.click()} disabled={!file || !posterPreviewUrl || busy || draftCreated} className="mt-3 inline-flex h-9 items-center justify-center rounded-lg border border-white/15 px-3 text-[11px] font-semibold text-white/80 transition hover:border-white/30 hover:bg-white/[.06] disabled:cursor-not-allowed disabled:opacity-35">Editar portada</button>
                      </div>
                    </aside>
                  </div>

                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-white/[.025] px-3.5 py-3.5 text-[11px] leading-5 text-white/75">
                    <input type="checkbox" checked={rightsConfirmed} onChange={(event) => setRightsConfirmed(event.target.checked)} disabled={busy || draftCreated} className="mt-0.5 size-4 shrink-0 accent-white"/>
                    <span>Confirmo que tengo los derechos o permisos necesarios para todo el video, incluida la música, el audio, las imágenes y los fragmentos de terceros.</span>
                  </label>
                  <p className="text-[10px] leading-5 text-white/40">Tu Chispa se publicará como contenido público y gratuito. Puedes publicar hasta 2 Chispas al día.</p>
                  {error && <p role="alert" aria-live="polite" className="text-[11px] leading-5 text-white">{error}</p>}
                  {busy && <CreatorUploadProgress progress={progress} stage={stage} fileName={file?.name} tone="neutral"/>}
                </div>
              )}

              {mobileStep !== "edit" && (
                <footer className="flex shrink-0 items-center gap-3 border-t border-white/10 bg-[#080808] px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
                  {mobileStep === "select" ? (
                    <button type="button" disabled={!file || preparingFile || busy} onClick={() => { setError(""); setMobileStep("edit"); }} className="inline-flex min-h-[50px] w-full items-center justify-center rounded-full bg-white px-6 text-sm font-extrabold text-black transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-35">Editar video</button>
                  ) : (
                    <>
                      <button type="button" disabled={busy || draftCreated} onClick={() => { setError(""); setMobileStep("select"); }} className="inline-flex min-h-[50px] shrink-0 items-center justify-center rounded-full border border-white/20 px-5 text-xs font-bold text-white/80 transition hover:bg-white/[.06] disabled:opacity-35">Cambiar video</button>
                      <button type="submit" disabled={busy||preparingFile||!file||!rightsConfirmed||title.trim().length<3||description.trim().length<3} className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-black text-black transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40">{busy?<LoaderCircle className="size-4 animate-spin"/>:<Upload className="size-4"/>}{busy?"Publicando...":draftCreated?"Reintentar subida":"Publicar Chispa"}</button>
                    </>
                  )}
                </footer>
              )}
            </form>
          </section>
        </div>
      )}

      {open && !mobileFlow && (
        <div className="fixed inset-0 z-[10080] flex items-center justify-center overflow-hidden bg-black/85 px-3 py-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="creator-chispa-title" className="my-auto flex max-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0b0b0b] text-white shadow-[0_28px_90px_rgba(0,0,0,.7)]">
            <header className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-4">
              <h2 id="creator-chispa-title" className="text-lg font-black">Publicar una Chispa</h2>
              <button type="button" disabled={busy || draftCreated} onClick={() => setOpen(false)} aria-label="Cerrar" className="inline-flex size-9 items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 disabled:opacity-40"><X className="size-5"/></button>
            </header>
            <form onSubmit={(event) => void submit(event)} className="creator-chispas-scroll min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-5 [scrollbar-color:#777_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#666] [&::-webkit-scrollbar-thumb:hover]:bg-[#888]">
              <input ref={fileInputRef} type="file" accept="video/mp4,video/webm,.mp4,.webm" onChange={chooseFile} className="sr-only"/>
              <input ref={posterInputRef} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={choosePoster} className="sr-only"/>

              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_270px]">
                <div className="min-w-0 space-y-5">
                  <section className="space-y-4">
                    <label className="block text-xs font-semibold text-white/80">
                      Título
                      <input value={title} disabled={draftCreated} onChange={(event) => setTitle(event.target.value.slice(0,100))} maxLength={100} placeholder="Ej. Un truco para factorizar" className="mt-2 h-11 w-full rounded-lg border border-white/12 bg-[#151515] px-3.5 text-sm font-medium text-white outline-none transition placeholder:text-white/30 focus:border-white/45 focus:bg-[#191919]"/>
                    </label>
                    <label className="block text-xs font-semibold text-white/80">
                      <span className="flex items-center justify-between gap-3"><span>Descripción</span><span className="text-[10px] font-medium tabular-nums text-white/40">{description.length}/250</span></span>
                      <textarea value={description} disabled={draftCreated} onChange={(event) => { const value=event.target.value.slice(0,250); setDescription(value); event.currentTarget.style.height="auto"; event.currentTarget.style.height=Math.min(event.currentTarget.scrollHeight,208)+"px"; }} maxLength={250} rows={4} className="mt-2 min-h-24 max-h-[208px] w-full resize-none overflow-hidden rounded-lg border border-white/12 bg-[#151515] px-3.5 py-3 text-sm font-medium leading-6 text-white outline-none transition focus:border-white/45 focus:bg-[#191919]"/>
                    </label>
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-white/80">Materia</label>
                      <div className="relative" ref={subjectDropdownRef}>
                        <button type="button" disabled={draftCreated} aria-haspopup="listbox" aria-expanded={subjectMenuOpen} onClick={() => setSubjectMenuOpen((value)=>!value)} className="flex h-11 w-full items-center justify-between rounded-lg border border-white/12 bg-[#151515] px-3.5 text-left text-sm font-semibold text-white outline-none transition hover:border-white/35 hover:bg-[#191919] focus-visible:ring-2 focus-visible:ring-white/35 disabled:opacity-50">
                          <span>{subject}</span><ChevronDown className={"size-4 text-white/55 transition-transform "+(subjectMenuOpen?"rotate-180":"")}/>
                        </button>
                        {subjectMenuOpen && <div role="listbox" aria-label="Materias disponibles" className="absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-36 overflow-y-auto overscroll-contain rounded-lg border border-white/15 bg-[#111111] p-1 shadow-[0_18px_50px_rgba(0,0,0,.75)] [scrollbar-color:#777_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#666] [&::-webkit-scrollbar-thumb:hover]:bg-[#888]">
                          {SUBJECTS.filter((item)=>item!==subject).map((item)=><button key={item} type="button" role="option" aria-selected={false} onClick={()=>{setSubject(item);setSubjectMenuOpen(false);}} className="flex min-h-8 w-full items-center rounded-md px-3 text-left text-[13px] font-medium text-white/75 transition hover:bg-white/[.09] hover:text-white focus-visible:bg-white/[.09] focus-visible:outline-none">{item}</button>)}
                        </div>}
                      </div>
                    </div>
                  </section>

                  <section className="space-y-2">
                    <h3 className="text-xs font-semibold text-white/80">Portada</h3>
                    <div className="flex w-fit flex-col items-start gap-2">
                      <div className="relative h-[135px] w-[76px] shrink-0 overflow-hidden rounded-lg border border-white/15 bg-[#151515] shadow-[inset_0_1px_8px_rgba(0,0,0,.35)]">
                        {posterPreviewUrl ? (
                          <img src={posterPreviewUrl} alt="Portada de la Chispa" className="h-full w-full object-cover"/>
                        ) : (
                          <div className="h-full w-full bg-[#151515]"/>
                        )}
                      </div>
                      <button type="button" onClick={() => posterInputRef.current?.click()} disabled={!file || !posterPreviewUrl || busy || draftCreated} className="inline-flex h-8 items-center justify-center rounded-lg border border-white/15 px-3 text-[11px] font-semibold text-white/80 transition hover:border-white/30 hover:bg-white/[.06] disabled:cursor-not-allowed disabled:opacity-35">Editar portada</button>
                    </div>
                  </section>

                </div>

                <aside className="min-w-0">
                  <div className="sticky top-0">
                    <div className="relative mx-auto aspect-[9/16] w-full max-w-[230px] overflow-hidden rounded-[28px] border-[5px] border-[#292929] bg-black shadow-[0_18px_50px_rgba(0,0,0,.35)]">
                      {previewUrl ? (
                        <video src={previewUrl} className="h-full w-full object-cover" muted playsInline autoPlay loop preload="metadata"/>
                      ) : (
                        <button
                          type="button"
                          aria-label="Seleccionar video"
                          disabled={busy || draftCreated || preparingFile}
                          onClick={() => fileInputRef.current?.click()}
                          className="absolute inset-0 flex items-center justify-center bg-[#101010] text-white/60 transition hover:bg-[#151515] hover:text-white disabled:cursor-not-allowed"
                        >
                          {preparingFile ? <LoaderCircle className="size-7 animate-spin"/> : <Plus className="size-8" strokeWidth={1.6}/>}
                        </button>
                      )}
                      <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between text-[9px] font-bold text-white [text-shadow:0_1px_5px_rgba(0,0,0,.8)]"><Image src="/images/branding/peakscore-navbar-logo.png" alt="PeakScore" width={24} height={24} unoptimized className="size-6 object-contain"/><span>Chispas</span></div>
                      <div className="pointer-events-none absolute bottom-4 left-3 right-10 space-y-1 text-white [text-shadow:0_1px_5px_rgba(0,0,0,.9)]"><p className="text-[10px] font-bold">{title.trim()||"Título de tu Chispa"}</p><p className="line-clamp-2 text-[9px] text-white/85">{description.trim()||subject}</p></div>
                      <div className="pointer-events-none absolute bottom-5 right-2 flex flex-col items-center gap-3 text-white drop-shadow"><Heart className="size-4"/><MessageCircle className="size-4"/><Bookmark className="size-4"/><Share2 className="size-4"/></div>
                    </div>
                  </div>
                </aside>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-white/10 bg-white/[.025] px-3.5 py-3 text-[11px] leading-5 text-white/75">
                <input type="checkbox" checked={rightsConfirmed} onChange={(event) => setRightsConfirmed(event.target.checked)} disabled={busy || draftCreated} className="mt-0.5 size-4 shrink-0 accent-white"/>
                <span>Confirmo que tengo los derechos o permisos necesarios para todo el video, incluida la música, el audio, las imágenes y los fragmentos de terceros.</span>
              </label>
              <p className="text-[10px] leading-5 text-white/40">Máximo 2 Chispas al día por cuenta. La publicación es inmediata y la comprobación de derechos se realiza después.</p>
              {error && <p role="alert" aria-live="polite" className="rounded-lg border border-white/10 bg-[#141414] px-3.5 py-2.5 text-[11px] leading-5 text-white/75">{error}</p>}
              {busy && <CreatorUploadProgress progress={progress} stage={stage} fileName={file?.name} tone="neutral"/>}
              <footer className="flex flex-wrap justify-end gap-2 border-t border-white/10 pt-4">
                <button type="button" disabled={busy||draftCreated} onClick={()=>setOpen(false)} className="h-10 rounded-full border border-white/20 px-5 text-xs font-semibold text-white/70 hover:bg-white/5 disabled:opacity-40">Cancelar</button>
                <button type="submit" disabled={busy||preparingFile||!file||!rightsConfirmed||title.trim().length<3||description.trim().length<3} className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-6 text-xs font-black text-black transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-40">{busy?<LoaderCircle className="size-4 animate-spin"/>:<Upload className="size-4"/>}{busy?"Subiendo...":draftCreated?"Reintentar subida":"Publicar Chispa"}</button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
