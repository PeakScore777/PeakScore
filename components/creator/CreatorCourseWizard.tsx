"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import * as tus from "tus-js-client";
import { useEffect, useMemo, useState, useRef, type ChangeEvent, type CSSProperties } from "react";
import { supabase } from "@/lib/supabase/browser";
import { createBlurredPremiumThumbnail } from "@/lib/creator/premium-thumbnail";
import CreatorPdfThumbnail, { createCreatorPdfPagePreviewFile } from "./CreatorPdfThumbnail";
import CreatorUploadProgress from "./CreatorUploadProgress";
import { ModularCubeLoader } from "@/components/loading-ui/modular-cube-loader";
import { compressCreatorVideo, CREATOR_VIDEO_LIMIT_BYTES, CREATOR_VIDEO_SOURCE_LIMIT_BYTES } from "@/lib/creator/compress-video";
import {
  ArrowLeft,
  AlertCircle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Link2,
  FileText,
  FileVideo,
  ImagePlus,
  LoaderCircle,
  Upload,
  X,
  Video,
} from "lucide-react";

const SUBJECTS = ["Matemáticas", "Lectura Crítica", "Ciencias Naturales", "Sociales y Ciudadanas", "Inglés"];
const MATERIAL_TYPES = ["Guía de estudio", "Taller de ejercicios", "Simulacro ICFES", "Resumen", "Banco de preguntas", "Otro"];
const COURSE_STEPS = ["Archivo", "Información", "Revisión", "Publicación"] as const;
const MATERIAL_STEPS = ["Archivo", "Detalles", "Material", "Comprobaciones", "Visibilidad"] as const;
const DOCUMENT_STEPS = ["Archivo", "Información", "Revisión", "Acceso"] as const;
const DOCUMENT_PDF_MAX_BYTES = 30 * 1024 * 1024;
const OTHER_DOCUMENT_MAX_BYTES = 15 * 1024 * 1024;


type CreatorSubjectDropdownProps = {
  id: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  disabled?: boolean;
};

function CreatorSubjectDropdown({ id, value, options, onChange, disabled = false }: CreatorSubjectDropdownProps) {
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const availableOptions = options.filter((option) => option !== value);

  const focusOption = (index: number) => {
    const optionsList = menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]');
    optionsList?.[Math.min(availableOptions.length - 1, Math.max(0, index))]?.focus();
  };

  const showMenu = () => {
    if (disabled || availableOptions.length === 0) return;
    const trigger = rootRef.current?.querySelector<HTMLButtonElement>("button");
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const viewportPadding = 12;
    const estimatedHeight = Math.min(availableOptions.length * 44 + 12, Math.floor(window.innerHeight * 0.45));
    const spaceBelow = window.innerHeight - rect.bottom - viewportPadding;
    const spaceAbove = rect.top - viewportPadding;
    const placeBelow = spaceBelow >= estimatedHeight || spaceBelow >= spaceAbove;
    const maxHeight = Math.max(120, Math.min(estimatedHeight, placeBelow ? spaceBelow : spaceAbove));
    const top = placeBelow
      ? Math.min(rect.bottom + 8, window.innerHeight - maxHeight - viewportPadding)
      : Math.max(viewportPadding, rect.top - maxHeight - 8);

    setMenuPosition({
      top,
      left: Math.max(viewportPadding, Math.min(rect.left, window.innerWidth - rect.width - viewportPadding)),
      width: rect.width,
      maxHeight,
    });
    setOpen(true);
    window.requestAnimationFrame(() => focusOption(0));
  };

  useEffect(() => {
    if (!open) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (rootRef.current?.contains(event.target) || menuRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        rootRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
      }
    };
    const closeOnViewportChange = () => setOpen(false);
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("scroll", closeOnViewportChange, true);
    window.addEventListener("resize", closeOnViewportChange);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("scroll", closeOnViewportChange, true);
      window.removeEventListener("resize", closeOnViewportChange);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative mt-2">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id + "-options"}
        disabled={disabled}
        onClick={() => {
          if (open) setOpen(false);
          else showMenu();
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (!open) showMenu();
          }
        }}
        className={"group flex h-[50px] w-full items-center justify-between gap-3 rounded-xl border px-4 text-left text-sm font-semibold text-white outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-white/35 disabled:cursor-not-allowed disabled:opacity-50 " + (open ? "border-[#555555] bg-[#171717] shadow-[0_0_0_3px_rgba(255,255,255,.06)]" : "border-[#353535] bg-[#111111] hover:border-[#555555] hover:bg-[#191919]")}
      >
        <span className="min-w-0 truncate">{value}</span>
        <ChevronDown className={"h-4 w-4 shrink-0 text-[#aaaaaa] transition-transform duration-200 " + (open ? "rotate-180 text-white" : "group-hover:text-white")} />
      </button>

      {open && menuPosition && typeof document !== "undefined" && createPortal(
        <div
          ref={menuRef}
          id={id + "-options"}
          role="listbox"
          aria-label="Selecciona una materia"
          style={{
            position: "fixed",
            zIndex: 10050,
            top: menuPosition.top,
            left: menuPosition.left,
            width: menuPosition.width,
            maxHeight: menuPosition.maxHeight,
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const focusedValue = (document.activeElement as HTMLButtonElement | null)?.dataset.value;
              const current = Math.max(0, availableOptions.indexOf(focusedValue || ""));
              const next = (current + (event.key === "ArrowDown" ? 1 : -1) + availableOptions.length) % availableOptions.length;
              focusOption(next);
            } else if (event.key === "Home" || event.key === "End") {
              event.preventDefault();
              focusOption(event.key === "Home" ? 0 : availableOptions.length - 1);
            } else if (event.key === "Enter") {
              const focused = document.activeElement as HTMLButtonElement | null;
              const nextValue = focused?.dataset.value;
              if (nextValue) {
                onChange(nextValue);
                setOpen(false);
              }
            }
          }}
          className="creator-subject-dropdown-options overflow-y-auto overscroll-contain rounded-xl border border-[#383838] bg-[#080808] p-1.5 shadow-[0_18px_48px_rgba(0,0,0,.82)] ring-1 ring-white/[.04] animate-in fade-in slide-in-from-top-1 duration-150"
        >
          {availableOptions.map((option) => (
            <button
              key={option}
              id={id + "-option-" + options.indexOf(option)}
              type="button"
              role="option"
              aria-selected={false}
              data-value={option}
              onClick={() => {
                onChange(option);
                setOpen(false);
              }}
              className="flex min-h-[44px] w-full items-center rounded-lg px-3 text-left text-[13px] font-medium text-[#c8c8c8] transition-colors duration-150 hover:bg-[#1d1d1d] hover:text-white focus-visible:bg-[#1d1d1d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/40"
            >
              <span className="truncate">{option}</span>
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}

type ContentType = "course" | "material";
type AccessType = "free" | "premium";
type ContentVisibility = "private" | "unlisted" | "public";
type PublicationTiming = "now" | "scheduled";
type AssetKind = "course_video" | "material_file" | "thumbnail";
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

function DocumentThumbnailPreview({
  file,
  className = "",
}: {
  file: File | null;
  className?: string;
}) {
  const isPdf = Boolean(file && mimeForFile(file, "material_file") === "application/pdf");
  const cacheKey = file
    ? "creator-upload-" + safeFilename(file.name) + "-" + file.size + "-" + file.lastModified
    : "creator-upload-empty";
  const extension = file?.name.split(".").pop()?.toUpperCase() || "PDF";

  return (
    <div className={"relative flex w-full items-center justify-center overflow-hidden rounded-lg bg-[#202020] " + className}>
      {file && isPdf ? (
        <CreatorPdfThumbnail
          cacheKey={cacheKey}
          file={file}
          title={file.name}
          className="absolute inset-0"
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 text-[#c9c9c9]">
          <span className="flex size-12 items-center justify-center rounded-xl border border-[#454545] bg-[#303030]">
            <FileText className="h-6 w-6" strokeWidth={1.7} />
          </span>
          <span className="text-[10px] font-semibold tracking-[.08em]">{extension}</span>
          {file && !isPdf && <span className="text-[10px] text-[#858585]">Vista previa no disponible</span>}
        </div>
      )}
    </div>
  );
}

const SCHEDULE_TIME_ZONE = "America/Bogota";
const MAX_SCHEDULE_DATE = "2027-12-31";
const MAX_SCHEDULE_MONTH = new Date(2027, 11, 1);

function formatDateInputInTimeZone(date: Date, timeZone = SCHEDULE_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value ?? String(date.getFullYear());
  const month = parts.find((part) => part.type === "month")?.value ?? String(date.getMonth() + 1).padStart(2, "0");
  const day = parts.find((part) => part.type === "day")?.value ?? String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function addDaysToDateInput(dateInput: string, days: number): string {
  const [year, month, day] = dateInput.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  return [
    String(shifted.getUTCFullYear()),
    String(shifted.getUTCMonth() + 1).padStart(2, "0"),
    String(shifted.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function dateInputToCalendarDate(dateInput: string): Date {
  const [year, month, day] = dateInput.split("-").map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

function formatScheduleDate(dateInput: string): string {
  const [year, month, day] = dateInput.split("-").map(Number);
  return new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function buildCalendarMonth(date: Date): {
  key: string;
  label: string;
  days: Array<{ value: string; day: number } | null>;
} {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days: Array<{ value: string; day: number } | null> = Array.from(
    { length: firstWeekday },
    () => null,
  );
  for (let day = 1; day <= daysInMonth; day += 1) {
    days.push({
      value: [String(year), String(month + 1).padStart(2, "0"), String(day).padStart(2, "0")].join("-"),
      day,
    });
  }
  return {
    key: year + "-" + String(month + 1).padStart(2, "0"),
    label: new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric" }).format(new Date(year, month, 1)),
    days,
  };
}

function dateTimeInTimeZone(dateInput: string, timeInput: string, timeZone = SCHEDULE_TIME_ZONE): Date {
  const [year, month, day] = dateInput.split("-").map(Number);
  const [hour, minute] = timeInput.split(":").map(Number);
  const requestedUtc = Date.UTC(year, month - 1, day, hour, minute);
  const localParts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(requestedUtc));
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(localParts.find((part) => part.type === type)?.value ?? 0);
  const representedUtc = Date.UTC(
    value("year"),
    value("month") - 1,
    value("day"),
    value("hour"),
    value("minute"),
  );
  return new Date(requestedUtc - (representedUtc - requestedUtc));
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


function RightsCheckAnimation({ checked }: { checked: boolean }) {
  return (
    <>
      <style>{`
        .ps-rights-check {
          position: relative;
          display: grid;
          width: 26px;
          height: 26px;
          flex: 0 0 26px;
          place-items: center;
          border: 1.25px solid #87958b;
          border-radius: 50%;
          background: transparent;
          transition: border-color .22s ease, background .22s ease, box-shadow .22s ease;
        }

        .ps-rights-check__mark {
          width: 25px;
          height: 25px;
          overflow: visible;
        }

        .ps-rights-check__path {
          fill: none;
          stroke: #fff;
          stroke-width: 6;
          stroke-linecap: round;
          stroke-linejoin: round;
          stroke-dasharray: 39;
          stroke-dashoffset: 39;
        }

        .ps-rights-check--checked {
          border-color: #399c4b;
          background: #399c4b;
          box-shadow: 0 2px 7px rgba(38,145,61,.2);
          animation: ps-rights-pop .48s cubic-bezier(.18,.89,.32,1.25) both;
        }

        .ps-rights-check--checked::before {
          content: "";
          position: absolute;
          inset: -3px;
          border: 1.25px solid rgba(57,156,75,.3);
          border-radius: 50%;
          animation: ps-rights-ripple .58s ease-out both;
          pointer-events: none;
        }

        .ps-rights-check--checked .ps-rights-check__path {
          animation: ps-rights-draw .42s cubic-bezier(.65,0,.25,1) .08s forwards;
        }

        @keyframes ps-rights-pop {
          0% { transform: scale(.58); }
          62% { transform: scale(1.1); }
          100% { transform: scale(1); }
        }

        @keyframes ps-rights-draw {
          to { stroke-dashoffset: 0; }
        }

        @keyframes ps-rights-ripple {
          0% { transform: scale(.78); opacity: .72; }
          100% { transform: scale(1.42); opacity: 0; }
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
  documentMode = false,
}: {
  initialType?: ContentType;
  modalMode?: boolean;
  onClose?: () => void;
  documentMode?: boolean;
}) {
  const [contentType, setContentType] = useState<ContentType>(initialType);
  const [step, setStep] = useState(0);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [materialFile, setMaterialFile] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [showPdfLimitToast, setShowPdfLimitToast] = useState(false);
  const [detailsValidationAttempted, setDetailsValidationAttempted] = useState(false);
  const detailsPanelRef = useRef<HTMLDivElement | null>(null);
  const detailsShakeAnimationRef = useRef<Animation | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [courseName, setCourseName] = useState("");
  const [materialType, setMaterialType] = useState(MATERIAL_TYPES[0]);
  const [materialFocus, setMaterialFocus] = useState("");
  const [access, setAccess] = useState<AccessType>("free");
  const [visibility, setVisibility] = useState<ContentVisibility>(documentMode ? "public" : "private");
  const [publicationTiming, setPublicationTiming] = useState<PublicationTiming>("now");
  const [scheduleClock, setScheduleClock] = useState<number | null>(null);
  const [scheduledDate, setScheduledDate] = useState(() => {
    const tomorrow = addDaysToDateInput(formatDateInputInTimeZone(new Date()), 1);
    return tomorrow > MAX_SCHEDULE_DATE ? MAX_SCHEDULE_DATE : tomorrow;
  });
  const [scheduledTime, setScheduledTime] = useState("00:00");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- capture the client clock once for future-date validation.
    setScheduleClock(Date.now());
  }, []);
  const [calendarMonth, setCalendarMonth] = useState(() => dateInputToCalendarDate(scheduledDate));
  const [isScheduleCalendarOpen, setIsScheduleCalendarOpen] = useState(false);
  const [publishedContentUrl, setPublishedContentUrl] = useState("");
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [rightsValidationAttempted, setRightsValidationAttempted] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStage, setUploadStage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submissionInFlightRef = useRef(false);
  const [submitError, setSubmitError] = useState("");
  const [submitMessage, setSubmitMessage] = useState("");
  const [publishedStatus, setPublishedStatus] = useState<"draft" | "published" | "pending_review" | "private" | "scheduled" | null>(null);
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

  const steps = documentMode ? DOCUMENT_STEPS : contentType === "course" ? COURSE_STEPS : MATERIAL_STEPS;
  const modalStepLabels = steps.slice(1);
  const selectedFile = contentType === "course" ? videoFile : materialFile;
  const previewSourceFile = contentType === "course" ? videoFile : null;
  const activePreviewChapterId = previewSourceFile ? "main" : null;

  const formattedSize = useMemo(() => {
    if (!selectedFile) return "";
    return formatBytes(selectedFile.size);
  }, [selectedFile]);

  useEffect(() => {
    if (!videoFile) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- revoke and clear the preview when its source File is removed.
      setVideoPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(videoFile);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- expose the object URL created for this selected File.
    setVideoPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [videoFile]);

  useEffect(() => {
    if (!thumbnailFile) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- revoke and clear the preview when its source File is removed.
      setThumbnailPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(thumbnailFile);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- expose the object URL created for this selected File.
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
    // eslint-disable-next-line react-hooks/set-state-in-effect -- clear preview state before processing a different source video.
    setPreparedPreview(null);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- discard an error belonging to the previous source video.
    setPreviewError("");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset progress for the new optimization job.
    setPreviewProgress(0);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- expose the optimizer state for the newly selected source video.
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
    setPreviewRetryKey((current) => current + 1);
  }

  function acceptMainFiles(files: File[]) {
    const selected = files.filter(Boolean);
    const file = selected[0];
    if (!file) return;
    setRightsConfirmed(false);
    setRightsValidationAttempted(false);

    const kind: AssetKind = contentType === "course" ? "course_video" : "material_file";
    if (kind === "course_video" && selected.length > 1) {
      setFileError("Cada curso admite un solo vídeo. Para publicar otro vídeo, crea otro curso independiente.");
      return;
    }
    const oversizedPdf = kind === "material_file" && selected.find((candidate) =>
      mimeForFile(candidate, kind) === "application/pdf" && candidate.size > DOCUMENT_PDF_MAX_BYTES
    );
    if (oversizedPdf) {
      setFileError("");
      setShowPdfLimitToast(true);
      return;
    }

    const invalidFile = selected.find((candidate) => {
      const mime = mimeForFile(candidate, kind);
      const maxBytes = kind === "course_video"
        ? CREATOR_VIDEO_SOURCE_LIMIT_BYTES
        : mime === "application/pdf"
          ? DOCUMENT_PDF_MAX_BYTES
          : OTHER_DOCUMENT_MAX_BYTES;
      return !mime || candidate.size <= 0 || candidate.size > maxBytes;
    });
    if (invalidFile) {
      setFileError(kind === "course_video"
        ? "Cada vídeo debe ser MP4 o WebM y pesar máximo 1 GB antes de optimizarlo."
        : "Los archivos Word, PowerPoint y Excel deben pesar máximo 15 MB.");
      return;
    }

    setShowPdfLimitToast(false);
    setFileError("");
    if (contentType === "course") {
      const mainTitle = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
      setVideoFile(file);
      setTitle((current) => current.trim() ? current : mainTitle.slice(0, 100));
      setCourseName((current) => current.trim() ? current : mainTitle.slice(0, 120));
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

  async function createDefaultVideoThumbnail(file: File): Promise<File> {
    const sourceUrl = URL.createObjectURL(file);
    const source = document.createElement("video");
    source.preload = "metadata";
    source.muted = true;
    source.playsInline = true;

    try {
      source.src = sourceUrl;
      source.load();
      if (source.readyState < HTMLMediaElement.HAVE_METADATA) {
        await waitForVideoEvent(source, "loadedmetadata");
      }
      if (!Number.isFinite(source.duration) || source.duration <= 0) {
        throw new Error("El vídeo no tiene una duración válida para generar la miniatura.");
      }

      const targetTime = Math.min(Math.max(source.duration * 0.2, 0.1), Math.max(source.duration - 0.05, 0.1));
      await seekVideoTo(source, targetTime);
      if (source.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
        await waitForVideoEvent(source, "loadeddata");
      }
      if (!source.videoWidth || !source.videoHeight) {
        throw new Error("No se pudo obtener un fotograma válido del vídeo.");
      }

      const maxWidth = 960;
      const scale = Math.min(1, maxWidth / source.videoWidth);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(source.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(source.videoHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("No se pudo preparar la miniatura del vídeo.");
      context.drawImage(source, 0, 0, canvas.width, canvas.height);

      const blob = await canvasToJpeg(canvas);
      const extensionIndex = file.name.lastIndexOf(".");
      const baseName = (extensionIndex > 0 ? file.name.slice(0, extensionIndex) : file.name) || "peakscore-video";
      return new File([blob], baseName + "-miniatura.jpg", { type: "image/jpeg" });
    } finally {
      source.pause();
      source.removeAttribute("src");
      source.load();
      URL.revokeObjectURL(sourceUrl);
    }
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

  const detailsFieldsReady = Boolean(
    title.trim().length >= (documentMode ? 3 : 1) &&
    (documentMode || (
      description.trim() &&
      (contentType === "course" ? courseName.trim() : materialFocus.trim())
    ))
  );

  const videoOptimizationReady = contentType !== "course" || (
    previewStatus === "ready" &&
    preparedPreview?.chapterId === "main" &&
    preparedPreview.sourceFile === videoFile
  );
  const detailsStepReady = detailsFieldsReady && videoOptimizationReady;
  const checksStep = documentMode ? 2 : contentType === "course" ? 2 : 3;
  const visibilityStep = documentMode ? 3 : contentType === "course" ? 3 : 4;

  const scheduledAtDate = scheduledDate && scheduledTime
    ? dateTimeInTimeZone(scheduledDate, scheduledTime, SCHEDULE_TIME_ZONE)
    : null;
  const scheduledAtIso = scheduledAtDate && Number.isFinite(scheduledAtDate.getTime())
    ? scheduledAtDate.toISOString()
    : null;
  const scheduleReady = Boolean(
    scheduledAtDate &&
    Number.isFinite(scheduledAtDate.getTime()) &&
    scheduleClock !== null &&
    scheduledAtDate.getTime() >= scheduleClock + 16 * 60 * 1000 &&
    scheduledDate <= MAX_SCHEDULE_DATE
  );
  const minimumScheduleDate = scheduleClock === null
    ? MAX_SCHEDULE_DATE
    : formatDateInputInTimeZone(new Date(scheduleClock + 16 * 60 * 1000), SCHEDULE_TIME_ZONE);
  const tomorrowScheduleDate = scheduleClock === null
    ? ""
    : addDaysToDateInput(formatDateInputInTimeZone(new Date(scheduleClock), SCHEDULE_TIME_ZONE), 1);
  const dayAfterTomorrowScheduleDate = tomorrowScheduleDate
    ? addDaysToDateInput(tomorrowScheduleDate, 1)
    : "";
  const visibleCalendarMonths = useMemo(
    () => [
      calendarMonth,
      new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1),
    ]
      .filter((month) => month.getTime() <= MAX_SCHEDULE_MONTH.getTime())
      .map(buildCalendarMonth),
    [calendarMonth],
  );
  const visibilityStepReady = access === "premium"
    ? publicationTiming === "now"
    : publicationTiming === "now" || ((documentMode || visibility !== "private") && scheduleReady);

  const canContinue = step === 0
    ? Boolean(selectedFile)
    : step === 1
      ? detailsStepReady
      : step === checksStep
        ? rightsConfirmed
        : step === visibilityStep
          ? visibilityStepReady
          : contentType === "material" && step === 2
            ? Boolean(materialType)
            : false;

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

    if (step === checksStep && !rightsConfirmed) {
      setSubmitError("");
      setRightsValidationAttempted(true);
      shakeDetailsPanel();
      return;
    }

    if (!canContinue) {
      const message = step === 0
        ? "Selecciona un archivo para continuar."
        : step === 2 && contentType === "material"
          ? "Selecciona el tipo de material."
          : step === visibilityStep
              ? "Selecciona cómo podrán acceder tus estudiantes al contenido."
              : "";
      setSubmitError(message);
      return;
    }
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear the attempted validation state once the required fields are complete.
    setDetailsValidationAttempted(false);
    setRightsValidationAttempted(false);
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
    if (kind === "material_file" && file.size > (mimeType === "application/pdf" ? DOCUMENT_PDF_MAX_BYTES : OTHER_DOCUMENT_MAX_BYTES)) {
      throw new Error(mimeType === "application/pdf" ? "El PDF supera el límite de 30 MB." : "Los archivos Word, PowerPoint y Excel deben pesar máximo 15 MB.");
    }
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

  async function publishThumbnailToCatalogue(userId: string, contentId: string) {
    const { data: assets, error: assetError } = await supabase
      .from("creator_content_assets")
      .select("object_path,mime_type")
      .eq("content_id", contentId)
      .eq("owner_id", userId)
      .eq("asset_type", "thumbnail")
      .eq("upload_status", "uploaded")
      .order("created_at", { ascending: false })
      .limit(1);

    if (assetError) throw assetError;
    const asset = assets?.[0];
    if (!asset?.object_path) return;

    const { data: imageFile, error: downloadError } = await supabase.storage
      .from("creator-content")
      .download(asset.object_path);
    if (downloadError || !imageFile) throw downloadError ?? new Error("No se pudo leer la miniatura privada.");

    const { error: publicUploadError } = await supabase.storage
      .from("creator-public-thumbnails")
      .upload(asset.object_path, imageFile, {
        contentType: asset.mime_type || imageFile.type || "image/webp",
        cacheControl: "31536000",
        upsert: true,
      });
    if (publicUploadError) throw publicUploadError;
  }

  async function submitContent(intent: "normal" | "premium_draft" = "normal") {
    if (submissionInFlightRef.current || !selectedFile || !rightsConfirmed || !canContinue || isSubmitting || publishedStatus) return;

    const isPremiumDraft = access === "premium" && intent === "premium_draft";
    const submissionVisibility: ContentVisibility = access === "premium"
      ? (isPremiumDraft ? "private" : "public")
      : documentMode ? "public" : visibility;

    submissionInFlightRef.current = true;
    setIsSubmitting(true);
    setSubmitError("");
    setSubmitMessage("");
    setPublishedContentUrl("");
    setUploadProgress(0);

    let contentId = "";
    let shouldCloseAfterPublish = false;
    let uploadedThumbnailAssetId: string | null = null;
    let generatedThumbnailFile: File | null = null;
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
      if (contentType === "course" && !isPremiumDraft) {
        const quotaDate = access === "free" && publicationTiming === "scheduled" ? scheduledDate : null;
        const { data: quota, error: quotaError } = await supabase.rpc("get_creator_video_daily_quota", {
          p_scope: "course_video",
          p_quota_date: quotaDate,
        });
        if (quotaError) throw quotaError;
        if (Number((quota as { remaining?: number } | null)?.remaining ?? 0) <= 0) {
          throw new Error("Ya alcanzaste las 2 publicaciones de video de ese día. Los videos gratuitos y Premium comparten el límite.");
        }
      }
      contentId = crypto.randomUUID();

      const { error: contentError } = await supabase.from("creator_contents").insert({
        id: contentId,
        owner_id: userId,
        content_type: contentType,
        title: title.trim(),
        description: documentMode ? "" : description.trim(),
        subject,
        course_name: contentType === "course" ? courseName.trim() : null,
        material_type: contentType === "material" ? (documentMode ? "Documento" : materialType) : null,
        material_topic: contentType === "material" && !documentMode ? materialFocus.trim() : null,
        access_type: access,
        visibility: submissionVisibility,
        scheduled_at: access === "free" && publicationTiming === "scheduled" ? scheduledAtIso : null,
      });
      if (contentError) throw contentError;

      if (contentType === "course" && videoFile) {
        const preparedForCourse = preparedPreview?.chapterId === "main" && preparedPreview.sourceFile === videoFile
          ? preparedPreview
          : null;
        setUploadStage(preparedForCourse ? "Preparando el vídeo para la subida" : "Optimizando el vídeo antes de subirlo");
        const compressed = preparedForCourse
          ? { file: preparedForCourse.file, cleanup: preparedForCourse.cleanup }
          : await compressCreatorVideo(videoFile, (progress) => {
              setUploadProgress(Math.min(35, Math.round(progress * 35)));
            });
        if (preparedForCourse) setUploadProgress(35);
        try {
          if (compressed.file.size > CREATOR_VIDEO_LIMIT_BYTES) {
            throw new Error("El vídeo optimizado todavía supera el límite de almacenamiento configurado.");
          }
          setUploadStage("Subiendo vídeo del curso");
          const assetId = await uploadAsset({
            userId,
            accessToken,
            contentId,
            file: compressed.file,
            kind: "course_video",
            progressBase: 35,
            progressWeight: 60,
            onProgress: (progress) => setUploadProgress(Math.min(95, Math.round(35 + 60 * progress / 100))),
          });
          const { error: chapterInsertError } = await supabase.from("creator_content_chapters").insert({
            id: crypto.randomUUID(),
            content_id: contentId,
            owner_id: userId,
            asset_id: assetId,
            title: courseName.trim().slice(0, 160),
            sort_order: 1,
          });
          if (chapterInsertError) throw chapterInsertError;

          if (!thumbnailFile) {
            setUploadStage("Generando miniatura del vídeo");
            try {
              generatedThumbnailFile = await createDefaultVideoThumbnail(compressed.file);
            } catch {
              throw new Error("No pudimos generar la miniatura automáticamente. Sube una portada JPG, PNG o WebP para publicar el vídeo.");
            }
          }
        } finally {
          await compressed.cleanup();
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

      const thumbnailToUpload = thumbnailFile ?? generatedThumbnailFile;
      if (thumbnailToUpload) {
        setUploadStage("Subiendo miniatura del curso");
        uploadedThumbnailAssetId = await uploadAsset({
          userId,
          accessToken,
          contentId,
          file: thumbnailToUpload,
          kind: "thumbnail",
          progressBase: 95,
          progressWeight: 5,
          onProgress: (progress) => setUploadProgress(Math.min(99, Math.round(95 + progress * 0.05))),
        });
      }

      if (access === "premium" && contentType === "course") {
        if (!thumbnailToUpload) {
          throw new Error("El video Premium necesita una miniatura para mostrar su vista previa desenfocada.");
        }
        setUploadStage("Preparando vista previa Premium");
        const blurredPreview = await createBlurredPremiumThumbnail(thumbnailToUpload);
        const previewPath = [userId, contentId, "premium-preview", crypto.randomUUID() + ".webp"].join("/");
        const { error: previewUploadError } = await supabase.storage
          .from("creator-public-thumbnails")
          .upload(previewPath, blurredPreview, {
            contentType: "image/webp",
            cacheControl: "31536000",
            upsert: false,
          });
        if (previewUploadError) throw previewUploadError;
        const { error: previewPathError } = await supabase.rpc("set_creator_premium_preview_path", {
          p_content_id: contentId,
          p_preview_path: previewPath,
        });
        if (previewPathError) throw previewPathError;
      }

      if (access === "premium" && contentType === "material" && selectedFile.type === "application/pdf") {
        setUploadStage("Preparando vista previa Premium del PDF");
        const pagePreview = await createCreatorPdfPagePreviewFile(selectedFile);
        if (!pagePreview) {
          throw new Error("No pudimos generar la vista previa del PDF Premium. Inténtalo nuevamente.");
        }
        const blurredPreview = await createBlurredPremiumThumbnail(pagePreview);
        const previewPath = [userId, contentId, "premium-preview", crypto.randomUUID() + ".webp"].join("/");
        const { error: previewUploadError } = await supabase.storage
          .from("creator-public-thumbnails")
          .upload(previewPath, blurredPreview, {
            contentType: "image/webp",
            cacheControl: "31536000",
            upsert: false,
          });
        if (previewUploadError) throw previewUploadError;
        const { error: previewPathError } = await supabase.rpc("set_creator_premium_preview_path", {
          p_content_id: contentId,
          p_preview_path: previewPath,
        });
        if (previewPathError) throw previewPathError;
      }

      if (isPremiumDraft) {
        // Leave the row as "draft" so it stays in the private drafts queue.
        // The uploaded assets are complete, but the content is not submitted for review.
        setPublishedStatus("draft");
        setSubmitMessage("Tu contenido Premium se guardó en Borradores privados. Publícalo cuando esté listo.");
      } else {
        setUploadStage(access === "premium" ? "Publicando en el canal del profesor" : "Verificando la publicación");
        const { data: submitted, error: submitError } = await supabase.rpc("submit_creator_content", {
          p_content_id: contentId,
        });
        if (submitError) throw submitError;

        const status = (submitted as { publication_status?: string } | null)?.publication_status;
        if (status === "private") {
          setPublishedStatus("private");
          setSubmitMessage("Tu contenido se guardó como privado. Solo tú puedes verlo desde Creator Studio.");
        } else if (status === "scheduled") {
          setPublishedStatus("scheduled");
          const releaseLabel = scheduledAtDate
            ? new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" }).format(scheduledAtDate)
            : "la fecha elegida";
          if (visibility === "unlisted") {
            setPublishedContentUrl(window.location.origin + "/explorador/" + contentId);
          }
          setSubmitMessage("Publicación programada para " + releaseLabel + ". Se activará en el siguiente ciclo automático; puede tardar unos minutos después de la hora elegida.");
        } else if (status === "published") {
          setPublishedStatus("published");
          shouldCloseAfterPublish = true;
          if (
            uploadedThumbnailAssetId
            && access === "free"
            && submissionVisibility === "public"
          ) {
            setUploadStage("Preparando miniatura del Explorador");
            try {
              await publishThumbnailToCatalogue(userId, contentId);
            } catch {
              // Publication must stay successful if the independent image CDN has a temporary issue.
              setSubmitMessage("Tu contenido se publicó. La miniatura rápida no pudo prepararse; puedes volver a guardar la portada desde Creator Studio.");
            }
          }
          if (access === "free" && visibility === "unlisted") {
            setPublishedContentUrl(window.location.origin + "/explorador/" + contentId);
          }
        } else {
          throw new Error("El servidor no confirmó la publicación en el canal del profesor. Inténtalo nuevamente.");
        }
      }
      setUploadProgress(100);
      setUploadStage("Contenido verificado");
      if (shouldCloseAfterPublish && modalMode) onClose?.();
    } catch (error) {
      const rawMessage = error instanceof Error ? error.message : "No se pudo completar la publicación.";
      const message = rawMessage.includes("creator_daily_video_limit_reached")
        ? "Ya alcanzaste las 2 publicaciones de video de ese día. Los videos gratuitos y Premium comparten el límite."
        : rawMessage;
      setSubmitError(message);
      if (contentId) {
        setSubmitMessage("El borrador quedó guardado si se alcanzó a crear. Revisa el estado antes de volver a publicar para evitar duplicados.");
      }
    } finally {
      submissionInFlightRef.current = false;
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
                {contentType !== "course" && (
                  <>
                    <h2 className="mt-7 text-[17px] font-semibold text-[#f3f3f3]">
                      {documentMode ? "Arrastra y suelta documentos para subirlos" : "Arrastra y suelta tu material para subirlo"}
                    </h2>
                    <p className="mt-2 text-xs text-[#a3a3a3]">o</p>
                  </>
                )}
                <label className="mt-4 inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-[#f4f4f4] px-6 text-[13px] font-bold text-[#202020] transition-colors hover:bg-white">
                  Seleccionar {contentType === "course" ? "archivos" : documentMode ? "documento" : "archivo"}
                  <input
                    type="file"
                    accept={contentType === "course" ? "video/mp4,video/webm,.mp4,.webm" : ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"}
                    onChange={handleFileChange}
                    disabled={isSubmitting || Boolean(publishedStatus)}
                    className="sr-only"
                  />
                </label>
                {contentType === "material" && !documentMode && (
                  <p className="mt-5 text-[11px] text-[#929292]">PDF hasta 30 MB · Otros formatos hasta 15 MB</p>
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
                <label htmlFor="creator-content-title" className="text-xs font-semibold text-[#c8d0ca]">{contentType === "course" ? "Título (obligatorio)" : documentMode ? "Título del documento (obligatorio)" : "Título del material (obligatorio)"}</label>
                <input id="creator-content-title" value={title} onChange={(event) => setTitle(event.target.value.slice(0, 100))} maxLength={100} placeholder={contentType === "course" ? "Añade un título para tu curso" : documentMode ? "Añade un título para tu documento" : "Añade un título para tu material"} disabled={isSubmitting} aria-invalid={detailsValidationAttempted && !title.trim()} className={"mt-2 h-12 w-full rounded-lg border px-3.5 text-sm text-white outline-none transition focus:ring-2 focus:ring-white/10 " + (detailsValidationAttempted && !title.trim() ? "border-[#e15f5f] bg-[#242424] focus:border-[#f07878] focus:ring-white/10" : "border-[#4b4b4b] bg-[#242424] focus:border-[#a8a8a8]")} />
                <p className="mt-1 text-right text-[10px] text-[#858585]">{title.length}/100</p>
              </div>
              {!documentMode && <div>
                <label htmlFor="creator-content-description" className="text-xs font-semibold text-[#c8d0ca]">Descripción</label>
                <textarea id="creator-content-description" value={description} onChange={(event) => setDescription(event.target.value.slice(0, 1000))} maxLength={1000} rows={5} placeholder="Cuenta a los estudiantes de qué trata este contenido..." disabled={isSubmitting} aria-invalid={detailsValidationAttempted && !description.trim()} className={"creator-course-description-scrollbar mt-2 w-full resize-y rounded-lg border px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-[#858585] focus:ring-2 focus:ring-white/10 " + (detailsValidationAttempted && !description.trim() ? "border-[#e15f5f] bg-[#242424] focus:border-[#f07878] focus:ring-white/10" : "border-[#4b4b4b] bg-[#242424] focus:border-[#a8a8a8]")} />
                <p className="mt-1 text-right text-[10px] text-[#858585]">{description.length}/1000</p>
              </div>}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="creator-subject" className="text-xs font-semibold text-[#c8d0ca]">{documentMode ? "Materia" : "Asignatura"}</label>
                  <CreatorSubjectDropdown id="creator-subject" value={subject} options={SUBJECTS} onChange={setSubject} disabled={isSubmitting} />
                </div>
                {contentType === "course" ? (
                  <div>
                    <label htmlFor="creator-course-name" className="text-xs font-semibold text-[#c8d0ca]">Nombre del curso</label>
                    <input id="creator-course-name" value={courseName} onChange={(event) => setCourseName(event.target.value.slice(0, 120))} maxLength={120} placeholder="Ej. Preparación de Álgebra" disabled={isSubmitting} aria-invalid={detailsValidationAttempted && !courseName.trim()} className={"mt-2 h-11 w-full rounded-lg border px-3 text-sm text-white outline-none " + (detailsValidationAttempted && !courseName.trim() ? "border-[#e15f5f] bg-[#242424] focus:border-[#f07878]" : "border-[#4b4b4b] bg-[#242424] focus:border-[#a8a8a8]")} />
                  </div>
                ) : !documentMode ? (
                  <div>
                    <label htmlFor="creator-material-type" className="text-xs font-semibold text-[#c8d0ca]">Tipo de material</label>
                    <select id="creator-material-type" value={materialType} onChange={(event) => setMaterialType(event.target.value)} disabled={isSubmitting} className="mt-2 h-11 w-full rounded-lg border border-[#4b4b4b] bg-[#242424] px-3 text-sm text-white outline-none focus:border-[#a8a8a8]">
                      {MATERIAL_TYPES.map((item) => <option key={item}>{item}</option>)}
                    </select>
                  </div>
                ) : null}
              </div>
              {contentType === "material" && !documentMode && (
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
                <div className="rounded-xl border border-[#424242] bg-[#292929] p-3">
                  <DocumentThumbnailPreview
                    file={materialFile}
                                        className="h-[152px]"
                  />
                  <p className="mt-2 truncate text-xs font-semibold text-[#e9e9e9]" title={materialFile?.name}>
                    {materialFile?.name || "Selecciona tu documento"}
                  </p>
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
                  {previewStatus === "ready" && preparedPreview && <p className="mt-2 text-[10px] text-[#f5f5f5]">Archivo optimizado · {formatBytes(preparedPreview.file.size)}</p>}
                  {previewStatus === "error" && <button type="button" onClick={() => setPreviewRetryKey((value) => value + 1)} className="mt-2 text-[10px] font-semibold text-[#a9c6e4] hover:text-white">Reintentar optimización</button>}
                </div>
              )}
            </aside>
          </div>
        )}

        {step === 2 && contentType === "material" && !documentMode && (
          <div className="rounded-xl border border-[#414141] bg-[#292929] p-5">
            <h3 className="text-sm font-semibold text-[#ededed]">Información del material</h3>
            <p className="mt-2 text-xs text-[#a0a0a0]">{materialType} · {subject}</p>
            <p className="mt-3 break-all text-xs text-[#dedede]">{materialFile?.name}</p>
            <p className="mt-1 text-[11px] text-[#999]">{materialFocus}</p>
          </div>
        )}

        {step === checksStep && (
          <div className={documentMode ? "grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(250px,.62fr)]" : "mx-auto max-w-[820px] space-y-7"}>
            <div className={documentMode ? "min-w-0 space-y-7" : "space-y-7"}>
            <div className="space-y-2">
              <h2 className="relative top-[7px] text-[28px] font-bold tracking-tight text-[#f5f5f5]">{documentMode ? "Revisión" : contentType === "course" ? "Revisión" : "Comprobaciones"}</h2>
              <p className="max-w-[680px] text-sm leading-6 text-[#a6a6a6]">
                {documentMode ? "Verificamos que el documento y la información necesaria para compartirlo estén listos." : "Revisamos que el archivo esté preparado y que los datos necesarios para publicar estén completos."}
              </p>
            </div>

            <div className="space-y-7">
              <div className="flex items-center justify-between gap-5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#ededed]">{contentType === "course" ? "Procesamiento del vídeo" : documentMode ? "Documento seleccionado" : "Archivo del material"}</p>
                  <p className="mt-1 text-xs leading-5 text-[#999]">
                    {contentType === "course"
                      ? "El vídeo se optimizó correctamente y está listo para subirse."
                      : "El formato y el tamaño del archivo son compatibles con PeakScore."}
                  </p>
                </div>
                <Check className="h-5 w-5 shrink-0 text-[#8ed5a2] [stroke-width:3]" aria-label="Correcto" />
              </div>

              <div className="flex items-center justify-between gap-5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#ededed]">Información del contenido</p>
                  <p className="mt-1 text-xs leading-5 text-[#999]">{documentMode ? "Título y materia completos." : `Título, descripción, asignatura y datos del ${contentType === "course" ? "curso" : "material"} completos.`}</p>
                </div>
                <Check className="h-5 w-5 shrink-0 text-[#8ed5a2] [stroke-width:3]" aria-label="Correcto" />
              </div>

              <div className="flex items-center justify-between gap-5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#ededed]">Derechos de autor y permisos</p>
                  <p className="mt-1 text-xs leading-5 text-[#999]">Confirma que eres titular del contenido o que tienes autorización para publicarlo.</p>
                </div>
                {rightsConfirmed
                  ? <Check className="h-5 w-5 shrink-0 text-[#8ed5a2] [stroke-width:3]" aria-label="Confirmado" />
                  : <span className="shrink-0 text-xs font-medium text-[#c5a76a]">Pendiente</span>}
              </div>
            </div>

            <label className={"flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-all " + (rightsConfirmed ? "border-[#4f9a64] bg-[#15251a]" : rightsValidationAttempted ? "border-[#d95757] bg-[#211716] hover:border-[#f07878]" : "border-[#414141] bg-[#111] hover:border-[#686868]")}>
              <input type="checkbox" checked={rightsConfirmed} onChange={(event) => {
                const checked = event.target.checked;
                setRightsConfirmed(checked);
                if (checked) setRightsValidationAttempted(false);
              }} disabled={isSubmitting || Boolean(publishedStatus)} aria-invalid={rightsValidationAttempted && !rightsConfirmed} className="sr-only" />
              <RightsCheckAnimation checked={rightsConfirmed} />
              <span className={"flex-1 text-xs leading-5 " + (rightsConfirmed ? "font-semibold text-[#d3e8d8]" : "text-[#c9c9c9]")}>
                Confirmo que tengo los derechos o permisos necesarios sobre este contenido, incluidos el video, la música, el audio, las imágenes, los documentos y los fragmentos de terceros.
              </span>
            </label>

            <p className="text-[11px] leading-5 text-[#777]">
              {documentMode
                ? "Esta revisión no garantiza que el documento esté libre de errores o de reclamaciones posteriores."
                : "Los videos tienen un límite de 2 publicaciones al día por cuenta; Free y Premium comparten el mismo cupo. La comprobación humana de derechos ocurre después de publicar."}
            </p>
            </div>
            {documentMode && (
              <aside className="min-w-0">
                <div className="rounded-xl border border-[#424242] bg-[#292929] p-3">
                  <DocumentThumbnailPreview
                    file={materialFile}
                                        className="h-[152px]"
                  />
                  <p className="mt-2 truncate text-xs font-semibold text-[#e9e9e9]" title={materialFile?.name}>
                    {title.trim() || materialFile?.name || "Documento"}
                  </p>
                  <p className="mt-1 truncate text-[10px] text-[#999]" title={materialFile?.name}>
                    {materialFile?.name} · {formattedSize}
                  </p>
                </div>
              </aside>
            )}
          </div>
        )}

        {step === visibilityStep && (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(290px,.78fr)]">
            <div className="min-w-0 space-y-5">
              <style>{`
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
                  .creator-premium-word,
                  .creator-premium-access {
                    animation: none !important;
                  }
                }
              `}</style>
              {!documentMode && access === "free" ? (
                <section className="space-y-4">
                  <div>
                    <h3 className="text-[16px] font-bold text-[#f2f2f2]">Guardar o publicar</h3>
                    <p className="mt-1 text-xs leading-5 text-[#9d9d9d]">Elige quién puede encontrar y ver este contenido en PeakScore.</p>
                  </div>
  
                  <div role="radiogroup" aria-label="Visibilidad del contenido" className="mt-4 space-y-2">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={visibility === "private"}
                      onClick={() => {
                        setVisibility("private");
                        if (publicationTiming === "scheduled") setPublicationTiming("now");
                      }}
                      disabled={isSubmitting}
                      className={"flex w-full items-start gap-3 rounded-xl border px-4 py-3.5 text-left transition-all " + (visibility === "private" ? "border-[#d4d4d4] bg-[#202020] shadow-[0_0_0_1px_rgba(255,255,255,.08)]" : "border-[#353535] bg-[#171717] hover:border-[#666] hover:bg-[#1c1c1c]")}
                    >
                      <span aria-hidden="true" className={"mt-1 flex size-[17px] shrink-0 items-center justify-center rounded-full border " + (visibility === "private" ? "border-white bg-white" : "border-[#777]")}>{visibility === "private" && <span className="size-2 rounded-full bg-[#151515]" />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-[#f0f0f0]">Privado</span>
                        <span className="mt-1 block text-xs leading-5 text-[#9c9c9c]">Solo tú puedes verlo desde Creator Studio. No aparece para los estudiantes.</span>
                      </span>
                    </button>
  
                    <button
                      type="button"
                      role="radio"
                      aria-checked={visibility === "unlisted"}
                      onClick={() => setVisibility("unlisted")}
                      disabled={isSubmitting}
                      className={"flex w-full items-start gap-3 rounded-xl border px-4 py-3.5 text-left transition-all " + (visibility === "unlisted" ? "border-[#d4d4d4] bg-[#202020] shadow-[0_0_0_1px_rgba(255,255,255,.08)]" : "border-[#353535] bg-[#171717] hover:border-[#666] hover:bg-[#1c1c1c]")}
                    >
                      <span aria-hidden="true" className={"mt-1 flex size-[17px] shrink-0 items-center justify-center rounded-full border " + (visibility === "unlisted" ? "border-white bg-white" : "border-[#777]")}>{visibility === "unlisted" && <span className="size-2 rounded-full bg-[#151515]" />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-[#f0f0f0]">Solo con enlace</span>
                        <span className="mt-1 block text-xs leading-5 text-[#9c9c9c]">No aparece en el Explorador. Cualquier estudiante con el enlace y sesión iniciada podrá abrirlo.</span>
                      </span>
                    </button>
  
                    <button
                      type="button"
                      role="radio"
                      aria-checked={visibility === "public"}
                      onClick={() => setVisibility("public")}
                      disabled={isSubmitting}
                      className={"flex w-full items-start gap-3 rounded-xl border px-4 py-3.5 text-left transition-all " + (visibility === "public" ? "border-[#d4d4d4] bg-[#202020] shadow-[0_0_0_1px_rgba(255,255,255,.08)]" : "border-[#353535] bg-[#171717] hover:border-[#666] hover:bg-[#1c1c1c]")}
                    >
                      <span aria-hidden="true" className={"mt-1 flex size-[17px] shrink-0 items-center justify-center rounded-full border " + (visibility === "public" ? "border-white bg-white" : "border-[#777]")}>{visibility === "public" && <span className="size-2 rounded-full bg-[#151515]" />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-[#f0f0f0]">Público</span>
                        <span className="mt-1 block text-xs leading-5 text-[#9c9c9c]">Los estudiantes podrán encontrarlo en el Explorador de PeakScore.</span>
                      </span>
                    </button>
                  </div>
                </section>
              ) : null}

              <section className="space-y-4">
                <div>
                  <h3 className="text-[16px] font-bold text-[#f2f2f2]">{documentMode ? "Acceso" : "Acceso para estudiantes"}</h3>
                  <p className="mt-1 text-xs leading-5 text-[#9d9d9d]">{documentMode ? "Define si tus estudiantes podrán consultar el documento gratis o con acceso Premium." : "Define si podrán entrar gratis o si el contenido será Premium."}</p>
                </div>

                <div role="radiogroup" aria-label="Acceso para estudiantes" className="mt-5 space-y-2.5">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={access === "free"}
                    onClick={() => setAccess("free")}
                    disabled={isSubmitting}
                    className={"relative z-10 flex min-h-[76px] w-full items-start gap-3 rounded-xl border px-4 py-3.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 " + (access === "free" ? "border-[#e7e7e7] bg-[#050505]" : "border-[#353535] bg-[#171717] hover:border-[#777]")}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold tracking-[-.02em] text-[#f4f4f4]">Gratis</span>
                      <span className="mt-1 block text-xs leading-5 text-[#b8b8b8]">Los estudiantes podrán acceder sin pagar.</span>
                    </span>
                    {access === "free" && <Check className="mt-0.5 h-5 w-5 shrink-0 text-white" strokeWidth={2.6} />}
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={access === "premium"}
                    onClick={() => {
                      setAccess("premium");
                      setPublicationTiming("now");
                    }}
                    disabled={isSubmitting}
                    style={{
                      border: "1.5px solid transparent",
                      backgroundColor: "#fbfbfa",
                      backgroundImage: "linear-gradient(#fbfbfa, #fbfbfa) padding-box, linear-gradient(110deg, #d4a93c, #f4eee0, #c29bff, #65cdd0, #80c98b, #e3b74b, #d4a93c) border-box",
                      backgroundSize: "100% 100%, 300% 300%",
                      animation: "peakscore-premium-border-shift 7s ease-in-out infinite"
                    }}
                    className={"creator-premium-access relative z-10 flex min-h-[76px] w-full items-start gap-3 rounded-xl px-4 py-3.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d3ad4e] " + (access === "premium" ? "" : "hover:brightness-[.985]")}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block creator-premium-word text-[15px] font-bold tracking-[.015em]">Premium</span>
                      <span className="mt-1 block text-xs leading-5 text-[#424242]">Se publica en el canal del profesor y no aparece en el Explorador.</span>
                    </span>
                    {access === "premium" && <Check className="mt-0.5 h-5 w-5 shrink-0 text-[#c69b22]" strokeWidth={2.8} />}
                  </button>
                </div>
              </section>

              {access === "free" ? (
                <section className="space-y-4">
                  <div>
                    <h3 className="text-[16px] font-bold text-[#f2f2f2]">Programar</h3>
                    <p className="mt-0.5 text-xs text-[#9d9d9d]">Publica ahora o elige cuándo debe aparecer.</p>
                  </div>
  
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setPublicationTiming("now")}
                      disabled={isSubmitting}
                      aria-pressed={publicationTiming === "now"}
                      className={"flex min-h-11 items-center justify-between rounded-lg border px-3.5 text-left text-xs font-semibold transition-colors " + (publicationTiming === "now" ? "border-[#d0d0d0] bg-[#252525] text-white" : "border-[#3a3a3a] bg-[#171717] text-[#b7b7b7] hover:bg-[#1e1e1e]")}
                    >
                      Publicar ahora
                      {publicationTiming === "now" && <Check className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPublicationTiming("scheduled")}
                      disabled={isSubmitting || (!documentMode && visibility === "private")}
                      aria-pressed={publicationTiming === "scheduled"}
                      className={"flex min-h-11 items-center justify-between rounded-lg border px-3.5 text-left text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 " + (publicationTiming === "scheduled" ? "border-[#d0d0d0] bg-[#252525] text-white" : "border-[#3a3a3a] bg-[#171717] text-[#b7b7b7] hover:bg-[#1e1e1e]")}
                    >
                      Programar publicación
                      {publicationTiming === "scheduled" && <Check className="h-4 w-4" />}
                    </button>
                  </div>
  
                  {!documentMode && visibility === "private" ? (
                    <p className="mt-3 text-[11px] leading-5 text-[#999]">Para programar una publicación, selecciona Público o Solo con enlace. El contenido privado se guarda solo para ti.</p>
                  ) : publicationTiming === "scheduled" ? (
                    <div className="mt-4 rounded-xl border border-[#414141] bg-[#171717] p-4">
                      <p className="text-xs font-semibold text-[#e6e6e6]">{documentMode ? "Programar disponibilidad para estudiantes" : `Programar como ${visibility === "public" ? "público" : "solo con enlace"}`}</p>
                      <div className="mt-4 grid grid-cols-1 items-end gap-2.5 sm:grid-cols-[minmax(190px,1.1fr)_minmax(145px,.8fr)]">
                        <div className="relative min-w-0">
                          <label className="mb-1.5 block text-[11px] font-semibold text-[#bdbdbd]">Fecha</label>
                          <button
                            id="creator-schedule-date"
                            type="button"
                            aria-haspopup="dialog"
                            aria-expanded={isScheduleCalendarOpen}
                            onClick={() => {
                              setIsScheduleCalendarOpen((open) => !open);
                            }}
                            disabled={isSubmitting}
                            className="flex h-[46px] w-full items-center justify-between gap-3 rounded-lg border border-[#484848] bg-[#171717] px-3.5 text-left text-[13px] text-[#f2f2f2] transition-colors hover:border-[#858585] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:opacity-45"
                          >
                            <span className="truncate font-medium capitalize">{formatScheduleDate(scheduledDate)}</span>
                            <ChevronDown className={"h-4 w-4 shrink-0 text-[#c7c7c7] transition-transform " + (isScheduleCalendarOpen ? "rotate-180" : "")} />
                          </button>

                          {isScheduleCalendarOpen && (
                            <div role="dialog" aria-label="Seleccionar fecha de publicación" className="absolute left-0 top-full z-50 mt-2 w-[min(356px,calc(100vw-48px))] rounded-xl border border-[#454545] bg-[#252525] p-3 shadow-[0_18px_48px_rgba(0,0,0,.62)]">
                              <style>{`
                                .ps-creator-calendar-scroll {
                                  scrollbar-width: thin;
                                  scrollbar-color: #777 transparent;
                                }
                                .ps-creator-calendar-scroll::-webkit-scrollbar {
                                  width: 5px;
                                  background: transparent;
                                }
                                .ps-creator-calendar-scroll::-webkit-scrollbar-track {
                                  background: transparent;
                                }
                                .ps-creator-calendar-scroll::-webkit-scrollbar-thumb {
                                  border: 0;
                                  border-radius: 999px;
                                  background: #777;
                                }
                                .ps-creator-calendar-scroll::-webkit-scrollbar-thumb:hover {
                                  background: #a0a0a0;
                                }
                              `}</style>
                              <div className="mb-3 flex items-center gap-2">
                                <div className="min-w-0 flex-1 border-b border-[#a8a8a8] pb-1.5">
                                  <p className="truncate text-[13px] font-medium capitalize text-white">{formatScheduleDate(scheduledDate)}</p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setCalendarMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))}
                                  aria-label="Mes anterior"
                                  disabled={calendarMonth.getFullYear() < Number(minimumScheduleDate.slice(0, 4)) || (calendarMonth.getFullYear() === Number(minimumScheduleDate.slice(0, 4)) && calendarMonth.getMonth() < Number(minimumScheduleDate.slice(5, 7)) - 1)}
                                  className="flex size-8 shrink-0 items-center justify-center rounded-full text-[#d6d6d6] transition-colors hover:bg-[#3a3a3a] hover:text-white disabled:opacity-30"
                                >
                                  <ChevronLeft className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCalendarMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))}
                                  aria-label="Mes siguiente"
                                  disabled={calendarMonth.getTime() >= MAX_SCHEDULE_MONTH.getTime()}
                                  className="flex size-8 shrink-0 items-center justify-center rounded-full text-[#d6d6d6] transition-colors hover:bg-[#3a3a3a] hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                                >
                                  <ChevronRight className="h-4 w-4" />
                                </button>
                              </div>

                              <div className="mb-1 grid grid-cols-7 gap-0.5 text-center">
                                {["L", "M", "M", "J", "V", "S", "D"].map((weekday, index) => (
                                  <span key={weekday + index} className="py-2 text-[10px] font-medium text-[#b5b5b5]">{weekday}</span>
                                ))}
                              </div>
                              <div className="ps-creator-calendar-scroll max-h-[330px] space-y-3 overflow-y-auto pr-1">
                                {visibleCalendarMonths.map((month) => (
                                  <section key={month.key} aria-label={month.label}>
                                    <p className="mb-1 px-1 pt-1 text-[11px] font-semibold uppercase tracking-[.06em] text-[#c4c4c4]">{month.label}</p>
                                    <div className="grid grid-cols-7 gap-0.5 text-center">
                                      {month.days.map((day, index) => day ? (
                                        <button
                                          key={day.value}
                                          type="button"
                                          onClick={() => {
                                            setScheduledDate(day.value);
                                            setIsScheduleCalendarOpen(false);
                                          }}
                                          disabled={isSubmitting || day.value < minimumScheduleDate || day.value > MAX_SCHEDULE_DATE}
                                          aria-pressed={scheduledDate === day.value}
                                          className={"mx-auto flex aspect-square w-full max-w-[38px] items-center justify-center rounded-full text-[12px] font-medium tabular-nums transition-colors disabled:cursor-not-allowed disabled:text-[#686868] " + (scheduledDate === day.value ? "bg-white font-semibold text-[#202020]" : day.value < minimumScheduleDate || day.value > MAX_SCHEDULE_DATE ? "text-[#686868]" : "text-[#eeeeee] hover:bg-[#424242]")}
                                        >
                                          {day.day}
                                        </button>
                                      ) : (
                                        <span key={"calendar-empty-" + month.key + "-" + index} />
                                      ))}
                                    </div>
                                  </section>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="min-w-0">
                          <style>{`
                            #creator-schedule-time {
                              appearance: none;
                              -webkit-appearance: none;
                            }
                            #creator-schedule-time::-webkit-calendar-picker-indicator {
                              display: none;
                              opacity: 0;
                              width: 0;
                              margin: 0;
                              padding: 0;
                            }
                            #creator-schedule-time::-webkit-clear-button,
                            #creator-schedule-time::-webkit-inner-spin-button {
                              display: none;
                              -webkit-appearance: none;
                            }
                          `}</style>
                          <label htmlFor="creator-schedule-time" className="mb-1.5 block text-[11px] font-semibold text-[#bdbdbd]">Hora</label>
                          <input
                            id="creator-schedule-time"
                            type="time"
                            lang="es-CO"
                            value={scheduledTime}
                            onChange={(event) => setScheduledTime(event.target.value)}
                            disabled={isSubmitting}
                            className="h-[46px] w-full appearance-none rounded-lg border border-[#484848] bg-[#171717] px-3.5 text-[13px] font-medium text-white [color-scheme:dark] transition-colors hover:border-[#858585] focus:border-[#bdbdbd] focus:outline-none focus:ring-2 focus:ring-white/15 disabled:opacity-45"
                          />
                        </div>

                      </div>
                      <p className="mt-3 text-[11px] leading-5 text-[#a7a7a7]">El contenido permanecerá privado hasta que llegue la fecha y hora programadas.</p>
                      <p className="mt-1 text-[10px] leading-5 text-[#858585]">La activación se realizará en el siguiente ciclo automático y puede tardar unos minutos.</p>
                      {!scheduleReady && <p role="alert" className="mt-2 text-[11px] font-semibold text-[#e3a39c]">Elige una fecha y una hora que estén al menos 16 minutos en el futuro.</p>}
                    </div>
                  ) : null}
                </section>
              ) : (
                <section className="space-y-3">
                  <h3 className="text-[15px] font-semibold text-[#f5f5f5]">Disponibilidad Premium</h3>

                  <div className="space-y-1.5 pt-1">
                    <p className="text-xs font-semibold text-[#f5f5f5]">Visible en tu canal</p>
                    <p className="text-[11px] leading-5 text-[#a9a095]">Los estudiantes podrán encontrarlo desde tu canal y acceder según la modalidad Premium.</p>
                  </div>
                </section>
              )}

            </div>

            <aside className="min-w-0 space-y-4">
              <div className="overflow-hidden rounded-xl border border-[#3d3d3d] bg-[#171717]">
                <div className={(documentMode ? "h-[160px]" : "aspect-video") + " bg-[#080808]"}>
                  {contentType === "course" && videoPreviewUrl ? (
                    <video src={videoPreviewUrl} poster={thumbnailPreviewUrl ?? undefined} controls playsInline preload="metadata" className="h-full w-full object-contain" aria-label="Vista previa del contenido" />
                  ) : contentType === "material" && materialFile ? (
                    <DocumentThumbnailPreview file={materialFile} className="h-full w-full rounded-none" />
                  ) : thumbnailPreviewUrl ? (
                    <img src={thumbnailPreviewUrl} alt="Miniatura del contenido" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[#777]">
                      {contentType === "course" ? <FileVideo className="h-10 w-10" /> : <FileText className="h-10 w-10" />}
                    </div>
                  )}
                </div>
                <div className="space-y-2.5 p-3">
                  <p className="line-clamp-2 text-sm font-bold text-[#f1f1f1]">{title || "Título del contenido"}</p>
                  <p className="text-[11px] text-[#a1a1a1]">{subject} · {contentType === "course" ? courseName || "Curso en vídeo" : materialType}</p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
                    <span className="text-[10px] font-medium tracking-[.04em] text-[#aaa]">{access === "premium" ? (publishedStatus === "draft" ? "Borrador privado" : "Canal del profesor") : visibility === "private" ? "Privado" : visibility === "unlisted" ? "Solo con enlace" : "Público"}</span>
                    <span className={access === "premium" ? "bg-gradient-to-r from-[#f0ddb8] via-[#d7c5e9] to-[#b6ded8] bg-clip-text text-[10px] font-semibold tracking-[.12em] text-transparent" : "text-[10px] font-semibold tracking-[.12em] text-[#b7cfbc]"}>{access === "premium" ? "PREMIUM" : "GRATIS"}</span>
                  </div>
                </div>
              </div>

            </aside>
          </div>
        )}
      </>
    );
  }

  const modalNextDisabled = isSubmitting || Boolean(publishedStatus);

  useEffect(() => {
    if (!showPdfLimitToast) return;
    const timeoutId = window.setTimeout(() => setShowPdfLimitToast(false), 3200);
    return () => window.clearTimeout(timeoutId);
  }, [showPdfLimitToast]);

  useEffect(() => {
    if (step === 1 && detailsValidationAttempted && detailsStepReady) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear the attempted validation state once the required fields are complete.
      setDetailsValidationAttempted(false);
    }
  }, [step, detailsValidationAttempted, detailsStepReady]);

  function renderModalFooter() {
    return (
      <footer className="shrink-0 border-t border-[#292929] bg-[#080808] px-5 py-3 sm:px-7">
        {isSubmitting && (
          <div className="mb-3">
            <CreatorUploadProgress
              progress={uploadProgress}
              stage={uploadStage}
              fileName={videoFile?.name ?? materialFile?.name}
              tone="violet"
            />
          </div>
        )}
        {submitError && <p role="alert" className="mb-3 rounded-lg border border-[#70403c] bg-[#351f1d] px-3 py-2 text-xs text-[#f0b5ae]">{submitError}</p>}
        {submitMessage && <p className="mb-3 rounded-lg border border-[#456b4d] bg-[#1d2a21] px-3 py-2 text-xs text-[#c7e2ce]">{submitMessage}</p>}
        {publishedContentUrl && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#3d5745] bg-[#111a14] px-3 py-2">
            <span className="min-w-0 truncate text-[11px] text-[#a9cbb2]">{publishedContentUrl}</span>
            <button
              type="button"
              onClick={() => { void navigator.clipboard.writeText(publishedContentUrl); }}
              className="inline-flex h-8 shrink-0 items-center gap-2 rounded-full border border-[#506d58] px-3 text-[10px] font-semibold text-[#d7e8db] transition-colors hover:bg-[#1d3022]"
            >
              <Link2 className="h-3.5 w-3.5" /> Copiar enlace
            </button>
          </div>
        )}
        {step > 0 && (
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => setStep((value) => Math.max(1, value - 1))} disabled={isSubmitting || step === 1} className="inline-flex h-11 min-w-[132px] items-center justify-center rounded-full border border-[#555] bg-[#303030] px-7 text-[13px] font-bold text-[#ededed] shadow-[0_3px_12px_rgba(0,0,0,.18)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#777] hover:bg-[#3b3b3b] hover:text-white hover:shadow-[0_7px_20px_rgba(0,0,0,.28)] active:translate-y-0 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-35">Anterior</button>
            {publishedStatus ? (
              <button type="button" onClick={() => onClose?.()} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#f2f2f2] px-6 text-xs font-bold text-[#202020] hover:bg-white">Cerrar</button>
            ) : step < steps.length - 1 ? (
              <button type="button" onClick={nextStep} disabled={modalNextDisabled} className="inline-flex h-11 min-w-[132px] items-center justify-center rounded-full bg-[#f3f4f3] px-7 text-[13px] font-bold text-[#202020] shadow-[0_3px_12px_rgba(0,0,0,.18)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_7px_20px_rgba(0,0,0,.28)] active:translate-y-0 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50">Siguiente</button>
            ) : access === "premium" ? (
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => void submitContent("premium_draft")}
                  disabled={modalNextDisabled || !canContinue || (contentType === "course" && previewStatus !== "ready")}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-[#575757] bg-[#242424] px-5 text-xs font-semibold text-[#e7e7e7] transition-colors hover:border-[#888] hover:bg-[#303030] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {isSubmitting && <LoaderCircle className="h-4 w-4 animate-spin" />}
                  {documentMode ? "Guardar borrador" : "Guardar borrador privado"}
                </button>
                <button
                  type="button"
                  onClick={() => void submitContent()}
                  disabled={modalNextDisabled || !canContinue || (contentType === "course" && previewStatus !== "ready")}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[#f2f2f2] px-6 text-xs font-bold text-[#202020] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {isSubmitting && <LoaderCircle className="h-4 w-4 animate-spin" />}
                  {contentType === "course" ? "Publicar video Premium" : "Publicar material Premium"}
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => void submitContent()} disabled={modalNextDisabled || !canContinue || (contentType === "course" && previewStatus !== "ready")} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#f2f2f2] px-6 text-xs font-bold text-[#202020] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40">
                {isSubmitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : !documentMode ? <Check className="h-4 w-4" /> : null}
                {isSubmitting ? "Procesando..." : documentMode ? publicationTiming === "scheduled" ? "Programar documento" : "Publicar documento" : visibility === "private" ? "Guardar privado" : publicationTiming === "scheduled" ? "Programar" : "Publicar"}
              </button>
            )}
          </div>
        )}
      </footer>
    );
  }

  return (
    <>
      {showPdfLimitToast && (
        <div className="pointer-events-none fixed inset-x-0 top-6 z-[10030] flex justify-center px-4">
          <div role="alert" aria-live="assertive" className="flex w-full max-w-[390px] items-center gap-3 rounded-2xl border border-[#474747] bg-[#171717] px-4 py-3 shadow-[0_14px_44px_rgba(0,0,0,.55)]">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#2c2c2c] text-[#dedede]">
              <AlertCircle className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold text-white">El PDF supera el límite de 30 MB</span>
              <span className="mt-0.5 block text-[11px] text-[#a6a6a6]">Selecciona un documento PDF de 30 MB o menos.</span>
            </span>
          </div>
        </div>
      )}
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
              "flex " + (documentMode && step === 1 ? "h-[min(560px,calc(100dvh-24px))] sm:h-[min(560px,calc(100dvh-48px))] " : documentMode && step === checksStep ? "h-[min(660px,calc(100dvh-24px))] sm:h-[min(660px,calc(100dvh-48px))] " : documentMode && step === visibilityStep ? "h-[min(620px,calc(100dvh-24px))] sm:h-[min(620px,calc(100dvh-48px))] " : "h-[min(790px,calc(100dvh-24px))] sm:h-[min(790px,calc(100dvh-48px))] ") + "w-[min(1040px,calc(100vw-16px))] flex-col overflow-hidden rounded-[22px] border bg-[#080808] text-[#ededed] shadow-[0_30px_100px_rgba(0,0,0,.62)] transition-colors duration-150 sm:w-[min(1040px,calc(100vw-40px))] " +
              ((step === 1 && detailsValidationAttempted && !detailsStepReady) || (step === checksStep && rightsValidationAttempted && !rightsConfirmed) ? "border-[#d95757]" : "border-[#414141]")
            }
          >
            <header className="flex h-[64px] shrink-0 items-center justify-between border-b border-[#292929] bg-[#080808] px-5 sm:px-7">
              <div className="min-w-0">
                <h1 id="creator-upload-title" className="truncate text-[17px] font-bold tracking-[-.02em] text-[#f5f5f5]">{step === 0 ? (contentType === "course" ? "Subir vídeos" : documentMode ? "Subir documentos" : "Subir material") : (title.trim() || (documentMode ? "Nuevo documento" : "Nuevo contenido"))}</h1>
              </div>
              <button type="button" onClick={() => !isSubmitting && !isGeneratingFrames && onClose?.()} disabled={isSubmitting || isGeneratingFrames} aria-label="Cerrar ventana" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#c7c7c7] transition-colors hover:bg-[#333] hover:text-white disabled:opacity-40"><X className="h-5 w-5" /></button>
            </header>

            {step > 0 && (
              <nav className="flex shrink-0 justify-center border-b border-[#292929] bg-[#080808] px-5 py-3 sm:px-10" aria-label="Etapas de publicación">
                <div className="grid w-full max-w-[900px] gap-4" style={{ gridTemplateColumns: `repeat(${modalStepLabels.length}, minmax(0, 1fr))` }}>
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
                </div>
              </nav>
            )}

            <div className={step === 0 ? "creator-upload-scroll min-h-0 flex-1 overflow-y-auto bg-[#080808]" : "creator-upload-scroll min-h-0 flex-1 overflow-y-auto bg-[#080808] px-5 py-5 sm:px-8 sm:py-6"}>
              {step === 0 ? renderStageContent() : (
                <div className="mx-auto max-w-[940px]">
                  {step !== checksStep && (
                    <h2 className="mb-5 text-[23px] font-bold tracking-[-.04em] text-white">{steps[step]}</h2>
                  )}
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
              {isSubmitting && <div className="mt-6"><CreatorUploadProgress progress={uploadProgress} stage={uploadStage} fileName={videoFile?.name ?? materialFile?.name} tone="violet" /></div>}
              {submitError && <p role="alert" className="mt-4 text-xs text-[#ff9d91]">{submitError}</p>}
              {submitMessage && <p className="mt-4 text-xs text-[#c7e2ce]">{submitMessage}</p>}
              <div className="mt-8 flex items-center justify-between border-t border-[#343a35] pt-5">
                <button type="button" onClick={() => setStep((value) => Math.max(0, value - 1))} disabled={step === 0 || isSubmitting} className={quietButton}>Anterior</button>
                {step < steps.length - 1 ? <button type="button" onClick={nextStep} disabled={!canContinue || isSubmitting} className={primaryButton}>Siguiente</button> : access === "premium" ? (
                  <div className="flex flex-wrap justify-end gap-2">
                    <button type="button" onClick={() => void submitContent("premium_draft")} disabled={modalNextDisabled || !canContinue || (contentType === "course" && previewStatus !== "ready") || isSubmitting} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#555] bg-[#222] px-4 text-sm font-semibold text-[#e7e7e7] transition-colors hover:bg-[#303030] disabled:cursor-not-allowed disabled:opacity-40">Guardar borrador privado</button>
                    <button type="button" onClick={() => void submitContent()} disabled={modalNextDisabled || !canContinue || (contentType === "course" && previewStatus !== "ready") || isSubmitting} className={primaryButton}>{isSubmitting ? "Procesando..." : contentType === "course" ? "Publicar video Premium" : "Publicar material Premium"}</button>
                  </div>
                ) : <button type="button" onClick={() => void submitContent()} disabled={modalNextDisabled || !canContinue || (contentType === "course" && previewStatus !== "ready")} className={primaryButton}>{isSubmitting ? "Procesando..." : visibility === "private" ? "Guardar privado" : publicationTiming === "scheduled" ? "Programar" : "Publicar contenido"}</button>}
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
                    <div className="scale-[0.42]">
                      <ModularCubeLoader />
                    </div>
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
