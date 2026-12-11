"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import * as tus from "tus-js-client";
import { Bookmark, CheckCircle2, ChevronDown, Heart, Image as ImageIcon, LoaderCircle, MessageCircle, Plus, RefreshCw, Share2, Upload, Video, X } from "lucide-react";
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
type VideoMetadata = { duration: number; width: number; height: number };
function formatFileSize(bytes: number) {
  return bytes < 1024 * 1024 ? (bytes / 1024).toFixed(0) + " KB" : (bytes / (1024 * 1024)).toFixed(2) + " MB";
}
function formatVideoDuration(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}
function resolutionLabel(height: number) {
  if (height >= 2160) return "4K";
  if (height >= 1440) return "1440p";
  if (height >= 1080) return "1080p";
  if (height >= 720) return "720p";
  return "SD";
}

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

async function inspectVerticalVideo(file: File): Promise<VideoMetadata> {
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
    return { duration: video.duration, width: video.videoWidth, height: video.videoHeight };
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
    const target = Math.min(Math.max(video.duration * 0.2, 0.1), Math.max(video.duration - 0.05, 0.1));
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

export default function CreatorChispasUploader({ onCreated }: { onCreated?: () => void }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState<(typeof SUBJECTS)[number]>(SUBJECTS[0]);
  const [subjectMenuOpen, setSubjectMenuOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [draftCreated, setDraftCreated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [videoMetadata, setVideoMetadata] = useState<VideoMetadata | null>(null);
  const [preparingFile, setPreparingFile] = useState(false);
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string | null>(null);
  const [customPoster, setCustomPoster] = useState(false);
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
    if (posterPreviewUrlRef.current) URL.revokeObjectURL(posterPreviewUrlRef.current);
    posterPreviewUrlRef.current = null;
    setPosterPreviewUrl(null);
    setPosterFile(null);
    setCustomPoster(false);
    setPreparingFile(false);
    setVideoMetadata(null);
    setFile(null);
    setTitle("");
    setDescription("");
    setSubject(SUBJECTS[0]);
    setSubjectMenuOpen(false);
    setProgress(0);
    setStage("");
    setError("");
    setSuccess(false);
    setDraftCreated(false);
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
    setPreparingFile(true);
    setFile(null);
    setVideoMetadata(null);
    setPreviewUrl(null);
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setPosterFile(null);
    setCustomPoster(false);
    setPosterPreviewUrl(null);
    if (posterPreviewUrlRef.current) URL.revokeObjectURL(posterPreviewUrlRef.current);
    posterPreviewUrlRef.current = null;
    const revision = ++selectionRevisionRef.current;
    void (async () => {
      try {
        const metadata = await inspectVerticalVideo(selected);
        if (revision !== selectionRevisionRef.current) return;
        const nextPreviewUrl = URL.createObjectURL(selected);
        previewUrlRef.current = nextPreviewUrl;
        setPreviewUrl(nextPreviewUrl);
        setVideoMetadata(metadata);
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
    setCustomPoster(true);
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


      setStage("Enviando a revisión");
      const { error: submitError } = await supabase.rpc("submit_creator_short_video", {
        p_content_id: pendingContentIdRef.current,
      });
      if (submitError) throw submitError;
      setProgress(100);
      setStage("En revisión");
      setSuccess(true);
      completed = true;
      onCreated?.();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "No se pudo publicar la Chispa.");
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

  return (
    <>
      <button type="button" onClick={() => { resetForm(); setOpen(true); }} className="inline-flex h-11 items-center gap-1 rounded-full border border-[#2e8b4d] bg-[#176b38] px-4 text-xs font-bold text-white transition hover:border-[#46a964] hover:bg-[#208246]">
        <Plus className="size-5 shrink-0" strokeWidth={2.4} aria-hidden="true" />
        Subir Chispa
      </button>

      {open && (
        <div className="fixed inset-0 z-[10080] flex items-center justify-center overflow-y-auto bg-black/85 px-3 py-5 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="creator-chispa-title" className="my-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-white/15 bg-[#0b0b0b] text-white shadow-[0_28px_90px_rgba(0,0,0,.7)]">
            <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <h2 id="creator-chispa-title" className="text-lg font-black">Publicar una Chispa</h2>
              <button type="button" disabled={busy || draftCreated} onClick={() => setOpen(false)} aria-label="Cerrar" className="inline-flex size-9 items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 disabled:opacity-40"><X className="size-5"/></button>
            </header>
            {success ? (
              <div className="px-6 py-10 text-center">
                <CheckCircle2 className="mx-auto size-12 text-emerald-400"/>
                <h3 className="mt-4 text-xl font-black">Tu Chispa está en revisión</h3>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-white/60">La publicación quedó privada mientras se revisa. Cuando sea aprobada, aparecerá en Chispas para los estudiantes.</p>
                <button type="button" onClick={() => { setOpen(false); resetForm(); }} className="mt-6 rounded-full bg-white px-6 py-2.5 text-sm font-bold text-black">Listo</button>
              </div>
            ) : (
              <form onSubmit={(event) => void submit(event)} className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
                <input ref={fileInputRef} type="file" accept="video/mp4,video/webm,.mp4,.webm" onChange={chooseFile} className="sr-only"/>
                <input ref={posterInputRef} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={choosePoster} className="sr-only"/>

                <section className="rounded-xl border border-white/10 bg-[#111111] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[.04] text-white/65">
                        <Video className="size-5" strokeWidth={1.7}/>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[.12em] text-white/45">Archivo de video</p>
                        <p className="mt-1 truncate text-sm font-semibold text-white">{file?.name ?? (preparingFile ? "Preparando archivo..." : "Ningún video seleccionado")}</p>
                        {file && videoMetadata && <p className="mt-1 text-[11px] text-white/45">{resolutionLabel(videoMetadata.height)} · {videoMetadata.width} × {videoMetadata.height} · {formatFileSize(file.size)} · {formatVideoDuration(videoMetadata.duration)}</p>}
                      </div>
                    </div>
                    <button type="button" onClick={() => fileInputRef.current?.click()} disabled={busy || draftCreated || preparingFile} className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-white/15 bg-white/[.045] px-3.5 text-xs font-semibold text-white/85 transition hover:border-white/35 hover:bg-white/[.08] disabled:opacity-40">
                      {file ? <RefreshCw className="size-3.5"/> : <Plus className="size-4"/>}
                      {preparingFile ? "Preparando..." : file ? "Reemplazar" : "Seleccionar video"}
                    </button>
                  </div>
                  <div className="mt-3 h-[3px] overflow-hidden rounded-full bg-white/[.07]">
                    <div className={"h-full rounded-full transition-[width] duration-500 " + (file ? "w-full bg-[#61b77a]" : preparingFile ? "w-2/3 animate-pulse bg-white/50" : "w-0")}/>
                  </div>
                  <p className="mt-2 text-[10px] text-white/45">{file ? "Archivo listo para preparar y subir a PeakScore." : "Selecciona un video vertical MP4 o WebM para comenzar."}</p>
                </section>

                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_270px]">
                  <div className="min-w-0 space-y-5">
                    <section className="space-y-4">
                      <div>
                        <h3 className="text-sm font-bold text-white">Detalles</h3>
                        <p className="mt-1 text-[11px] text-white/40">Información que verán los estudiantes al descubrir tu Chispa.</p>
                      </div>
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
                          {subjectMenuOpen && <div role="listbox" aria-label="Materias disponibles" className="absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-36 overflow-y-auto overscroll-contain rounded-lg border border-white/15 bg-[#111111] p-1 shadow-[0_18px_50px_rgba(0,0,0,.75)] [scrollbar-color:#555_#111] [scrollbar-width:thin]">
                            {SUBJECTS.filter((item)=>item!==subject).map((item)=><button key={item} type="button" role="option" aria-selected={false} onClick={()=>{setSubject(item);setSubjectMenuOpen(false);}} className="flex min-h-8 w-full items-center rounded-md px-3 text-left text-[13px] font-medium text-white/75 transition hover:bg-white/[.09] hover:text-white focus-visible:bg-white/[.09] focus-visible:outline-none">{item}</button>)}
                          </div>}
                        </div>
                      </div>
                    </section>

                    <section className="rounded-xl border border-white/10 bg-[#101010] p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div><h3 className="text-xs font-bold text-white">Portada</h3><p className="mt-1 max-w-sm text-[11px] leading-5 text-white/45">Usaremos un fotograma del video o puedes seleccionar una imagen propia.</p></div>
                        <button type="button" onClick={()=>posterInputRef.current?.click()} disabled={!file || !posterPreviewUrl || busy || draftCreated} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-[11px] font-semibold text-white/80 transition hover:bg-white/[.06] disabled:opacity-35"><ImageIcon className="size-3.5"/>{customPoster?"Reemplazar":"Editar portada"}</button>
                      </div>
                      <div className="mt-3 flex items-center gap-3">
                        <div className="relative aspect-[9/16] w-[58px] shrink-0 overflow-hidden rounded-md border border-white/10 bg-[#171717]">
                          {posterPreviewUrl ? <img src={posterPreviewUrl} alt="Vista previa de la portada" className="h-full w-full object-cover"/> : <div className="flex h-full items-center justify-center text-white/25"><ImageIcon className="size-5"/></div>}
                        </div>
                        <div className="min-w-0"><p className="text-xs font-semibold text-white/80">{posterPreviewUrl?(customPoster?posterFile?.name:"Fotograma automático"):"Portada pendiente"}</p><p className="mt-1 text-[10px] leading-5 text-white/40">{posterPreviewUrl?"La miniatura se usará en las tarjetas y en el feed.":"Selecciona un video para generar una portada automáticamente."}</p></div>
                      </div>
                    </section>

                    <section className="rounded-xl border border-white/10 bg-[#101010] p-4">
                      <h3 className="text-xs font-bold text-white">Ajustes de publicación</h3>
                      <div className="mt-3 grid gap-3 sm:grid-cols-3">
                        <div><p className="text-[10px] uppercase tracking-[.1em] text-white/40">Visibilidad</p><p className="mt-1 text-xs font-semibold text-white">Pública</p></div>
                        <div><p className="text-[10px] uppercase tracking-[.1em] text-white/40">Acceso</p><p className="mt-1 text-xs font-semibold text-white">Gratuito</p></div>
                        <div><p className="text-[10px] uppercase tracking-[.1em] text-white/40">Publicación</p><p className="mt-1 text-xs font-semibold text-white">Tras revisión</p></div>
                      </div>
                      <p className="mt-3 border-t border-white/[.07] pt-3 text-[10px] leading-5 text-white/45">Las Chispas son gratuitas y públicas. El video se mantiene fuera del feed hasta completar la revisión.</p>
                    </section>
                  </div>

                  <aside className="min-w-0">
                    <div className="sticky top-0">
                      <div className="mb-3 flex items-center justify-between gap-3"><h3 className="text-xs font-bold text-white">Vista previa</h3><span className="text-[10px] text-white/35">Feed Chispas</span></div>
                      <div className="relative mx-auto aspect-[9/16] w-full max-w-[230px] overflow-hidden rounded-[28px] border-[5px] border-[#292929] bg-black shadow-[0_18px_50px_rgba(0,0,0,.35)]">
                        {previewUrl ? <video src={previewUrl} className="h-full w-full object-cover" muted playsInline autoPlay loop preload="metadata"/> : <button type="button" onClick={()=>fileInputRef.current?.click()} className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#101010] text-white/50 transition hover:bg-[#151515]"><span className="grid size-14 place-items-center rounded-full border border-white/15 bg-white/[.05]"><Upload className="size-5"/></span><span className="text-[11px] font-semibold">Seleccionar video</span></button>}
                        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between text-[9px] font-bold text-white [text-shadow:0_1px_5px_rgba(0,0,0,.8)]"><span>PeakScore</span><span>Chispas</span></div>
                        <div className="pointer-events-none absolute bottom-4 left-3 right-10 space-y-1 text-white [text-shadow:0_1px_5px_rgba(0,0,0,.9)]"><p className="text-[10px] font-bold">{title.trim()||"Título de tu Chispa"}</p><p className="line-clamp-2 text-[9px] text-white/85">{description.trim()||subject}</p></div>
                        <div className="pointer-events-none absolute bottom-5 right-2 flex flex-col items-center gap-3 text-white drop-shadow"><Heart className="size-4"/><MessageCircle className="size-4"/><Bookmark className="size-4"/><Share2 className="size-4"/></div>
                      </div>
                      <p className="mx-auto mt-3 max-w-[230px] text-center text-[10px] leading-5 text-white/35">La vista previa representa cómo se verá el video en el feed vertical.</p>
                    </div>
                  </aside>
                </div>

                {error && <p role="alert" aria-live="polite" className="rounded-lg border border-white/10 bg-[#141414] px-3.5 py-2.5 text-[11px] leading-5 text-white/75">{error}</p>}
                {busy && <CreatorUploadProgress progress={progress} stage={stage} fileName={file?.name} tone="green"/>}
                <footer className="flex flex-wrap justify-end gap-2 border-t border-white/10 pt-4">
                  <button type="button" disabled={busy||draftCreated} onClick={()=>setOpen(false)} className="h-10 rounded-full border border-white/20 px-5 text-xs font-semibold text-white/70 hover:bg-white/5 disabled:opacity-40">Cancelar</button>
                  <button type="submit" disabled={busy||preparingFile||!file||title.trim().length<3||description.trim().length<3} className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-6 text-xs font-black text-black transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-40">{busy?<LoaderCircle className="size-4 animate-spin"/>:<Upload className="size-4"/>}{busy?"Subiendo...":draftCreated?"Reintentar subida":"Enviar a revisión"}</button>
                </footer>
              </form>
            )}
          </section>
        </div>
      )}
    </>
  );
}
