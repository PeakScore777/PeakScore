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
  Plus,
  Video,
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
type ThumbnailFrameOption = { id: string; file: File; previewUrl: string; timeLabel: string };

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
  const [detailsValidationAttempted, setDetailsValidationAttempted] = useState(false);
  const detailsPanelRef = useRef<HTMLDivElement | null>(null);
  const detailsShakeAnimationRef = useRef<Animation | null>(null);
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
  const [isFramePickerOpen, setIsFramePickerOpen] = useState(false);
  const [isGeneratingFrames, setIsGeneratingFrames] = useState(false);
  const [framePickerError, setFramePickerError] = useState("");
  const [thumbnailFrames, setThumbnailFrames] = useState<ThumbnailFrameOption[]>([]);
  const [selectedFrameId, setSelectedFrameId] = useState("");
  const thumbnailFramesRef = useRef<ThumbnailFrameOption[]>([]);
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
      if (event.key === "Escape" && !isSubmitting && !isGeneratingFrames) onClose?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modalMode, isSubmitting, isGeneratingFrames, onClose]);

  useEffect(() => {
    if (!modalMode) return;
    const previousBodyOverflow = document.body.style.overflow;
    const previousDocumentOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousDocumentOverflow;
    };
  }, [modalMode]);

  useEffect(() => {
    if (contentType !== "course" || !previewSourceFile || !activePreviewChapterId) return;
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
  }, [contentType, previewSourceFile, activePreviewChapterId, previewRetryKey]);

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

  function acceptMainFiles(files: File[]) {
    const selected = files.filter(Boolean);
    const file = selected[0];
    if (!file) return;

    const kind: AssetKind = contentType === "course" ? "course_video" : "material_file";
    const maxBytes = kind === "course_video" ? CREATOR_VIDEO_SOURCE_LIMIT_BYTES : 15 * 1024 * 1024;
    const invalidFile = selected.find((candidate) => {
      const mime = mimeForFile(candidate, kind);
      return !mime || candidate.size <= 0 || candidate.size > maxBytes;
    });
    if (invalidFile) {
      setFileError(kind === "course_video"
        ? "Cada vídeo debe ser MP4 o WebM y pesar máximo 1 GB antes de optimizarlo."
        : "Usa un archivo PDF, DOC, DOCX, PPT, PPTX, XLS o XLSX de máximo 15 MB.");
      return;
    }

    setFileError("");
    if (contentType === "course") {
      const mainTitle = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
      const chapters = selected.slice(1).map((chapterFile) => ({
        id: crypto.randomUUID(),
        title: chapterFile.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 160),
        file: chapterFile,
      }));
      setVideoFile(file);
      setAdditionalChapters(chapters);
      setChapterError("");
      setPreviewChapterId("main");
      setTitle((current) => current.trim() ? current : mainTitle.slice(0, 100));
      setCourseName((current) => current.trim() ? current : mainTitle.slice(0, 160));
      setChapterName((current) => current.trim() ? current : mainTitle.slice(0, 160));
      if (modalMode) setStep(1);
    } else {
      setMaterialFile(file);
      const baseTitle = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
      setTitle((current) => current.trim() ? current : baseTitle.slice(0, 100));
      if (modalMode) setStep(1);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    acceptMainFiles(Array.from(event.target.files ?? []));
    event.target.value = "";
  }

  function handleMainFileDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    acceptMainFiles(Array.from(event.dataTransfer.files ?? []));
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

  function replaceThumbnailFrames(nextFrames: ThumbnailFrameOption[]) {
    thumbnailFramesRef.current.forEach((frame) => URL.revokeObjectURL(frame.previewUrl));
    thumbnailFramesRef.current = nextFrames;
    setThumbnailFrames(nextFrames);
  }

  function closeFramePicker() {
    if (isGeneratingFrames) return;
    setIsFramePickerOpen(false);
    setFramePickerError("");
    setSelectedFrameId("");
    replaceThumbnailFrames([]);
  }

  function waitForVideoEvent(video: HTMLVideoElement, eventName: "loadedmetadata" | "loadeddata"): Promise<void> {
    return new Promise((resolve, reject) => {
      const onReady = () => {
        video.removeEventListener(eventName, onReady);
        video.removeEventListener("error", onError);
        resolve();
      };
      const onError = () => {
        video.removeEventListener(eventName, onReady);
        video.removeEventListener("error", onError);
        reject(new Error("No se pudo leer el vídeo para generar sus fotogramas."));
      };
      video.addEventListener(eventName, onReady, { once: true });
      video.addEventListener("error", onError, { once: true });
    });
  }

  function seekVideoTo(video: HTMLVideoElement, seconds: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const onSeeked = () => {
        video.removeEventListener("seeked", onSeeked);
        video.removeEventListener("error", onError);
        resolve();
      };
      const onError = () => {
        video.removeEventListener("seeked", onSeeked);
        video.removeEventListener("error", onError);
        reject(new Error("No se pudo extraer uno de los fotogramas."));
      };
      video.addEventListener("seeked", onSeeked, { once: true });
      video.addEventListener("error", onError, { once: true });
      try {
        video.currentTime = seconds;
      } catch (error) {
        video.removeEventListener("seeked", onSeeked);
        video.removeEventListener("error", onError);
        reject(error);
      }
    });
  }

  function canvasToJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("No se pudo crear la imagen del fotograma."));
      }, "image/jpeg", 0.9);
    });
  }

  function formatFrameTime(seconds: number) {
    const whole = Math.max(0, Math.floor(seconds));
    const minutes = Math.floor(whole / 60);
    const remaining = whole % 60;
    return minutes + ":" + String(remaining).padStart(2, "0");
  }

  async function openFramePicker() {
    if (!videoPreviewUrl || !videoFile || isGeneratingFrames) return;

    setIsFramePickerOpen(true);
    setIsGeneratingFrames(true);
    setFramePickerError("");
    setSelectedFrameId("");
    replaceThumbnailFrames([]);

    const source = document.createElement("video");
    source.preload = "auto";
    source.muted = true;
    source.playsInline = true;
    source.src = videoPreviewUrl;
    source.load();

    const generated: ThumbnailFrameOption[] = [];

    try {
      if (source.readyState < HTMLMediaElement.HAVE_METADATA) {
        await waitForVideoEvent(source, "loadedmetadata");
      }

      const duration = source.duration;
      if (!Number.isFinite(duration) || duration <= 0) {
        throw new Error("El vídeo todavía no tiene una duración válida.");
      }

      const times = [duration * 0.2, duration * 0.5, duration * 0.8];

      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      if (!context) throw new Error("No se pudo preparar el selector de fotogramas.");

      for (let index = 0; index < 3; index += 1) {
        const time = times[index];
        await seekVideoTo(source, time);
        if (source.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
          await waitForVideoEvent(source, "loadeddata");
        }
        if (!source.videoWidth || !source.videoHeight) {
          throw new Error("El vídeo no entregó una imagen válida para la miniatura.");
        }

        const maxWidth = 960;
        const scale = Math.min(1, maxWidth / source.videoWidth);
        canvas.width = Math.max(1, Math.round(source.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(source.videoHeight * scale));
        context.drawImage(source, 0, 0, canvas.width, canvas.height);

        const blob = await canvasToJpeg(canvas);
        const baseName = videoFile.name.replace(/\.[^.]+$/, "") || "peakscore-video";
        const file = new File([blob], baseName + "-fotograma-" + (index + 1) + ".jpg", { type: "image/jpeg" });
        generated.push({
          id: "frame-" + index,
          file,
          previewUrl: URL.createObjectURL(blob),
          timeLabel: formatFrameTime(time),
        });
      }

      replaceThumbnailFrames(generated);
      setSelectedFrameId(generated[1]?.id ?? generated[0]?.id ?? "");
    } catch (error) {
      generated.forEach((frame) => URL.revokeObjectURL(frame.previewUrl));
      setFramePickerError(error instanceof Error ? error.message : "No se pudieron generar los fotogramas.");
    } finally {
      source.pause();
      source.removeAttribute("src");
      source.load();
      setIsGeneratingFrames(false);
    }
  }

  function confirmFrameSelection() {
    const selected = thumbnailFrames.find((frame) => frame.id === selectedFrameId);
    if (!selected) return;
    setThumbnailFile(selected.file);
    setFileError("");
    setIsFramePickerOpen(false);
    setFramePickerError("");
    setSelectedFrameId("");
    replaceThumbnailFrames([]);
  }

  useEffect(() => () => {
    thumbnailFramesRef.current.forEach((frame) => URL.revokeObjectURL(frame.previewUrl));
  }, []);

  const canContinue = [
    Boolean(selectedFile),
    Boolean(title.trim() && description.trim() && (contentType === "course" ? courseName.trim() : materialFocus.trim())),
    contentType === "course"
      ? Boolean(chapterName.trim() && additionalChapters.every((chapter) => chapter.title.trim()))
      : Boolean(materialType),
    rightsConfirmed,
    access === "free" || Boolean(priceBand),
  ][step];

  const detailsFieldsReady = Boolean(
    title.trim() &&
    description.trim() &&
    (contentType === "course" ? courseName.trim() : materialFocus.trim())
  );

  const videoOptimizationReady = contentType !== "course" || (
    previewStatus === "ready" &&
    preparedPreview?.chapterId === "main" &&
    preparedPreview.sourceFile === videoFile
  );
  const detailsStepReady = detailsFieldsReady && videoOptimizationReady;

  function shakeDetailsPanel() {
    const panel = detailsPanelRef.current;
    if (!panel || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    detailsShakeAnimationRef.current?.cancel();
    const shakePaths: Array<Array<[number, number]>> = [
      [[0, 0], [6, 3], [-10, -9], [5, 0], [-7, 2], [0, 0]],
      [[0, 0], [-3, 5], [2, 3], [4, 9], [1, 7], [3, 4], [0, 0]],
      [[0, 0], [-7, -5], [-5, 1], [-8, 10], [3, 7], [0, 0]],
      [[0, 0], [-4, -1], [-9, 7], [-7, 4], [-1, 8], [-6, -7], [0, 0]],
    ];
    const shakePath = shakePaths[Math.floor(Math.random() * shakePaths.length)];
    detailsShakeAnimationRef.current = panel.animate(
      shakePath.map(([x, y], index) => ({
        translate: `${x}px ${y}px`,
        offset: index / (shakePath.length - 1),
      })),
      { duration: 380, easing: "linear", fill: "none" },
    );
  }

  useEffect(() => () => {
    detailsShakeAnimationRef.current?.cancel();
  }, []);

  function nextStep() {
    if (step === 1 && !detailsStepReady) {
      setSubmitError("");
      setDetailsValidationAttempted(true);
      shakeDetailsPanel();
      return;
    }

    if (!canContinue) {
      const messages = [
        "Selecciona un archivo para continuar.",
        "",
        contentType === "course"
          ? "Completa el nombre del capítulo y revisa los vídeos del curso."
          : "Selecciona el tipo de material.",
        "Confirma que tienes los derechos o permisos necesarios para publicar este contenido.",
        "Selecciona cómo podrán acceder tus estudiantes al contenido.",
      ];
      setSubmitError(messages[step] || "");
      return;
    }
    setDetailsValidationAttempted(false);
    setSubmitError("");
    if (step < steps.length - 1) setStep((current) => current + 1);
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


  function renderStageContent() {
    return (
      <>
        {step === 0 && (
          modalMode ? (
            <div className="flex min-h-full flex-col px-5 py-6 sm:px-10">
              <div
                onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = "copy"; }}
                onDrop={handleMainFileDrop}
                className="flex min-h-[430px] flex-1 flex-col items-center justify-center rounded-[18px] bg-transparent px-5 py-10 text-center sm:min-h-[500px]"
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
                    multiple={contentType === "course"}
                    accept={contentType === "course" ? "video/mp4,video/webm,.mp4,.webm" : ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"}
                    onChange={handleFileChange}
                    disabled={isSubmitting || Boolean(publishedStatus)}
                    className="sr-only"
                  />
                </label>
                {contentType === "material" && (
                  <p className="mt-5 text-[11px] text-[#929292]">PDF, DOC, DOCX, PPT, PPTX, XLS o XLSX · Máximo 15 MB</p>
                )}
                {fileError && <p role="alert" className="mt-4 max-w-lg text-xs font-semibold text-[#ff9d91]">{fileError}</p>}
              </div>
              <p className="mx-auto mt-5 max-w-[760px] text-center text-[10px] leading-5 text-[#919191]">
                Al subir contenido a PeakScore confirmas que tienes los derechos o permisos necesarios para publicar el archivo y los materiales que contiene. Asegúrate de respetar la privacidad y los derechos de autor de otras personas.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <button type="button" onClick={() => changeContentType("course")} aria-pressed={contentType === "course"} disabled={isSubmitting || Boolean(publishedStatus)} className={"rounded-xl border p-4 text-left transition-colors disabled:cursor-not-allowed " + (contentType === "course" ? "border-[#4a9a60] bg-[#1d2a21]" : "border-[#303732] bg-[#171b18] hover:bg-[#1b201c]")}>
                  <span className="flex items-center gap-3">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-[#263b2b] text-[#a8cdb1]"><FileVideo className="h-5 w-5" /></span>
                    <span><span className="block text-sm font-bold">Curso en vídeo</span><span className="mt-0.5 block text-xs text-[#9aa69d]">Clases organizadas por capítulos</span></span>
                  </span>
                </button>
                <button type="button" onClick={() => changeContentType("material")} aria-pressed={contentType === "material"} disabled={isSubmitting || Boolean(publishedStatus)} className={"rounded-xl border p-4 text-left transition-colors disabled:cursor-not-allowed " + (contentType === "material" ? "border-[#4a9a60] bg-[#1d2a21]" : "border-[#303732] bg-[#171b18] hover:bg-[#1b201c]")}>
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
          <div className={contentType === "course" ? "grid items-start gap-6 lg:grid-cols-[minmax(0,1.08fr)_minmax(300px,.92fr)]" : "grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,.72fr)]"}>
            <div className="min-w-0 space-y-5">
              <div>
                <label htmlFor="creator-content-title" className="text-xs font-semibold text-[#c8d0ca]">{contentType === "course" ? "Título (obligatorio)" : "Título del material (obligatorio)"}</label>
                <input id="creator-content-title" value={title} onChange={(event) => setTitle(event.target.value.slice(0, 100))} maxLength={100} placeholder={contentType === "course" ? "Añade un título para tu curso" : "Añade un título para tu material"} disabled={isSubmitting} aria-invalid={detailsValidationAttempted && !title.trim()} className={"mt-2 h-12 w-full rounded-lg border px-3.5 text-sm text-white outline-none transition focus:ring-2 focus:ring-white/10 " + (detailsValidationAttempted && !title.trim() ? "border-[#e15f5f] bg-[#242424] focus:border-[#f07878] focus:ring-white/10" : "border-[#4b4b4b] bg-[#242424] focus:border-[#a8a8a8]")} />
                <p className="mt-1 text-right text-[10px] text-[#858585]">{title.length}/100</p>
              </div>
              <div>
                <label htmlFor="creator-content-description" className="text-xs font-semibold text-[#c8d0ca]">Descripción</label>
                <textarea id="creator-content-description" value={description} onChange={(event) => setDescription(event.target.value.slice(0, 5000))} maxLength={5000} rows={5} placeholder="Cuenta a los estudiantes de qué trata este contenido..." disabled={isSubmitting} aria-invalid={detailsValidationAttempted && !description.trim()} className={"mt-2 w-full resize-y rounded-lg border px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-[#858585] focus:ring-2 focus:ring-white/10 " + (detailsValidationAttempted && !description.trim() ? "border-[#e15f5f] bg-[#242424] focus:border-[#f07878] focus:ring-white/10" : "border-[#4b4b4b] bg-[#242424] focus:border-[#a8a8a8]")} />
                <p className="mt-1 text-right text-[10px] text-[#858585]">{description.length}/5000</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="creator-subject" className="text-xs font-semibold text-[#c8d0ca]">Asignatura</label>
                  <select id="creator-subject" value={subject} onChange={(event) => setSubject(event.target.value)} disabled={isSubmitting} className="mt-2 h-11 w-full rounded-lg border border-[#4b4b4b] bg-[#242424] px-3 text-sm text-white outline-none focus:border-[#a8a8a8]">
                    {SUBJECTS.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </div>
                {contentType === "course" ? (
                  <div>
                    <label htmlFor="creator-course-name" className="text-xs font-semibold text-[#c8d0ca]">Nombre del curso</label>
                    <input id="creator-course-name" value={courseName} onChange={(event) => setCourseName(event.target.value)} placeholder="Ej. Preparación de Álgebra" disabled={isSubmitting} aria-invalid={detailsValidationAttempted && !courseName.trim()} className={"mt-2 h-11 w-full rounded-lg border px-3 text-sm text-white outline-none " + (detailsValidationAttempted && !courseName.trim() ? "border-[#e15f5f] bg-[#242424] focus:border-[#f07878]" : "border-[#4b4b4b] bg-[#242424] focus:border-[#a8a8a8]")} />
                  </div>
                ) : (
                  <div>
                    <label htmlFor="creator-material-type" className="text-xs font-semibold text-[#c8d0ca]">Tipo de material</label>
                    <select id="creator-material-type" value={materialType} onChange={(event) => setMaterialType(event.target.value)} disabled={isSubmitting} className="mt-2 h-11 w-full rounded-lg border border-[#4b4b4b] bg-[#242424] px-3 text-sm text-white outline-none focus:border-[#a8a8a8]">
                      {MATERIAL_TYPES.map((item) => <option key={item}>{item}</option>)}
                    </select>
                  </div>
                )}
              </div>
              {contentType === "material" && (
                <div>
                  <label htmlFor="creator-material-focus" className="text-xs font-semibold text-[#c8d0ca]">Tema o competencia ICFES</label>
                  <input id="creator-material-focus" value={materialFocus} onChange={(event) => setMaterialFocus(event.target.value)} placeholder="Ej. Interpretación de gráficas y datos" disabled={isSubmitting} aria-invalid={detailsValidationAttempted && !materialFocus.trim()} className={"mt-2 h-11 w-full rounded-lg border px-3 text-sm text-white outline-none " + (detailsValidationAttempted && !materialFocus.trim() ? "border-[#e15f5f] bg-[#242424] focus:border-[#f07878]" : "border-[#4b4b4b] bg-[#242424] focus:border-[#a8a8a8]")} />
                </div>
              )}
              {contentType === "course" && (
                <div className="space-y-3 pt-1">
                  <div>
                    <h3 className="text-sm font-semibold text-[#f0f0f0]">Miniatura</h3>
                    <p className="mt-1 text-[11px] leading-5 text-[#a0a0a0]">Sube una imagen o selecciona un fotograma del vídeo.</p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-[#5a5a5a] bg-[#303030] px-3 text-xs font-semibold text-[#e7e7e7] transition-colors hover:bg-[#3b3b3b]">
                      <ImagePlus className="h-4 w-4" /> Subir archivo
                      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleThumbnailChange} disabled={isSubmitting} className="sr-only" />
                    </label>
                    <button type="button" onClick={() => void openFramePicker()} disabled={!videoPreviewUrl || isSubmitting} className="inline-flex h-9 items-center gap-2 rounded-full border border-[#5a5a5a] px-3 text-xs font-semibold text-[#d2d2d2] transition-colors hover:bg-[#333] disabled:cursor-not-allowed disabled:opacity-40">
                      <Video className="h-4 w-4" /> Seleccionar desde el vídeo
                    </button>
                  </div>
                  {thumbnailPreviewUrl && (
                    <div className="mt-3 flex items-center gap-3">
                      <img src={thumbnailPreviewUrl} alt="Miniatura seleccionada" className="aspect-video w-36 rounded-lg border border-[#515151] object-cover" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#e2e2e2]">{thumbnailFile?.name}</p>
                        <p className="mt-1 text-[10px] text-[#929292]">Miniatura lista</p>
                        <button type="button" onClick={() => setThumbnailFile(null)} className="mt-2 text-[10px] font-semibold text-[#d1a29c] hover:text-white">Quitar miniatura</button>
                      </div>
                    </div>
                  )}
                  {fileError && <p role="alert" className="mt-2 text-[11px] font-semibold text-[#ff9d91]">{fileError}</p>}
                </div>
              )}
            </div>

            <aside className="min-w-0 space-y-3">
              {contentType === "course" ? (
                <div className="overflow-hidden rounded-xl border border-[#424242] bg-[#292929]">
                  <div className="aspect-video bg-[#111]">
                    {videoPreviewUrl ? (
                      <video ref={videoPreviewRef} src={videoPreviewUrl} controls playsInline preload="metadata" className="h-full w-full object-contain" aria-label="Vista previa del vídeo seleccionado" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-[#888]">La vista previa aparecerá aquí</div>
                    )}
                  </div>
                  <div className="px-1 py-3">
                    <p className="line-clamp-2 text-sm font-semibold text-[#f0f0f0]">{title.trim() || "Título del vídeo"}</p>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-[#424242] bg-[#292929] p-4">
                  <h3 className="text-xs font-semibold text-[#ededed]">Archivo seleccionado</h3>
                  <div className="mt-4 flex h-[170px] items-center justify-center rounded-lg bg-[#202020]"><FileText className="h-10 w-10 text-[#b6b6b6]" strokeWidth={1.5} /></div>
                  <p className="mt-3 break-all text-xs font-semibold text-[#e9e9e9]">{materialFile?.name || "Selecciona tu material"}</p>
                  <p className="mt-1 text-[10px] text-[#999]">{formattedSize}</p>
                </div>
              )}
              {contentType === "course" && (
                <div className="rounded-xl border border-[#414141] bg-[#252525] px-4 py-3">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-[#c4c4c4]">
                    <span>{previewStatus === "optimizing" ? "Optimizando vídeo" : previewStatus === "ready" ? "Vídeo optimizado" : previewStatus === "error" ? "No se pudo optimizar" : "Preparación del vídeo"}</span>
                    <span className="tabular-nums">{previewStatus === "ready" ? "100%" : previewProgress + "%"}</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#414141]">
                    <div className="h-full rounded-full bg-gradient-to-r from-[#244465] to-[#6f9bc5] transition-[width] duration-200" style={{ width: (previewStatus === "ready" ? 100 : previewProgress) + "%" }} />
                  </div>
                  {previewStatus === "error" && <p className="mt-2 text-[10px] leading-4 text-[#e3a49d]">{previewError}</p>}
                  {previewStatus === "ready" && preparedPreview && <p className="mt-2 text-[10px] text-[#a8cdb1]">Archivo optimizado · {formatBytes(preparedPreview.file.size)}</p>}
                  {previewStatus === "error" && <button type="button" onClick={() => setPreviewRetryKey((value) => value + 1)} className="mt-2 text-[10px] font-semibold text-[#a9c6e4] hover:text-white">Reintentar optimización</button>}
                </div>
              )}
            </aside>
          </div>
        )}

        {step === 2 && (
          contentType === "course" ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h3 className="text-sm font-semibold text-[#f0f0f0]">Capítulos del curso</h3><p className="mt-1 text-xs text-[#a0a0a0]">Organiza las clases en el orden en que las estudiará el alumno.</p></div>
                <span className="rounded-full border border-[#414141] bg-[#292929] px-3 py-1.5 text-[11px] font-semibold text-[#d5d5d5]">{1 + additionalChapters.length} {1 + additionalChapters.length === 1 ? "capítulo" : "capítulos"}</span>
              </div>
              <div className="rounded-xl border border-[#414141] bg-[#292929] p-4">
                <label htmlFor="creator-chapter-name" className="text-xs font-semibold text-[#d0d0d0]">Capítulo 1 · Nombre de la clase</label>
                <input id="creator-chapter-name" value={chapterName} onChange={(event) => setChapterName(event.target.value.slice(0, 160))} maxLength={160} placeholder="Ej. Introducción y conceptos clave" disabled={isSubmitting} className="mt-2 h-11 w-full rounded-lg border border-[#4b4b4b] bg-[#202020] px-3 text-sm text-white outline-none focus:border-[#929292]" />
                <p className="mt-2 truncate text-[10px] text-[#999]">{videoFile?.name || "Vídeo principal"}</p>
              </div>
              {additionalChapters.map((chapter, index) => (
                <div key={chapter.id} className="rounded-xl border border-[#414141] bg-[#292929] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-[#d0d0d0]">Capítulo {index + 2}</label>
                    <button type="button" onClick={() => setAdditionalChapters((current) => current.filter((item) => item.id !== chapter.id))} disabled={isSubmitting} className="text-[10px] font-semibold text-[#d1a29c] hover:text-white disabled:opacity-40">Quitar</button>
                  </div>
                  <input value={chapter.title} onChange={(event) => setAdditionalChapters((current) => current.map((item) => item.id === chapter.id ? { ...item, title: event.target.value.slice(0, 160) } : item))} maxLength={160} aria-label={"Nombre del capítulo " + (index + 2)} disabled={isSubmitting} className="mt-2 h-11 w-full rounded-lg border border-[#4b4b4b] bg-[#202020] px-3 text-sm text-white outline-none focus:border-[#929292]" />
                  <p className="mt-2 truncate text-[10px] text-[#999]">{chapter.file.name} · {formatBytes(chapter.file.size)} · Se optimiza antes de subir</p>
                </div>
              ))}
              <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#565656] bg-[#292929] px-4 text-xs font-semibold text-[#ededed] transition-colors hover:bg-[#343434]">
                <Plus className="h-4 w-4" /> Agregar otro vídeo al curso
                <input type="file" accept="video/mp4,video/webm,.mp4,.webm" multiple onChange={handleAdditionalChaptersChange} disabled={isSubmitting} className="sr-only" />
              </label>
              {chapterError && <p role="alert" className="text-xs font-semibold text-[#ff9d91]">{chapterError}</p>}
            </div>
          ) : (
            <div className="rounded-xl border border-[#414141] bg-[#292929] p-5">
              <h3 className="text-sm font-semibold text-[#ededed]">Información del material</h3>
              <p className="mt-2 text-xs text-[#a0a0a0]">{materialType} · {subject}</p>
              <p className="mt-3 break-all text-xs text-[#dedede]">{materialFile?.name}</p>
              <p className="mt-1 text-[11px] text-[#999]">{materialFocus}</p>
            </div>
          )
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div><h3 className="text-base font-semibold text-[#f0f0f0]">Comprobaciones antes de publicar</h3><p className="mt-1 text-xs leading-5 text-[#a0a0a0]">Revisa que el contenido esté completo y que tengas autorización para compartirlo.</p></div>
            <div className="space-y-3 rounded-xl border border-[#414141] bg-[#292929] p-4">
              <div className="flex items-center gap-3 text-xs text-[#dedede]"><CheckCircle2 className="h-4 w-4 shrink-0 text-[#83c996]" /> Archivo {contentType === "course" ? "de vídeo" : "de material"} seleccionado y validado</div>
              <div className="flex items-center gap-3 text-xs text-[#dedede]"><CheckCircle2 className="h-4 w-4 shrink-0 text-[#83c996]" /> Información principal y asignatura completadas</div>
              <div className="flex items-center gap-3 text-xs text-[#dedede]"><CheckCircle2 className="h-4 w-4 shrink-0 text-[#83c996]" /> {contentType === "course" ? "Capítulos organizados" : "Tipo y tema del material definidos"}</div>
            </div>
            <label className={"flex cursor-pointer items-center gap-4 rounded-xl border px-4 py-4 transition-colors " + (rightsConfirmed ? "border-[#4f9a64] bg-[#1d2a21]" : "border-[#414141] bg-[#202020] hover:border-[#686868]")}>
              <input type="checkbox" checked={rightsConfirmed} onChange={(event) => setRightsConfirmed(event.target.checked)} disabled={isSubmitting || Boolean(publishedStatus)} className="sr-only" />
              <RightsCheckAnimation checked={rightsConfirmed} />
              <span className={"flex-1 text-xs leading-5 " + (rightsConfirmed ? "font-semibold text-[#d3e8d8]" : "text-[#c9c9c9]")}>Confirmo que tengo los derechos o permisos necesarios para publicar este contenido y los documentos o imágenes que contiene.</span>
            </label>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div><h3 className="text-base font-semibold text-[#f0f0f0]">Visibilidad</h3><p className="mt-1 text-xs leading-5 text-[#a0a0a0]">Elige cómo podrán acceder tus estudiantes al contenido.</p></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => setAccess("free")} disabled={isSubmitting} className={"rounded-xl border p-5 text-left transition-colors " + (access === "free" ? "border-[#4f9a64] bg-[#1d2a21]" : "border-[#414141] bg-[#292929] hover:bg-[#333]")}>
                <span className="flex items-center justify-between gap-3"><span className="text-sm font-semibold text-white">Público / Gratis</span>{access === "free" && <CheckCircle2 className="h-4 w-4 text-[#8ed2a0]" />}</span>
                <span className="mt-2 block text-[11px] leading-5 text-[#a0a0a0]">Los estudiantes podrán acceder sin realizar una compra.</span>
              </button>
              <button type="button" onClick={() => setAccess("premium")} disabled={isSubmitting} className={"rounded-xl border p-5 text-left transition-colors " + (access === "premium" ? "border-[#8c6a37] bg-[#302819]" : "border-[#414141] bg-[#292929] hover:bg-[#333]")}>
                <span className="flex items-center justify-between gap-3"><span className="text-sm font-semibold text-white">Premium</span>{access === "premium" && <CheckCircle2 className="h-4 w-4 text-[#d2b477]" />}</span>
                <span className="mt-2 block text-[11px] leading-5 text-[#a0a0a0]">Acceso sujeto a revisión comercial.</span>
              </button>
            </div>
            {access === "premium" && (
              <div className="rounded-xl border border-[#574a32] bg-[#2a251d] p-4">
                <label htmlFor="creator-price-band" className="text-xs font-semibold text-[#d9c49a]">Banda de precio</label>
                <select id="creator-price-band" value={priceBand} onChange={(event) => setPriceBand(event.target.value)} disabled={isSubmitting} className="mt-2 h-11 w-full rounded-lg border border-[#574a32] bg-[#202020] px-3 text-sm text-white">
                  {PRICE_BANDS.map((band) => <option key={band}>{band}</option>)}
                </select>
                <p className="mt-2 text-[11px] leading-5 text-[#c9b58d]">El contenido premium quedará pendiente de aprobación comercial. Las ventas y membresías se activarán en una fase posterior.</p>
              </div>
            )}
            <div className="rounded-xl border border-[#414141] bg-[#292929] p-4">
              <p className="text-xs font-semibold text-[#ededed]">{title || "Título del contenido"}</p>
              <p className="mt-1 text-[11px] text-[#a0a0a0]">{subject} · {contentType === "course" ? courseName : materialType}</p>
              {thumbnailFile && <p className="mt-1 text-[10px] text-[#a8cdb1]">Miniatura: {thumbnailFile.name}</p>}
            </div>
          </div>
        )}
      </>
    );
  }

  const modalNextDisabled = isSubmitting || Boolean(publishedStatus);

  useEffect(() => {
    if (step === 1 && detailsValidationAttempted && detailsStepReady) {
      setDetailsValidationAttempted(false);
    }
  }, [step, detailsValidationAttempted, detailsStepReady]);

  function renderModalFooter() {
    return (
      <footer className="shrink-0 border-t border-[#292929] bg-[#080808] px-5 py-3 sm:px-7">
        {isSubmitting && (
          <div className="mb-3" aria-live="polite">
            <div className="flex items-center justify-between gap-3 text-[11px] font-semibold text-[#d6e1ec]">
              <span className="flex min-w-0 items-center gap-2"><LoaderCircle className="h-3.5 w-3.5 shrink-0 animate-spin text-[#9abce4]" /><span className="truncate">{uploadStage || "Preparando tu contenido"}</span></span>
              <span className="shrink-0 tabular-nums">{uploadProgress}%</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#3a3a3a]"><div className="h-full rounded-full bg-gradient-to-r from-[#244465] to-[#8ab0d8] transition-[width] duration-300" style={{ width: uploadProgress + "%" }} /></div>
          </div>
        )}
        {submitError && <p role="alert" className="mb-3 rounded-lg border border-[#70403c] bg-[#351f1d] px-3 py-2 text-xs text-[#f0b5ae]">{submitError}</p>}
        {submitMessage && <p className="mb-3 rounded-lg border border-[#456b4d] bg-[#1d2a21] px-3 py-2 text-xs text-[#c7e2ce]">{submitMessage}</p>}
        {step > 0 && (
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => setStep((value) => Math.max(1, value - 1))} disabled={isSubmitting || step === 1} className="inline-flex h-11 min-w-[132px] items-center justify-center rounded-full border border-[#555] bg-[#303030] px-7 text-[13px] font-bold text-[#ededed] shadow-[0_3px_12px_rgba(0,0,0,.18)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#777] hover:bg-[#3b3b3b] hover:text-white hover:shadow-[0_7px_20px_rgba(0,0,0,.28)] active:translate-y-0 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-35">Anterior</button>
            {publishedStatus ? (
              <button type="button" onClick={() => onClose?.()} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#f2f2f2] px-6 text-xs font-bold text-[#202020] hover:bg-white">Cerrar</button>
            ) : step < steps.length - 1 ? (
              <button type="button" onClick={nextStep} disabled={modalNextDisabled} className="inline-flex h-11 min-w-[132px] items-center justify-center rounded-full bg-[#f3f4f3] px-7 text-[13px] font-bold text-[#202020] shadow-[0_3px_12px_rgba(0,0,0,.18)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_7px_20px_rgba(0,0,0,.28)] active:translate-y-0 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50">Siguiente</button>
            ) : (
              <button type="button" onClick={() => void submitContent()} disabled={modalNextDisabled || !canContinue || (contentType === "course" && previewStatus === "optimizing")} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#f2f2f2] px-6 text-xs font-bold text-[#202020] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40">
                {isSubmitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                {isSubmitting ? "Publicando..." : "Publicar"}
              </button>
            )}
          </div>
        )}
      </footer>
    );
  }

  return (
    <>
      {modalMode ? (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 p-2 sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isSubmitting && !isGeneratingFrames) onClose?.();
          }}
        >
          <section
            ref={detailsPanelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="creator-upload-title"
            className={
              "flex h-[min(790px,calc(100dvh-24px))] w-[min(1040px,calc(100vw-16px))] flex-col overflow-hidden rounded-[22px] border bg-[#080808] text-[#ededed] shadow-[0_30px_100px_rgba(0,0,0,.62)] transition-colors duration-150 sm:h-[min(790px,calc(100dvh-48px))] sm:w-[min(1040px,calc(100vw-40px))] " +
              (step === 1 && detailsValidationAttempted && !detailsStepReady ? "border-[#d95757]" : "border-[#414141]")
            }
          >
            <header className="flex h-[64px] shrink-0 items-center justify-between border-b border-[#292929] bg-[#080808] px-5 sm:px-7">
              <div className="min-w-0">
                <h1 id="creator-upload-title" className="truncate text-[17px] font-bold tracking-[-.02em] text-[#f5f5f5]">{step === 0 ? (contentType === "course" ? "Subir vídeos" : "Subir material") : (title.trim() || "Nuevo contenido")}</h1>
              </div>
              <button type="button" onClick={() => !isSubmitting && !isGeneratingFrames && onClose?.()} disabled={isSubmitting || isGeneratingFrames} aria-label="Cerrar ventana" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#c7c7c7] transition-colors hover:bg-[#333] hover:text-white disabled:opacity-40"><X className="h-5 w-5" /></button>
            </header>

            {step > 0 && (
              <nav className="grid shrink-0 grid-cols-4 gap-4 border-b border-[#292929] bg-[#080808] px-5 py-3 sm:px-10" aria-label="Etapas de publicación">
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

            <div className={step === 0 ? "creator-upload-scroll min-h-0 flex-1 overflow-y-auto bg-[#080808]" : "creator-upload-scroll min-h-0 flex-1 overflow-y-auto bg-[#080808] px-5 py-5 sm:px-8 sm:py-6"}>
              {step === 0 ? renderStageContent() : (
                <div className="mx-auto max-w-[940px]">
                  <h2 className="mb-5 text-[23px] font-bold tracking-[-.04em] text-white">{steps[step]}</h2>
                  {renderStageContent()}
                </div>
              )}
            </div>
            {step > 0 && renderModalFooter()}
          </section>
        </div>
      ) : (
        <main className="creator-course-wizard min-h-[calc(100dvh-76px)] bg-transparent px-4 py-6 text-[#edf1ed] sm:px-7 sm:py-8">
          <style>{".creator-course-wizard { color-scheme: dark; } .creator-course-wizard input, .creator-course-wizard textarea, .creator-course-wizard select { color: #edf1ed; background-color: #1b201c; border-color: #3a423c; }"}</style>
          <div className="mx-auto max-w-5xl">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div><Link href="/profesor" className="inline-flex items-center gap-2 text-sm font-semibold text-[#a9b5ac] transition-colors hover:text-white"><ArrowLeft className="h-4 w-4" /> Volver al panel</Link><h1 className="mt-4 text-3xl font-bold">{contentType === "course" ? "Crear un curso" : "Publicar material ICFES"}</h1></div>
              <span className="text-xs text-[#9aa69d]">Paso {step + 1} de {steps.length}</span>
            </div>
            <div className="mb-5 grid grid-cols-5 gap-2">
              {steps.map((label, index) => <button key={label} type="button" onClick={() => index < step && setStep(index)} disabled={index >= step || isSubmitting} className="text-left"><span className={"mb-2 block h-1.5 rounded-full " + (index <= step ? "bg-[#25894b]" : "bg-[#383e39]")} /><span className="text-[10px] text-[#a0aaa3]">{label}</span></button>)}
            </div>
            <section className="rounded-xl border border-[#303732] bg-[#171b18] p-5 sm:p-7">
              {renderStageContent()}
              {isSubmitting && <div className="mt-6 text-xs text-[#d6e1ec]">{uploadStage} · {uploadProgress}%</div>}
              {submitError && <p role="alert" className="mt-4 text-xs text-[#ff9d91]">{submitError}</p>}
              {submitMessage && <p className="mt-4 text-xs text-[#c7e2ce]">{submitMessage}</p>}
              <div className="mt-8 flex items-center justify-between border-t border-[#343a35] pt-5">
                <button type="button" onClick={() => setStep((value) => Math.max(0, value - 1))} disabled={step === 0 || isSubmitting} className={quietButton}>Anterior</button>
                {step < steps.length - 1 ? <button type="button" onClick={nextStep} disabled={!canContinue || isSubmitting} className={primaryButton}>Siguiente</button> : <button type="button" onClick={() => void submitContent()} disabled={modalNextDisabled || (contentType === "course" && previewStatus === "optimizing")} className={primaryButton}>{isSubmitting ? "Publicando..." : "Publicar contenido"}</button>}
              </div>
            </section>
          </div>
        </main>
      )}

        {isFramePickerOpen && (
          <div
            className="fixed inset-0 z-[10020] flex items-center justify-center bg-black/75 p-3 sm:p-5"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !isGeneratingFrames) closeFramePicker();
            }}
          >
            <section role="dialog" aria-modal="true" aria-labelledby="frame-picker-title" className="flex max-h-[min(430px,calc(100dvh-28px))] w-[min(800px,calc(100vw-24px))] flex-col overflow-hidden rounded-[22px] border border-[#444] bg-[#080808] text-[#ededed] shadow-[0_30px_90px_rgba(0,0,0,.7)]">
              <header className="flex h-[72px] shrink-0 items-center justify-between border-b border-[#292929] bg-[#080808] px-5 sm:px-7">
                <h2 id="frame-picker-title" className="text-[17px] font-bold tracking-[-.02em] text-white">Selecciona un fotograma de tu vídeo</h2>
                <button type="button" onClick={closeFramePicker} disabled={isGeneratingFrames} aria-label="Cerrar selector de fotogramas" className="flex h-9 w-9 items-center justify-center rounded-lg text-[#c7c7c7] transition-colors hover:bg-[#353535] hover:text-white disabled:opacity-40"><X className="h-5 w-5" /></button>
              </header>

              <div className="creator-upload-scroll min-h-[150px] flex-1 overflow-y-auto bg-[#080808] px-5 py-6 sm:px-7">
                {isGeneratingFrames ? (
                  <div className="flex min-h-[150px] flex-col items-center justify-center gap-3 text-center">
                    <LoaderCircle className="h-7 w-7 animate-spin text-[#a8c6e4]" />
                    <p className="text-xs font-medium text-[#c6c6c6]">Preparando tres fotogramas del vídeo...</p>
                  </div>
                ) : framePickerError ? (
                  <div role="alert" className="flex min-h-[150px] items-center justify-center text-center">
                    <p className="max-w-md text-xs leading-5 text-[#e5a6a0]">{framePickerError}</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
                    {thumbnailFrames.map((frame, index) => {
                      const active = selectedFrameId === frame.id;
                      return (
                        <button
                          key={frame.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          aria-label={"Elegir fotograma " + (index + 1) + " en " + frame.timeLabel}
                          onClick={() => setSelectedFrameId(frame.id)}
                          className={"group overflow-hidden rounded-xl border-2 bg-[#151515] text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[#999] hover:shadow-[0_8px_24px_rgba(0,0,0,.28)] " + (active ? "border-white ring-2 ring-white/20" : "border-[#3d3d3d]")}
                        >
                          <img src={frame.previewUrl} alt={"Fotograma " + (index + 1)} className="aspect-video w-full object-cover" />
                          <span className="flex items-center justify-between px-3 py-2 text-[10px] font-semibold text-[#c4c4c4]">
                            <span>Fotograma {index + 1}</span>
                            <span className="tabular-nums text-[#9c9c9c]">{frame.timeLabel}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-[#292929] bg-[#080808] px-5 py-3 sm:px-7">
                <button type="button" onClick={closeFramePicker} disabled={isGeneratingFrames} className="inline-flex h-10 min-w-[112px] items-center justify-center rounded-full border border-[#505050] bg-[#303030] px-5 text-xs font-semibold text-[#ededed] transition-colors hover:bg-[#3a3a3a] disabled:opacity-40">Cancelar</button>
                <button type="button" onClick={confirmFrameSelection} disabled={isGeneratingFrames || !selectedFrameId || thumbnailFrames.length !== 3} className="inline-flex h-10 min-w-[112px] items-center justify-center rounded-full bg-[#f3f4f3] px-6 text-xs font-bold text-[#202020] shadow-[0_3px_12px_rgba(0,0,0,.18)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_7px_20px_rgba(0,0,0,.28)] active:translate-y-0 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40">Listo</button>
              </footer>
            </section>
          </div>
        )}
    </>
  );
}
