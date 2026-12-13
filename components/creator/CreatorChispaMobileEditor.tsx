"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Crop,
  Image as ImageIcon,
  LoaderCircle,
  Pause,
  Play,
  SlidersHorizontal,
  Type,
} from "lucide-react";
import {
  renderEditedChispaVideo,
  type ChispaFilter,
  type ChispaTextPosition,
} from "@/lib/creator/render-chispa-edit";

type Props = {
  file: File;
  previewUrl: string;
  onBack: () => void;
  onApply: (file: File, thumbnail: File | null) => Promise<void> | void;
};

type Panel = "trim" | "text" | "filters" | "thumbnail";

const FILTERS: { id: ChispaFilter; label: string; preview: string }[] = [
  { id: "original", label: "Original", preview: "none" },
  { id: "contrast", label: "Contraste", preview: "contrast(1.16) saturate(1.08)" },
  { id: "warm", label: "Cálido", preview: "saturate(1.18) sepia(.16)" },
  { id: "mono", label: "B&N", preview: "grayscale(1)" },
  { id: "vivid", label: "Intenso", preview: "saturate(1.32) contrast(1.08)" },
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

function captureVideoFrame(video: HTMLVideoElement, filter: ChispaFilter, text: string, position: ChispaTextPosition) {
  if (!video.videoWidth || !video.videoHeight || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
    throw new Error("El video todavía no está listo para crear la miniatura.");
  }
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 854;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("No se pudo crear la miniatura en este dispositivo.");
  const scale = Math.max(canvas.width / video.videoWidth, canvas.height / video.videoHeight);
  const width = video.videoWidth * scale;
  const height = video.videoHeight * scale;
  context.fillStyle = "#000";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.filter = FILTERS.find((item) => item.id === filter)?.preview ?? "none";
  context.drawImage(video, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
  context.filter = "none";

  const trimmedText = text.trim().slice(0, 90);
  if (trimmedText) {
    context.save();
    context.font = "800 31px system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.lineWidth = 5;
    context.strokeStyle = "rgba(0,0,0,.65)";
    context.fillStyle = "#fff";
    context.shadowColor = "rgba(0,0,0,.45)";
    context.shadowBlur = 8;
    const maxWidth = 420;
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
    const centerY = position === "top" ? 150 + blockHeight / 2 : position === "center" ? canvas.height / 2 : 690 - blockHeight / 2;
    visible.forEach((entry, index) => {
      const y = centerY - blockHeight / 2 + index * lineHeight + lineHeight / 2;
      context.strokeText(entry, canvas.width / 2, y, maxWidth);
      context.fillText(entry, canvas.width / 2, y, maxWidth);
    });
    context.restore();
  }

  return new Promise<File>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("No se pudo guardar la miniatura."));
        return;
      }
      resolve(new File([blob], "chispas-cover.jpg", { type: "image/jpeg" }));
    }, "image/jpeg", 0.9);
  });
}

export default function CreatorChispaMobileEditor({ file, previewUrl, onBack, onApply }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [panel, setPanel] = useState<Panel>("trim");
  const [duration, setDuration] = useState(0);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [playhead, setPlayhead] = useState(0);
  const [filter, setFilter] = useState<ChispaFilter>("original");
  const [overlayText, setOverlayText] = useState("");
  const [textPosition, setTextPosition] = useState<ChispaTextPosition>("bottom");
  const [paused, setPaused] = useState(false);
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  const hasEdits = trimStart > 0.15
    || (duration > 0 && trimEnd < duration - 0.2)
    || filter !== "original"
    || Boolean(overlayText.trim());

  const currentFilter = useMemo(
    () => FILTERS.find((item) => item.id === filter)?.preview ?? "none",
    [filter],
  );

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
      const imageFile = await captureVideoFrame(video, filter, overlayText, textPosition);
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
            overlayText,
            textPosition,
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
    { id: "trim" as const, label: "Recortar", Icon: Crop },
    { id: "text" as const, label: "Texto", Icon: Type },
    { id: "filters" as const, label: "Filtros", Icon: SlidersHorizontal },
    { id: "thumbnail" as const, label: "Miniatura", Icon: ImageIcon },
  ];

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#080808] text-white">
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-3 py-3">
        <div className="relative mx-auto aspect-[9/16] w-full max-w-[310px] overflow-hidden rounded-[22px] border border-white/15 bg-black shadow-[0_18px_55px_rgba(0,0,0,.45)]" style={{ maxHeight: "42dvh" }}>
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
            className="absolute inset-0 size-full object-cover"
            style={{ filter: currentFilter }}
          />
          {overlayText.trim() && (
            <div
              aria-hidden="true"
              className={
                "pointer-events-none absolute left-3 right-[58px] z-10 text-center text-[18px] font-black leading-tight text-white drop-shadow-[0_2px_5px_rgba(0,0,0,.95)] " +
                (textPosition === "top" ? "top-[17%]" : textPosition === "center" ? "top-1/2 -translate-y-1/2" : "bottom-[22%]")
              }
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
            className="absolute left-3 top-3 z-20 grid size-9 place-items-center rounded-full bg-black/50 text-white backdrop-blur"
          >
            {paused ? <Play className="ml-0.5 size-4 fill-white" /> : <Pause className="size-4" />}
          </button>
          <div className="absolute inset-x-0 bottom-0 z-10 h-[2px] bg-white/25">
            <div className="h-full bg-white" style={{ width: (duration ? Math.min(100, playhead / duration * 100) : 0) + "%" }} />
          </div>
          <div className="absolute inset-x-0 bottom-0 z-0 h-32 bg-gradient-to-t from-black/40 to-transparent" />
          <div className="pointer-events-none absolute bottom-3 left-3 z-20 max-w-[72%] text-[10px] font-bold text-white drop-shadow">
            {file.name}
          </div>
          <div className="absolute right-2 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-2">
            {panelButtons.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setPanel(id)}
                aria-pressed={panel === id}
                className={
                  "flex min-h-12 min-w-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 text-[9px] font-bold backdrop-blur transition " +
                  (panel === id ? "bg-white text-black" : "bg-black/55 text-white")
                }
              >
                <Icon className="size-[18px]" />
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-2 flex w-full max-w-[310px] items-center justify-between px-1 text-[10px] font-semibold tabular-nums text-white/50">
          <span>{formatTime(playhead)}</span>
          <span>{formatTime(Math.max(0, trimEnd - trimStart))} seleccionados</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      <div className="max-h-[28dvh] shrink-0 overflow-y-auto border-t border-white/10 bg-[#101010] px-4 py-3">
        {panel === "trim" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold">Recortar video</h3>
                <p className="mt-0.5 text-[10px] text-white/50">Ajusta dónde empieza y termina tu Chispa.</p>
              </div>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold tabular-nums">{formatTime(trimEnd - trimStart)}</span>
            </div>
            <label className="block text-[11px] font-semibold text-white/75">
              Inicio · {formatTime(trimStart)}
              <input type="range" min={0} max={Math.max(1, duration - 1)} step={0.1} value={Math.min(trimStart, Math.max(0, duration - 1))} onChange={(event) => setTrimStart(Math.min(Number(event.target.value), trimEnd - 1))} className="mt-2 w-full accent-white" />
            </label>
            <label className="block text-[11px] font-semibold text-white/75">
              Final · {formatTime(trimEnd)}
              <input type="range" min={Math.min(duration, trimStart + 1)} max={Math.max(1, duration)} step={0.1} value={trimEnd} onChange={(event) => setTrimEnd(Math.max(Number(event.target.value), trimStart + 1))} className="mt-2 w-full accent-white" />
            </label>
          </div>
        )}

        {panel === "text" && (
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-extrabold">Texto en pantalla</h3>
              <p className="mt-0.5 text-[10px] text-white/50">El texto aparecerá sobre el video durante toda la Chispa.</p>
            </div>
            <input
              value={overlayText}
              onChange={(event) => setOverlayText(event.target.value.slice(0, 90))}
              maxLength={90}
              placeholder="Escribe algo..."
              className="h-11 w-full rounded-xl border border-white/12 bg-[#1a1a1a] px-3 text-sm text-white outline-none placeholder:text-white/35 focus:border-white/45"
            />
            <div className="flex flex-wrap gap-2">
              {TEXT_POSITIONS.map((item) => (
                <button key={item.id} type="button" onClick={() => setTextPosition(item.id)} aria-pressed={textPosition === item.id} className={"rounded-full border px-4 py-2 text-[11px] font-bold transition " + (textPosition === item.id ? "border-white bg-white text-black" : "border-white/15 text-white/70")}>
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {panel === "filters" && (
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-extrabold">Filtros</h3>
              <p className="mt-0.5 text-[10px] text-white/50">Elige un estilo y mira el resultado en tiempo real.</p>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {FILTERS.map((item) => (
                <button key={item.id} type="button" onClick={() => setFilter(item.id)} aria-pressed={filter === item.id} className={"flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-xl border px-1 text-[9px] font-bold transition " + (filter === item.id ? "border-white bg-white text-black" : "border-white/10 bg-[#1a1a1a] text-white/70")}>
                  <span className="size-5 rounded-md border border-black/10 bg-gradient-to-br from-[#e7a36f] via-[#b65e52] to-[#374c81]" style={{ filter: item.preview }} />
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {panel === "thumbnail" && (
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-extrabold">Miniatura</h3>
              <p className="mt-0.5 text-[10px] text-white/50">Busca el momento que quieres usar como portada.</p>
            </div>
            <label className="block text-[11px] font-semibold text-white/75">
              Momento · {formatTime(playhead)}
              <input type="range" min={trimStart} max={Math.max(trimStart, trimEnd - 0.05)} step={0.1} value={Math.min(playhead, trimEnd)} onChange={(event) => seekPreview(Number(event.target.value))} className="mt-2 w-full accent-white" />
            </label>
            <div className="flex items-center gap-3">
              {thumbnailUrl && <Image src={thumbnailUrl} alt="Miniatura seleccionada" width={44} height={76} unoptimized className="h-[76px] w-[44px] rounded-lg border border-white/15 object-cover" />}
              <button type="button" onClick={() => void handleThumbnail()} className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-full bg-white px-4 text-xs font-extrabold text-black transition active:scale-[.98]">
                <Check className="size-4" /> Usar este momento
              </button>
            </div>
          </div>
        )}
      </div>

      {error && <p role="alert" aria-live="polite" className="shrink-0 bg-[#171010] px-4 py-2 text-[11px] leading-5 text-white">{error}</p>}
      {busy && (
        <div className="shrink-0 px-4 pt-2">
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
