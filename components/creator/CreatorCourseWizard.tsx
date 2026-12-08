"use client";

import Link from "next/link";
import * as tus from "tus-js-client";
import { useEffect, useMemo, useState, useRef, type ChangeEvent, type CSSProperties } from "react";
import { supabase } from "@/lib/supabase/browser";
import { compressCreatorVideo, CREATOR_VIDEO_LIMIT_BYTES, CREATOR_VIDEO_SOURCE_LIMIT_BYTES } from "@/lib/creator/compress-video";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  FileText,
  FileVideo,
  ImagePlus,
  LoaderCircle,
  Upload,
  X,
  MessageSquare,
} from "lucide-react";

const SUBJECTS = ["Matemáticas", "Lectura Crítica", "Ciencias Naturales", "Sociales y Ciudadanas", "Inglés"];
const PRICE_BANDS = ["Inicial", "Básica", "Intermedia", "Avanzada", "Especializada"];
const MATERIAL_TYPES = ["Guía de estudio", "Taller de ejercicios", "Simulacro ICFES", "Resumen", "Banco de preguntas", "Otro"];
const COURSE_STEPS = ["Archivo", "Detalles", "Elementos del vídeo", "Comprobaciones", "Visibilidad"] as const;
const MATERIAL_STEPS = ["Archivo", "Detalles", "Material", "Comprobaciones", "Visibilidad"] as const;

type ContentType = "course" | "material";
type AccessType = "free" | "premium";
type AssetKind = "course_video" | "material_file" | "thumbnail";
type ChapterDraft = { id: string; title: string; file: File };
type PreparedVideoPreview = { chapterId: string; sourceFile: File; file: File; url: string; cleanup: () => Promise<void> };

const primaryButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#238447] px-5 text-sm font-semibold text-white shadow-[0_2px_5px_rgba(29,115,57,.12)] transition-colors hover:bg-[#1c713b] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#238447]/15 disabled:cursor-not-allowed disabled:opacity-45";

const quietButton =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-[#3a423c] bg-[#171b18] px-4 text-sm font-semibold text-[#4b574e] transition-colors hover:border-[#4a554c] hover:bg-[#f8faf8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#238447]/10";

function mimeForFile(file: File, kind: AssetKind): string {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, string> = {
    mp4: "video/mp4",
    webm: "video/webm",
    pdf: "application/pdf",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ppt: "application/vnd.ms-powerpoint",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    xls: "application/vnd.ms-excel",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
  };
  const extensionMime = map[ext] ?? "";
  const detected = !file.type || file.type === "application/octet-stream" ? extensionMime : file.type;
  const allowed = kind === "course_video"
    ? ["video/mp4", "video/webm"]
    : kind === "thumbnail"
      ? ["image/png", "image/jpeg", "image/webp"]
      : [
          "application/pdf",
          "application/msword",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "application/vnd.ms-powerpoint",
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
          "application/vnd.ms-excel",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        ];
  return allowed.includes(detected) && extensionMime === detected ? detected : "";
}

function safeFilename(filename: string): string {
  const cleaned = filename
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "")
    .slice(-120);
  return cleaned || "archivo";
}

function formatBytes(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return mb >= 1024 ? (mb / 1024).toFixed(2) + " GB" : mb.toFixed(1) + " MB";
}

function uploadWithTus(
  file: File,
  path: string,
  token: string,
  accessToken: string,
  contentType: string,
  onProgress: (progress: number) => void,
): Promise<void> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const apiKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !apiKey) {
    return Promise.reject(new Error("Falta la configuración pública de Supabase."));
  }

  let storageOrigin: string;
  try {
    const parsed = new URL(supabaseUrl);
    if (!parsed.hostname.endsWith(".supabase.co")) {
      throw new Error("El host de Storage no tiene el formato esperado.");
    }
    storageOrigin = "https://" + parsed.hostname.replace(/\.supabase\.co$/, ".storage.supabase.co");
  } catch {
    return Promise.reject(new Error("No se pudo preparar la conexión segura de Storage."));
  }

  return new Promise((resolve, reject) => {
    const upload = new tus.Upload(file, {
      endpoint: storageOrigin + "/storage/v1/upload/resumable",
      headers: {
        authorization: `Bearer ${accessToken}`,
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
      // Tie a resumable session to this exact private object path. Re-selecting
      // the same file for another course must never resume into another object.
      fingerprint: () => Promise.resolve(`peakscore:${path}:${file.size}:${file.lastModified}`),
      retryDelays: [0, 3000, 5000, 10000, 20000],
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      onError(error) {
        reject(error);
      },
      onProgress(bytesUploaded, bytesTotal) {
        if (bytesTotal > 0) onProgress(Math.min(100, Math.round((bytesUploaded / bytesTotal) * 100)));
      },
      onSuccess() {
        onProgress(100);
        resolve();
      },
    });

    void upload.findPreviousUploads().then((previousUploads) => {
      if (previousUploads.length > 0) upload.resumeFromPreviousUpload(previousUploads[0]);
      upload.start();
    }).catch(reject);
  });
}


function RubikCubeLoader() {
  const pieces = Array.from({ length: 8 }, (_, index) => {
    const column = index % 2;
    const row = Math.floor(index / 2) % 2;
    const depth = Math.floor(index / 4);
    const x = column === 0 ? -23 : 23;
    const y = row === 0 ? -23 : 23;
    const z = depth === 0 ? -23 : 23;
    const tiltX = row === 0 ? -24 : 24;
    const tiltY = column === 0 ? -28 : 28;
    const tiltZ = depth === 0 ? -18 : 18;

    const faces = [
      { name: "front", transform: "translateZ(23px)", color: depth === 1 ? "#D92F38" : null },
      { name: "back", transform: "rotateY(180deg) translateZ(23px)", color: depth === 0 ? "#F18A22" : null },
      { name: "right", transform: "rotateY(90deg) translateZ(23px)", color: column === 1 ? "#245CCB" : null },
      { name: "left", transform: "rotateY(-90deg) translateZ(23px)", color: column === 0 ? "#239653" : null },
      { name: "top", transform: "rotateX(90deg) translateZ(23px)", color: row === 0 ? "#F7F7F2" : null },
      { name: "bottom", transform: "rotateX(-90deg) translateZ(23px)", color: row === 1 ? "#F2C51B" : null },
    ];

    return {
      id: index,
      x, y, z,
      scatterX: column === 0 ? "-28px" : "28px",
      scatterY: row === 0 ? "-28px" : "28px",
      scatterZ: depth === 0 ? "-28px" : "28px",
      tiltX: String(tiltX) + "deg",
      tiltY: String(tiltY) + "deg",
      tiltZ: String(tiltZ) + "deg",
      faces,
    };
  });

  return (
    <>
      <style>{`
        .ps-rubik-stage {
          position: relative;
          display: grid;
          width: 190px;
          height: 170px;
          place-items: center;
          perspective: 900px;
          overflow: visible;
          isolation: isolate;
        }

        .ps-rubik-stage::after {
          content: "";
          position: absolute;
          z-index: -1;
          bottom: 8px;
          width: 112px;
          height: 18px;
          border-radius: 50%;
          background: rgba(24, 35, 48, .13);
          filter: blur(13px);
          animation: ps-rubik-shadow 6.4s ease-in-out infinite;
        }

        .ps-rubik-cube {
          position: relative;
          width: 92px;
          height: 92px;
          transform-style: preserve-3d;
          transform: rotateX(-23deg) rotateY(-34deg);
          animation: ps-rubik-turn 6.4s cubic-bezier(.45,0,.25,1) infinite;
          will-change: transform;
        }

        .ps-rubik-piece {
          position: absolute;
          top: 50%;
          left: 50%;
          width: 46px;
          height: 46px;
          margin: -23px 0 0 -23px;
          transform-style: preserve-3d;
        }

        .ps-rubik-piece__body {
          position: relative;
          width: 46px;
          height: 46px;
          transform-style: preserve-3d;
          animation: ps-rubik-assemble 6.4s cubic-bezier(.62,.02,.3,1) infinite;
          animation-delay: var(--piece-delay, 0ms);
          will-change: transform;
        }

        .ps-rubik-piece__face {
          position: absolute;
          inset: 0;
          width: 46px;
          height: 46px;
          box-sizing: border-box;
          border: 2px solid #17191d;
          border-radius: 4px;
          background: #17191d;
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
        }

        .ps-rubik-piece__sticker {
          position: absolute;
          inset: 2px;
          border: 1px solid rgba(0,0,0,.20);
          border-radius: 3px;
          background:
            linear-gradient(145deg, rgba(255,255,255,.25), transparent 55%),
            var(--sticker-color);
          box-shadow:
            inset 0 1px 1px rgba(255,255,255,.23),
            inset 0 -2px 3px rgba(0,0,0,.13);
        }

        @keyframes ps-rubik-assemble {
          0%, 13% {
            transform: translate3d(0,0,0) rotateX(0) rotateY(0) rotateZ(0);
          }
          28% {
            transform:
              translate3d(var(--scatter-x), var(--scatter-y), var(--scatter-z))
              rotateX(var(--tilt-x))
              rotateY(var(--tilt-y))
              rotateZ(var(--tilt-z));
          }
          48%, 57% {
            transform:
              translate3d(var(--scatter-x), var(--scatter-y), var(--scatter-z))
              rotateX(var(--tilt-x))
              rotateY(var(--tilt-y))
              rotateZ(var(--tilt-z));
          }
          78%, 88%, 100% {
            transform: translate3d(0,0,0) rotateX(0) rotateY(0) rotateZ(0);
          }
        }

        @keyframes ps-rubik-turn {
          0%, 13%, 100% { transform: rotateX(-23deg) rotateY(-34deg); }
          28%, 48% { transform: rotateX(-9deg) rotateY(5deg); }
          57%, 78% { transform: rotateX(13deg) rotateY(28deg); }
          88% { transform: rotateX(-23deg) rotateY(-34deg); }
        }

        @keyframes ps-rubik-shadow {
          0%, 13%, 88%, 100% { transform: scale(.88); opacity: .52; }
          28%, 48%, 57% { transform: scale(1.12); opacity: .9; }
          78% { transform: scale(.95); opacity: .68; }
        }

        @media (prefers-reduced-motion: reduce) {
          .ps-rubik-cube,
          .ps-rubik-piece__body,
          .ps-rubik-stage::after {
            animation: none !important;
          }
          .ps-rubik-cube { transform: rotateX(-23deg) rotateY(-34deg); }
          .ps-rubik-piece__body { transform: none; }
        }
      `}</style>
      <div className="ps-rubik-stage" role="img" aria-label="Cubo Rubik de colores que se desarma y vuelve a ensamblarse">
        <div className="ps-rubik-cube">
          {pieces.map((piece) => (
            <div
              className="ps-rubik-piece"
              key={piece.id}
              style={{
                transform: "translate3d(" + piece.x + "px, " + piece.y + "px, " + piece.z + "px)",
                "--scatter-x": piece.scatterX,
                "--scatter-y": piece.scatterY,
                "--scatter-z": piece.scatterZ,
                "--tilt-x": piece.tiltX,
                "--tilt-y": piece.tiltY,
                "--tilt-z": piece.tiltZ,
                "--piece-delay": String(piece.id * 42) + "ms",
              } as CSSProperties}
            >
              <div className="ps-rubik-piece__body">
                {piece.faces.map((face) => (
                  <div
                    className="ps-rubik-piece__face"
                    key={face.name}
                    style={{ transform: face.transform }}
                  >
                    {face.color && (
                      <span
                        className="ps-rubik-piece__sticker"
                        style={{ "--sticker-color": face.color } as unknown as CSSProperties}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function RightsCheckAnimation({ checked }: { checked: boolean }) {
  return (
    <>
      <style>{`
        .ps-rights-check {
          position: relative;
          display: grid;
          width: 48px;
          height: 48px;
          flex: 0 0 48px;
          place-items: center;
          border: 1.5px solid #cbd5df;
          border-radius: 50%;
          background: #fff;
          transition: border-color .25s ease, background .25s ease, box-shadow .25s ease;
        }

        .ps-rights-check__mark {
          width: 48px;
          height: 48px;
          overflow: visible;
        }

        .ps-rights-check__path {
          fill: none;
          stroke: #fff;
          stroke-width: 5.5;
          stroke-linecap: round;
          stroke-linejoin: round;
          stroke-dasharray: 39;
          stroke-dashoffset: 39;
        }

        .ps-rights-check--checked {
          border-color: #399c4b;
          background: #399c4b;
          box-shadow: 0 5px 15px rgba(38,145,61,.22), 0 0 0 5px rgba(57,156,75,.08);
          animation: ps-rights-pop .62s cubic-bezier(.18,.89,.32,1.35) both;
        }

        .ps-rights-check--checked::before {
          content: "";
          position: absolute;
          inset: -5px;
          border: 2px solid rgba(57,156,75,.35);
          border-radius: 50%;
          animation: ps-rights-ripple .7s ease-out both;
          pointer-events: none;
        }

        .ps-rights-check--checked .ps-rights-check__path {
          animation: ps-rights-draw .52s cubic-bezier(.65,0,.25,1) .12s forwards;
        }

        @keyframes ps-rights-pop {
          0% { transform: scale(.42); }
          58% { transform: scale(1.12); }
          78% { transform: scale(.96); }
          100% { transform: scale(1); }
        }

        @keyframes ps-rights-draw {
          to { stroke-dashoffset: 0; }
        }

        @keyframes ps-rights-ripple {
          0% { transform: scale(.72); opacity: .9; }
          100% { transform: scale(1.48); opacity: 0; }
        }

        @media (prefers-reduced-motion: reduce) {
          .ps-rights-check--checked,
          .ps-rights-check--checked::before {
            animation: none !important;
          }
          .ps-rights-check--checked .ps-rights-check__path {
            animation: none !important;
            stroke-dashoffset: 0;
          }
        }
      `}</style>
      <span
        className={"ps-rights-check " + (checked ? "ps-rights-check--checked" : "")}
        aria-hidden="true"
      >
        {checked && (
          <svg className="ps-rights-check__mark" viewBox="0 0 48 48" fill="none">
            <path className="ps-rights-check__path" d="M11 24.5 20.2 33.5 37 15.5" />
          </svg>
        )}
      </span>
    </>
  );
}

export default function CreatorCourseWizard({
  initialType = "course",
  modalMode = false,
  onClose,
}: {
  initialType?: ContentType;
  modalMode?: boolean;
  onClose?: () => void;
}) {
  const [contentType, setContentType] = useState<ContentType>(initialType);
  const [step, setStep] = useState(0);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [materialFile, setMaterialFile] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [courseName, setCourseName] = useState("");
  const [chapterName, setChapterName] = useState("");
  const [additionalChapters, setAdditionalChapters] = useState<ChapterDraft[]>([]);
  const [chapterError, setChapterError] = useState("");
  const [materialType, setMaterialType] = useState(MATERIAL_TYPES[0]);
  const [materialFocus, setMaterialFocus] = useState("");
  const [access, setAccess] = useState<AccessType>("free");
  const [priceBand, setPriceBand] = useState(PRICE_BANDS[1]);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStage, setUploadStage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitMessage, setSubmitMessage] = useState("");
  const [publishedStatus, setPublishedStatus] = useState<"published" | "pending_review" | null>(null);
  const [previewChapterId, setPreviewChapterId] = useState("main");
  const [preparedPreview, setPreparedPreview] = useState<PreparedVideoPreview | null>(null);
  const [previewStatus, setPreviewStatus] = useState<"idle" | "optimizing" | "ready" | "error">("idle");
  const [previewProgress, setPreviewProgress] = useState(0);
  const [previewError, setPreviewError] = useState("");
  const [previewRetryKey, setPreviewRetryKey] = useState(0);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string | null>(null);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);

  const steps = contentType === "course" ? COURSE_STEPS : MATERIAL_STEPS;
  const modalStepLabels = steps.slice(1);
  const selectedFile = contentType === "course" ? videoFile : materialFile;
  const previewChapters = contentType === "course" && videoFile
    ? [{ id: "main", title: chapterName.trim() || "Capítulo 1", file: videoFile }, ...additionalChapters]
    : [];
  const activePreviewChapter = previewChapters.find((chapter) => chapter.id === previewChapterId) ?? previewChapters[0] ?? null;
  const previewSourceFile = activePreviewChapter?.file ?? null;
  const activePreviewChapterId = activePreviewChapter?.id ?? null;

  const formattedSize = useMemo(() => {
    if (!selectedFile) return "";
    return formatBytes(selectedFile.size);
  }, [selectedFile]);

  useEffect(() => {
    if (!videoFile) {
      setVideoPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(videoFile);
    setVideoPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [videoFile]);

  useEffect(() => {
    if (!thumbnailFile) {
      setThumbnailPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(thumbnailFile);
    setThumbnailPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [thumbnailFile]);

  useEffect(() => {
    if (!modalMode) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) onClose?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modalMode, isSubmitting, onClose]);

  useEffect(() => {
    if (!modalMode) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [modalMode]);

  useEffect(() => {
    if (step !== 1 || contentType !== "course" || !previewSourceFile || !activePreviewChapterId) return;
    let cancelled = false;
    let result: Awaited<ReturnType<typeof compressCreatorVideo>> | null = null;
    let objectUrl: string | null = null;
    setPreparedPreview(null);
    setPreviewError("");
    setPreviewProgress(0);
    setPreviewStatus("optimizing");
    void compressCreatorVideo(previewSourceFile, (progress) => {
      if (!cancelled) setPreviewProgress(Math.max(0, Math.min(100, Math.round(progress * 100))));
    }).then((compressed) => {
      result = compressed;
      if (cancelled) {
        void compressed.cleanup();
        return;
      }
      objectUrl = URL.createObjectURL(compressed.file);
      setPreparedPreview({
        chapterId: activePreviewChapterId,
        sourceFile: previewSourceFile,
        file: compressed.file,
        url: objectUrl,
        cleanup: compressed.cleanup,
      });
      setPreviewProgress(100);
      setPreviewStatus("ready");
    }).catch((error: unknown) => {
      if (cancelled) return;
      setPreviewError(error instanceof Error ? error.message : "No se pudo preparar la vista previa del video.");
      setPreviewStatus("error");
    });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (result) void result.cleanup();
    };
  }, [step, contentType, previewSourceFile, activePreviewChapterId, previewRetryKey]);

  function changeContentType(nextType: ContentType) {
    if (isSubmitting) return;
    setContentType(nextType);
    setFileError("");
    setSubmitError("");
    setVideoFile(null);
    setMaterialFile(null);
    setThumbnailFile(null);
    setAdditionalChapters([]);
    setChapterError("");
    setPreviewChapterId("main");
    setPreviewRetryKey((current) => current + 1);
  }

  function acceptMainFile(file: File | null) {
    if (!file) return;

    const kind: AssetKind = contentType === "course" ? "course_video" : "material_file";
    const mime = mimeForFile(file, kind);
    const maxBytes = kind === "course_video" ? CREATOR_VIDEO_SOURCE_LIMIT_BYTES : 15 * 1024 * 1024;
    if (!mime || file.size <= 0 || file.size > maxBytes) {
      setFileError(kind === "course_video"
        ? "Usa un video MP4 o WebM de máximo 1 GB. PeakScore lo optimiza antes de subirlo."
        : "Usa PDF, DOC, DOCX, PPT, PPTX, XLS o XLSX de máximo 15 MB.");
      return;
    }

    setFileError("");
    if (contentType === "course") {
      setVideoFile(file);
      const baseTitle = file.name.replace(/\\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
      setTitle((current) => current.trim() ? current : baseTitle.slice(0, 100));
      setCourseName((current) => current.trim() ? current : baseTitle.slice(0, 160));
      setChapterName((current) => current.trim() ? current : baseTitle.slice(0, 160));
      if (modalMode) setStep(1);
    } else {
      setMaterialFile(file);
      const baseTitle = file.name.replace(/\\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
      setTitle((current) => current.trim() ? current : baseTitle.slice(0, 100));
      if (modalMode) setStep(1);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    acceptMainFile(event.target.files?.[0] ?? null);
    event.target.value = "";
  }

  function handleMainFileDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    acceptMainFile(event.dataTransfer.files?.[0] ?? null);
  }

  function captureCurrentVideoFrame() {
    const video = videoPreviewRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      setFileError("Espera a que el vídeo termine de cargar para seleccionar un fotograma.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setFileError("No se pudo preparar el fotograma. Sube una miniatura desde tu dispositivo.");
      return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) {
        setFileError("No se pudo generar la miniatura del vídeo.");
        return;
      }
      const filename = (videoFile?.name.replace(/\\.[^.]+$/, "") || "peakscore-video") + "-miniatura.jpg";
      setThumbnailFile(new File([blob], filename, { type: "image/jpeg" }));
      setFileError("");
    }, "image/jpeg", 0.92);
  }

  function handleAdditionalChaptersChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    const valid: ChapterDraft[] = [];
    const maxBytes = CREATOR_VIDEO_SOURCE_LIMIT_BYTES;

    for (const file of files) {
      if (mimeForFile(file, "course_video") !== "video/mp4" && mimeForFile(file, "course_video") !== "video/webm") {
        setChapterError("Cada capítulo adicional debe ser un video MP4 o WebM.");
        event.target.value = "";
        return;
      }
      if (file.size <= 0 || file.size > maxBytes) {
        setChapterError("Cada video de capítulo puede pesar máximo 1 GB antes de optimizarlo.");
        event.target.value = "";
        return;
      }
      const baseTitle = file.name.replace(/\.[^.]+$/, "").slice(0, 160);
      valid.push({ id: crypto.randomUUID(), title: baseTitle, file });
    }

    setChapterError("");
    setAdditionalChapters((current) => [...current, ...valid]);
    event.target.value = "";
  }

  function handleThumbnailChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    const mime = mimeForFile(file, "thumbnail");
    if (!mime || file.size <= 0 || file.size > 2 * 1024 * 1024) {
      setFileError("La portada debe ser PNG, JPG o WebP y pesar máximo 2 MB.");
      event.target.value = "";
      return;
    }
    setFileError("");
    setThumbnailFile(file);
  }

  const canContinue = [
    Boolean(selectedFile),
    Boolean(title.trim() && description.trim() && (contentType === "course" ? courseName.trim() : materialFocus.trim())),
    contentType === "course"
      ? Boolean(chapterName.trim() && additionalChapters.every((chapter) => chapter.title.trim()))
      : Boolean(materialType),
    rightsConfirmed,
    access === "free" || Boolean(priceBand),
  ][step];

  function nextStep() {
    if (canContinue && step < steps.length - 1) setStep((current) => current + 1);
  }

  async function uploadAsset(args: {
    userId: string;
    accessToken: string;
    contentId: string;
    file: File;
    kind: AssetKind;
    progressBase: number;
    progressWeight: number;
    onProgress: (value: number) => void;
  }): Promise<string> {
    const { userId, accessToken, contentId, file, kind, progressBase, progressWeight, onProgress } = args;
    const assetId = crypto.randomUUID();
    const mimeType = mimeForFile(file, kind);
    if (!mimeType) throw new Error("El formato del archivo no está permitido.");
    const path = [
      userId,
      contentId,
      kind,
      assetId + "-" + safeFilename(file.name),
    ].join("/");

    const { error: assetError } = await supabase.from("creator_content_assets").insert({
      id: assetId,
      content_id: contentId,
      owner_id: userId,
      asset_type: kind,
      bucket_id: "creator-content",
      object_path: path,
      original_filename: file.name.slice(0, 180),
      mime_type: mimeType,
      file_size_bytes: file.size,
    });
    if (assetError) throw assetError;

    const { error: reserveError } = await supabase.rpc("reserve_creator_content_upload", {
      p_asset_id: assetId,
    });
    if (reserveError) {
      if (reserveError.message.includes("creator_storage_budget_exceeded")) {
        throw new Error("Se alcanzó el espacio reservado para Creator. PeakScore mantiene un límite de almacenamiento para proteger el plan gratuito.");
      }
      throw reserveError;
    }

    const { data: signedData, error: signedError } = await supabase.storage
      .from("creator-content")
      .createSignedUploadUrl(path);
    if (signedError || !signedData?.token) {
      throw signedError ?? new Error("No se pudo generar el permiso temporal de subida.");
    }

    await uploadWithTus(file, path, signedData.token, accessToken, mimeType, (progress) => {
      onProgress(Math.min(99, Math.round(progressBase + progressWeight * progress / 100)));
    });

    const { error: completeError } = await supabase.rpc("complete_creator_content_upload", {
      p_asset_id: assetId,
    });
    if (completeError) throw completeError;
    return assetId;
  }

  async function submitContent() {
    if (!selectedFile || !rightsConfirmed || isSubmitting || publishedStatus) return;

    setIsSubmitting(true);
    setSubmitError("");
    setSubmitMessage("");
    setUploadProgress(0);

    let contentId = "";
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) throw new Error("Tu sesión terminó. Vuelve a iniciar sesión para publicar.");

      const userId = userData.user.id;
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (sessionError || !accessToken || sessionData.session?.user.id !== userId) {
        throw new Error("Tu sesión de subida no está disponible. Cierra sesión y vuelve a entrar antes de publicar.");
      }
      if (contentType === "course" && !videoFile) {
        throw new Error("Selecciona el video principal del curso antes de publicar.");
      }
      contentId = crypto.randomUUID();

      const { error: contentError } = await supabase.from("creator_contents").insert({
        id: contentId,
        owner_id: userId,
        content_type: contentType,
        title: title.trim(),
        description: description.trim(),
        subject,
        course_name: contentType === "course" ? courseName.trim() : null,
        material_type: contentType === "material" ? materialType : null,
        material_topic: contentType === "material" ? materialFocus.trim() : null,
        access_type: access,
        price_band: access === "premium" ? priceBand : null,
      });
      if (contentError) throw contentError;

      const chapterUploads = contentType === "course" && videoFile
        ? [
            { id: "main", title: chapterName.trim(), file: videoFile },
            ...additionalChapters.map((chapter) => ({ id: chapter.id, title: chapter.title.trim(), file: chapter.file })),
          ]
        : [];
      if (contentType === "course") {
        for (let index = 0; index < chapterUploads.length; index += 1) {
          const chapter = chapterUploads[index];
          const chapterLabel = `capítulo ${index + 1} de ${chapterUploads.length}`;
          const preparedForChapter = preparedPreview?.chapterId === chapter.id && preparedPreview.sourceFile === chapter.file
            ? preparedPreview
            : null;
          setUploadStage(preparedForChapter ? `Preparando ${chapterLabel} para la subida` : `Optimizando ${chapterLabel} antes de subirlo`);
          const compressed = preparedForChapter
            ? { file: preparedForChapter.file, cleanup: preparedForChapter.cleanup }
            : await compressCreatorVideo(chapter.file, (progress) => {
                setUploadProgress(Math.min(35, Math.round(((index + progress) / chapterUploads.length) * 35)));
              });
          if (preparedForChapter) setUploadProgress(Math.min(35, Math.round(((index + 1) / chapterUploads.length) * 35)));
          try {
            if (compressed.file.size > CREATOR_VIDEO_LIMIT_BYTES) {
              throw new Error("El video optimizado todavía supera el límite de almacenamiento configurado.");
            }
            setUploadStage(`Subiendo ${chapterLabel}`);
            const uploadBase = 35 + (index / chapterUploads.length) * 60;
            const uploadWeight = 60 / chapterUploads.length;
            const assetId = await uploadAsset({
              userId,
              accessToken,
              contentId,
              file: compressed.file,
              kind: "course_video",
              progressBase: uploadBase,
              progressWeight: uploadWeight,
              onProgress: (progress) => setUploadProgress(Math.min(95, Math.round(uploadBase + uploadWeight * progress / 100))),
            });
            const { error: chapterError } = await supabase.from("creator_content_chapters").insert({
              id: crypto.randomUUID(),
              content_id: contentId,
              owner_id: userId,
              asset_id: assetId,
              title: chapter.title,
              sort_order: index + 1,
            });
            if (chapterError) throw chapterError;
          } finally {
            await compressed.cleanup();
          }
        }
      } else {
        setUploadStage("Subiendo material ICFES");
        await uploadAsset({
          userId,
          accessToken,
          contentId,
          file: selectedFile,
          kind: "material_file",
          progressBase: 0,
          progressWeight: 95,
          onProgress: (progress) => setUploadProgress(Math.min(95, Math.round(progress * 0.95))),
        });
      }

      if (thumbnailFile) {
        setUploadStage("Subiendo portada del curso");
        await uploadAsset({
          userId,
          accessToken,
          contentId,
          file: thumbnailFile,
          kind: "thumbnail",
          progressBase: 95,
          progressWeight: 5,
          onProgress: (progress) => setUploadProgress(Math.min(99, Math.round(95 + progress * 0.05))),
        });
      }

      setUploadStage("Verificando la publicación");
      const { data: submitted, error: submitError } = await supabase.rpc("submit_creator_content", {
        p_content_id: contentId,
      });
      if (submitError) throw submitError;

      const status = (submitted as { publication_status?: string } | null)?.publication_status;
      if (status === "published") {
        setPublishedStatus("published");
        setSubmitMessage("Tu contenido gratuito ya está publicado en el Explorador.");
      } else {
        setPublishedStatus("pending_review");
        setSubmitMessage("Tu contenido premium se guardó y quedó pendiente de revisión comercial. Todavía no se vende ni se desbloquea para estudiantes.");
      }
      setUploadProgress(100);
      setUploadStage("Contenido verificado");
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo completar la publicación.";
      setSubmitError(message);
      if (contentId) {
        setSubmitMessage("El borrador quedó guardado si se alcanzó a crear. Revisa el estado antes de volver a publicar para evitar duplicados.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main
      onMouseDown={(event) => {
        if (modalMode && event.target === event.currentTarget && !isSubmitting) onClose?.();
      }}
      className={modalMode
        ? "fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 p-2 sm:p-5"
        : "creator-course-wizard min-h-[calc(100dvh-76px)] bg-transparent px-4 py-6 text-[#edf1ed] sm:px-7 sm:py-8"}
    >
      <style>{`
        .creator-course-wizard { color-scheme: dark; }
        .creator-course-wizard section {
          background: #141715 !important;
          border-color: #303732 !important;
          box-shadow: none !important;
          color: #edf1ed !important;
        }
        .creator-course-wizard input:not([type="checkbox"]):not([type="file"]),
        .creator-course-wizard textarea,
        .creator-course-wizard select {
          color: #edf1ed !important;
          background-color: #1b201c !important;
          border-color: #3a423c !important;
        }
        .creator-course-wizard input::placeholder,
        .creator-course-wizard textarea::placeholder { color: #78847b !important; }
        .creator-course-wizard select option { color: #edf1ed; background: #1b201c; }
        .creator-course-wizard [class*="bg-white"] { background-color: #1b201c !important; }
      `}</style>
      <div className={modalMode ? "relative flex h-[min(790px,calc(100dvh-32px))] w-[min(1040px,calc(100vw-24px))] flex-col overflow-hidden rounded-[22px] border border-[#414141] bg-[#202020] shadow-[0_30px_100px_rgba(0,0,0,.62)] sm:h-[min(790px,calc(100dvh-64px))] sm:w-[min(1040px,calc(100vw-48px))]" : "mx-auto max-w-7xl"}>
        {modalMode ? (
          <>
            <header className="flex h-[64px] shrink-0 items-center justify-between border-b border-[#3b3b3b] px-5 sm:px-7">
              <div className="min-w-0">
                <h1 className="truncate text-[17px] font-bold tracking-[-.02em] text-[#f5f5f5]">
                  {step === 0 ? (contentType === "course" ? "Subir vídeos" : "Subir material") : (title.trim() || selectedFile?.name || "Nuevo contenido")}
                </h1>
                {step > 0 && <p className="mt-0.5 truncate text-[10px] text-[#a0a0a0]">{selectedFile?.name || "Contenido nuevo"} · {publishedStatus ? "Guardado" : "Guardado como borrador al publicar"}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <button type="button" aria-label="Enviar comentarios" className="hidden h-9 w-9 items-center justify-center rounded-lg text-[#c7c7c7] transition-colors hover:bg-[#333] hover:text-white sm:inline-flex">
                  <MessageSquare className="h-[18px] w-[18px]" strokeWidth={1.8} />
                </button>
                <button type="button" onClick={() => !isSubmitting && onClose?.()} disabled={isSubmitting} aria-label="Cerrar ventana" className="flex h-9 w-9 items-center justify-center rounded-lg text-[#c7c7c7] transition-colors hover:bg-[#333] hover:text-white disabled:opacity-40">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </header>
            {step > 0 && (
              <nav className="grid shrink-0 grid-cols-4 gap-4 border-b border-[#3a3a3a] px-5 py-3 sm:px-10" aria-label="Etapas de publicación">
                {modalStepLabels.map((label, index) => {
                  const targetStep = index + 1;
                  const active = step === targetStep;
                  const complete = step > targetStep;
                  return (
                    <button key={label} type="button" onClick={() => targetStep < step && !isSubmitting && setStep(targetStep)} disabled={isSubmitting || targetStep > step} className="min-w-0 text-center disabled:cursor-default">
                      <span className={"mx-auto mb-1.5 block h-[4px] rounded-full transition-colors " + (active || complete ? "bg-[#e4e4e4]" : "bg-[#565656]")} />
                      <span className={"block truncate text-[10px] font-semibold sm:text-xs " + (active ? "text-white" : complete ? "text-[#c7c7c7]" : "text-[#858585]")}>{label}</span>
                    </button>
                  );
                })}
              </nav>
            )}
          </>
        ) : (
          <>
        <Link href="/profesor" className="inline-flex items-center gap-2 text-sm font-semibold text-[#a9b5ac] transition-colors hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Volver a Creator Studio
        </Link>

        <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#89948c]">Creator Studio / Nuevo contenido</p>
            <h1 className="mt-1 text-[27px] font-extrabold tracking-[-.045em] text-[#edf1ed] sm:text-[30px]">
              {contentType === "course" ? "Crear un curso" : "Publicar material ICFES"}
            </h1>
            <p className="mt-1 text-sm text-[#96a097]">Prepara, organiza y revisa tu contenido antes de publicarlo.</p>
          </div>
          <span className="rounded-lg border border-[#303732] bg-[#171b18] px-3 py-2 text-[11px] font-semibold text-[#bbc5bd]">
            Paso {step + 1} de {steps.length}
          </span>
        </div>


            <div className="mt-6 grid grid-cols-5 gap-2 rounded-xl border border-[#303732] bg-[#171b18] px-3 py-3 sm:px-5" aria-label="Pasos de publicación">
              {steps.map((label, index) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => index < step && !isSubmitting && setStep(index)}
                  className="min-w-0 text-left"
                  aria-current={index === step ? "step" : undefined}
                  disabled={isSubmitting}
                >
                  <span className={`mb-2 block h-1.5 rounded-full transition-colors duration-300 ${index <= step ? "bg-[#25894b]" : "bg-[#dce5dc]"}`} />
                  <span className={`hidden text-[11px] font-bold sm:block ${index === step ? "text-[#236a3a]" : "text-[#89948c]"}`}>{label}</span>
                  <span className={`text-[10px] font-bold sm:hidden ${index === step ? "text-[#236a3a]" : "text-[#89948c]"}`}>{index + 1}/5</span>
                </button>
              ))}
            </div>
          </>
        )}


          {steps.map((label, index) => (
            <button
              key={label}
              type="button"
              onClick={() => index < step && !isSubmitting && setStep(index)}
              className="min-w-0 text-left"
              aria-current={index === step ? "step" : undefined}
              disabled={isSubmitting}
            >
              <span className={`mb-2 block h-1.5 rounded-full transition-colors duration-300 ${index <= step ? "bg-[#25894b]" : "bg-[#dce5dc]"}`} />
              <span className={`hidden text-[11px] font-bold sm:block ${index === step ? "text-[#236a3a]" : "text-[#89948c]"}`}>{label}</span>
              <span className={`text-[10px] font-bold sm:hidden ${index === step ? "text-[#236a3a]" : "text-[#89948c]"}`}>{index + 1}/5</span>
            </button>
          ))}
        </div>

        <div className={modalMode ? "min-h-0 flex-1 overflow-y-auto" : "mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_318px]"}>
        <section className={modalMode ? "min-w-0 border-0 bg-transparent px-5 py-5 sm:px-8 sm:py-6" : "min-w-0 rounded-xl border border-[#303732] bg-[#171b18] p-5 shadow-[0_2px_8px_rgba(18,32,22,.025)] sm:p-7"}>
          <div>
            {(!modalMode || step > 0) && <h2 className="text-[22px] font-extrabold tracking-[-.035em] text-[#f1f1f1]">{steps[step]}</h2>}
          </div>

          {step === 0 && (
            modalMode ? (
              <div className="flex min-h-[590px] flex-1 flex-col px-6 py-6 sm:px-10">
                <div
                  onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = "copy"; }}
                  onDrop={handleMainFileDrop}
                  className="flex flex-1 flex-col items-center justify-center rounded-[18px] border border-dashed border-[#545454] bg-[#202020] px-5 py-10 text-center transition-colors hover:border-[#858585] hover:bg-[#242424]"
                >
                  <div className="flex h-[116px] w-[116px] items-center justify-center rounded-full bg-[#373737] text-[#f1f1f1] shadow-[0_10px_30px_rgba(0,0,0,.22)]">
                    <Upload className="h-12 w-12" strokeWidth={1.7} />
                  </div>
                  <h2 className="mt-7 text-[17px] font-semibold text-[#f3f3f3]">
                    {contentType === "course" ? "Arrastra y suelta archivos de vídeo para subirlos" : "Arrastra y suelta tu material para subirlo"}
                  </h2>
                  <p className="mt-2 text-xs text-[#a3a3a3]">o</p>
                  <label className="mt-4 inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-[#f4f4f4] px-6 text-[13px] font-bold text-[#202020] transition-colors hover:bg-white">
                    Seleccionar {contentType === "course" ? "archivos" : "archivo"}
                    <input
                      type="file"
                      accept={contentType === "course" ? "video/mp4,video/webm,.mp4,.webm" : ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"}
                      onChange={handleFileChange}
                      disabled={isSubmitting || Boolean(publishedStatus)}
                      className="sr-only"
                    />
                  </label>
                  <p className="mt-5 text-[11px] text-[#929292]">
                    {contentType === "course" ? "MP4 o WebM · Máximo 1 GB antes de optimizar" : "PDF, DOC, DOCX, PPT, PPTX, XLS o XLSX · Máximo 15 MB"}
                  </p>
                  {fileError && <p role="alert" className="mt-4 max-w-lg text-xs font-semibold text-[#ff9d91]">{fileError}</p>}
                </div>
                <p className="mx-auto mt-5 max-w-[760px] text-center text-[10px] leading-5 text-[#919191]">
                  Al subir contenido a PeakScore confirmas que tienes los derechos o permisos necesarios para publicar el archivo y los materiales que contiene. Asegúrate de respetar la privacidad y los derechos de autor de otras personas.
                </p>
              </div>
            ) : (
              <div className="mt-6 space-y-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <button type="button" onClick={() => changeContentType("course")} aria-pressed={contentType === "course"} disabled={isSubmitting || Boolean(publishedStatus)} className={`rounded-xl border p-4 text-left transition-colors disabled:cursor-not-allowed ${contentType === "course" ? "border-[#4a9a60] bg-[#1d2a21]" : "border-[#303732] bg-[#171b18] hover:bg-[#1b201c]"}`}>
                    <span className="flex items-center gap-3">
                      <span className="flex size-11 items-center justify-center rounded-xl bg-[#263b2b] text-[#a8cdb1]"><FileVideo className="h-5 w-5" /></span>
                      <span><span className="block text-sm font-bold">Curso en vídeo</span><span className="mt-0.5 block text-xs text-[#9aa69d]">Clases organizadas por capítulos</span></span>
                    </span>
                  </button>
                  <button type="button" onClick={() => changeContentType("material")} aria-pressed={contentType === "material"} disabled={isSubmitting || Boolean(publishedStatus)} className={`rounded-xl border p-4 text-left transition-colors disabled:cursor-not-allowed ${contentType === "material" ? "border-[#4a9a60] bg-[#1d2a21]" : "border-[#303732] bg-[#171b18] hover:bg-[#1b201c]"}`}>
                    <span className="flex items-center gap-3">
                      <span className="flex size-11 items-center justify-center rounded-xl bg-[#263b2b] text-[#a8cdb1]"><FileText className="h-5 w-5" /></span>
                      <span><span className="block text-sm font-bold">Material ICFES</span><span className="mt-0.5 block text-xs text-[#9aa69d]">Guías, talleres y simulacros</span></span>
                    </span>
                  </button>
                </div>
                <label className="group flex min-h-[230px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#454d47] bg-[#171b18] px-5 py-9 text-center transition-colors hover:border-[#718b77] hover:bg-[#1b201c]">
                  <span className="flex size-14 items-center justify-center rounded-2xl bg-[#263b2b] text-[#a8cdb1]"><Upload className="h-7 w-7" /></span>
                  <span className="mt-4 text-base font-bold">{selectedFile ? "Cambiar archivo" : contentType === "course" ? "Selecciona tu vídeo" : "Selecciona tu material"}</span>
                  <span className="mt-1 max-w-full truncate text-xs text-[#9aa69d]">{selectedFile ? selectedFile.name : "Haz clic para elegir un archivo de tu dispositivo"}</span>
                  <input type="file" accept={contentType === "course" ? "video/mp4,video/webm,.mp4,.webm" : ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"} onChange={handleFileChange} disabled={isSubmitting || Boolean(publishedStatus)} className="sr-only" />
                </label>
                {contentType === "course" && <p className="text-xs leading-5 text-[#a2ada4]">PeakScore optimiza el vídeo antes de subirlo. Archivo de origen: hasta 1 GB. Tamaño final máximo: {formatBytes(CREATOR_VIDEO_LIMIT_BYTES)}.</p>}
                {fileError && <p role="alert" className="text-xs font-semibold text-[#ff9d91]">{fileError}</p>}
              </div>
            )
          )}

          {step === 1 && (
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="creator-content-title" className="text-xs font-bold text-[#c1cbc3]">{contentType === "course" ? "Título del curso" : "Título del material"}</label>
                <input id="creator-content-title" value={title} onChange={(event) => setTitle(event.target.value.slice(0, 100))} maxLength={100} placeholder={contentType === "course" ? "Ej. Álgebra para Saber 11" : "Ej. Guía de funciones y ecuaciones"} disabled={isSubmitting} className="mt-2 h-12 w-full rounded-xl border border-[#3a423c] bg-[#171b18] px-4 text-sm outline-none transition focus:border-[#4f9a64] focus:ring-4 focus:ring-[#4d9561]/10" />
                <p className="mt-1 text-right text-[10px] text-[#8b958c]">{title.length}/100</p>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="creator-content-description" className="text-xs font-bold text-[#c1cbc3]">Descripción</label>
                <textarea id="creator-content-description" value={description} onChange={(event) => setDescription(event.target.value.slice(0, 5000))} maxLength={5000} rows={4} placeholder="Explica qué aprenderá el estudiante..." disabled={isSubmitting} className="mt-2 w-full resize-y rounded-xl border border-[#3a423c] bg-[#171b18] px-4 py-3 text-sm outline-none transition focus:border-[#4f9a64] focus:ring-4 focus:ring-[#4d9561]/10" />
              </div>
              <div>
                <label htmlFor="creator-subject" className="text-xs font-bold text-[#c1cbc3]">Materia</label>
                <select id="creator-subject" value={subject} onChange={(event) => setSubject(event.target.value)} disabled={isSubmitting} className="mt-2 h-12 w-full rounded-xl border border-[#3a423c] bg-[#171b18] px-3 text-sm outline-none focus:border-[#4f9a64]">
                  {SUBJECTS.map((item) => <option key={item}>{item}</option>)}
                </select>
              </div>
              {contentType === "course" ? (
                <div>
                  <label htmlFor="creator-course-name" className="text-xs font-bold text-[#c1cbc3]">Nombre del curso</label>
                  <input id="creator-course-name" value={courseName} onChange={(event) => setCourseName(event.target.value)} placeholder="Ej. Preparación de Álgebra" disabled={isSubmitting} className="mt-2 h-12 w-full rounded-xl border border-[#3a423c] bg-[#171b18] px-4 text-sm outline-none focus:border-[#4f9a64]" />
                </div>
              ) : (
                <div>
                  <label htmlFor="creator-material-type" className="text-xs font-bold text-[#c1cbc3]">Tipo de material</label>
                  <select id="creator-material-type" value={materialType} onChange={(event) => setMaterialType(event.target.value)} disabled={isSubmitting} className="mt-2 h-12 w-full rounded-xl border border-[#3a423c] bg-[#171b18] px-3 text-sm outline-none focus:border-[#4f9a64]">
                    {MATERIAL_TYPES.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </div>
              )}
              {contentType === "course" && (
                <div className="sm:col-span-2 rounded-xl border border-[#353b37] bg-[#202421] p-4">
                  <div>
                    <h3 className="text-sm font-bold text-[#edf1ed]">Miniatura del vídeo</h3>
                    <p className="mt-1 text-[11px] leading-5 text-[#98a39b]">Sube una imagen propia o captura el fotograma que se está mostrando en la vista previa.</p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#48534b] bg-[#292f2a] px-3 text-xs font-semibold text-[#e2e9e3] transition-colors hover:bg-[#333b35]">
                      <ImagePlus className="h-4 w-4" /> Subir miniatura
                      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleThumbnailChange} disabled={isSubmitting} className="sr-only" />
                    </label>
                    <button type="button" onClick={captureCurrentVideoFrame} disabled={!videoPreviewUrl || isSubmitting} className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#48534b] px-3 text-xs font-semibold text-[#cbd5cd] transition-colors hover:bg-[#292f2a] disabled:cursor-not-allowed disabled:opacity-40">
                      <Video className="h-4 w-4" /> Usar fotograma actual
                    </button>
                  </div>
                  {thumbnailPreviewUrl && (
                    <div className="mt-3 flex items-center gap-3">
                      <img src={thumbnailPreviewUrl} alt="Miniatura seleccionada" className="aspect-video w-36 rounded-lg border border-[#414943] object-cover" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#e2e9e3]">{thumbnailFile?.name}</p>
                        <p className="mt-1 text-[10px] text-[#8f9a92]">Miniatura lista para publicarse</p>
                        <button type="button" onClick={() => setThumbnailFile(null)} className="mt-2 text-[10px] font-semibold text-[#d1a29c] hover:text-white">Quitar miniatura</button>
                      </div>
                    </div>
                  )}
                  {fileError && <p role="alert" className="mt-2 text-[11px] font-semibold text-[#ff9d91]">{fileError}</p>}
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            contentType === "course" ? (
              <div className="mt-6 space-y-5">
                <div className="rounded-2xl border border-[#303732] bg-[#171b18] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-extrabold">Capítulos del curso</h3>
                      <p className="mt-1 text-xs text-[#78857a]">Organiza tus clases en el orden en que las estudiará el alumno.</p>
                    </div>
                    <span className="rounded-full bg-[#263b2b] px-3 py-1 text-[11px] font-extrabold text-[#3b7449]">
                      {1 + additionalChapters.length} {1 + additionalChapters.length === 1 ? "capítulo" : "capítulos"}
                    </span>
                  </div>

                  <div className="mt-4 rounded-xl border border-[#3a423c] bg-[#171b18] p-3">
                    <div className="flex items-center gap-2">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#263b2b] text-[#438152]">
                        <FileVideo className="h-4 w-4" />
                      </span>
                      <span className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#a2ada4]">Capítulo 1</span>
                    </div>
                    <label htmlFor="creator-chapter-name" className="mt-3 block text-xs font-bold text-[#c1cbc3]">Nombre de la primera clase</label>
                    <input id="creator-chapter-name" value={chapterName} onChange={(event) => setChapterName(event.target.value.slice(0,160))} maxLength={160} placeholder="Ej. Introducción y conceptos clave" disabled={isSubmitting} className="mt-2 h-11 w-full rounded-xl border border-[#3a423c] bg-[#171b18] px-4 text-sm outline-none focus:border-[#4f9a64]" />
                    <p className="mt-2 truncate text-[11px] text-[#89948c]">{videoFile?.name || "Video principal"}</p>
                  </div>

                  {additionalChapters.map((chapter, index) => (
                    <div key={chapter.id} className="mt-3 rounded-xl border border-[#303732] bg-[#171b18] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#a2ada4]">Capítulo {index + 2}</span>
                        <button
                          type="button"
                          onClick={() => setAdditionalChapters((current) => current.filter((item) => item.id !== chapter.id))}
                          disabled={isSubmitting}
                          className="rounded-lg px-2 py-1 text-[10px] font-bold text-[#9a5146] transition hover:bg-[#fff1ef] disabled:opacity-40"
                        >
                          Quitar
                        </button>
                      </div>
                      <input
                        value={chapter.title}
                        onChange={(event) => setAdditionalChapters((current) => current.map((item) => item.id === chapter.id ? { ...item, title: event.target.value.slice(0,160) } : item))}
                        maxLength={160}
                        aria-label={`Nombre del capítulo ${index + 2}`}
                        disabled={isSubmitting}
                        className="mt-2 h-11 w-full rounded-xl border border-[#3a423c] bg-[#171b18] px-4 text-sm outline-none focus:border-[#4f9a64]"
                      />
                      <p className="mt-2 truncate text-[11px] text-[#89948c]">{chapter.file.name} · {formatBytes(chapter.file.size)} · Se optimiza antes de subir</p>
                    </div>
                  ))}

                  <label className="group mt-4 flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#cfe0d0] bg-[#f5faf5] px-4 text-xs font-extrabold text-[#397348] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#a8c9ad] hover:bg-[#edf7ee] hover:shadow-[0_6px_16px_rgba(43,111,59,.08)] active:translate-y-[1px]">
                    <Upload className="h-4 w-4 transition-transform group-hover:-translate-y-0.5" />
                    Agregar más videos al curso
                    <input type="file" accept="video/mp4,video/webm,.mp4,.webm" multiple onChange={handleAdditionalChaptersChange} disabled={isSubmitting} className="sr-only" />
                  </label>
                  {chapterError && <p role="alert" className="mt-2 text-xs font-semibold text-red-600">{chapterError}</p>}
                </div>
              </div>
            ) : (
              <div className="mt-6 space-y-5">
                <div className="rounded-2xl bg-[#f6faf6] p-5">
                  <h3 className="text-sm font-extrabold">Ficha del material</h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="rounded-full bg-[#171b18] px-3 py-1.5 text-xs font-semibold text-[#49644e]">{materialType}</span>
                    <span className="rounded-full bg-[#171b18] px-3 py-1.5 text-xs font-semibold text-[#49644e]">{subject}</span>
                  </div>
                  <p className="mt-3 text-xs text-[#9aa69d]">{materialFile?.name || "Tu archivo aparecerá aquí"}</p>
                  <p className="mt-2 text-xs text-[#9aa69d]">{materialFocus}</p>
                </div>
              </div>
            )
          )}

          {step === 3 && (
            <div className="mt-6 space-y-5">
              <div>
                <h3 className="text-base font-bold text-[#edf1ed]">Comprobaciones antes de publicar</h3>
                <p className="mt-1 text-xs leading-5 text-[#9aa69d]">Revisa que el contenido esté completo y que tengas autorización para compartirlo.</p>
              </div>
              <div className="space-y-2 rounded-xl border border-[#353b37] bg-[#202421] p-4">
                <div className="flex items-center gap-3 text-xs text-[#dce4dd]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#83c996]" />
                  Archivo {contentType === "course" ? "de vídeo" : "de material"} seleccionado y validado
                </div>
                <div className="flex items-center gap-3 text-xs text-[#dce4dd]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#83c996]" />
                  Información principal y asignatura completadas
                </div>
                <div className="flex items-center gap-3 text-xs text-[#dce4dd]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#83c996]" />
                  {contentType === "course" ? "Capítulos organizados" : "Tipo y tema del material definidos"}
                </div>
              </div>
              <label className={`group flex cursor-pointer items-center gap-4 rounded-xl border px-4 py-4 transition-all duration-300 ${rightsConfirmed ? "border-[#4f9a64] bg-[#1d2a21]" : "border-[#3a423c] bg-[#171b18] hover:border-[#53675a]"}`}>
                <input
                  type="checkbox"
                  checked={rightsConfirmed}
                  onChange={(event) => setRightsConfirmed(event.target.checked)}
                  disabled={isSubmitting || Boolean(publishedStatus)}
                  className="peer sr-only"
                />
                <RightsCheckAnimation checked={rightsConfirmed} />
                <span className={`flex-1 text-xs leading-5 transition-colors ${rightsConfirmed ? "font-semibold text-[#d3e8d8]" : "text-[#c0c9c2]"}`}>
                  Confirmo que tengo los derechos o permisos necesarios para publicar este contenido y los documentos o imágenes que contiene.
                </span>
              </label>
              {access === "premium" && (
                <p className="text-[11px] leading-5 text-[#c9b58d]">El contenido premium quedará pendiente de aprobación comercial. Las ventas y membresías se activarán en una fase posterior.</p>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="mt-6 space-y-5">
              <section className="rounded-xl border border-[#353b37] bg-[#202421] p-4">
                <div>
                  <h3 className="text-sm font-bold text-[#edf1ed]">Visibilidad y acceso</h3>
                  <p className="mt-1 text-xs text-[#9aa69d]">Define cómo podrán acceder tus estudiantes al contenido.</p>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <button type="button" onClick={() => setAccess("free")} disabled={isSubmitting} className={`rounded-xl border p-4 text-left transition-colors ${access === "free" ? "border-[#4a9a60] bg-[#1d2a21]" : "border-[#3a423c] bg-[#171b18] hover:bg-[#252b27]"}`}>
                    <span className="flex items-center justify-between gap-3">
                      <span className="text-sm font-bold text-[#edf1ed]">Gratis</span>
                      {access === "free" && <CheckCircle2 className="h-4 w-4 text-[#8ed2a0]" />}
                    </span>
                    <span className="mt-2 block text-[11px] leading-5 text-[#9aa69d]">Disponible sin realizar una compra.</span>
                  </button>
                  <button type="button" onClick={() => setAccess("premium")} disabled={isSubmitting} className={`rounded-xl border p-4 text-left transition-colors ${access === "premium" ? "border-[#8c6a37] bg-[#302819]" : "border-[#3a423c] bg-[#171b18] hover:bg-[#252b27]"}`}>
                    <span className="flex items-center justify-between gap-3">
                      <span className="text-sm font-bold text-[#edf1ed]">Premium</span>
                      {access === "premium" && <CheckCircle2 className="h-4 w-4 text-[#d2b477]" />}
                    </span>
                    <span className="mt-2 block text-[11px] leading-5 text-[#9aa69d]">Acceso sujeto a revisión comercial.</span>
                  </button>
                </div>
                {access === "premium" && (
                  <div className="mt-4">
                    <label htmlFor="creator-price-band" className="text-xs font-semibold text-[#c9b58d]">Banda de precio</label>
                    <select id="creator-price-band" value={priceBand} onChange={(event) => setPriceBand(event.target.value)} disabled={isSubmitting} className="mt-2 h-11 w-full rounded-lg border border-[#574a32] bg-[#171b18] px-3 text-sm">
                      {PRICE_BANDS.map((band) => <option key={band}>{band}</option>)}
                    </select>
                    <p className="mt-2 text-[11px] leading-5 text-[#c9b58d]">El contenido premium quedará pendiente de aprobación comercial. Las ventas y membresías se activarán en una fase posterior.</p>
                  </div>
                )}
              </section>
              <div className="rounded-2xl border border-[#303732] bg-[#171b18] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="mt-0 text-lg font-black">{title}</h3>
                    <p className="mt-1 text-sm text-[#9aa69d]">{subject}{contentType === "course" ? " · " + courseName : " · " + materialType}</p>
                  </div>
                </div>
                {contentType === "course" && (
                  <div className="mt-5">
                    {previewChapters.length > 1 && (
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#9ba7a0]">Elegir capítulo</span>
                        <select
                          aria-label="Capítulo para previsualizar"
                          value={activePreviewChapter?.id ?? "main"}
                          onChange={(event) => setPreviewChapterId(event.target.value)}
                          disabled={isSubmitting}
                          className="h-10 max-w-full rounded-xl border border-[#3a423c] bg-[#171b18] px-3 text-xs font-bold text-[#d2dbd4] outline-none transition focus:border-[#365b86] focus:ring-4 focus:ring-[#315681]/10"
                        >
                          {previewChapters.map((chapter, index) => (
                            <option key={chapter.id} value={chapter.id}>Capítulo {index + 1} · {chapter.title}</option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div className="overflow-hidden rounded-2xl border border-[#303732] bg-[#171b18] shadow-[0_16px_38px_rgba(15,23,42,.07)]">
                      {preparedPreview?.chapterId === activePreviewChapterId && preparedPreview?.sourceFile === previewSourceFile ? (
                        <video
                          key={preparedPreview.url}
                          src={preparedPreview.url}
                          controls
                          playsInline
                          preload="metadata"
                          aria-label={`Vista previa de ${activePreviewChapter?.title ?? "la clase"}`}
                          className="aspect-video max-h-[480px] w-full bg-[#050d18] object-contain"
                        />
                      ) : (
                        <div className="grid aspect-video place-items-center bg-[#171b18] px-5 py-8 text-center text-[#18212b]">
                          <div className="w-full max-w-md">
                            {previewStatus === "error" ? (
                              <>
                                <p className="text-sm font-bold text-[#1c2938]">No se pudo preparar la vista previa</p>
                                <p className="mt-2 text-xs leading-5 text-[#aab4ac]">{previewError}</p>
                                <button
                                  type="button"
                                  onClick={() => setPreviewRetryKey((current) => current + 1)}
                                  disabled={isSubmitting}
                                  className="mt-4 rounded-xl border border-[#3a423c] bg-[#171b18] px-4 py-2.5 text-xs font-bold text-[#d2dbd4] shadow-sm transition hover:border-[#b9c7d5] hover:bg-[#1d2326] disabled:opacity-40"
                                >
                                  Reintentar optimización
                                </button>
                              </>
                            ) : (
                              <>
                                <div className="mx-auto flex justify-center">
                                  <RubikCubeLoader />
                                </div>
                                <p className="mt-1 text-sm font-extrabold tracking-[-.01em] text-[#18212b]">Optimizando vista previa</p>
                                <p className="mt-1 text-xs text-[#a0aaa3]">Preparando el vídeo que verán tus estudiantes</p>
                                <div className="mx-auto mt-5 h-[7px] w-full max-w-[470px] overflow-hidden rounded-full bg-[#252b27] ring-1 ring-inset ring-[#e3e8ed]">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-[#258b50] via-[#40b66e] to-[#8bd6a5] transition-[width] duration-200"
                                    style={{ width: previewProgress + "%" }}
                                  />
                                </div>
                                <p className="mx-auto mt-2 w-full max-w-[470px] text-right text-[10px] font-bold tabular-nums text-[#9ca79f]">{previewProgress}%</p>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                    {preparedPreview?.chapterId === activePreviewChapterId && preparedPreview?.sourceFile === previewSourceFile && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#9ca79f]">
                        <span>Versión optimizada · {formatBytes(preparedPreview.file.size)}</span>
                        <span>
                          {preparedPreview.file.size < preparedPreview.sourceFile.size
                            ? `Reducción del ${Math.round((1 - preparedPreview.file.size / preparedPreview.sourceFile.size) * 100)}%`
                            : "Lista para reproducir"}
                        </span>
                      </div>
                    )}
                  </div>
                )}
                <p className="mt-4 text-sm leading-6 text-[#68756b]">{description}</p>
                <div className="mt-4 border-t border-[#e5ece5] pt-4 text-xs text-[#9ca79f]">
                  {contentType === "course" ? (
                    <div className="space-y-2">
                      {[{ title: chapterName, file: selectedFile }, ...additionalChapters].map((chapter, index) => (
                        <p key={index} className="font-semibold">
                          Capítulo {index + 1} · {chapter.title} <span className="font-normal text-[#89948c]">— {chapter.file?.name ?? "Video pendiente"}</span>
                        </p>
                      ))}
                    </div>
                  ) : (
                    <>
                      <p className="font-bold">Tema ICFES · {materialFocus}</p>
                      <p className="mt-1">{selectedFile?.name}</p>
                    </>
                  )}
                  {thumbnailFile && <p className="mt-1">Portada: {thumbnailFile.name}</p>}
                </div>
              </div>


            </div>
          )}

          {isSubmitting && (
            <div className="mt-7" aria-live="polite">
              <div className="flex items-center justify-between gap-3 text-xs font-bold text-[#c9d7e7]">
                <span className="flex min-w-0 items-center gap-2">
                  <LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-[#a9c4e4]" />
                  <span className="truncate">{uploadStage || "Preparando tu contenido"}</span>
                </span>
                <span className="shrink-0 font-extrabold tabular-nums text-[#d2e2f4]">{uploadProgress}%</span>
              </div>
              <div className="mt-3 h-[7px] overflow-hidden rounded-full bg-[#252b27] shadow-[inset_0_1px_2px_rgba(15,35,60,.08)]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#142842] via-[#315a88] to-[#9abce4] shadow-[0_0_16px_rgba(55,100,153,.28)] transition-[width] duration-300"
                  style={{ width: uploadProgress + "%" }}
                />
              </div>
            </div>
          )}

          {submitError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">{submitError}</p>}
          {submitMessage && (
            <div className={`mt-5 rounded-xl border p-4 text-sm font-semibold ${publishedStatus === "published" ? "border-[#bfe3c7] bg-[#1d2a21] text-[#28623a]" : "border-[#ecd8b9] bg-[#2d261b] text-[#7d592e]"}`}>
              {submitMessage}
              {publishedStatus === "published" && <Link href="/aprender" className="ml-2 underline underline-offset-2">Ver Explorador</Link>}
              {publishedStatus === "pending_review" && <Link href="/profesor" className="ml-2 underline underline-offset-2">Volver al panel</Link>}
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#303732] pt-5">
            {step > 0 && !publishedStatus ? (
              <button type="button" onClick={() => setStep((current) => Math.max(0, current - 1))} disabled={isSubmitting} className={quietButton}>
                Anterior
              </button>
            ) : <span />}
            {step < steps.length - 1 ? (
              <button type="button" onClick={nextStep} disabled={!canContinue || isSubmitting || Boolean(publishedStatus)} className={primaryButton}>
                <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-[-20deg] bg-[#171b18]/20 transition-transform duration-700 group-hover:translate-x-[420%]" />
                <span className="relative z-10">Continuar</span>
              </button>
            ) : (
              <button type="button" onClick={() => void submitContent()} disabled={!rightsConfirmed || isSubmitting || Boolean(publishedStatus) || (contentType === "course" && previewStatus === "optimizing")} className={primaryButton}>
                {isSubmitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                <span className="relative z-10">{isSubmitting ? "Publicando..." : "Publicar contenido"}</span>
              </button>
            )}
          </div>
        </section>

        <aside className={modalMode ? "hidden" : "hidden xl:block"}>
          <div className="sticky top-6 space-y-4">
            <div className="overflow-hidden rounded-xl border border-[#303732] bg-[#171b18]">
              <div className="border-b border-[#303732] px-4 py-3">
                <h2 className="text-xs font-bold text-[#dce4dd]">Resumen del contenido</h2>
                <p className="mt-0.5 text-[10px] text-[#89948c]">Se actualiza mientras completas el editor.</p>
              </div>
              <div className="p-4">
                <div className="flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-[#1d3228] via-[#476b54] to-[#9aaf9c]">
                  {contentType === "course" ? (
                    <FileVideo className="h-8 w-8 text-white/85" strokeWidth={1.4} />
                  ) : (
                    <FileText className="h-8 w-8 text-white/85" strokeWidth={1.4} />
                  )}
                </div>
                <p className="mt-3 line-clamp-2 text-sm font-bold text-[#29352d]">{title.trim() || "Título de tu contenido"}</p>
                <p className="mt-1 text-[11px] text-[#849087]">{subject} · {contentType === "course" ? "Curso en vídeo" : materialType}</p>
                <div className="mt-4 space-y-2 border-t border-[#303732] pt-3">
                  <div className="flex items-center justify-between gap-3 text-[11px]">
                    <span className="text-[#89948c]">Archivo</span>
                    <span className="max-w-[165px] truncate font-semibold text-[#cad2cb]">{selectedFile?.name ?? "Sin seleccionar"}</span>
                  </div>
                  {selectedFile && (
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#89948c]">Tamaño original</span>
                      <span className="font-semibold text-[#cad2cb]">{formattedSize}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#89948c]">Acceso</span>
                    <span className="font-semibold text-[#cad2cb]">{access === "free" ? "Gratis" : "Premium"}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#303732] bg-[#171b18] p-4">
              <h3 className="text-xs font-bold text-[#dce4dd]">Progreso de configuración</h3>
              <div className="mt-3 space-y-3">
                {steps.map((label, index) => (
                  <div key={label} className="flex items-center gap-2.5">
                    <span className={"flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold " + (index < step ? "bg-[#e8f4eb] text-[#287541]" : index === step ? "bg-[#238447] text-white" : "bg-[#252b27] text-[#929b94]")}>
                      {index < step ? <CheckCircle2 className="h-3.5 w-3.5" /> : index + 1}
                    </span>
                    <span className={"text-[11px] " + (index === step ? "font-bold text-[#dce4dd]" : index < step ? "font-semibold text-[#63806a]" : "text-[#909a92]")}>{label}</span>
                    {index === step && <span className="ml-auto text-[9px] font-bold uppercase tracking-[.1em] text-[#2d7b45]">Actual</span>}
                  </div>
                ))}
              </div>
              {contentType === "course" && previewStatus === "optimizing" && (
                <div className="mt-4 border-t border-[#303732] pt-3">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-[#66746a]">
                    <span>Optimización del vídeo</span>
                    <span className="tabular-nums">{previewProgress}%</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#252b27]">
                    <div className="h-full rounded-full bg-[#2c9653] transition-[width] duration-200" style={{ width: previewProgress + "%" }} />
                  </div>
                </div>
              )}
            </div>
          </div>
        </aside>
        </div>
      </div>
    </main>
  );
}
