"use client";

import { useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import CreatorPdfViewer from "@/components/creator/CreatorPdfViewer";

type Props = {
  file: {
    id: string;
    original_filename: string;
  };
  canDownload: boolean;
};

export default function CreatorSharedDriveDocument({ file, canDownload }: Props) {
  const router = useRouter();
  const scrollRootRef = useRef<HTMLElement>(null);
  const viewerCloseRequestRef = useRef<(() => void) | null>(null);
  const registerViewerCloseRequest = useCallback((handler: (() => void) | null) => {
    viewerCloseRequestRef.current = handler;
  }, []);
  const requestBack = useCallback(() => {
    const requestClose = viewerCloseRequestRef.current;
    if (requestClose) requestClose();
    else router.push("/aprender");
  }, [router]);
  const fileUrl = "/api/creator/drive/" + encodeURIComponent(file.id);

  return (
    <div className="flex h-[calc(100dvh-76px)] min-h-[420px] flex-col overflow-hidden bg-[#0b0b0b] text-white">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[#303030] bg-[#171717] px-4">
        <button
          type="button"
          onClick={requestBack}
          className="inline-flex h-9 shrink-0 items-center rounded-full border border-[#444444] px-3 text-xs font-semibold text-[#d8ded9] transition hover:bg-white/[.07]"
        >
          Volver
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-bold text-white" title={file.original_filename}>
            {file.original_filename}
          </h1>
          <p className="text-[10px] text-[#89928c]">Documento compartido en PeakScore</p>
        </div>
      </header>

      <main
        ref={scrollRootRef}
        tabIndex={0}
        aria-label="Desplazamiento del documento compartido"
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#202124] [scrollbar-color:#777777_#202124] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-[6px] [&::-webkit-scrollbar-track]:bg-[#202124] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#777777] [&::-webkit-scrollbar-thumb:hover]:bg-[#9a9a9a]"
      >
        <CreatorPdfViewer
          key={file.id}
          fileId={file.id}
          fileUrl={fileUrl}
          title={file.original_filename}
          scrollRootRef={scrollRootRef}
          allowDownload={canDownload}
          onCloseRequested={() => router.push("/aprender")}
          onRegisterCloseRequest={registerViewerCloseRequest}
        />
      </main>
    </div>
  );
}
