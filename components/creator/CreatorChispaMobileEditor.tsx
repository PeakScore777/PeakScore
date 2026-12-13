"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Check,
  ChevronDown,
  ChevronUp,
  Crop,
  Image as ImageIcon,
  LoaderCircle,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Type,
} from "lucide-react";
import {
  CHISPA_ASPECT_RATIOS,
  CHISPA_FILTERS,
  renderEditedChispaVideo,
  type ChispaAspectRatio,
  type ChispaFilter,
  type ChispaTextAlign,
  type ChispaTextPosition,
  type ChispaTextStyle,
} from "@/lib/creator/render-chispa-edit";

type Props = {
  file: File;
  previewUrl: string;
  onBack: () => void;
  onApply: (file: File, thumbnail: File | null) => Promise<void> | void;
};

type Panel = "crop" | "text" | "effects" | "thumbnail";

const EFFECTS: { id: ChispaFilter; label: string; group: "Tendencias" | "Retrato" | "Paisaje" }[] = [
  { id: "original", label: "Natural", group: "Tendencias" },
  { id: "clean", label: "Nítido", group: "Tendencias" },
  { id: "golden", label: "Dorado", group: "Tendencias" },
  { id: "vivid", label: "Vibrante", group: "Tendencias" },
  { id: "cinema", label: "Cine", group: "Tendencias" },
  { id: "portrait", label: "Retrato", group: "Retrato" },
  { id: "soft", label: "Suave", group: "Retrato" },
  { id: "noir", label: "Noir", group: "Retrato" },
  { id: "cool", label: "Frío", group: "Paisaje" },
  { id: "nature", label: "Verde", group: "Paisaje" },
  { id: "sunset", label: "Atardecer", group: "Paisaje" },
];

const TEXT_STYLES: { id: ChispaTextStyle; label: string; sample: string }[] = [
  { id: "classic", label: "Clásica", sample: "Aa" },
  { id: "elegant", label: "Elegante", sample: "Aa" },
  { id: "neon", label: "Neón", sample: "Aa" },
  { id: "retro", label: "Retro", sample: "Aa" },
  { id: "impact", label: "Fuerte", sample: "Aa" },
];

const TEXT_COLORS = [
  { label: "Blanco", value: "#ffffff" },
  { label: "Negro", value: "#111111" },
  { label: "Amarillo", value: "#ffe45c" },
  { label: "Turquesa", value: "#35e6cc" },
  { label: "Coral", value: "#ff796c" },
  { label: "Rosa", value: "#ff91c8" },
  { label: "Azul", value: "#77baff" },
  { label: "Verde", value: "#9be36b" },
];

const TEXT_FONTS: Record<ChispaTextStyle, string> = {
  classic: "system-ui, sans-serif",
  elegant: "Georgia, serif",
  neon: "Arial, sans-serif",
  retro: "'Trebuchet MS', sans-serif",
  impact: "Impact, 'Arial Narrow', sans-serif",
};

const ASPECTS: { id: ChispaAspectRatio; label: string; description: string }[] = [
  { id: "original", label: "Original", description: "Original" },
  { id: "9:16", label: "9:16", description: "Vertical" },
  { id: "16:9", label: "16:9", description: "Horizontal" },
  { id: "1:1", label: "1:1", description: "Cuadrado" },
  { id: "3:4", label: "3:4", description: "Retrato" },
  { id: "4:3", label: "4:3", description: "Clásico" },
];

const TEXT_POSITIONS: { id: ChispaTextPosition; label: string }[] = [
  { id: "top", label: "Arriba" },
  { id: "center", label: "Centro" },
  { id: "bottom", label: "Abajo" },
];

function formatTime(seconds: number) {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const minutes = Math.floor(safe / 60);
  const remaining = Math.floor(safe % 60);
  return minutes + ":" + String(remaining).padStart(2, "0");
}

function captureVideoFrame(
  video: HTMLVideoElement,
  filter: ChispaFilter,
  text: string,
  position: ChispaTextPosition,
  aspectRatio: ChispaAspectRatio,
  zoom: number,
  panX: number,
  panY: number,
  textStyle: ChispaTextStyle,
  textColor: string,
  textAlign: ChispaTextAlign,
  textBackground: boolean,
) {
  if (!video.videoWidth || !video.videoHeight || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
    throw new Error("El video todavía no está listo para crear la miniatura.");
  }
  const ratio = CHISPA_ASPECT_RATIOS[aspectRatio] ?? (video.videoWidth / video.videoHeight);
  const canvas = document.createElement("canvas");
  const longEdge = 854;
  canvas.width = ratio >= 1 ? longEdge : Math.max(360, Math.round(longEdge * ratio));
  canvas.height = ratio >= 1 ? Math.max(360, Math.round(longEdge / ratio)) : longEdge;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("No se pudo crear la miniatura en este dispositivo.");

  const scale = Math.max(canvas.width / video.videoWidth, canvas.height / video.videoHeight) * Math.max(1, zoom);
  const drawWidth = video.videoWidth * scale;
  const drawHeight = video.videoHeight * scale;
  const offsetX = (canvas.width - drawWidth) / 2 + Math.max(0, drawWidth - canvas.width) * panX / 2;
  const offsetY = (canvas.height - drawHeight) / 2 + Math.max(0, drawHeight - canvas.height) * panY / 2;
  context.fillStyle = "#000";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.filter = CHISPA_FILTERS[filter];
  context.drawImage(video, offsetX, offsetY, drawWidth, drawHeight);
  context.filter = "none";

  const trimmedText = text.trim().slice(0, 90);
  if (trimmedText) {
    const fontFamilies: Record<ChispaTextStyle, string> = {
      classic: "system-ui, sans-serif",
      elegant: "Georgia, serif",
      neon: "Arial, sans-serif",
      retro: "'Trebuchet MS', sans-serif",
      impact: "Impact, 'Arial Narrow', sans-serif",
    };
    context.save();
    context.font = (textStyle === "elegant" ? "700 " : "900 ") + "31px " + fontFamilies[textStyle];
    context.textAlign = textAlign;
    context.textBaseline = "middle";
    context.lineWidth = textStyle === "neon" ? 3 : 5;
    context.strokeStyle = textStyle === "neon" ? "rgba(35,245,220,.95)" : "rgba(0,0,0,.65)";
    context.fillStyle = textColor;
    context.shadowColor = textStyle === "neon" ? "rgba(35,245,220,.7)" : "rgba(0,0,0,.45)";
    context.shadowBlur = textStyle === "neon" ? 12 : 8;
    const maxWidth = canvas.width - 64;
    const words = trimmedText.split(/\\s+/);
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const next = line ? line + " " + word : word;
      if (line && context.measureText(next).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
    const visible = lines.slice(0, 3);
    const lineHeight = 37;
    const blockHeight = visible.length * lineHeight;
    const centerY = position === "top" ? canvas.height * .18 + blockHeight / 2 : position === "center" ? canvas.height / 2 : canvas.height * .78 - blockHeight / 2;
    const x = textAlign === "left" ? 32 : textAlign === "right" ? canvas.width - 32 : canvas.width / 2;
    visible.forEach((entry, index) => {
      const y = centerY - blockHeight / 2 + index * lineHeight + lineHeight / 2;
      if (textBackground) {
        const measured = Math.min(maxWidth, context.measureText(entry).width + 24);
        const left = textAlign === "left" ? x - 10 : textAlign === "right" ? x - measured - 10 : x - measured / 2 - 10;
        context.save();
        context.shadowBlur = 0;
        context.fillStyle = "rgba(0,0,0,.62)";
        context.beginPath();
        if ("roundRect" in context) context.roundRect(left, y - lineHeight * .42, measured + 20, lineHeight * .84, 10);
        else context.rect(left, y - lineHeight * .42, measured + 20, lineHeight * .84);
        context.fill();
        context.restore();
      }
      context.strokeText(entry, x, y, maxWidth);
      context.fillText(entry, x, y, maxWidth);
    });
    context.restore();
  }

  return new Promise<File>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("No se pudo guardar la miniatura."));
        return;
      }
      resolve(new File([blob], "chispas-miniatura.jpg", { type: "image/jpeg" }));
    }, "image/jpeg", 0.92);
  });
}

export default function CreatorChispaMobileEditor({ file, previewUrl, onBack, onApply }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [toolsExpanded, setToolsExpanded] = useState(false);
  const [duration, setDuration] = useState(0);
  const [sourceAspectRatio, setSourceAspectRatio] = useState(9 / 16);
  const [aspectRatio, setAspectRatio] = useState<ChispaAspectRatio>("9:16");
  const [cropZoom, setCropZoom] = useState(1);
  const [cropPanX, setCropPanX] = useState(0);
  const [cropPanY, setCropPanY] = useState(0);
  const cropDragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [playhead, setPlayhead] = useState(0);
  const [filter, setFilter] = useState<ChispaFilter>("original");
  const [overlayText, setOverlayText] = useState("");
  const [textPosition, setTextPosition] = useState<ChispaTextPosition>("bottom");
  const [textStyle, setTextStyle] = useState<ChispaTextStyle>("classic");
  const [textColor, setTextColor] = useState("#ffffff");
  const [textAlign, setTextAlign] = useState<ChispaTextAlign>("center");
  const [textBackground, setTextBackground] = useState(false);
  const [effectGroup, setEffectGroup] = useState<"Tendencias" | "Retrato" | "Paisaje">("Tendencias");
  const [paused, setPaused] = useState(false);
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  const hasEdits = trimStart > 0.15
    || (duration > 0 && trimEnd < duration - 0.2)
    || filter !== "original"
    || aspectRatio !== "9:16"
    || cropZoom > 1.001
    || Math.abs(cropPanX) > 0.01
    || Math.abs(cropPanY) > 0.01
    || Boolean(overlayText.trim())
    || textStyle !== "classic"
    || textColor !== "#ffffff"
    || textAlign !== "center"
    || textBackground;

  const currentFilter = useMemo(() => CHISPA_FILTERS[filter], [filter]);
  const selectedAspect = CHISPA_ASPECT_RATIOS[aspectRatio] ?? sourceAspectRatio;

  useEffect(() => {
    return () => {
      if (thumbnailUrl) URL.revokeObjectURL(thumbnailUrl);
    };
  }, [thumbnailUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !duration) return;
    if (video.currentTime < trimStart || video.currentTime >= trimEnd) {
      video.currentTime = trimStart;
      setPlayhead(trimStart);
    }
  }, [trimStart, trimEnd, duration]);

  const syncPlayhead = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.currentTime >= trimEnd && trimEnd > trimStart) {
      video.currentTime = trimStart;
      if (!paused) void video.play().catch(() => setPaused(true));
    }
    setPlayhead(video.currentTime);
  }, [paused, trimEnd, trimStart]);

  function seekPreview(value: number) {
    const video = videoRef.current;
    const safe = Math.min(Math.max(value, trimStart), trimEnd || duration);
    setPlayhead(safe);
    if (video && video.readyState >= HTMLMediaElement.HAVE_METADATA) {
      video.pause();
      setPaused(true);
      video.currentTime = safe;
    }
  }

  async function handleThumbnail() {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (video.seeking) {
        await new Promise<void>((resolve) => {
          const timeout = window.setTimeout(resolve, 1200);
          video.addEventListener("seeked", () => {
            window.clearTimeout(timeout);
            resolve();
          }, { once: true });
        });
      }
      const imageFile = await captureVideoFrame(video, filter, overlayText, textPosition, aspectRatio, cropZoom, cropPanX, cropPanY, textStyle, textColor, textAlign, textBackground);
      const nextUrl = URL.createObjectURL(imageFile);
      if (thumbnailUrl) URL.revokeObjectURL(thumbnailUrl);
      setThumbnail(imageFile);
      setThumbnailUrl(nextUrl);
      setError("");
    } catch (captureError) {
      setError(captureError instanceof Error ? captureError.message : "No se pudo crear la miniatura.");
    }
  }

  async function applyEdits() {
    if (busy) return;
    if (trimEnd - trimStart < 1) {
      setError("El fragmento debe durar al menos un segundo.");
      return;
    }
    setBusy(true);
    setError("");
    setProgress(0);
    try {
      const output = hasEdits
        ? await renderEditedChispaVideo({
            source: file,
            startSeconds: trimStart,
            endSeconds: trimEnd,
            filter,
            aspectRatio,
            zoom: cropZoom,
            panX: cropPanX,
            panY: cropPanY,
            overlayText,
            textPosition,
            textOptions: { style: textStyle, color: textColor, align: textAlign, background: textBackground },
            onProgress: setProgress,
          })
        : file;
      await onApply(output, thumbnail);
    } catch (renderError) {
      setError(renderError instanceof Error ? renderError.message : "No se pudo aplicar la edición.");
    } finally {
      setBusy(false);
    }
  }

  const panelButtons = [
    { id: "crop" as const, label: "Recortar", Icon: Crop },
    { id: "text" as const, label: "Texto", Icon: Type },
    { id: "effects" as const, label: "Efectos", Icon: Sparkles },
    { id: "thumbnail" as const, label: "Miniatura", Icon: ImageIcon },
  ];

  return (
    <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-black text-white">
      <div
        className="relative min-h-0 flex-1 overflow-hidden bg-black"
        style={{ touchAction: panel === "crop" ? "none" : "pan-y" }}
        onPointerDown={(event) => {
          if (panel !== "crop") return;
          if (event.target instanceof HTMLElement && event.target.closest("button,input")) return;
          cropDragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const drag = cropDragRef.current;
          if (panel !== "crop" || !drag || drag.pointerId !== event.pointerId) return;
          const rect = event.currentTarget.getBoundingClientRect();
          const dx = event.clientX - drag.x;
          const dy = event.clientY - drag.y;
          drag.x = event.clientX;
          drag.y = event.clientY;
          setCropPanX((value) => Math.max(-1, Math.min(1, value + dx / Math.max(1, rect.width) * 2)));
          setCropPanY((value) => Math.max(-1, Math.min(1, value + dy / Math.max(1, rect.height) * 2)));
        }}
        onPointerUp={() => { cropDragRef.current = null; }}
        onPointerCancel={() => { cropDragRef.current = null; }}
      >
        <video
          ref={videoRef}
          src={previewUrl}
          muted
          autoPlay
          loop
          playsInline
          preload="metadata"
          onLoadedMetadata={(event) => {
            const length = Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0;
            setDuration(length);
            setTrimEnd(length);
            setPlayhead(0);
          }}
          onTimeUpdate={syncPlayhead}
          onClick={() => {
            const video = videoRef.current;
            if (!video) return;
            if (video.paused) {
              void video.play().then(() => setPaused(false)).catch(() => setPaused(true));
            } else {
              video.pause();
              setPaused(true);
            }
          }}
          className="absolute left-1/2 top-1/2 max-w-[92%] bg-black object-cover"
          style={{
            width: selectedAspect < 1 ? `min(92%, calc(78dvh * ${selectedAspect}))` : "92%",
            aspectRatio: String(selectedAspect),
            maxHeight: "78dvh",
            filter: currentFilter,
            transform: `translate(-50%, -50%) scale(${cropZoom})`,
            objectPosition: `calc(50% + ${cropPanX * 25}%) calc(50% + ${cropPanY * 25}%)`,
          }}
        />

        {overlayText.trim() && (
          <div
            aria-hidden="true"
            className={
              "pointer-events-none absolute z-10 max-w-[78%] whitespace-pre-wrap break-words text-[clamp(18px,5vw,30px)] leading-tight drop-shadow-[0_2px_6px_rgba(0,0,0,.95)] " +
              (textPosition === "top" ? "top-[17%]" : textPosition === "center" ? "top-1/2 -translate-y-1/2" : "bottom-[18%]") +
              (textAlign === "left" ? " left-5 text-left" : textAlign === "right" ? " right-16 text-right" : " left-1/2 w-[78%] -translate-x-1/2 text-center")
            }
            style={{
              color: textColor,
              fontFamily: TEXT_FONTS[textStyle],
              fontWeight: textStyle === "elegant" ? 700 : 900,
              fontStyle: textStyle === "elegant" ? "italic" : "normal",
              background: textBackground ? "rgba(0,0,0,.62)" : "transparent",
              padding: textBackground ? "8px 12px" : 0,
              borderRadius: textBackground ? "12px" : 0,
              textShadow: textStyle === "neon" ? "0 0 7px #35e6cc, 0 0 17px #35e6cc" : "0 2px 6px rgba(0,0,0,.95)",
              WebkitTextStroke: textStyle === "retro" ? "0.5px rgba(0,0,0,.55)" : undefined,
            }}
          >
            {overlayText}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            const video = videoRef.current;
            if (!video) return;
            if (video.paused) {
              void video.play().then(() => setPaused(false)).catch(() => setPaused(true));
            } else {
              video.pause();
              setPaused(true);
            }
          }}
          aria-label={paused ? "Reproducir vista previa" : "Pausar vista previa"}
          className="absolute left-3 top-3 z-20 grid size-9 place-items-center rounded-full bg-black/45 text-white/90 backdrop-blur-md transition active:scale-90"
        >
          {paused ? <Play className="ml-0.5 size-4 fill-white" /> : <Pause className="size-4" />}
        </button>

        {panel === "crop" && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
            <div
              className="relative border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,.56)]"
              style={{
                width: selectedAspect < 1 ? `min(92%, calc(78dvh * ${selectedAspect}))` : "92%",
                aspectRatio: String(selectedAspect),
                maxHeight: "78dvh",
              }}
            >
              <span className="absolute inset-y-0 left-1/3 border-l border-white/45" />
              <span className="absolute inset-y-0 left-2/3 border-l border-white/45" />
              <span className="absolute inset-x-0 top-1/3 border-t border-white/45" />
              <span className="absolute inset-x-0 top-2/3 border-t border-white/45" />
              <span className="absolute -left-1 -top-1 size-4 border-l-[3px] border-t-[3px] border-white" />
              <span className="absolute -right-1 -top-1 size-4 border-r-[3px] border-t-[3px] border-white" />
              <span className="absolute -bottom-1 -left-1 size-4 border-b-[3px] border-l-[3px] border-white" />
              <span className="absolute -bottom-1 -right-1 size-4 border-b-[3px] border-r-[3px] border-white" />
            </div>
          </div>
        )}

        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-24 bg-gradient-to-t from-black/55 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 z-20 h-[2px] bg-white/25">
          <div className="h-full bg-white" style={{ width: (duration ? Math.min(100, playhead / duration * 100) : 0) + "%" }} />
        </div>

        <div className="absolute right-2 top-1/2 z-30 flex -translate-y-1/2 flex-col items-end gap-2.5">
          {panelButtons.map(({ id, label, Icon }) => (
            <div key={id} className="flex items-center justify-end gap-2">
              <span
                className={
                  "rounded-md bg-black/65 px-2.5 py-1.5 text-[12px] font-semibold text-white shadow-lg backdrop-blur-md transition-all duration-200 " +
                  (toolsExpanded ? "translate-x-0 opacity-100" : "pointer-events-none translate-x-2 opacity-0")
                }
                aria-hidden={!toolsExpanded}
              >
                {label}
              </span>
              <button
                type="button"
                onClick={() => {
                  setPanel((current) => current === id ? null : id);
                  setToolsExpanded(false);
                }}
                aria-label={label}
                aria-pressed={panel === id}
                className={
                  "grid size-9 shrink-0 place-items-center rounded-full shadow-lg backdrop-blur-md transition-all duration-200 active:scale-90 " +
                  (panel === id ? "bg-white text-black" : "bg-black/55 text-white")
                }
              >
                <Icon className="size-[19px]" strokeWidth={2.1} />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setToolsExpanded((value) => !value)}
            aria-label={toolsExpanded ? "Ocultar nombres de herramientas" : "Mostrar nombres de herramientas"}
            aria-expanded={toolsExpanded}
            className="mt-1 grid size-9 place-items-center rounded-full bg-black/60 text-white shadow-lg backdrop-blur-md transition active:scale-90"
          >
            {toolsExpanded ? <ChevronUp className="size-5" /> : <ChevronDown className="size-5" />}
          </button>
        </div>

        {panel === null && (
          <div className="pointer-events-none absolute bottom-5 left-0 right-16 z-20 text-center">
            <span className="rounded-full bg-black/40 px-3 py-1.5 text-[10px] font-medium text-white/75 backdrop-blur-sm">
              Desliza o toca una herramienta para editar
            </span>
          </div>
        )}
      </div>

      {panel !== null && (
        <div className="absolute bottom-[68px] left-0 right-0 z-40 max-h-[36dvh] overflow-y-auto border-t border-white/10 bg-[#111111]/95 px-4 py-3 shadow-[0_-18px_50px_rgba(0,0,0,.4)] backdrop-blur-xl [scrollbar-width:none]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-extrabold">
              {panel === "crop" ? "Recorte" : panel === "text" ? "Estilo de texto" : panel === "effects" ? "Efectos" : "Miniatura"}
            </h3>
            <button type="button" onClick={() => setPanel(null)} aria-label="Cerrar herramientas" className="grid size-8 place-items-center rounded-full bg-white/10 text-white/80 transition active:scale-90">
              <Check className="size-4" />
            </button>
          </div>

          {panel === "crop" && (
            <div className="space-y-4">
              <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
                {ASPECTS.map((item) => {
                  const ratio = item.id === "original" ? sourceAspectRatio : (CHISPA_ASPECT_RATIOS[item.id] ?? sourceAspectRatio);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setAspectRatio(item.id)}
                      aria-pressed={aspectRatio === item.id}
                      className="flex min-w-[66px] snap-start flex-col items-center gap-2 py-1"
                    >
                      <span className={"grid h-11 w-11 place-items-center rounded-xl border transition " + (aspectRatio === item.id ? "border-white bg-white/10" : "border-white/15 bg-black/20")}>
                        <span
                          className={"block border-2 " + (aspectRatio === item.id ? "border-white" : "border-white/65")}
                          style={{
                            aspectRatio: String(ratio),
                            width: ratio < 1 ? "14px" : "25px",
                            maxHeight: "27px",
                            maxWidth: "29px",
                          }}
                        />
                      </span>
                      <span className={"text-[11px] font-bold " + (aspectRatio === item.id ? "text-white" : "text-white/55")}>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <label className="block text-[11px] font-semibold text-white/75">
                Zoom · {cropZoom.toFixed(1)}×
                <input type="range" min={1} max={2.5} step={0.05} value={cropZoom} onChange={(event) => setCropZoom(Number(event.target.value))} className="mt-2 w-full accent-white" />
              </label>
              <label className="block text-[10px] font-semibold text-white/65">
                Línea de tiempo · {formatTime(playhead)} / {formatTime(duration)}
                <input type="range" min={trimStart} max={Math.max(trimStart, trimEnd - 0.05)} step={0.05} value={Math.min(playhead, trimEnd)} onChange={(event) => seekPreview(Number(event.target.value))} className="mt-2 w-full accent-white" />
              </label>
              <p className="text-[10px] text-white/45">Arrastra el video dentro del marco para ajustar el encuadre.</p>

              <div className="grid grid-cols-[1fr_1fr_auto] items-center gap-3">
                <label className="block min-w-0 text-[10px] font-semibold text-white/70">
                  Inicio · {formatTime(trimStart)}
                  <input type="range" min={0} max={Math.max(1, duration - 1)} step={0.1} value={Math.min(trimStart, Math.max(0, duration - 1))} onChange={(event) => setTrimStart(Math.min(Number(event.target.value), trimEnd - 1))} className="mt-2 w-full accent-white" />
                </label>
                <label className="block min-w-0 text-[10px] font-semibold text-white/70">
                  Final · {formatTime(trimEnd)}
                  <input type="range" min={Math.min(duration, trimStart + 1)} max={Math.max(1, duration)} step={0.1} value={trimEnd} onChange={(event) => setTrimEnd(Math.max(Number(event.target.value), trimStart + 1))} className="mt-2 w-full accent-white" />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setAspectRatio("9:16");
                    setCropZoom(1);
                    setCropPanX(0);
                    setCropPanY(0);
                    setTrimStart(0);
                    setTrimEnd(duration);
                  }}
                  className="flex h-10 items-center gap-1 rounded-full border border-white/15 px-3 text-[10px] font-bold text-white/80 transition hover:bg-white/10"
                >
                  <RotateCcw className="size-3.5" /> Restaurar
                </button>
              </div>
              <button type="button" onClick={() => setPanel(null)} className="inline-flex min-h-10 w-full items-center justify-center rounded-full bg-white text-xs font-extrabold text-black transition active:scale-[.98]">
                Aplicar recorte
              </button>
            </div>
          )}

          {panel === "text" && (
            <div className="space-y-4">
              <input
                value={overlayText}
                onChange={(event) => setOverlayText(event.target.value.slice(0, 90))}
                maxLength={90}
                placeholder="Escribe tu texto..."
                className="h-11 w-full rounded-xl border border-white/12 bg-[#1a1a1a] px-3 text-sm text-white outline-none placeholder:text-white/35 focus:border-white/45"
              />

              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-[.12em] text-white/45">Tipografía</p>
                <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
                  {TEXT_STYLES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTextStyle(item.id)}
                      aria-pressed={textStyle === item.id}
                      className={"flex min-w-[76px] flex-col items-center gap-1.5 rounded-xl border px-3 py-2 transition " + (textStyle === item.id ? "border-white bg-white text-black" : "border-white/10 bg-[#1b1b1b] text-white/75")}
                    >
                      <span className="text-[23px] font-black leading-none" style={{ fontFamily: TEXT_FONTS[item.id], fontStyle: item.id === "elegant" ? "italic" : "normal" }}>{item.sample}</span>
                      <span className="text-[10px] font-semibold">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-[.12em] text-white/45">Color</p>
                <div className="flex items-center justify-between gap-2">
                  {TEXT_COLORS.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setTextColor(item.value)}
                      aria-label={item.label}
                      aria-pressed={textColor === item.value}
                      className={"grid size-8 shrink-0 place-items-center rounded-full border-2 transition " + (textColor === item.value ? "border-white scale-110" : "border-white/20")}
                    >
                      <span className="size-5 rounded-full border border-black/15" style={{ backgroundColor: item.value }} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 rounded-full bg-black/35 p-1">
                  {[
                    { id: "left" as const, Icon: AlignLeft, label: "Alinear a la izquierda" },
                    { id: "center" as const, Icon: AlignCenter, label: "Centrar texto" },
                    { id: "right" as const, Icon: AlignRight, label: "Alinear a la derecha" },
                  ].map(({ id, Icon, label }) => (
                    <button key={id} type="button" onClick={() => setTextAlign(id)} aria-label={label} aria-pressed={textAlign === id} className={"grid size-9 place-items-center rounded-full transition " + (textAlign === id ? "bg-white text-black" : "text-white/65")}>
                      <Icon className="size-4" />
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1 rounded-full bg-black/35 p-1">
                  {TEXT_POSITIONS.map((item) => (
                    <button key={item.id} type="button" onClick={() => setTextPosition(item.id)} aria-pressed={textPosition === item.id} className={"rounded-full px-3 py-2 text-[10px] font-bold transition " + (textPosition === item.id ? "bg-white text-black" : "text-white/65")}>
                      {item.label}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => setTextBackground((value) => !value)} aria-pressed={textBackground} className={"rounded-full border px-3 py-2 text-[10px] font-bold transition " + (textBackground ? "border-white bg-white text-black" : "border-white/20 text-white/75")}>
                  Fondo de texto
                </button>
              </div>
            </div>
          )}

          {panel === "effects" && (
            <div className="space-y-4">
              <div className="-mx-1 flex gap-5 overflow-x-auto border-b border-white/10 px-1 [scrollbar-width:none]">
                {(["Tendencias", "Retrato", "Paisaje"] as const).map((group) => (
                  <button key={group} type="button" onClick={() => setEffectGroup(group)} className={"relative shrink-0 pb-2.5 text-xs font-semibold transition " + (effectGroup === group ? "text-white" : "text-white/45")}>
                    {group}
                    {effectGroup === group && <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-white" />}
                  </button>
                ))}
              </div>
              <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
                {EFFECTS.filter((item) => item.group === effectGroup).map((item) => (
                  <button key={item.id} type="button" onClick={() => setFilter(item.id)} aria-pressed={filter === item.id} className="flex min-w-[76px] snap-start flex-col items-center gap-2">
                    <span className={"grid size-[68px] place-items-center overflow-hidden rounded-xl border transition " + (filter === item.id ? "border-white ring-2 ring-white/25" : "border-white/10")}>
                      <span className="size-full bg-gradient-to-br from-[#e6b38b] via-[#9a6a5c] to-[#344e70]" style={{ filter: CHISPA_FILTERS[item.id] }} />
                    </span>
                    <span className={"text-[10px] font-semibold " + (filter === item.id ? "text-white" : "text-white/55")}>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {panel === "thumbnail" && (
            <div className="space-y-3">
              <label className="block text-[11px] font-semibold text-white/75">
                Fotograma · {formatTime(playhead)}
                <input type="range" min={trimStart} max={Math.max(trimStart, trimEnd - 0.05)} step={0.1} value={Math.min(playhead, trimEnd)} onChange={(event) => seekPreview(Number(event.target.value))} className="mt-2 w-full accent-white" />
              </label>
              <div className="flex items-center gap-3">
                {thumbnailUrl && <Image src={thumbnailUrl} alt="Miniatura seleccionada" width={44} height={76} unoptimized className="h-[76px] w-[44px] rounded-lg border border-white/15 object-cover" />}
                <button type="button" onClick={() => void handleThumbnail()} className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-full bg-white px-4 text-xs font-extrabold text-black transition active:scale-[.98]">
                  <Check className="size-4" /> Usar este fotograma
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {error && <p role="alert" aria-live="polite" className="shrink-0 bg-[#171010] px-4 py-2 text-[11px] leading-5 text-white">{error}</p>}
      {busy && (
        <div className="shrink-0 bg-[#080808] px-4 pt-2">
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-white transition-[width]" style={{ width: Math.max(4, progress * 100) + "%" }} />
          </div>
          <p className="mt-1 text-center text-[10px] text-white/55">Aplicando edición... {Math.round(progress * 100)}%</p>
        </div>
      )}

      <footer className="flex shrink-0 items-center gap-3 border-t border-white/10 bg-[#080808] px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
        <button type="button" disabled={busy} onClick={onBack} className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-full border border-white/20 px-5 text-xs font-bold text-white/80 disabled:opacity-40">
          Volver
        </button>
        <button type="button" disabled={busy || !duration} onClick={() => void applyEdits()} className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-extrabold text-black transition active:scale-[.98] disabled:opacity-40">
          {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Check className="size-4" />}
          {busy ? "Procesando..." : "Aplicar y continuar"}
        </button>
      </footer>
    </section>
  );
}
