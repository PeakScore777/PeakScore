"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Link2, X } from "lucide-react";

export type DriveFolderAccessPolicy = "professor_only" | "paid_students" | "all_students";
export type DriveFolderDownloadPolicy = "nobody" | "paid_students" | "all_students";

type Props = {
  folderId: string;
  folderName: string;
  resourceType?: "folder" | "document";
  initialAccessPolicy: DriveFolderAccessPolicy;
  initialDownloadPolicy: DriveFolderDownloadPolicy;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSave: (accessPolicy: DriveFolderAccessPolicy, downloadPolicy: DriveFolderDownloadPolicy) => void;
};

const ACCESS_OPTIONS: { value: DriveFolderAccessPolicy; label: string; detail: string }[] = [
  { value: "professor_only", label: "Solo el profesor", detail: "Nadie más puede abrir esta carpeta." },
  { value: "paid_students", label: "Estudiantes de paga", detail: "Solo estudiantes con Premium activo." },
  { value: "all_students", label: "Todos los estudiantes", detail: "Cualquier estudiante con una cuenta PeakScore." },
];

const DOWNLOAD_OPTIONS: { value: DriveFolderDownloadPolicy; label: string; detail: string }[] = [
  { value: "nobody", label: "Nadie", detail: "Pueden ver los PDF, pero no tendrán la opción de descarga." },
  { value: "paid_students", label: "Estudiantes de paga", detail: "Solo estudiantes con Premium activo." },
  { value: "all_students", label: "Todos los estudiantes", detail: "Cualquier estudiante que pueda acceder a esta carpeta." },
];

export default function CreatorDriveSecurityDialog({
  folderId, folderName, resourceType = "folder", initialAccessPolicy, initialDownloadPolicy, saving, error, onClose, onSave,
}: Props) {
  const resourceTitle = resourceType === "document" ? "Seguridad del documento" : "Seguridad de la carpeta";
  const resourcePhrase = resourceType === "document" ? "este documento" : "esta carpeta";
  const [accessPolicy, setAccessPolicy] = useState<DriveFolderAccessPolicy>(initialAccessPolicy);
  const [downloadPolicy, setDownloadPolicy] = useState<DriveFolderDownloadPolicy>(initialDownloadPolicy);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 2400);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  async function copyResourceLink() {
    const resourcePath = resourceType === "document"
      ? "/biblioteca/documento/" + encodeURIComponent(folderId)
      : "/biblioteca/" + encodeURIComponent(folderId);
    const url = window.location.origin + resourcePath;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        return;
      }
    } catch {
      // Use a silent local fallback; never surface technical clipboard details.
    }

    let fallbackInput: HTMLTextAreaElement | null = null;
    try {
      fallbackInput = document.createElement("textarea");
      fallbackInput.value = url;
      fallbackInput.setAttribute("readonly", "");
      fallbackInput.style.position = "fixed";
      fallbackInput.style.opacity = "0";
      fallbackInput.style.pointerEvents = "none";
      document.body.appendChild(fallbackInput);
      fallbackInput.select();
      setCopied(document.execCommand("copy"));
    } catch {
      setCopied(false);
    } finally {
      fallbackInput?.remove();
    }
  }

  return (
    <div
      className="fixed inset-0 z-[10100] flex items-center justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-[4px] sm:p-5 [scrollbar-color:#858585_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#858585] [&::-webkit-scrollbar-thumb:hover]:bg-[#a0a0a0]"
      onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="creator-drive-security-title"
        className="my-auto w-full max-w-[620px] overflow-hidden rounded-[22px] border border-[#3b3b3b] bg-[#101010] text-white shadow-[0_28px_90px_rgba(0,0,0,.75)]">
        <header className="flex items-start justify-between gap-4 border-b border-[#2c2c2c] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h3 id="creator-drive-security-title" className="text-base font-extrabold">{resourceTitle}</h3>
            <p className="mt-1 truncate text-xs text-[#929b94]">{folderName}</p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Cerrar seguridad"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-[#929b94] transition hover:bg-white/[.07] hover:text-white disabled:opacity-40">
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="max-h-[min(70dvh,650px)] space-y-6 overflow-y-auto px-5 py-5 sm:px-6 [scrollbar-color:#858585_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#858585] [&::-webkit-scrollbar-thumb:hover]:bg-[#a0a0a0]">
          <section>
            <div className="mb-3">
              <h4 className="text-sm font-bold">Quién puede acceder a {resourcePhrase}</h4>
            </div>
            <div role="radiogroup" aria-label="Quién puede acceder" className="space-y-2">
              {ACCESS_OPTIONS.map((option) => (
                <button key={option.value} type="button" role="radio" aria-checked={accessPolicy === option.value}
                  onClick={() => setAccessPolicy(option.value)}
                  className="flex w-full items-start gap-3 py-2.5 text-left transition">
                  <span className={"mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full border " + (accessPolicy === option.value ? "border-[#79a9df]" : "border-[#747474]")}>
                    {accessPolicy === option.value && <span className="size-2 rounded-full bg-[#79a9df]" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold text-[#f0f2f0]">{option.label}</span>
                    <span className="mt-1 block text-[11px] leading-4 text-[#969f98]">{option.value === "professor_only" ? `Nadie más puede abrir ${resourcePhrase}.` : option.detail}</span>
                  </span>
                  {accessPolicy === option.value && <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#8bb8e8]" />}
                </button>
              ))}
            </div>
          </section>

          <section>
            <div className="mb-3">
              <h4 className="text-sm font-bold">Quién puede descargar {resourcePhrase}</h4>
            </div>
            <div role="radiogroup" aria-label="Quién puede descargar" className="space-y-2">
              {DOWNLOAD_OPTIONS.map((option) => (
                <button key={option.value} type="button" role="radio" aria-checked={downloadPolicy === option.value}
                  onClick={() => setDownloadPolicy(option.value)}
                  className="flex w-full items-start gap-3 py-2.5 text-left transition">
                  <span className={"mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full border " + (downloadPolicy === option.value ? "border-[#79a9df]" : "border-[#747474]")}>
                    {downloadPolicy === option.value && <span className="size-2 rounded-full bg-[#79a9df]" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold text-[#f0f2f0]">{option.label}</span>
                    <span className="mt-1 block text-[11px] leading-4 text-[#969f98]">{resourceType === "document" && option.value === "all_students" ? "Cualquier estudiante que pueda acceder al documento." : option.detail}</span>
                  </span>
                  {downloadPolicy === option.value && <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#8bb8e8]" />}
                </button>
              ))}
            </div>
          </section>

          <div className="rounded-xl border border-[#343434] bg-[#171717] px-3.5 py-3">
            <div className="flex items-start gap-2.5">
              <p className="text-[11px] leading-5 text-[#9da69f]">
                {resourceType === "document"
                  ? "El profesor conserva acceso completo. Este documento también respeta las restricciones de su carpeta superior. La protección de descarga no impide capturas de pantalla, fotografías ni la extracción técnica del contenido que se visualiza."
                  : "El profesor conserva acceso completo. Las minicarpetas respetan las restricciones de sus carpetas superiores. La protección de descarga no impide capturas de pantalla, fotografías ni la extracción técnica del contenido que se visualiza."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2d2d2d] pt-4">
            <div className="min-w-0">
              <button type="button" onClick={() => void copyResourceLink()}
                className="inline-flex items-center gap-2 rounded-lg border border-[#3b3b3b] px-3 py-2 text-xs font-semibold text-[#d7ded8] transition hover:bg-white/[.06]">
                <Link2 className="h-3.5 w-3.5" /> {resourceType === "document" ? "Copiar enlace del documento" : "Copiar enlace"} <Copy className="h-3 w-3 text-[#87928a]" />
              </button>


            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onClose} disabled={saving}
                className="h-10 rounded-full px-4 text-xs font-semibold text-[#aeb7b0] transition hover:bg-white/[.06] disabled:opacity-40">Cancelar</button>
              <button type="button" onClick={() => onSave(accessPolicy, downloadPolicy)} disabled={saving}
                aria-label={saving ? "Guardando seguridad" : "Guardar seguridad"}
                className="inline-flex h-10 min-w-[140px] items-center justify-center rounded-full bg-white px-5 text-xs font-extrabold text-black transition hover:bg-[#e8e8e8] disabled:cursor-wait disabled:opacity-50">
                {saving
                  ? <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-black/20 border-t-black" />
                  : "Guardar seguridad"}
              </button>
            </div>
          </div>
          {error && <p role="alert" className="text-xs text-[#e6aaaa]">{error}</p>}
        </div>
      </section>
      {copied && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-[10200] flex -translate-x-1/2 items-center gap-2.5 rounded-xl border border-[#34463b] bg-[#202c33] px-4 py-3 text-sm font-semibold text-[#f3f6f4] shadow-[0_12px_36px_rgba(0,0,0,.45)]"
        >
          <span className="flex size-5 items-center justify-center rounded-full bg-[#25d366] text-[#102018]">
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
          </span>
          ¡Enlace copiado!
        </div>
      )}
    </div>
  );
}
