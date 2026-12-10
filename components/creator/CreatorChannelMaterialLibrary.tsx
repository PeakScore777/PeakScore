"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CreatorPdfThumbnail from "./CreatorPdfThumbnail";
import { ChevronLeft, ChevronRight, Download, FileText, MoreVertical, Upload } from "lucide-react";
import CreatorDriveSecurityDialog, { type DriveFolderAccessPolicy, type DriveFolderDownloadPolicy } from "./CreatorDriveSecurityDialog";
import { ModularCubeLoader } from "@/components/loading-ui/modular-cube-loader";
import { supabase } from "@/lib/supabase/browser";

type MaterialAccess = "free" | "premium";

type MaterialCard = {
  id: string;
  title: string;
  subject: string;
  material_type: string;
  original_filename: string;
  mime_type: string;
  object_path: string;
  previewUrl: string | null;
};

type LegacyDriveDocument = {
  id: string;
  folder_id: string | null;
  object_path: string;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number | string;
  created_at: string;
  access_policy: DriveFolderAccessPolicy;
  download_policy: DriveFolderDownloadPolicy;
};

type DriveFolderPolicyNode = {
  id: string;
  parent_id: string | null;
  access_policy: DriveFolderAccessPolicy;
};

const ACCESS_RESTRICTION_RANK: Record<DriveFolderAccessPolicy, number> = {
  professor_only: 0,
  paid_students: 1,
  all_students: 2,
};

function resolveEffectiveDriveAccess(
  file: LegacyDriveDocument,
  foldersById: Map<string, DriveFolderPolicyNode>,
): DriveFolderAccessPolicy {
  let effective = file.access_policy in ACCESS_RESTRICTION_RANK
    ? file.access_policy
    : "professor_only";
  let folderId = file.folder_id;
  const visited = new Set<string>();
  let depth = 0;

  while (folderId) {
    if (visited.has(folderId) || depth >= 20) return "professor_only";
    visited.add(folderId);
    depth += 1;

    const folder = foldersById.get(folderId);
    // If a parent folder is missing from the ownership-scoped query, fail closed.
    if (!folder) return "professor_only";

    if (ACCESS_RESTRICTION_RANK[folder.access_policy] < ACCESS_RESTRICTION_RANK[effective]) {
      effective = folder.access_policy;
    }
    folderId = folder.parent_id;
  }

  return effective;
}

const MATERIALS_PER_SECTION = 50;

function MaterialCarousel({
  label,
  items,
  legacyItems,
  itemStatus,
  onOpenLegacy,
  onDownloadPublished,
  openingFileId,
  menuOpenFor,
  onToggleMenu,
  onEdit,
  onSecurity,
  onDelete,
}: {
  label: string;
  items: MaterialCard[];
  legacyItems: LegacyDriveDocument[];
  itemStatus: "Gratis" | "Premium";
  onOpenLegacy: (item: LegacyDriveDocument) => void;
  onDownloadPublished: (item: MaterialCard) => void;
  openingFileId: string | null;
  menuOpenFor: string | null;
  onToggleMenu: (itemId: string) => void;
  onEdit: (item: LegacyDriveDocument) => void;
  onSecurity: (item: LegacyDriveDocument) => void;
  onDelete: (item: LegacyDriveDocument) => void;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);
  const totalItems = items.length + legacyItems.length;

  const updateArrows = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    setCanGoBack(viewport.scrollLeft > 3);
    setCanGoForward(viewport.scrollLeft + viewport.clientWidth < viewport.scrollWidth - 3);
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    updateArrows();
    viewport.addEventListener("scroll", updateArrows, { passive: true });
    const observer = new ResizeObserver(updateArrows);
    observer.observe(viewport);
    return () => {
      viewport.removeEventListener("scroll", updateArrows);
      observer.disconnect();
    };
  }, [totalItems, updateArrows]);

  const scroll = (direction: -1 | 1) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    viewport.scrollBy({ left: direction * Math.max(260, viewport.clientWidth * 0.82), behavior: "smooth" });
  };

  return (
    <section aria-label={label} className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-extrabold text-[#eef2ee]">{label}</h2>
        {totalItems > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scroll(-1)}
              disabled={!canGoBack}
              aria-label={`Ver ${label.toLowerCase()} anteriores`}
              className="flex size-8 items-center justify-center rounded-full border border-[#343434] bg-[#151515] text-[#dedede] transition hover:bg-[#242424] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scroll(1)}
              disabled={!canGoForward}
              aria-label={`Ver más ${label.toLowerCase()}`}
              className="flex size-8 items-center justify-center rounded-full border border-[#343434] bg-[#151515] text-[#dedede] transition hover:bg-[#242424] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {totalItems > 0 && (
        <div
          ref={viewportRef}
          className="flex flex-nowrap items-start gap-3 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item) => {
            const extension = item.original_filename.split(".").pop()?.trim().toUpperCase().slice(0, 5) || "ARCHIVO";
            const isPdf = item.mime_type === "application/pdf";
            return (
              <article
                key={"published:" + item.id}
                className="group relative w-[calc((100%_-_12px)_/_2)] min-w-[150px] shrink-0 snap-start overflow-hidden rounded-2xl border border-[#303030] bg-[#111111] transition hover:border-[#555555] sm:w-[calc((100%_-_24px)_/_3)] lg:w-[calc((100%_-_36px)_/_4)] xl:w-[calc((100%_-_48px)_/_5)]"
              >
                <Link
                  href={`/explorador/${item.id}`}
                  prefetch={false}
                  className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-[#242424] transition group-hover:bg-[#292929]"
                >
                  {isPdf && (
                    <span className="absolute left-3 top-3 z-10 rounded-md bg-[#111111] px-2 py-1 text-[9px] font-black tracking-[.12em] text-[#e5e5e5]">PDF</span>
                  )}
                  {item.previewUrl && isPdf ? (
                    <CreatorPdfThumbnail
                      cacheKey={"creator-content:" + item.id}
                      url={item.previewUrl}
                      title={item.title}
                      className="absolute inset-0"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-3">
                      <span className="flex size-14 items-center justify-center rounded-xl border border-[#383838] bg-[#202020] text-[#e7e7e7]">
                        <FileText className="h-7 w-7" strokeWidth={1.7} />
                      </span>
                      <span className="rounded-md border border-[#444444] bg-[#202020] px-2.5 py-1 text-[9px] font-black tracking-[.12em] text-[#d9ded9]">
                        {extension}
                      </span>
                    </div>
                  )}
                </Link>
                <div className="flex min-h-[66px] items-center gap-2 border-t border-[#303030] px-3 py-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#df4e55] text-[8px] font-black text-white">
                    {isPdf ? "PDF" : extension}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-bold text-[#eef2ee]" title={item.title}>{item.title}</p>
                    <p className="mt-1 truncate text-[10px] text-[#8d968f]">{item.subject} · {item.material_type}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDownloadPublished(item)}
                    disabled={openingFileId === item.id}
                    aria-label={`Descargar ${item.original_filename}`}
                    title="Descargar"
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg text-[#aeb6af] transition hover:bg-[#292929] hover:text-white disabled:cursor-wait disabled:opacity-40"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })}
          {legacyItems.map((item) => (
            <LegacyDriveDocumentCard
              key={"drive:" + item.id}
              item={item}
              itemStatus={itemStatus}
              onOpen={onOpenLegacy}
              openingFileId={openingFileId}
              menuOpenFor={menuOpenFor}
              onToggleMenu={onToggleMenu}
              onEdit={onEdit}
              onSecurity={onSecurity}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function formatFileSize(value: number | string) {
  const bytes = Number(value);
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  return bytes < 1024 * 1024
    ? `${Math.round(bytes / 1024)} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function LegacyDriveDocumentCard({
  item,
  itemStatus,
  onOpen,
  openingFileId,
  menuOpenFor,
  onToggleMenu,
  onEdit,
  onSecurity,
  onDelete,
}: {
  item: LegacyDriveDocument;
  itemStatus: "Pendiente" | "Gratis" | "Premium";
  onOpen: (item: LegacyDriveDocument) => void;
  openingFileId: string | null;
  menuOpenFor: string | null;
  onToggleMenu: (itemId: string) => void;
  onEdit: (item: LegacyDriveDocument) => void;
  onSecurity: (item: LegacyDriveDocument) => void;
  onDelete: (item: LegacyDriveDocument) => void;
}) {
  const size = formatFileSize(item.file_size_bytes);

  return (
    <article className="group relative w-[calc((100%_-_12px)_/_2)] min-w-[150px] shrink-0 snap-start overflow-hidden rounded-2xl border border-[#303030] bg-[#111111] transition hover:border-[#555555] sm:w-[calc((100%_-_24px)_/_3)] lg:w-[calc((100%_-_36px)_/_4)] xl:w-[calc((100%_-_48px)_/_5)]">
      <button type="button" onClick={() => onOpen(item)} disabled={openingFileId === item.id} className="relative flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 bg-[#242424] transition group-hover:bg-[#292929] disabled:cursor-wait">
        <span className="absolute left-3 top-3 z-10 rounded-md bg-[#111111] px-2 py-1 text-[9px] font-black tracking-[.12em] text-[#e5e5e5]">PDF</span>
        <CreatorPdfThumbnail
          cacheKey={"creator-drive:" + item.id}
          url={"/api/creator/drive/" + encodeURIComponent(item.id)}
          title={item.original_filename}
          className="absolute inset-0"
        />
        {openingFileId === item.id && (
          <span className="absolute bottom-3 right-3 z-10 rounded-md bg-black/75 px-2 py-1 text-[10px] font-semibold text-white">Abriendo...</span>
        )}
      </button>
      <div className="absolute right-3 top-3 z-30">
        <button
          type="button"
          onClick={() => onToggleMenu(item.id)}
          aria-label={`Opciones de ${item.original_filename}`}
          aria-haspopup="menu"
          aria-expanded={menuOpenFor === item.id}
          className="flex size-8 items-center justify-center rounded-full border border-[#454545] bg-[#151515]/95 text-[#dedede] shadow-lg transition hover:bg-[#303030] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#888888]"
        >
          <MoreVertical className="h-5 w-5" />
        </button>
        {menuOpenFor === item.id && (
          <div role="menu" className="absolute right-0 top-10 z-40 min-w-[150px] overflow-hidden rounded-xl border border-[#3b3b3b] bg-[#171717] p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.65)]">
            <button type="button" role="menuitem" onClick={() => onEdit(item)} className="flex w-full items-center rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-[#eeeeee] transition hover:bg-[#2b2b2b]">Editar</button>
            <button type="button" role="menuitem" onClick={() => onSecurity(item)} className="flex w-full items-center rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-[#eeeeee] transition hover:bg-[#2b2b2b]">Seguridad</button>
            <button type="button" role="menuitem" onClick={() => onDelete(item)} className="flex w-full items-center rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-[#e58b8b] transition hover:bg-[#392020] hover:text-[#ffb1b1]">Eliminar</button>
          </div>
        )}
      </div>
      <div className="flex min-h-[66px] items-center gap-2 border-t border-[#303030] px-3 py-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#df4e55] text-[8px] font-black text-white">PDF</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-bold text-[#eef2ee]" title={item.original_filename}>{item.original_filename}</p>
          <p className="mt-1 text-[10px] text-[#8d968f]">{size ? size + " · " : ""}{itemStatus}</p>
        </div>
        <button type="button" onClick={() => onOpen(item)} disabled={openingFileId === item.id} aria-label={`Abrir ${item.original_filename}`} title="Abrir PDF" className="flex size-8 shrink-0 items-center justify-center rounded-lg text-[#aeb6af] transition hover:bg-[#292929] hover:text-white disabled:opacity-40">
          <Download className="h-4 w-4" />
        </button>
      </div>
    </article>
  );
}

function LegacyDocumentsCarousel({
  items,
  label = "Pendientes de publicación",
  showHeading = true,
  itemStatus = "Pendiente",
  onOpen,
  openingFileId,
  menuOpenFor,
  onToggleMenu,
  onEdit,
  onSecurity,
  onDelete,
}: {
  items: LegacyDriveDocument[];
  label?: string;
  showHeading?: boolean;
  itemStatus?: "Pendiente" | "Gratis" | "Premium";
  onOpen: (item: LegacyDriveDocument) => void;
  openingFileId: string | null;
  menuOpenFor: string | null;
  onToggleMenu: (itemId: string) => void;
  onEdit: (item: LegacyDriveDocument) => void;
  onSecurity: (item: LegacyDriveDocument) => void;
  onDelete: (item: LegacyDriveDocument) => void;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);

  const updateArrows = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    setCanGoBack(viewport.scrollLeft > 3);
    setCanGoForward(viewport.scrollLeft + viewport.clientWidth < viewport.scrollWidth - 3);
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    updateArrows();
    viewport.addEventListener("scroll", updateArrows, { passive: true });
    const observer = new ResizeObserver(updateArrows);
    observer.observe(viewport);
    return () => {
      viewport.removeEventListener("scroll", updateArrows);
      observer.disconnect();
    };
  }, [items.length, updateArrows]);

  const scroll = (direction: -1 | 1) => {
    const viewport = viewportRef.current;
    if (viewport) {
      viewport.scrollBy({ left: direction * Math.max(260, viewport.clientWidth * 0.82), behavior: "smooth" });
    }
  };

  return (
    <section aria-label={label} className="space-y-1">
      <div className="flex items-center justify-between gap-3">
        {showHeading ? <h2 className="text-base font-extrabold text-[#eef2ee]">{label}</h2> : <span aria-hidden="true" /> }
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => scroll(-1)} disabled={!canGoBack} aria-label="Ver documentos anteriores" className="flex size-8 items-center justify-center rounded-full border border-[#343434] bg-[#151515] text-[#dedede] transition hover:bg-[#242424] disabled:opacity-30">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => scroll(1)} disabled={!canGoForward} aria-label="Ver más documentos pendientes" className="flex size-8 items-center justify-center rounded-full border border-[#343434] bg-[#151515] text-[#dedede] transition hover:bg-[#242424] disabled:opacity-30">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div ref={viewportRef} className="flex gap-3 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((item) => (
          <LegacyDriveDocumentCard
            key={item.id}
            item={item}
            itemStatus={itemStatus}
            onOpen={onOpen}
            openingFileId={openingFileId}
            menuOpenFor={menuOpenFor}
            onToggleMenu={onToggleMenu}
            onEdit={onEdit}
            onSecurity={onSecurity}
            onDelete={onDelete}
          />
        ))}
      </div>
    </section>
  );
}

export default function CreatorChannelMaterialLibrary({
  onUploadDocument,
}: {
  onUploadDocument: () => void;
}) {
  const [freeMaterials, setFreeMaterials] = useState<MaterialCard[]>([]);
  const [premiumMaterials, setPremiumMaterials] = useState<MaterialCard[]>([]);
  const [legacyDocuments, setLegacyDocuments] = useState<LegacyDriveDocument[]>([]);
  const [driveFolderPolicies, setDriveFolderPolicies] = useState<DriveFolderPolicyNode[]>([]);
  const [openingFileId, setOpeningFileId] = useState<string | null>(null);
  const [menuOpenFor, setMenuOpenFor] = useState<string | null>(null);
  const [editingDocument, setEditingDocument] = useState<LegacyDriveDocument | null>(null);
  const [editFilename, setEditFilename] = useState("");
  const [savingFileId, setSavingFileId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LegacyDriveDocument | null>(null);
  const [deletingFileId, setDeletingFileId] = useState<string | null>(null);
  const [securityDocument, setSecurityDocument] = useState<LegacyDriveDocument | null>(null);
  const [securitySaving, setSecuritySaving] = useState(false);
  const [securityError, setSecurityError] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    const refresh = () => setRefreshVersion((value) => value + 1);
    window.addEventListener("peakscore:creator-materials-refresh", refresh);
    return () => window.removeEventListener("peakscore:creator-materials-refresh", refresh);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadMaterials = async () => {
      setLoading(true);
      setLoadError("");

      try {
        const { data: userData, error: userError } = await supabase.auth.getUser();
        if (userError || !userData.user) {
          throw new Error("Tu sesión no está disponible. Inicia sesión nuevamente.");
        }

        const loadAccess = async (access: MaterialAccess) => {
          return supabase
            .from("creator_contents")
            .select("id,title,subject,material_type")
            .eq("owner_id", userData.user.id)
            .eq("content_type", "material")
            .eq("access_type", access)
            .eq("publication_status", "published")
            .eq("visibility", "public")
            .order("published_at", { ascending: false })
            .limit(MATERIALS_PER_SECTION);
        };

        const [freeResult, premiumResult, legacyResult] = await Promise.all([
          loadAccess("free"),
          loadAccess("premium"),
          supabase
            .from("creator_drive_files")
            .select("id,folder_id,object_path,original_filename,mime_type,file_size_bytes,created_at,access_policy,download_policy")
            .eq("owner_id", userData.user.id)
            .eq("upload_status", "uploaded")
            .eq("mime_type", "application/pdf")
            .order("created_at", { ascending: false })
            .limit(MATERIALS_PER_SECTION),
        ]);
        if (freeResult.error) throw freeResult.error;
        if (premiumResult.error) throw premiumResult.error;
        if (legacyResult.error) throw legacyResult.error;
        if (cancelled) return;

        // Load the complete ancestor chain for folders containing these PDFs.
        // The documents are owner-scoped; inherited restrictions are resolved locally
        // using the exact same most-restrictive policy order as the database.
        const folderNodes = new Map<string, DriveFolderPolicyNode>();
        let nextFolderIds = Array.from(new Set(
          (legacyResult.data ?? [])
            .map((file) => file.folder_id)
            .filter((folderId): folderId is string => Boolean(folderId)),
        ));

        for (let depth = 0; nextFolderIds.length > 0 && depth < 20; depth += 1) {
          const { data: folderRows, error: foldersError } = await supabase
            .from("creator_drive_folders")
            .select("id,parent_id,access_policy")
            .eq("owner_id", userData.user.id)
            .in("id", nextFolderIds);

          if (foldersError) throw foldersError;

          const unseenParents = new Set<string>();
          for (const folder of folderRows ?? []) {
            const node = folder as DriveFolderPolicyNode;
            folderNodes.set(node.id, node);
            if (node.parent_id && !folderNodes.has(node.parent_id)) unseenParents.add(node.parent_id);
          }
          nextFolderIds = Array.from(unseenParents);
        }

        if (cancelled) return;
        setDriveFolderPolicies(Array.from(folderNodes.values()));
        setLegacyDocuments((legacyResult.data ?? []) as LegacyDriveDocument[]);

        const rows = [
          ...(freeResult.data ?? []),
          ...(premiumResult.data ?? []),
        ];
        const contentIds = rows.map((row) => row.id);
        if (contentIds.length === 0) {
          if (!cancelled) {
            setFreeMaterials([]);
            setPremiumMaterials([]);
          }
          return;
        }

        const { data: assets, error: assetsError } = await supabase
          .from("creator_content_assets")
          .select("content_id,object_path,original_filename,mime_type,created_at")
          .eq("owner_id", userData.user.id)
          .eq("asset_type", "material_file")
          .eq("upload_status", "uploaded")
          .in("content_id", contentIds)
          .order("created_at", { ascending: false });

        if (assetsError) throw assetsError;
        if (cancelled) return;

        const pdfAssetPaths = Array.from(new Set(
          (assets ?? [])
            .filter((asset) => asset.mime_type === "application/pdf" && Boolean(asset.object_path))
            .map((asset) => asset.object_path),
        ));
        const { data: signedPdfAssets, error: signedPdfError } = pdfAssetPaths.length
          ? await supabase.storage.from("creator-content").createSignedUrls(pdfAssetPaths, 60 * 60)
          : { data: [], error: null };
        if (signedPdfError) throw signedPdfError;

        const signedPdfUrlByPath = new Map<string, string>();
        (signedPdfAssets ?? []).forEach((asset, index) => {
          const objectPath = asset.path || pdfAssetPaths[index];
          if (objectPath && asset.signedUrl) signedPdfUrlByPath.set(objectPath, asset.signedUrl);
        });

        // Bulk signing can return per-file errors without failing the whole request.
        // Retry only missing URLs individually so one document never loses its preview.
        const missingPdfPaths = pdfAssetPaths.filter((path) => !signedPdfUrlByPath.has(path));
        if (missingPdfPaths.length > 0) {
          const retryResults = await Promise.all(
            missingPdfPaths.map(async (path) => {
              const { data, error } = await supabase.storage
                .from("creator-content")
                .createSignedUrl(path, 60 * 60);
              if (error || !data?.signedUrl) {
                console.warn("[CreatorChannelMaterialLibrary] Could not sign PDF preview URL.", {
                  path,
                  error,
                });
                return null;
              }
              return { path, signedUrl: data.signedUrl };
            }),
          );
          retryResults.forEach((result) => {
            if (result) signedPdfUrlByPath.set(result.path, result.signedUrl);
          });
        }

        const assetByContentId = new Map<string, { object_path: string; original_filename: string; mime_type: string }>();
        for (const asset of assets ?? []) {
          if (!assetByContentId.has(asset.content_id)) {
            assetByContentId.set(asset.content_id, {
              object_path: asset.object_path,
              original_filename: asset.original_filename,
              mime_type: asset.mime_type,
            });
          }
        }

        const toCards = (sourceRows: typeof rows): MaterialCard[] => sourceRows.flatMap((row) => {
          const asset = assetByContentId.get(row.id);
          if (!asset) return [];
          return [{
            id: row.id,
            title: row.title,
            subject: row.subject,
            material_type: row.material_type || "Documento",
            original_filename: asset.original_filename,
            mime_type: asset.mime_type,
            object_path: asset.object_path,
            previewUrl: asset.mime_type === "application/pdf" ? signedPdfUrlByPath.get(asset.object_path) ?? null : null,
          }];
        });

        if (!cancelled) {
          setFreeMaterials(toCards(freeResult.data ?? []));
          setPremiumMaterials(toCards(premiumResult.data ?? []));
        }
      } catch (error) {
        if (!cancelled) {
          console.error("[CreatorChannelMaterialLibrary] Could not load published documents.", error);
          setLoadError(error instanceof Error ? error.message : "No se pudieron cargar los documentos.");
          setLegacyDocuments([]);
          setDriveFolderPolicies([]);
          setFreeMaterials([]);
          setPremiumMaterials([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadMaterials();
    return () => {
      cancelled = true;
    };
  }, [refreshVersion]);

  const foldersById = useMemo(
    () => new Map(driveFolderPolicies.map((folder) => [folder.id, folder] as const)),
    [driveFolderPolicies],
  );

  const driveDocumentsByAccess = useMemo(() => {
    const groups: Record<DriveFolderAccessPolicy, LegacyDriveDocument[]> = {
      professor_only: [],
      paid_students: [],
      all_students: [],
    };

    legacyDocuments.forEach((file) => {
      groups[resolveEffectiveDriveAccess(file, foldersById)].push(file);
    });

    return groups;
  }, [legacyDocuments, foldersById]);

  const toggleLegacyMenu = (itemId: string) => {
    setMenuOpenFor((current) => current === itemId ? null : itemId);
  };

  const openLegacyDocumentSecurity = (item: LegacyDriveDocument) => {
    setMenuOpenFor(null);
    setSecurityError("");
    setSecurityDocument(item);
  };

  const saveLegacyDocumentSecurity = async (
    accessPolicy: DriveFolderAccessPolicy,
    downloadPolicy: DriveFolderDownloadPolicy,
  ) => {
    if (!securityDocument || securitySaving) return;
    setSecuritySaving(true);
    setSecurityError("");

    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) {
        throw new Error("Tu sesión no está disponible. Inicia sesión nuevamente.");
      }

      const { data, error } = await supabase
        .from("creator_drive_files")
        .update({ access_policy: accessPolicy, download_policy: downloadPolicy })
        .eq("id", securityDocument.id)
        .eq("owner_id", userData.user.id)
        .select("id,access_policy,download_policy")
        .single();

      if (error || !data) {
        throw error ?? new Error("No se pudieron guardar los permisos del documento.");
      }

      setLegacyDocuments((current) => current.map((item) => item.id === securityDocument.id
        ? { ...item, access_policy: data.access_policy, download_policy: data.download_policy }
        : item));
      setSecurityDocument(null);
      window.dispatchEvent(new Event("peakscore:creator-materials-refresh"));
    } catch (error) {
      setSecurityError(error instanceof Error ? error.message : "No se pudieron guardar los permisos del documento.");
    } finally {
      setSecuritySaving(false);
    }
  };

  const startEditingLegacyDocument = (item: LegacyDriveDocument) => {
    setEditingDocument(item);
    setEditFilename(item.original_filename);
    setMenuOpenFor(null);
    setLoadError("");
  };

  const saveLegacyDocumentName = async () => {
    if (!editingDocument || savingFileId) return;
    const trimmed = editFilename.trim();
    if (!trimmed || trimmed.length > 180 || trimmed.includes("/") || trimmed.includes("\\") || Array.from(trimmed).some((character) => character.charCodeAt(0) < 32)) {
      setLoadError("Escribe un nombre válido de máximo 180 caracteres, sin rutas ni caracteres de control.");
      return;
    }
    const nextFilename = trimmed.toLowerCase().endsWith(".pdf") ? trimmed : `${trimmed}.pdf`;
    setSavingFileId(editingDocument.id);
    setLoadError("");
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) throw new Error("Tu sesión no está disponible. Inicia sesión nuevamente.");

      const { data, error } = await supabase
        .from("creator_drive_files")
        .update({ original_filename: nextFilename, updated_at: new Date().toISOString() })
        .eq("id", editingDocument.id)
        .eq("owner_id", userData.user.id)
        .select("id,original_filename")
        .single();
      if (error || !data) throw error ?? new Error("No se pudo actualizar el nombre del documento.");
      setLegacyDocuments((current) => current.map((item) =>
        item.id === editingDocument.id ? { ...item, original_filename: data.original_filename } : item
      ));
      setEditingDocument(null);
      setEditFilename("");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "No se pudo editar el documento.");
    } finally {
      setSavingFileId(null);
    }
  };

  const deleteLegacyDocument = async () => {
    if (!deleteTarget || deletingFileId) return;
    setDeletingFileId(deleteTarget.id);
    setLoadError("");
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) throw new Error("Tu sesión no está disponible. Inicia sesión nuevamente.");

      const { error: storageError } = await supabase.storage
        .from("creator-drive")
        .remove([deleteTarget.object_path]);
      if (storageError) throw storageError;

      const { error: rowError } = await supabase
        .from("creator_drive_files")
        .delete()
        .eq("id", deleteTarget.id)
        .eq("owner_id", userData.user.id);
      if (rowError) {
        throw new Error("El archivo se retiró del almacenamiento, pero no se pudo limpiar su registro. Actualiza la biblioteca.");
      }

      setLegacyDocuments((current) => current.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "No se pudo eliminar el documento.");
    } finally {
      setDeletingFileId(null);
    }
  };

  const downloadPublishedMaterial = async (item: MaterialCard) => {
    if (openingFileId) return;
    setOpeningFileId(item.id);
    setLoadError("");
    try {
      const { data, error } = await supabase.storage
        .from("creator-content")
        .download(item.object_path);
      if (error || !data) throw error ?? new Error("No se pudo descargar el documento.");

      const blobUrl = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = item.original_filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "No se pudo descargar el documento.");
    } finally {
      setOpeningFileId(null);
    }
  };

  const openLegacyDocument = async (item: LegacyDriveDocument) => {
    if (openingFileId) return;
    setOpeningFileId(item.id);
    setLoadError("");
    try {
      const { data, error } = await supabase.storage
        .from("creator-drive")
        .createSignedUrl(item.object_path, 5 * 60);
      if (error || !data?.signedUrl) {
        throw error ?? new Error("No se pudo preparar el documento.");
      }
      const link = document.createElement("a");
      link.href = data.signedUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.download = item.original_filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "No se pudo abrir el PDF.");
    } finally {
      setOpeningFileId(null);
    }
  };

  return (
    <div className="w-full min-w-0 text-[#f1f3f1]">
      <div className="flex min-h-12 items-center justify-between gap-4 border-b border-[#303030]">
        <span className="relative -mb-px flex min-h-12 items-center border-b-2 border-white px-1 text-sm font-bold text-white">
          Material
        </span>
        <button
          type="button"
          onClick={onUploadDocument}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-4 text-xs font-extrabold text-[#111] transition hover:bg-[#e7e7e7]"
        >
          <Upload className="h-4 w-4" /> Subir documentos
        </button>
      </div>

      <div className="space-y-9 pt-7">
        {loadError && (
          <p role="alert" className="rounded-xl border border-[#70403c] bg-[#291b1a] px-4 py-3 text-sm text-[#e7b6b1]">
            {loadError}
          </p>
        )}

        {loading ? (
          <div className="flex min-h-[280px] items-center justify-center" role="status" aria-label="Cargando material">
            <ModularCubeLoader />
          </div>
        ) : (
          <>
            {driveDocumentsByAccess.professor_only.length > 0 && (
              <LegacyDocumentsCarousel
                items={driveDocumentsByAccess.professor_only}
                label="Pendientes de publicación"
                onOpen={openLegacyDocument}
                openingFileId={openingFileId}
                menuOpenFor={menuOpenFor}
                onToggleMenu={toggleLegacyMenu}
                onEdit={startEditingLegacyDocument}
                onSecurity={openLegacyDocumentSecurity}
                onDelete={(item) => { setMenuOpenFor(null); setDeleteTarget(item); }}
              />
            )}
            {(freeMaterials.length > 0 || driveDocumentsByAccess.all_students.length > 0) && (
              <MaterialCarousel
                label="Gratuitos"
                items={freeMaterials}
                legacyItems={driveDocumentsByAccess.all_students}
                itemStatus="Gratis"
                onOpenLegacy={openLegacyDocument}
                onDownloadPublished={downloadPublishedMaterial}
                openingFileId={openingFileId}
                menuOpenFor={menuOpenFor}
                onToggleMenu={toggleLegacyMenu}
                onEdit={startEditingLegacyDocument}
                onSecurity={openLegacyDocumentSecurity}
                onDelete={(item) => { setMenuOpenFor(null); setDeleteTarget(item); }}
              />
            )}
            {(premiumMaterials.length > 0 || driveDocumentsByAccess.paid_students.length > 0) && (
              <MaterialCarousel
                label="Premium"
                items={premiumMaterials}
                legacyItems={driveDocumentsByAccess.paid_students}
                itemStatus="Premium"
                onOpenLegacy={openLegacyDocument}
                onDownloadPublished={downloadPublishedMaterial}
                openingFileId={openingFileId}
                menuOpenFor={menuOpenFor}
                onToggleMenu={toggleLegacyMenu}
                onEdit={startEditingLegacyDocument}
                onSecurity={openLegacyDocumentSecurity}
                onDelete={(item) => { setMenuOpenFor(null); setDeleteTarget(item); }}
              />
            )}
            {!loadError && legacyDocuments.length === 0 && freeMaterials.length === 0 && premiumMaterials.length === 0 && (
              <div className="flex min-h-[180px] flex-col items-center justify-center px-5 text-center">
                <FileText className="h-10 w-10 text-[#656565]" strokeWidth={1.4} />
                <h2 className="mt-3 text-base font-bold text-[#e5e9e5]">Aún no hay documentos</h2>
                <p className="mt-2 text-sm text-[#8d968f]">Los documentos que publiques aparecerán aquí. Los archivos anteriores se mostrarán en Pendientes de publicación.</p>
              </div>
            )}
          </>
        )}
      </div>
      {securityDocument && (
        <CreatorDriveSecurityDialog
          folderId={securityDocument.id}
          folderName={securityDocument.original_filename}
          resourceType="document"
          initialAccessPolicy={securityDocument.access_policy}
          initialDownloadPolicy={securityDocument.download_policy}
          saving={securitySaving}
          error={securityError}
          onClose={() => { if (!securitySaving) setSecurityDocument(null); }}
          onSave={(accessPolicy, downloadPolicy) => void saveLegacyDocumentSecurity(accessPolicy, downloadPolicy)}
        />
      )}

      {editingDocument && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingFileId) setEditingDocument(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="edit-legacy-document-title" className="w-full max-w-md overflow-hidden rounded-2xl border border-[#414141] bg-[#111111] shadow-[0_24px_80px_rgba(0,0,0,0.75)]">
            <div className="flex items-center justify-between border-b border-[#303030] px-5 py-4">
              <h2 id="edit-legacy-document-title" className="text-base font-bold text-white">Editar documento</h2>
              <button type="button" onClick={() => setEditingDocument(null)} disabled={Boolean(savingFileId)} aria-label="Cerrar" className="flex size-8 items-center justify-center rounded-full text-[#a8a8a8] transition hover:bg-[#292929] hover:text-white disabled:opacity-40">
                <span className="text-xl leading-none">×</span>
              </button>
            </div>
            <div className="space-y-2 px-5 py-5">
              <label htmlFor="legacy-document-filename" className="text-xs font-semibold text-[#c8c8c8]">Nombre del documento</label>
              <input
                id="legacy-document-filename"
                value={editFilename}
                onChange={(event) => setEditFilename(event.target.value)}
                maxLength={180}
                autoFocus
                className="h-11 w-full rounded-xl border border-[#414141] bg-[#222222] px-3 text-sm text-white outline-none transition focus:border-[#8b8b8b]"
              />
              <p className="text-[11px] text-[#888888]">El archivo PDF no se modifica; solo cambia el nombre que aparece en la biblioteca.</p>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#303030] px-5 py-4">
              <button type="button" onClick={() => setEditingDocument(null)} disabled={Boolean(savingFileId)} className="h-10 rounded-full border border-[#424242] px-4 text-xs font-semibold text-[#dddddd] transition hover:bg-[#242424] disabled:opacity-40">Cancelar</button>
              <button type="button" onClick={() => void saveLegacyDocumentName()} disabled={!editFilename.trim() || Boolean(savingFileId)} className="h-10 rounded-full bg-white px-5 text-xs font-extrabold text-black transition hover:bg-[#e7e7e7] disabled:cursor-wait disabled:opacity-50">{savingFileId ? "Guardando..." : "Guardar cambios"}</button>
            </div>
          </section>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !deletingFileId) setDeleteTarget(null); }}>
          <section role="alertdialog" aria-modal="true" aria-labelledby="delete-legacy-document-title" className="w-full max-w-md overflow-hidden rounded-2xl border border-[#414141] bg-[#111111] shadow-[0_24px_80px_rgba(0,0,0,0.75)]">
            <div className="px-5 py-5">
              <h2 id="delete-legacy-document-title" className="text-base font-bold text-white">¿Eliminar este documento?</h2>
              <p className="mt-2 break-words text-sm leading-6 text-[#a6a6a6]">{deleteTarget.original_filename}</p>
              <p className="mt-2 text-xs text-[#888888]">Se eliminará el PDF del almacenamiento y dejará de aparecer en Material. Esta acción no se puede deshacer.</p>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#303030] px-5 py-4">
              <button type="button" onClick={() => setDeleteTarget(null)} disabled={Boolean(deletingFileId)} className="h-10 rounded-full border border-[#424242] px-4 text-xs font-semibold text-[#dddddd] transition hover:bg-[#242424] disabled:opacity-40">Cancelar</button>
              <button type="button" onClick={() => void deleteLegacyDocument()} disabled={Boolean(deletingFileId)} className="h-10 rounded-full bg-[#b83f46] px-5 text-xs font-extrabold text-white transition hover:bg-[#ca4c53] disabled:cursor-wait disabled:opacity-50">{deletingFileId ? "Eliminando..." : "Eliminar documento"}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
