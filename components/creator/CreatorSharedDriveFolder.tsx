"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, FileText, Folder, LoaderCircle, X } from "lucide-react";
import CreatorPdfViewer from "@/components/creator/CreatorPdfViewer";
import { supabase } from "@/lib/supabase/browser";

type SharedFolder = { id: string; parent_id: string | null; name: string; color: string };
type SharedFile = {
  id: string;
  original_filename: string;
  file_size_bytes: number | string;
  created_at: string;
  canDownload: boolean;
};

type Props = { folder: SharedFolder; childrenFolders: SharedFolder[]; files: SharedFile[] };

function formatSize(bytes: number) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

export default function CreatorSharedDriveFolder({ folder, childrenFolders, files }: Props) {
  const scrollRootRef = useRef<HTMLElement>(null);
  const viewerCloseRequestRef = useRef<(() => void) | null>(null);
  const registerViewerCloseRequest = useCallback((handler: (() => void) | null) => {
    viewerCloseRequestRef.current = handler;
  }, []);
  const [viewerFile, setViewerFile] = useState<SharedFile | null>(null);
  const [viewerUrl, setViewerUrl] = useState("");
  const [viewerLoading, setViewerLoading] = useState(false);
  const [viewerError, setViewerError] = useState("");

  const recordDocumentView = useCallback(() => {
    if (!viewerFile) return;
    const recordView = async () => {
      try {
        const { error } = await supabase.rpc("record_creator_drive_file_view", {
          p_file_id: viewerFile.id,
        });
        if (error) {
          console.warn("[CreatorSharedDriveFolder] Could not record rendered PDF view.", error);
        }
      } catch (error) {
        console.warn("[CreatorSharedDriveFolder] Could not record rendered PDF view.", error);
      }
    };
    void recordView();
  }, [viewerFile]);

  useEffect(() => {
    if (!viewerFile) return;
    const body = document.body;
    const root = document.documentElement;
    const oldBodyOverflow = body.style.overflow;
    const oldRootOverflow = root.style.overflow;
    body.style.overflow = "hidden";
    root.style.overflow = "hidden";
    return () => {
      body.style.overflow = oldBodyOverflow;
      root.style.overflow = oldRootOverflow;
    };
  }, [viewerFile]);

  async function openPdf(file: SharedFile) {
    setViewerFile(file);
    setViewerUrl("");
    setViewerError("");
    setViewerLoading(true);
    const url = "/api/creator/drive/" + encodeURIComponent(file.id);
    try {
      const response = await fetch(url, { method: "HEAD", cache: "no-store" });
      if (!response.ok) {
        setViewerError("El profesor cambió los permisos o ya no tienes acceso a este documento.");
      } else {
        setViewerUrl(url);
      }
    } catch {
      setViewerError("No se pudo conectar con el visor del documento.");
    } finally {
      setViewerLoading(false);
    }
  }

  const closeViewer = useCallback(() => {
    setViewerFile(null);
    setViewerUrl("");
    setViewerError("");
  }, []);

  return (
    <main className="min-h-[calc(100dvh-76px)] bg-[#090909] px-3 py-6 text-white sm:px-6">
      <div className="mx-auto max-w-[1100px]">
        <Link href={folder.parent_id ? "/biblioteca/" + folder.parent_id : "/aprender"}
          className="mb-5 inline-flex items-center gap-2 text-xs font-semibold text-[#a8b1aa] transition hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Volver
        </Link>

        <section className="overflow-hidden rounded-[22px] border border-[#303030] bg-[#0d0d0d]">
          <header className="flex items-center gap-3 border-b border-[#303030] px-5 py-4">
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-white/[.05]">
              <Folder className="h-5 w-5" style={{ color: folder.color }} />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[.12em] text-[#8e9891]">Biblioteca del profesor</p>
              <h1 className="truncate text-lg font-extrabold">{folder.name}</h1>
            </div>
          </header>

          <div className="divide-y divide-[#292929]">
            {childrenFolders.map((child) => (
              <Link key={child.id} href={"/biblioteca/" + child.id}
                className="flex items-center gap-3 px-5 py-4 transition hover:bg-white/[.04]">
                <Folder className="h-5 w-5 shrink-0" style={{ color: child.color }} />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{child.name}</span>
                <span className="text-xs text-[#8b958e]">Abrir</span>
              </Link>
            ))}

            {files.map((file) => (
              <div key={file.id} className="flex flex-wrap items-center gap-3 px-5 py-4 transition hover:bg-white/[.025]">
                <FileText className="h-5 w-5 shrink-0 text-[#d76a6a]" />
                <button type="button" onClick={() => void openPdf(file)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-sm font-semibold text-[#f0f2f0]">{file.original_filename}</span>
                  <span className="mt-1 block text-[10px] text-[#89938c]">{formatSize(Number(file.file_size_bytes))}</span>
                </button>
                {file.canDownload ? (
                  <a href={"/api/creator/drive/" + encodeURIComponent(file.id) + "?download=1"}
                    className="inline-flex h-9 items-center gap-2 rounded-full border border-[#414141] px-3 text-[11px] font-semibold text-[#d8ded9] transition hover:bg-white/[.07]">
                    <Download className="h-3.5 w-3.5" /> Descargar
                  </a>
                ) : <span className="text-[10px] text-[#78827b]">Descarga desactivada</span>}
              </div>
            ))}
          </div>

          {childrenFolders.length === 0 && files.length === 0 && (
            <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 px-5 text-center">
              <Folder className="h-8 w-8 text-[#68726b]" />
              <p className="text-sm font-semibold text-[#aeb7b0]">Esta carpeta está vacía</p>
            </div>
          )}
        </section>
      </div>

      {viewerFile && (
        <div className="fixed inset-0 z-[10060] flex flex-col overflow-hidden overscroll-none bg-[#0b0b0b] text-white">
          <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#303030] bg-[#171717] px-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{viewerFile.original_filename}</p>
              <p className="text-[10px] text-[#879189]">Vista previa del documento</p>
            </div>
            <button type="button" onClick={() => {
              const requestClose = viewerCloseRequestRef.current;
              if (requestClose) requestClose();
              else closeViewer();
            }} aria-label="Cerrar"
              className="inline-flex size-9 items-center justify-center rounded-lg text-[#c5ccc6] hover:bg-white/[.07]">
              <X className="h-5 w-5" />
            </button>
          </header>
          <main ref={scrollRootRef} tabIndex={0} aria-label="Desplazamiento del documento PDF"
            className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#202124] [scrollbar-color:#777777_#202124] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-[6px] [&::-webkit-scrollbar-track]:bg-[#202124] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#777777] [&::-webkit-scrollbar-thumb:hover]:bg-[#9a9a9a]">
            {viewerLoading && <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#202124] text-sm text-[#c2c8c3]"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" /> Abriendo documento…</div>}
            {viewerError && <div role="alert" className="absolute inset-0 z-10 flex items-center justify-center px-5 text-center text-sm text-[#e3b0b0]">{viewerError}</div>}
            {viewerUrl && <CreatorPdfViewer key={viewerFile.id} fileId={viewerFile.id} fileUrl={viewerUrl} title={viewerFile.original_filename}
              scrollRootRef={scrollRootRef} allowDownload={viewerFile.canDownload} onViewed={recordDocumentView}
              onCloseRequested={closeViewer} onRegisterCloseRequest={registerViewerCloseRequest} />}
          </main>
        </div>
      )}
    </main>
  );
}
