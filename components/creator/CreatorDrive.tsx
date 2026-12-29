"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  Folder,
  FolderPlus,
  LoaderCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { createPortal } from "react-dom";
import { supabase } from "@/lib/supabase/browser";
import CreatorPdfViewer from "./CreatorPdfViewer";
import CreatorDriveSecurityDialog, {
  type DriveFolderAccessPolicy,
  type DriveFolderDownloadPolicy,
} from "./CreatorDriveSecurityDialog";

type DriveFolder = {
  id: string;
  parent_id: string | null;
  name: string;
  color: string;
  created_at: string;
  access_policy: DriveFolderAccessPolicy;
  download_policy: DriveFolderDownloadPolicy;
};

type DriveFile = {
  id: string;
  folder_id: string | null;
  object_path: string;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number | string;
  created_at: string;
};

type DeleteTarget =
  | { type: "folder"; folder: DriveFolder }
  | { type: "file"; file: DriveFile };

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const FILES_PER_PAGE = 17
const FOLDER_COLORS = [
  "#8b929b", "#f28b4b", "#e4b83e", "#56a36a", "#3fa6a0",
  "#4c9fd6", "#8068d8", "#d86cae", "#df6b6b",
];

function formatSize(bytes: number) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

function getFolderSaveErrorMessage(error: unknown) {
  const dbError = error && typeof error === "object"
    ? error as { code?: string; message?: string }
    : {};
  const code = dbError.code ?? "";
  const message = (dbError.message ?? "").toLowerCase();

  if (code === "23505") return "Ya existe una carpeta con ese nombre en esta ubicación.";
  if (code === "23514" && message.includes("max_five_child")) return "Cada carpeta puede contener como máximo cinco minicarpetas.";
  if (code === "23514") return "El nombre o el color de la carpeta no es válido.";
  if (code === "42501") return "Supabase no autorizó esta operación. Comprueba que sigues conectado con tu cuenta.";
  if (code === "42P01" || code === "42703" || code === "PGRST204" || code === "PGRST200") {
    return "La estructura del Drive está desactualizada. Ejecuta las migraciones de Supabase y vuelve a intentarlo.";
  }
  if (code === "28000" || code === "PGRST301") return "Tu sesión caducó. Inicia sesión nuevamente.";
  return "No se pudo guardar la carpeta. Revisa tu conexión e inténtalo de nuevo.";
}

async function loadAllDriveFiles(ownerId: string) {
  const allFiles: DriveFile[] = [];
  const batchSize = 1000;

  for (let offset = 0; ; offset += batchSize) {
    const { data, error } = await supabase
      .from("creator_drive_files")
      .select("id,folder_id,object_path,original_filename,mime_type,file_size_bytes,created_at")
      .eq("owner_id", ownerId)
      .eq("upload_status", "uploaded")
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(offset, offset + batchSize - 1);

    if (error) return { data: null, error };
    const batch = (data ?? []) as DriveFile[];
    allFiles.push(...batch);
    if (batch.length < batchSize) break;
  }

  return { data: allFiles, error: null };
}

function safeStorageFilename(filename: string) {
  const withoutExtension = filename.toLowerCase().endsWith(".pdf")
    ? filename.slice(0, -4)
    : filename;
  const base = withoutExtension
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 110) || "documento";
  return base + ".pdf";
}

function documentMime(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (extension !== "pdf") return "";
  if (file.type && file.type !== "application/octet-stream" && file.type !== "application/pdf") return "";
  return "application/pdf";
}

function DriveFolderIcon({ color, size = "h-5 w-5" }: { color: string; size?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={size + " shrink-0"}>
      <path
        d="M3.2 7.1A2.1 2.1 0 0 1 5.3 5h4.1l2 2h7.3a2.1 2.1 0 0 1 2.1 2.1v8.8a2.1 2.1 0 0 1-2.1 2.1H5.3a2.1 2.1 0 0 1-2.1-2.1z"
        fill={color}
        fillOpacity="0.82"
        stroke={color}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PulsatingDots({ label }: { label: string }) {
  const delays = ["0ms", "160ms", "320ms"];
  return (
    <div role="status" aria-live="polite" aria-label={label} className="flex flex-col items-center justify-center gap-2">
      <span aria-hidden="true" className="flex items-center gap-2.5">
        {delays.map((delay, index) => (
          <span
            key={delay}
            style={{ animationDelay: delay, animationDuration: "900ms" }}
            className={"animate-pulse rounded-full " + (index === 0 ? "h-3 w-3 bg-[#e2e2e2]" : "h-2.5 w-2.5 bg-[#858585]")}
          />
        ))}
      </span>
      <span className="text-[11px] font-medium text-[#858585]">{label}</span>
    </div>
  );
}

function PdfFileIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5 shrink-0">
      <rect x="1" y="1" width="18" height="18" rx="2.5" fill="#ef4444" />
      <text
        x="10"
        y="12.4"
        textAnchor="middle"
        fill="#ffffff"
        fontSize="5.3"
        fontWeight="800"
        fontFamily="Arial, sans-serif"
        letterSpacing="-.1"
      >
        PDF
      </text>
    </svg>
  );
}

function uploadPdfWithProgress(
  signedUrl: string,
  file: File,
  onProgress: (percent: number) => void,
  onRequest: (request: XMLHttpRequest) => void,
  auth: { apiKey: string; accessToken: string },
) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", signedUrl, true);
    request.setRequestHeader("Content-Type", "application/pdf");
    request.setRequestHeader("apikey", auth.apiKey);
    request.setRequestHeader("Authorization", "Bearer " + auth.accessToken);
    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
    });
    request.addEventListener("load", () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new Error("No se pudo transferir el PDF al almacenamiento."));
    });
    request.addEventListener("error", () => reject(new Error("Se interrumpió la conexión durante la subida.")));
    request.addEventListener("abort", () => reject(new DOMException("La subida fue cancelada.", "AbortError")));
    onRequest(request);
    request.send(file);
  });
}

export default function CreatorDrive() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [folders, setFolders] = useState<DriveFolder[]>([]);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [nestedFoldersSupported, setNestedFoldersSupported] = useState(true);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [folderColor, setFolderColor] = useState(FOLDER_COLORS[1]);
  const [folderParentId, setFolderParentId] = useState<string | null>(null);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [openMenuFolderId, setOpenMenuFolderId] = useState<string | null>(null);
  const [folderMenuPosition, setFolderMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const [busyFolderId, setBusyFolderId] = useState<string | null>(null);
  const [busyFileId, setBusyFileId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deletingItem, setDeletingItem] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [duplicateDialogOpen, setDuplicateDialogOpen] = useState(false);
  const [duplicateChoice, setDuplicateChoice] = useState<"replace" | "keep" | null>(null);
  const [pendingUploadFiles, setPendingUploadFiles] = useState<File[]>([]);
  const [duplicateFileNames, setDuplicateFileNames] = useState<string[]>([]);
  const [viewerFile, setViewerFile] = useState<DriveFile | null>(null);
  const [viewerUrl, setViewerUrl] = useState("");
  const [viewerLoading, setViewerLoading] = useState(false);
  const [viewerError, setViewerError] = useState("");
  const viewerScrollRef = useRef<HTMLElement>(null);
  const viewerCloseRequestRef = useRef<(() => void) | null>(null);
  const registerViewerCloseRequest = useCallback((handler: (() => void) | null) => {
    viewerCloseRequestRef.current = handler;
  }, []);
  const [fileViewCounts, setFileViewCounts] = useState<Record<string, number>>({});
  const [securityFolder, setSecurityFolder] = useState<DriveFolder | null>(null);
  const [securitySaving, setSecuritySaving] = useState(false);
  const [securityError, setSecurityError] = useState("");
  const [uploadPanelOpen, setUploadPanelOpen] = useState(false);
  const [uploadPanelExpanded, setUploadPanelExpanded] = useState(true);
  const [uploadPanelDone, setUploadPanelDone] = useState(false);
  const [uploadTotal, setUploadTotal] = useState(0);
  const [uploadCompleted, setUploadCompleted] = useState(0);
  const [uploadCurrentFile, setUploadCurrentFile] = useState("");
  const [uploadPanelError, setUploadPanelError] = useState("");
  const [uploadStage, setUploadStage] = useState("Iniciando la subida…");
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadCurrentBytes, setUploadCurrentBytes] = useState(0);
  const [uploadCurrentVersion, setUploadCurrentVersion] = useState(1);
  const [uploadCompressionSummary, setUploadCompressionSummary] = useState("");
  const [uploadWasCancelled, setUploadWasCancelled] = useState(false);
  const uploadRequestRef = useRef<XMLHttpRequest | null>(null);
  const uploadInspectAbortRef = useRef<AbortController | null>(null);
  const uploadCancelledRef = useRef(false);

  useEffect(() => {
    if (!viewerFile) return;

    const body = document.body;
    const root = document.documentElement;
    const previousBodyOverflow = body.style.overflow;
    const previousRootOverflow = root.style.overflow;
    const previousBodyOverscroll = body.style.overscrollBehavior;
    const previousRootOverscroll = root.style.overscrollBehavior;

    body.style.overflow = "hidden";
    root.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";
    root.style.overscrollBehavior = "none";

    return () => {
      body.style.overflow = previousBodyOverflow;
      root.style.overflow = previousRootOverflow;
      body.style.overscrollBehavior = previousBodyOverscroll;
      root.style.overscrollBehavior = previousRootOverscroll;
    };
  }, [viewerFile]);

  const loadDrive = useCallback(async (knownUserId?: string) => {
    setLoading(true);
    setError("");

    let currentUserId = knownUserId ?? userId;
    if (!currentUserId) {
      const { data, error: authError } = await supabase.auth.getUser();
      if (authError || !data.user) {
        console.warn("[CreatorDrive] User session unavailable.", authError);
        setLoading(false);
        return;
      }
      currentUserId = data.user.id;
      setUserId(currentUserId);
    }

    const [folderResult, fileResult] = await Promise.all([
      supabase.from("creator_drive_folders")
        .select("id,parent_id,name,color,created_at,access_policy,download_policy")
        .eq("owner_id", currentUserId)
        .order("created_at", { ascending: true }),
      loadAllDriveFiles(currentUserId),
    ]);

    let loadedFolders = (folderResult.data ?? []) as DriveFolder[];
    const supportsNestedFolders = !folderResult.error;

    // Keep existing root folders available on projects where the nested-folder
    // migration has not reached the database yet. Do not expose DB errors in UI.
    if (folderResult.error) {
      console.warn("[CreatorDrive] Folder query failed; trying legacy folder schema.", folderResult.error);
      const legacyFolderResult = await supabase.from("creator_drive_folders")
        .select("id,name,color,created_at")
        .eq("owner_id", currentUserId)
        .order("created_at", { ascending: true });

      if (legacyFolderResult.error) {
        console.error("[CreatorDrive] Could not load folders.", legacyFolderResult.error);
        loadedFolders = [];
      } else {
        loadedFolders = (legacyFolderResult.data ?? []).map((folder) => ({
          ...folder,
          parent_id: null,
          access_policy: "professor_only" as const,
          download_policy: "nobody" as const,
        })) as DriveFolder[];
      }
    }

    if (fileResult.error) {
      console.error("[CreatorDrive] Could not load PDF documents.", fileResult.error);
    }

    setNestedFoldersSupported(supportsNestedFolders);
    setFolders(loadedFolders);
    if (!fileResult.error) setFiles((fileResult.data ?? []) as DriveFile[]);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      void loadDrive();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [loadDrive]);

  const selectedFolder = folders.find((folder) => folder.id === selectedFolderId) ?? null;
  const rootFolders = useMemo(
    () => folders.filter((folder) => folder.parent_id === null),
    [folders],
  );
  const childFolders = useMemo(
    () => selectedFolderId ? folders.filter((folder) => folder.parent_id === selectedFolderId) : [],
    [folders, selectedFolderId],
  );
  const childFolderLimitReached = childFolders.length >= 5;
  const selectedFolderPath = useMemo(() => {
    if (!selectedFolderId) return "";
    const path: string[] = [];
    let current = folders.find((folder) => folder.id === selectedFolderId) ?? null;
    while (current) {
      path.unshift(current.name);
      current = current.parent_id
        ? folders.find((folder) => folder.id === current?.parent_id) ?? null
        : null;
    }
    return path.join(" / ");
  }, [folders, selectedFolderId]);
  const visibleFiles = useMemo(
    () => files.filter((file) => file.folder_id === selectedFolderId),
    [files, selectedFolderId],
  );
  const pageCount = Math.max(1, Math.ceil(visibleFiles.length / FILES_PER_PAGE));
  const effectivePage = Math.min(currentPage, pageCount);
  const pageFiles = useMemo(
    () => visibleFiles.slice((effectivePage - 1) * FILES_PER_PAGE, effectivePage * FILES_PER_PAGE),
    [visibleFiles, effectivePage],
  );

  const pageFileIds = pageFiles.map((file) => file.id).join("|");

  useEffect(() => {
    if (!userId || !pageFileIds) return;

    let cancelled = false;
    const ids = pageFileIds.split("|");
    const loadFileViewCounts = async () => {
      try {
        const { data, error: countError } = await supabase.rpc("get_creator_drive_file_view_counts", {
          p_file_ids: ids,
        });
        if (cancelled) return;
        if (countError) {
          console.warn("[CreatorDrive] Could not load student PDF view counts.", countError);
          return;
        }
        const rows = (data ?? []) as Array<{
          file_id: string;
          view_count: number | string | null;
        }>;
        const next: Record<string, number> = {};
        rows.forEach((row) => {
          next[row.file_id] = Number(row.view_count ?? 0);
        });
        setFileViewCounts(next);
      } catch (countError) {
        if (!cancelled) console.warn("[CreatorDrive] Could not load student PDF view counts.", countError);
      }
    };

    void loadFileViewCounts();
    return () => {
      cancelled = true;
    };
  }, [userId, pageFileIds]);

  const folderCounts = useMemo(() => {
    const counts = new Map<string, number>();
    files.forEach((file) => {
      if (file.folder_id) counts.set(file.folder_id, (counts.get(file.folder_id) ?? 0) + 1);
    });
    return counts;
  }, [files]);

  const activeRootFolderId = useMemo(() => {
    if (!selectedFolderId) return null;
    let current = folders.find((folder) => folder.id === selectedFolderId) ?? null;
    while (current?.parent_id) {
      current = folders.find((folder) => folder.id === current?.parent_id) ?? null;
    }
    return current?.id ?? null;
  }, [folders, selectedFolderId]);

  function toggleFolderMenu(folderId: string, anchor: HTMLButtonElement) {
    if (openMenuFolderId === folderId) {
      setOpenMenuFolderId(null);
      setFolderMenuPosition(null);
      return;
    }

    const rect = anchor.getBoundingClientRect();
    const menuWidth = 192;
    const menuHeight = 138;
    const gap = 8;
    const bottomWouldClip = rect.bottom + menuHeight + gap > window.innerHeight - 12;
    const canFitAbove = rect.top >= menuHeight + gap + 12;
    const placeAbove = bottomWouldClip && canFitAbove;
    const top = placeAbove
      ? rect.top - menuHeight - gap
      : Math.max(12, Math.min(window.innerHeight - menuHeight - 12, rect.bottom + gap));
    const left = Math.max(12, Math.min(window.innerWidth - menuWidth - 12, rect.right - menuWidth));

    setFolderMenuPosition({ top, left });
    setOpenMenuFolderId(folderId);
  }

  function selectFolder(folderId: string | null) {
    setCurrentPage(1);
    setSelectedFolderId(folderId);
    setOpenMenuFolderId(null);
    setFolderMenuPosition(null);
  }

  function openCreateFolder(parentId: string | null) {
    setError("");
    setFolderParentId(parentId);
    setEditingFolderId(null);
    setFolderName("");
    setFolderColor(FOLDER_COLORS[1]);
    setOpenMenuFolderId(null);
    setFolderMenuPosition(null);
    setFolderModalOpen(true);
  }

  function openEditFolder(folder: DriveFolder) {
    setFolderParentId(folder.parent_id);
    setEditingFolderId(folder.id);
    setFolderName(folder.name);
    setFolderColor(folder.color);
    setOpenMenuFolderId(null);
    setFolderMenuPosition(null);
    setFolderModalOpen(true);
  }

  function openFolderSecurity(folder: DriveFolder) {
    setSecurityError("");
    setSecurityFolder(folder);
    setOpenMenuFolderId(null);
    setFolderMenuPosition(null);
  }

  async function saveFolderSecurity(
    accessPolicy: DriveFolderAccessPolicy,
    downloadPolicy: DriveFolderDownloadPolicy,
  ) {
    if (!userId || !securityFolder || securitySaving) return;
    setSecuritySaving(true);
    setSecurityError("");

    const { data, error: updateError } = await supabase
      .from("creator_drive_folders")
      .update({ access_policy: accessPolicy, download_policy: downloadPolicy })
      .eq("id", securityFolder.id)
      .eq("owner_id", userId)
      .select("id,access_policy,download_policy")
      .single();

    if (updateError || !data) {
      setSecurityError("No se pudieron guardar los cambios. Inténtalo de nuevo.");
      setSecuritySaving(false);
      return;
    }

    setFolders((current) => current.map((folder) => folder.id === securityFolder.id
      ? { ...folder, access_policy: data.access_policy, download_policy: data.download_policy }
      : folder));
    setSecurityFolder(null);
    setSecuritySaving(false);
  }

  function closeFolderModal() {
    if (creatingFolder) return;
    setFolderModalOpen(false);
    setEditingFolderId(null);
    setFolderParentId(null);
    setFolderName("");
  }

  async function saveFolder() {
    const normalizedName = folderName.trim();
    if (creatingFolder || normalizedName.length < 1 || normalizedName.length > 60) return;

    setCreatingFolder(true);
    setError("");

    try {
      let currentUserId = userId;
      if (!currentUserId) {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError || !authData.user) {
          throw Object.assign(new Error("authentication_required"), { code: "28000" });
        }
        currentUserId = authData.user.id;
        setUserId(currentUserId);
      }

      if (!editingFolderId && folderParentId && !nestedFoldersSupported) {
        throw Object.assign(new Error("nested_folder_schema_unavailable"), { code: "PGRST204" });
      }

      if (!editingFolderId && folderParentId) {
        const childCount = folders.filter((folder) => folder.parent_id === folderParentId).length;
        if (childCount >= 5) {
          throw Object.assign(new Error("creator_drive_max_five_child_folders"), { code: "23514" });
        }
        if (!folders.some((folder) => folder.id === folderParentId)) {
          throw Object.assign(new Error("creator_drive_parent_folder_not_loaded"), { code: "42501" });
        }
      }

      const fullFolderSelection = "id,parent_id,name,color,created_at,access_policy,download_policy";
      const legacyFolderSelection = "id,name,color,created_at";
      const responseSelection = nestedFoldersSupported ? fullFolderSelection : legacyFolderSelection;

      if (editingFolderId) {
        const { data, error: updateError } = await supabase
          .from("creator_drive_folders")
          .update({ name: normalizedName, color: folderColor })
          .eq("id", editingFolderId)
          .eq("owner_id", currentUserId)
          .select(responseSelection)
          .single();

        if (updateError || !data) throw updateError ?? new Error("folder_update_returned_no_row");

        const returnedFolder = data as unknown as Partial<DriveFolder> & Pick<DriveFolder, "id" | "name" | "color" | "created_at">;
        const updatedFolder: DriveFolder = {
          id: returnedFolder.id,
          parent_id: nestedFoldersSupported ? folderParentId : null,
          name: returnedFolder.name,
          color: returnedFolder.color,
          created_at: returnedFolder.created_at,
          access_policy: returnedFolder.access_policy ?? "professor_only",
          download_policy: returnedFolder.download_policy ?? "nobody",
        };
        setFolders((current) => current.map((folder) => folder.id === editingFolderId ? updatedFolder : folder));
      } else {
        const folderPayload: {
          owner_id: string;
          name: string;
          color: string;
          parent_id?: string | null;
          access_policy?: DriveFolderAccessPolicy;
          download_policy?: DriveFolderDownloadPolicy;
        } = {
          owner_id: currentUserId,
          name: normalizedName,
          color: folderColor,
        };

        if (nestedFoldersSupported) folderPayload.parent_id = folderParentId;

        // Minicarpetas inherit the parent's permissions.
        if (folderParentId) {
          const parentFolder = folders.find((folder) => folder.id === folderParentId);
          if (!parentFolder) throw Object.assign(new Error("creator_drive_parent_folder_not_loaded"), { code: "42501" });
          folderPayload.access_policy = parentFolder.access_policy;
          folderPayload.download_policy = parentFolder.download_policy;
        }

        const { data, error: insertError } = await supabase
          .from("creator_drive_folders")
          .insert(folderPayload)
          .select(responseSelection)
          .single();

        if (insertError || !data) throw insertError ?? new Error("folder_insert_returned_no_row");

        const returnedFolder = data as unknown as Partial<DriveFolder> & Pick<DriveFolder, "id" | "name" | "color" | "created_at">;
        const createdFolder: DriveFolder = {
          id: returnedFolder.id,
          parent_id: nestedFoldersSupported ? folderParentId : null,
          name: returnedFolder.name,
          color: returnedFolder.color,
          created_at: returnedFolder.created_at,
          access_policy: returnedFolder.access_policy ?? folderPayload.access_policy ?? "professor_only",
          download_policy: returnedFolder.download_policy ?? folderPayload.download_policy ?? "nobody",
        };

        setFolders((current) => [...current, createdFolder]);
        // Newly created root folders open; minicarpetas remain inside their parent.
        selectFolder(folderParentId ?? createdFolder.id);
      }

      setFolderModalOpen(false);
      setEditingFolderId(null);
      setFolderParentId(null);
      setFolderName("");
      setFolderColor(FOLDER_COLORS[1]);
    } catch (folderError) {
      console.error("[CreatorDrive] Folder save failed.", folderError);
      setError(getFolderSaveErrorMessage(folderError));
    } finally {
      setCreatingFolder(false);
    }
  }

  async function deleteFolder(folder: DriveFolder): Promise<boolean> {
    if (!userId || busyFolderId) return false;

    const folderIds = new Set<string>([folder.id]);
    let foundMore = true;
    while (foundMore) {
      foundMore = false;
      folders.forEach((candidate) => {
        if (candidate.parent_id && folderIds.has(candidate.parent_id) && !folderIds.has(candidate.id)) {
          folderIds.add(candidate.id);
          foundMore = true;
        }
      });
    }

    setBusyFolderId(folder.id);
    setOpenMenuFolderId(null);
    setFolderMenuPosition(null);
    setError("");

    const folderIdList = Array.from(folderIds);
    const objectPaths: string[] = [];
    let offset = 0;
    const pageSize = 1000;

    while (true) {
      const { data: fileRows, error: fileRowsError } = await supabase
        .from("creator_drive_files")
        .select("object_path")
        .eq("owner_id", userId)
        .eq("upload_status", "uploaded")
        .in("folder_id", folderIdList)
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .range(offset, offset + pageSize - 1);

      if (fileRowsError) {
        setError("No se pudieron preparar los PDF de la carpeta para eliminarlos.");
        setBusyFolderId(null);
        return false;
      }

      (fileRows ?? []).forEach((row) => objectPaths.push(row.object_path));
      if (!fileRows || fileRows.length < pageSize) break;
      offset += pageSize;
    }

    for (let index = 0; index < objectPaths.length; index += 100) {
      const { error: storageError } = await supabase.storage
        .from("creator-drive")
        .remove(objectPaths.slice(index, index + 100));
      if (storageError) {
        setError("No se pudieron eliminar los PDF de la carpeta. No se eliminó la carpeta.");
        setBusyFolderId(null);
        return false;
      }
    }

    const { error: deleteError } = await supabase
      .from("creator_drive_folders")
      .delete()
      .eq("id", folder.id)
      .eq("owner_id", userId);

    if (deleteError) {
      setError("No se pudo eliminar la carpeta.");
      setBusyFolderId(null);
      return false;
    }

    setFolders((current) => current.filter((item) => !folderIds.has(item.id)));
    setFiles((current) => current.filter((item) => item.folder_id === null || !folderIds.has(item.folder_id)));
    if (selectedFolderId && folderIds.has(selectedFolderId)) {
      selectFolder(folder.parent_id);
    }
    setBusyFolderId(null);
    return true;
  }

  function findDuplicate(file: File) {
    const normalizedName = file.name.trim().toLocaleLowerCase("es");
    return files.find((existing) =>
      existing.folder_id === selectedFolderId
      && existing.original_filename.trim().toLocaleLowerCase("es") === normalizedName
    ) ?? null;
  }

  async function handleFileSelection(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!selected.length || !userId || uploading) return;

    const invalid = selected.find((file) => !documentMime(file) || file.size <= 0 || file.size > MAX_FILE_BYTES);
    if (invalid) {
      setError(invalid.size > MAX_FILE_BYTES
        ? "Cada documento debe pesar máximo 15 MB."
        : "Solo se permiten documentos PDF.");
      return;
    }

    for (const file of selected) {
      const header = await file.slice(0, 1024).text();
      if (!header.includes("%PDF-")) {
        setError("El archivo " + file.name + " no parece ser un PDF válido.");
        return;
      }
    }

    const duplicates = selected
      .filter((file) => findDuplicate(file))
      .map((file) => file.name);

    if (duplicates.length > 0) {
      setPendingUploadFiles(selected);
      setDuplicateFileNames(Array.from(new Set(duplicates)));
      setDuplicateChoice(null);
      setDuplicateDialogOpen(true);
      return;
    }

    await performUpload(selected, "keep");
  }

  function resolveDuplicateChoice(choice: "replace" | "keep" | "cancel") {
    if (choice === "cancel") {
      setDuplicateDialogOpen(false);
      setPendingUploadFiles([]);
      setDuplicateFileNames([]);
      setDuplicateChoice(null);
      return;
    }
    setDuplicateChoice(choice);
  }

  function confirmDuplicateUpload() {
    const selected = pendingUploadFiles;
    const choice = duplicateChoice;
    setDuplicateDialogOpen(false);
    setPendingUploadFiles([]);
    setDuplicateFileNames([]);
    setDuplicateChoice(null);
    if (!choice || selected.length === 0) return;
    void performUpload(selected, choice);
  }

  function cancelUpload() {
    if (!uploading) return;
    uploadCancelledRef.current = true;
    uploadInspectAbortRef.current?.abort();
    uploadRequestRef.current?.abort();
    setUploadStage("Cancelando subida…");
  }

  async function performUpload(selected: File[], duplicateMode: "replace" | "keep") {
    if (!selected.length || !userId || uploading) return;

    uploadCancelledRef.current = false;
    setUploading(true);
    setError("");
    setUploadPanelOpen(true);
    setUploadPanelExpanded(true);
    setUploadPanelDone(false);
    setUploadWasCancelled(false);
    setUploadTotal(selected.length);
    setUploadCompleted(0);
    setUploadCurrentFile(selected[0]?.name ?? "");
    setUploadCurrentBytes(selected[0]?.size ?? 0);
    setUploadCurrentVersion(1);
    setUploadPanelError("");
    setUploadStage("Analizando PDF…");
    setUploadPercent(0);
    setCurrentPage(1);

    let completed = 0;
    let uploadFailureMessage = "";
    let wasCancelled = false;

    for (const file of selected) {
      if (uploadCancelledRef.current) {
        wasCancelled = true;
        break;
      }

      const replacement = duplicateMode === "replace" ? findDuplicate(file) : null;
      const existingVersions = files.filter((candidate) =>
        candidate.folder_id === selectedFolderId
        && candidate.original_filename.trim().toLocaleLowerCase("es") === file.name.trim().toLocaleLowerCase("es")
      ).length;
      setUploadCurrentFile(file.name);
      setUploadCurrentVersion(existingVersions + 1);
      setUploadCurrentBytes(file.size);
      setUploadCompressionSummary("");
      setUploadPercent(0);

      const fileId = crypto.randomUUID();
      const mimeType = "application/pdf";
      const filename = safeStorageFilename(file.name);
      const objectPath = userId + "/" + fileId + "/" + filename;
      let inserted = false;

      try {
        // Inspect the PDF on the same-origin server. It parses the file with
        // PDF.js (scripting/XFA disabled), rejects active JS/embedded files,
        // and rewrites the object table when a smaller result is possible.
        setUploadStage("Revisando seguridad y optimizando PDF…");
        const uploadInspectController = new AbortController();
        uploadInspectAbortRef.current = uploadInspectController;
        const inspectionForm = new FormData();
        inspectionForm.append("file", file);
        const inspectionResponse = await fetch("/api/creator/drive/inspect", {
          method: "POST",
          body: inspectionForm,
          signal: uploadInspectController.signal,
        });
        uploadInspectAbortRef.current = null;

        if (!inspectionResponse.ok) {
          const issue = await inspectionResponse.json().catch(() => null) as { error?: string } | null;
          throw new Error(issue?.error || "No se pudo revisar el PDF.");
        }
        if (inspectionResponse.headers.get("X-PDF-Security-Check") !== "passed") {
          throw new Error("No se pudo completar la revisión de seguridad del PDF.");
        }
        const originalBytes = Number(inspectionResponse.headers.get("X-PDF-Original-Bytes") ?? file.size);
        const savingsBytes = Number(inspectionResponse.headers.get("X-PDF-Savings-Bytes") ?? 0);
        const savingsPercent = Number(inspectionResponse.headers.get("X-PDF-Savings-Percent") ?? 0);
        const optimizationReason = inspectionResponse.headers.get("X-PDF-Optimization-Reason");
        const preparedBlob = await inspectionResponse.blob();
        const preparedFile = new File([preparedBlob], file.name, {
          type: "application/pdf",
          lastModified: file.lastModified,
        });
        setUploadCurrentBytes(preparedFile.size);

        const compressionSummary = savingsBytes > 0
          ? "Sin pérdida: " + formatSize(originalBytes) + " → " + formatSize(preparedFile.size) + " (" + savingsPercent.toFixed(1) + "% menos)."
          : optimizationReason === "signed"
            ? "PDF firmado: se conserva el original (" + formatSize(preparedFile.size) + ")."
            : optimizationReason === "interactive_form"
              ? "Formulario rellenable: se conserva el original (" + formatSize(preparedFile.size) + ")."
              : optimizationReason === "color_managed"
                ? "PDF con perfil de color/CMYK/PDF-A: se conserva el original (" + formatSize(preparedFile.size) + ")."
                : optimizationReason === "tagged_document"
                  ? "PDF accesible/etiquetado: se conserva el original (" + formatSize(preparedFile.size) + ")."
                  : "No hubo ahorro sin pérdida; se conserva el original (" + formatSize(preparedFile.size) + ").";
        const optimizationFailed = optimizationReason === "optimization_failed";
        // A failed optional optimization is silent: the validated original is
        // still uploaded normally, without exposing an internal processing detail.
        setUploadCompressionSummary(optimizationFailed ? "" : compressionSummary);
        setUploadStage(
          optimizationFailed
            ? "PDF listo para subir"
            : savingsBytes > 0
              ? "Compresión sin pérdida completada"
              : "PDF revisado y listo"
        );

        if (uploadCancelledRef.current) {
          wasCancelled = true;
          break;
        }

        const { error: insertError } = await supabase.from("creator_drive_files").insert({
          id: fileId,
          owner_id: userId,
          folder_id: selectedFolderId,
          bucket_id: "creator-drive",
          object_path: objectPath,
          original_filename: file.name.slice(0, 180),
          mime_type: mimeType,
          file_size_bytes: preparedFile.size,
          upload_status: "awaiting_upload",
        });
        if (insertError) throw insertError;
        inserted = true;

        const reserveResult = replacement
          ? await supabase.rpc("reserve_creator_drive_replacement", {
              p_file_id: fileId,
              p_replace_file_id: replacement.id,
            })
          : await supabase.rpc("reserve_creator_drive_upload", { p_file_id: fileId });
        if (reserveResult.error) throw reserveResult.error;

        const { data: signedUpload, error: signedError } = await supabase.storage
          .from("creator-drive")
          .createSignedUploadUrl(objectPath);
        if (signedError || !signedUpload?.signedUrl) {
          throw signedError ?? new Error("No se pudo preparar la carga del documento.");
        }

        const { data: authData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !authData.session?.access_token) {
          throw new Error("Tu sesión expiró. Inicia sesión nuevamente.");
        }

        if (uploadCancelledRef.current) {
          wasCancelled = true;
          throw new DOMException("La subida fue cancelada.", "AbortError");
        }

        setUploadStage("Subiendo " + (completed + 1) + " de " + selected.length + "…");
        await uploadPdfWithProgress(
          signedUpload.signedUrl,
          preparedFile,
          (percent) => {
            setUploadPercent(percent);
          },
          (request) => {
            uploadRequestRef.current = request;
          },
          {
            apiKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
            accessToken: authData.session.access_token,
          },
        );
        uploadRequestRef.current = null;

        if (uploadCancelledRef.current) {
          wasCancelled = true;
          throw new DOMException("La subida fue cancelada.", "AbortError");
        }

        const { error: completeError } = await supabase.rpc("complete_creator_drive_upload", { p_file_id: fileId });
        if (completeError) throw completeError;

        if (replacement) {
          const { error: removeOldError } = await supabase.storage
            .from("creator-drive")
            .remove([replacement.object_path]);
          if (!removeOldError) {
            const { error: deleteOldRowError } = await supabase
              .from("creator_drive_files")
              .delete()
              .eq("id", replacement.id)
              .eq("owner_id", userId);
            if (deleteOldRowError) {
              uploadFailureMessage = "La nueva versión se subió, pero no se pudo retirar el registro anterior.";
            }
          } else {
            uploadFailureMessage = "La nueva versión se subió, pero la versión anterior no se pudo retirar.";
          }
        }

        completed += 1;
        setUploadCompleted(completed);
        setUploadPercent(100);
      } catch (uploadError) {
        uploadInspectAbortRef.current = null;
        uploadRequestRef.current = null;
        const aborted = uploadCancelledRef.current
          || (uploadError instanceof DOMException && uploadError.name === "AbortError");

        if (inserted) {
          // An interrupted XHR can leave an object on Storage even if the
          // browser never received its success response. Always clean the path.
          await supabase.storage.from("creator-drive").remove([objectPath]).catch(() => undefined);
          await supabase.from("creator_drive_files").delete().eq("id", fileId).eq("owner_id", userId);
        }

        if (aborted) {
          wasCancelled = true;
        } else {
          uploadFailureMessage = uploadError instanceof Error
            ? uploadError.message.includes("creator_drive_storage_quota_exceeded")
              ? "No hay espacio suficiente para completar la subida."
              : uploadError.message
            : "No se pudo completar la subida. Inténtalo de nuevo.";
        }
        break;
      }
    }

    uploadInspectAbortRef.current = null;
    uploadRequestRef.current = null;
    setUploading(false);
    setUploadPanelDone(true);
    setUploadWasCancelled(wasCancelled);
    setUploadStage(wasCancelled ? "Subida cancelada" : uploadFailureMessage ? "No se pudo completar la subida" : "Subida completada");
    setUploadPanelError(uploadFailureMessage);
    await loadDrive(userId);
  }

  async function openPdf(file: DriveFile) {
    setViewerFile(file);
    setViewerUrl("");
    setViewerError("");
    setViewerLoading(true);

    // Same-origin delivery with Content-Disposition: inline avoids the browser
    // blocking a private Supabase Storage origin inside the PDF iframe.
    const inlineUrl = "/api/creator/drive/" + encodeURIComponent(file.id);
    try {
      const response = await fetch(inlineUrl, { method: "HEAD", cache: "no-store" });
      if (!response.ok) {
        setViewerError("No se pudo abrir este PDF. Comprueba tu sesión e inténtalo de nuevo.");
        setViewerLoading(false);
        return;
      }
      setViewerUrl(inlineUrl);
      setViewerLoading(false);
    } catch {
      setViewerError("No se pudo conectar con el visor del documento.");
      setViewerLoading(false);
    }
  }

  function closePdfViewer() {
    setViewerFile(null);
    setViewerUrl("");
    setViewerError("");
    setViewerLoading(false);
  }

  async function downloadFile(file: DriveFile) {
    if (busyFileId) return;
    setBusyFileId(file.id);
    setError("");
    const { data, error: urlError } = await supabase.storage
      .from("creator-drive")
      .createSignedUrl(file.object_path, 5 * 60);

    if (urlError || !data?.signedUrl) {
      setError("No se pudo preparar la descarga del documento.");
      setBusyFileId(null);
      return;
    }

    const anchor = document.createElement("a");
    anchor.href = data.signedUrl;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.download = file.original_filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setBusyFileId(null);
  }

  async function deleteFile(file: DriveFile): Promise<boolean> {
    if (!userId || busyFileId) return false;
    setBusyFileId(file.id);
    setError("");
    const { error: storageError } = await supabase.storage.from("creator-drive").remove([file.object_path]);
    if (storageError) {
      setError("No se pudo eliminar el archivo del almacenamiento.");
      setBusyFileId(null);
      return false;
    }

    const { error: rowError } = await supabase
      .from("creator_drive_files")
      .delete()
      .eq("id", file.id)
      .eq("owner_id", userId);
    if (rowError) {
      setError("El archivo se retiró del almacenamiento, pero no se pudo limpiar su registro. Actualiza la biblioteca.");
      setBusyFileId(null);
      return false;
    }

    setFiles((current) => current.filter((item) => item.id !== file.id));
    setBusyFileId(null);
    return true;
  }

  function requestDeleteFolder(folder: DriveFolder) {
    setOpenMenuFolderId(null);
    setFolderMenuPosition(null);
    setDeleteTarget({ type: "folder", folder });
  }

  function requestDeleteFile(file: DriveFile) {
    setDeleteTarget({ type: "file", file });
  }

  async function confirmDeleteTarget() {
    if (!deleteTarget || deletingItem) return;
    setDeletingItem(true);
    const success = deleteTarget.type === "folder"
      ? await deleteFolder(deleteTarget.folder)
      : await deleteFile(deleteTarget.file);
    setDeletingItem(false);
    if (success) setDeleteTarget(null);
  }

  function renderFolderMenu(folder: DriveFolder) {
    if (openMenuFolderId !== folder.id || !folderMenuPosition) return null;
    return createPortal(
      <div
        style={{ top: folderMenuPosition.top, left: folderMenuPosition.left }}
        className="fixed z-[10090] w-48 overflow-hidden rounded-xl border border-[#383838] bg-[#1c1c1c] py-1 shadow-[0_14px_38px_rgba(0,0,0,.65)]"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => openEditFolder(folder)}
          className="flex w-full items-center gap-3 px-3.5 py-3 text-left text-xs font-semibold text-[#e6e6e6] transition hover:bg-white/[.06]"
        >
          Editar carpeta
        </button>
        <button
          type="button"
          onClick={() => openFolderSecurity(folder)}
          className="flex w-full items-center gap-3 border-t border-[#303030] px-3.5 py-3 text-left text-xs font-semibold text-[#d4ddd6] transition hover:bg-white/[.06]"
        >
          Seguridad
        </button>
        <button
          type="button"
          onClick={() => requestDeleteFolder(folder)}
          disabled={busyFolderId === folder.id}
          className="flex w-full items-center gap-3 border-t border-[#303030] px-3.5 py-3 text-left text-xs font-semibold text-[#e77878] transition hover:bg-[#351d1d] disabled:opacity-50"
        >
          Eliminar carpeta
        </button>
      </div>,
      document.body,
    );
  }

  const hasMainContent = childFolders.length > 0 || visibleFiles.length > 0;

  return (
    <section className="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-none border-0 bg-[#0d0d0d]" aria-label="Materiales privados del profesor">
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-b border-[#2b2b2b] px-4 py-4 sm:px-6">
        {selectedFolderId && (
          <button
            type="button"
            onClick={() => openCreateFolder(selectedFolderId)}
            disabled={!selectedFolder || childFolderLimitReached}
            title={childFolderLimitReached ? "Esta carpeta ya tiene sus cinco minicarpetas" : "Crear una minicarpeta dentro de esta ubicación"}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-[#414141] px-3.5 text-[11px] font-bold text-[#e1e5e1] transition hover:bg-white/[.06] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-4 w-4 text-[#f28b4b]" /> Crear minicarpeta
            <span className="text-[10px] text-[#879189]">{childFolders.length}/5</span>
          </button>
        )}
        <input ref={fileInputRef} type="file" multiple accept=".pdf,application/pdf" onChange={(event) => void handleFileSelection(event)} disabled={uploading || !userId} className="sr-only" />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading || !userId}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-white px-4 text-xs font-extrabold text-[#111] transition hover:bg-[#e7e7e7] disabled:opacity-45"
        >
          <Upload className="h-4 w-4" /> Subir documentos
        </button>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] overflow-hidden lg:grid-cols-[250px_minmax(0,1fr)] lg:grid-rows-1">
        <aside className="max-h-48 overflow-y-auto border-b border-[#2a2a2a] bg-[#101010] p-3 lg:max-h-none lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <div className="mb-2 px-2">
            <p className="text-xs font-extrabold text-[#dce2dc]">Carpetas</p>
          </div>

          {loading ? (
            <div className="flex min-h-[132px] items-center justify-center py-5">
              <PulsatingDots label="Cargando carpetas..." />
            </div>
          ) : rootFolders.length === 0 ? (
            <div className="mt-7 flex flex-col items-center px-3 py-5 text-center">
              <Folder className="h-9 w-9 text-[#656d67]" strokeWidth={1.6} />
              <p className="mt-3 text-xs font-semibold text-[#c6cdc7]">Aún no hay carpetas</p>
              <p className="mt-1 max-w-[190px] text-[11px] leading-5 text-[#7f8981]">Crea tu primera carpeta para organizar los documentos de tus clases.</p>
              <button
                type="button"
                onClick={() => openCreateFolder(null)}
                className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#353535] bg-[#1b1b1b] px-3 text-xs font-bold text-[#d5d9d5] transition hover:bg-[#242424]"
              >
                <Plus className="h-4 w-4 text-[#f28b4b]" strokeWidth={3} /> Crear nueva carpeta
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openCreateFolder(null)}
                className="mb-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#353535] bg-[#1b1b1b] px-3 text-xs font-bold text-[#d5d9d5] transition hover:bg-[#242424]"
              >
                <Plus className="h-4 w-4 text-[#f28b4b]" strokeWidth={3} /> Crear nueva carpeta
              </button>
              <div className="mt-3 space-y-1">
              {rootFolders.map((folder) => {
                const active = activeRootFolderId === folder.id;
                return (
                  <div key={folder.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => selectFolder(folder.id)}
                      style={active ? { backgroundColor: folder.color + "2b" } : undefined}
                      className={"flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-3 pr-10 text-left text-xs font-semibold transition " + (active ? "text-white" : "text-[#a8b0aa] hover:bg-white/[.045] hover:text-white")}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <DriveFolderIcon color={folder.color} />
                        <span className="truncate">{folder.name}</span>
                      </span>
                      <span className={"shrink-0 text-[10px] tabular-nums text-[#7f8982] transition-opacity " + (openMenuFolderId === folder.id ? "opacity-0" : "group-hover:opacity-0")}>{folderCounts.get(folder.id) ?? 0}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(event) => toggleFolderMenu(folder.id, event.currentTarget)}
                      aria-label={"Opciones de " + folder.name}
                      className={"absolute right-2 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-[#d0d5d0] transition hover:bg-white/10 " + (openMenuFolderId === folder.id ? "opacity-100" : "opacity-0 group-hover:opacity-100")}
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                    {renderFolderMenu(folder)}
                  </div>
                );
              })}
              </div>
            </>
          )}
        </aside>

        <div className="flex min-h-0 min-w-0 flex-col overflow-y-auto p-4 sm:p-5">
          {error && <p role="alert" className="mb-3 rounded-lg border border-[#633b3b] bg-[#241414] px-3 py-2 text-xs text-[#edaaaa]">{error}</p>}

          {loading ? (
            <div className="flex min-h-[190px] flex-1 items-center justify-center">
              <PulsatingDots label="Cargando biblioteca..." />
            </div>
          ) : hasMainContent ? (
            <div className="w-full overflow-x-auto">
              <div className="min-w-[760px] bg-[#0d0d0d] text-[#f1f3f1]">
                {selectedFolderId && (
                  <div className="flex items-center gap-2 border-b border-[#262626] px-4 py-3 text-xs font-semibold text-[#c9d0ca]" aria-label="Carpeta actual">
                    <Folder className="h-4 w-4 shrink-0 text-[#858f88]" />
                    <span className="truncate" title={selectedFolderPath}>{selectedFolderPath}</span>
                  </div>
                )}
                <div className="grid grid-cols-[minmax(0,1fr)_100px_170px_110px_76px] items-center gap-3 border-b border-[#303030] bg-transparent px-4 py-3 text-[10px] font-semibold text-[#aab2ac]">
                  <span>Nombre</span>
                  <span className="text-center">Tipo</span>
                  <span>Fecha de modificación</span>
                  <span className="text-right">Tamaño</span>
                  <span aria-hidden="true" />
                </div>

                <div data-drive-folders="persistent">
                {childFolders.map((folder) => (
                  <div key={folder.id} className="group relative grid grid-cols-[minmax(0,1fr)_100px_170px_110px_76px] items-center gap-3 border-b border-[#303030] bg-[#0d0d0d] px-4 py-3 transition hover:bg-[#171717]">
                    <button type="button" onClick={() => selectFolder(folder.id)} className="flex min-w-0 items-center gap-3 text-left">
                      <DriveFolderIcon color={folder.color} size="h-6 w-6" />
                      <span className="truncate text-xs font-semibold text-[#f1f3f1]">{folder.name}</span>
                    </button>
                    <span className="text-center text-xs text-[#aeb7b0]">Carpeta</span>
                    <span className="text-xs text-[#aeb7b0]">{formatDate(folder.created_at)}</span>
                    <span className="text-right text-xs text-[#aeb7b0]">—</span>
                    <div className="relative flex items-center justify-end">
                      <button type="button" onClick={(event) => toggleFolderMenu(folder.id, event.currentTarget)} aria-label={"Opciones de " + folder.name} className={"inline-flex size-8 items-center justify-center rounded-md text-[#aeb7b0] transition hover:bg-white/[.08] hover:text-white " + (openMenuFolderId === folder.id ? "opacity-100" : "opacity-0 group-hover:opacity-100")}>
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                      {renderFolderMenu(folder)}
                    </div>
                  </div>
                ))}
                </div>

                {pageFiles.map((file) => (
                  <div key={file.id} className="grid grid-cols-[minmax(0,1fr)_100px_170px_110px_76px] items-center gap-3 border-b border-[#303030] bg-[#0d0d0d] px-4 py-3 transition hover:bg-[#171717]">
                    <button
                      type="button"
                      onClick={() => void openPdf(file)}
                      className="flex min-w-0 items-center gap-3 text-left transition hover:text-white"
                      title={"Abrir " + file.original_filename}
                    >
                      <PdfFileIcon />
                      <span className="min-w-0 flex-1 truncate text-base font-semibold text-[#f1f3f1]">{file.original_filename}</span>
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] tabular-nums text-[#aeb7b0]" title={(fileViewCounts[file.id] ?? 0) + " vistas de estudiantes"}>
                        <Eye className="h-3.5 w-3.5" />
                        {fileViewCounts[file.id] ?? 0}
                      </span>
                    </button>
                    <span className="text-center text-xs font-semibold text-[#e5eae6]">PDF</span>
                    <span className="text-xs text-[#aeb7b0]">{formatDate(file.created_at)}</span>
                    <span className="text-right text-xs tabular-nums text-[#e0e5e1]">{formatSize(Number(file.file_size_bytes))}</span>
                    <div className="flex items-center justify-end gap-1">
                      <button type="button" onClick={() => void downloadFile(file)} disabled={busyFileId === file.id} aria-label={"Descargar " + file.original_filename} title="Descargar" className="inline-flex size-8 items-center justify-center rounded-md text-[#aeb7b0] transition hover:bg-white/[.08] hover:text-white disabled:opacity-40">
                        {busyFileId === file.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                      </button>
                      <button type="button" onClick={() => requestDeleteFile(file)} disabled={busyFileId === file.id} aria-label={"Eliminar " + file.original_filename} title="Eliminar" className="inline-flex size-8 items-center justify-center rounded-md text-[#cf7777] transition hover:bg-[#3a1d1d] hover:text-[#ffaaaa] disabled:opacity-40">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex min-h-[250px] flex-1 flex-col items-center justify-center px-4 py-6 text-center">
              {selectedFolderId ? (
                <>
                  <Image unoptimized
                    src="/images/creator/nova-empty-folder.webp"
                    alt="Nova sosteniendo una caja vacía"
                    width={220}
                    height={220}
                    loading="lazy"
                    className="mb-3 h-40 w-auto object-contain sm:h-48"
                  />
                  <p className="text-sm font-bold text-[#d1d7d2]">Esta carpeta está vacía</p>
                </>
              ) : (
                <>
                  <Folder className="h-9 w-9 text-[#6e7770]" strokeWidth={1.5} />
                  <p className="mt-3 text-sm font-bold text-[#d1d7d2]">Aún no hay documentos</p>
                </>
              )}
            </div>
          )}

          {pageCount > 1 && (
            <nav aria-label="Paginación de documentos" className="mt-4 flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCurrentPage(Math.max(1, effectivePage - 1))}
                disabled={effectivePage <= 1}
                aria-label="Página anterior"
                className="inline-flex size-8 items-center justify-center rounded-lg text-lg text-[#cbd2cc] transition hover:bg-white/[.08] disabled:cursor-not-allowed disabled:opacity-30"
              >
                ‹
              </button>
              <span className="min-w-6 text-center text-xs font-semibold tabular-nums text-[#eef2ee]">{effectivePage}</span>
              <button
                type="button"
                onClick={() => setCurrentPage(Math.min(pageCount, effectivePage + 1))}
                disabled={effectivePage >= pageCount}
                aria-label="Página siguiente"
                className="inline-flex size-8 items-center justify-center rounded-lg text-lg text-[#cbd2cc] transition hover:bg-white/[.08] disabled:cursor-not-allowed disabled:opacity-30"
              >
                ›
              </button>
            </nav>
          )}
        </div>
      </div>

      {securityFolder && (
        <CreatorDriveSecurityDialog
          folderId={securityFolder.id}
          folderName={securityFolder.name}
          initialAccessPolicy={securityFolder.access_policy}
          initialDownloadPolicy={securityFolder.download_policy}
          saving={securitySaving}
          error={securityError}
          onClose={() => {
            if (securitySaving) return;
            setSecurityFolder(null);
            setSecurityError("");
          }}
          onSave={(accessPolicy, downloadPolicy) => void saveFolderSecurity(accessPolicy, downloadPolicy)}
        />
      )}

      {folderModalOpen && (
        <div className="fixed inset-0 z-[10030] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[3px]" onMouseDown={(event) => { if (event.target === event.currentTarget) closeFolderModal(); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="creator-drive-folder-title" className="w-full max-w-[440px] overflow-hidden rounded-[22px] border border-[#393939] bg-[#111] text-white shadow-[0_25px_80px_rgba(0,0,0,.7)]">
            <header className="flex items-center justify-between border-b border-[#2d2d2d] px-5 py-4">
              <h3 id="creator-drive-folder-title" className="text-base font-extrabold">
                {editingFolderId ? "Editar carpeta" : folderParentId ? "Crear minicarpeta" : "Crear nueva carpeta"}
              </h3>
              <button type="button" onClick={closeFolderModal} disabled={creatingFolder} aria-label="Cerrar" className="inline-flex size-8 items-center justify-center rounded-lg text-[#9ca49d] transition hover:bg-white/[.07] hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </header>
            <div className="space-y-5 p-5">
              {error && (
                <p role="alert" className="rounded-lg border border-[#70403c] bg-[#291b1a] px-3 py-2 text-xs leading-5 text-[#e7b6b1]">
                  {error}
                </p>
              )}
              <div>
                <label htmlFor="creator-drive-folder-name" className="mb-2 block text-xs font-bold text-[#c9d0ca]">Nombre</label>
                <input
                  id="creator-drive-folder-name"
                  value={folderName}
                  onChange={(event) => setFolderName(event.target.value.slice(0, 60))}
                  maxLength={60}
                  autoFocus
                  placeholder="Nombre de la carpeta"
                  className="h-11 w-full rounded-lg border border-[#414141] bg-[#191919] px-3 text-sm text-white outline-none transition placeholder:text-[#717a73] focus:border-[#929b94]"
                />
              </div>
              <div>
                <p className="mb-2 text-xs font-bold text-[#c9d0ca]">Color</p>
                <div className="grid grid-cols-5 gap-2">
                  {FOLDER_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setFolderColor(color)}
                      aria-label={"Seleccionar color " + color}
                      aria-pressed={folderColor === color}
                      className={"flex h-10 items-center justify-center rounded-lg border transition " + (folderColor === color ? "border-white ring-2 ring-white/30" : "border-transparent hover:border-white/50")}
                      style={{ backgroundColor: color }}
                    >
                      {folderColor === color ? <span className="text-sm font-black text-white">✓</span> : null}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <footer className="flex items-center justify-end gap-2 border-t border-[#2d2d2d] px-5 py-4">
              <button type="button" onClick={closeFolderModal} disabled={creatingFolder} className="h-10 rounded-full px-5 text-xs font-bold text-[#aeb6af] transition hover:bg-white/[.06]">Cancelar</button>
              <button type="button" onClick={() => void saveFolder()} disabled={creatingFolder || !folderName.trim()} className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-xs font-extrabold text-[#111] transition hover:bg-[#e5e5e5] disabled:opacity-40">
                {creatingFolder ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : editingFolderId ? <Pencil className="h-3.5 w-3.5" /> : <FolderPlus className="h-3.5 w-3.5" />}
                {editingFolderId ? "Guardar cambios" : folderParentId ? "Crear minicarpeta" : "Crear carpeta"}
              </button>
            </footer>
          </section>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-[10070] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[3px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deletingItem) setDeleteTarget(null);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="creator-drive-delete-title"
            aria-describedby="creator-drive-delete-description"
            className="relative w-full max-w-[560px] rounded-[24px] border border-[#383838] bg-[#090909] px-6 py-6 text-white shadow-[0_25px_80px_rgba(0,0,0,.75)] sm:px-8 sm:py-7"
          >
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              disabled={deletingItem}
              aria-label="Cerrar"
              className="absolute right-4 top-4 inline-flex size-8 items-center justify-center rounded-full text-[#a4a4a4] transition hover:bg-white/[.07] hover:text-white disabled:opacity-40"
            >
              <X className="h-4 w-4" />
            </button>
            <h3 id="creator-drive-delete-title" className="max-w-[460px] pr-7 text-[23px] font-extrabold leading-[1.12] tracking-[-.035em] sm:text-[27px]">
              {deleteTarget.type === "folder"
                ? "¿De verdad quieres eliminar esta carpeta?"
                : "¿De verdad quieres eliminar este archivo?"}
            </h3>
            <p id="creator-drive-delete-description" className="mt-4 max-w-[490px] text-sm leading-6 text-[#a8a8a8] sm:text-base sm:leading-6">
              {deleteTarget.type === "folder"
                ? <>Se eliminarán la carpeta <span className="font-semibold text-[#dedede]">{deleteTarget.folder.name}</span>, sus minicarpeta y todos los PDF que contenga. No podrás recuperarlos después.</>
                : <>Se eliminará <span className="font-semibold text-[#dedede]">{deleteTarget.file.original_filename}</span> de tu biblioteca. No podrás recuperarlo después.</>}
            </p>
            <footer className="mt-6 flex flex-col-reverse justify-end gap-2.5 sm:flex-row sm:gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deletingItem}
                className="inline-flex min-h-[44px] min-w-[136px] items-center justify-center rounded-full border border-[#424242] bg-[#202020] px-5 text-xs font-bold text-[#f0f0f0] transition hover:bg-[#2a2a2a] disabled:opacity-40"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void confirmDeleteTarget()}
                disabled={deletingItem}
                className="inline-flex min-h-[44px] min-w-[190px] items-center justify-center gap-2 rounded-full bg-[#e84b5b] px-5 text-xs font-extrabold text-white shadow-[0_8px_24px_rgba(232,75,91,.18)] transition hover:bg-[#f05665] disabled:cursor-wait disabled:opacity-65"
              >
                {deletingItem ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                {deletingItem ? "Eliminando…" : deleteTarget.type === "folder" ? "Eliminar carpeta" : "Eliminar archivo"}
              </button>
            </footer>
          </section>
        </div>
      )}

      {duplicateDialogOpen && (
        <div className="fixed inset-0 z-[10040] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[3px]">
          <section role="dialog" aria-modal="true" aria-labelledby="creator-drive-upload-conflict-title" className="w-full max-w-[560px] overflow-hidden rounded-[22px] border border-[#393939] bg-[#151515] text-white shadow-[0_25px_80px_rgba(0,0,0,.7)]">
            <header className="px-5 py-4">
              <h3 id="creator-drive-upload-conflict-title" className="text-base font-extrabold">Opciones de subida</h3>
            </header>
            <div className="space-y-4 px-5 pb-5 pt-2">
              <p className="text-sm leading-6 text-[#c4ccc7]">
                {duplicateFileNames.length === 1
                  ? <><span className="font-semibold text-white">{duplicateFileNames[0]}</span> ya está en esta ubicación. ¿Quieres reemplazar el archivo actual o conservar ambos?</>
                  : <>Hay {duplicateFileNames.length} archivos con nombres que ya existen en esta ubicación. Elige cómo quieres subirlos.</>}
              </p>
              <div className="space-y-3">
                <button
                  type="button"
                  role="radio"
                  aria-checked={duplicateChoice === "replace"}
                  onClick={() => resolveDuplicateChoice("replace")}
                  className="flex w-full items-start gap-3 py-1 text-left"
                >
                  <span className={"mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition " + (duplicateChoice === "replace" ? "border-[#4285f4]" : "border-[#aeb8b0]")}>
                    {duplicateChoice === "replace" && <span className="size-2.5 rounded-full bg-[#4285f4]" />}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-white">Reemplazar archivo actual</span>
                    <span className="mt-1 block text-xs leading-5 text-[#8d9890]">La nueva versión ocupará el lugar del archivo existente.</span>
                  </span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={duplicateChoice === "keep"}
                  onClick={() => resolveDuplicateChoice("keep")}
                  className="flex w-full items-start gap-3 py-1 text-left"
                >
                  <span className={"mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition " + (duplicateChoice === "keep" ? "border-[#4285f4]" : "border-[#aeb8b0]")}>
                    {duplicateChoice === "keep" && <span className="size-2.5 rounded-full bg-[#4285f4]" />}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-white">Mantener ambos archivos</span>
                    <span className="mt-1 block text-xs leading-5 text-[#8d9890]">Se conservarán el archivo anterior y el nuevo, aunque tengan el mismo nombre.</span>
                  </span>
                </button>
              </div>
            </div>
            <footer className="flex justify-end gap-2 border-t border-[#303030] px-5 py-3">
              <button type="button" onClick={() => resolveDuplicateChoice("cancel")} className="h-9 rounded-full px-5 text-xs font-bold text-[#b7c0b9] transition hover:bg-white/[.06]">Cancelar</button>
              <button
                type="button"
                onClick={confirmDuplicateUpload}
                disabled={!duplicateChoice}
                className="h-9 rounded-full bg-[#1a73e8] px-5 text-xs font-bold text-white transition hover:bg-[#1765cc] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Subir
              </button>
            </footer>
          </section>
        </div>
      )}

      {viewerFile && (
        <div className="fixed inset-0 z-[10060] flex flex-col overflow-hidden overscroll-none bg-[#0b0b0b] text-white">
          <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#303030] bg-[#171717] px-4">
            <div className="flex min-w-0 items-center gap-3">
              <PdfFileIcon />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{viewerFile.original_filename}</p>
                <p className="text-[10px] text-[#879189]">Vista previa del documento</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {viewerUrl && (
                <a
                  href={viewerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden rounded-full border border-[#454545] px-3 py-2 text-xs font-semibold text-[#e4e9e5] transition hover:bg-white/[.07] sm:inline-flex"
                >
                  Abrir en otra pestaña
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  const requestClose = viewerCloseRequestRef.current;
                  if (requestClose) requestClose();
                  else closePdfViewer();
                }}
                aria-label="Cerrar vista previa"
                className="inline-flex size-9 items-center justify-center rounded-full text-[#c3cbc5] transition hover:bg-white/[.08] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </header>
          <main
            ref={viewerScrollRef}
            tabIndex={0}
            aria-label="Desplazamiento del documento PDF"
            className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#202124] [scrollbar-color:#777777_#202124] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-[6px] [&::-webkit-scrollbar-track]:bg-[#202124] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#777777] [&::-webkit-scrollbar-thumb:hover]:bg-[#9a9a9a]"
          >
            {viewerLoading && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#202124] text-sm text-[#c2c8c3]">
                <LoaderCircle className="mr-2 h-5 w-5 animate-spin" /> Abriendo documento…
              </div>
            )}
            {viewerError && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#202124] px-5 text-center">
                <p className="text-sm text-[#e3b0b0]">{viewerError}</p>
                <button type="button" onClick={() => void openPdf(viewerFile)} className="rounded-full bg-white px-4 py-2 text-xs font-bold text-black">Reintentar</button>
              </div>
            )}
            {viewerUrl && (
              <CreatorPdfViewer
                key={viewerFile.id}
                fileId={viewerFile.id}
                fileUrl={viewerUrl}
                title={viewerFile.original_filename}
                scrollRootRef={viewerScrollRef}
                onCloseRequested={closePdfViewer}
                onRegisterCloseRequest={registerViewerCloseRequest}
              />
            )}
          </main>
        </div>
      )}

            {uploadPanelOpen && (
        <aside
          aria-live="polite"
          aria-label="Estado de las subidas"
          className="fixed bottom-4 right-4 z-[10050] w-[min(380px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[#393939] bg-[#171717] text-[#edf1ed] shadow-[0_12px_38px_rgba(0,0,0,.55)]"
        >
          <header className="flex items-center justify-between gap-3 px-4 py-3">
            <p className="text-sm font-semibold">
              {uploadPanelDone
                ? uploadWasCancelled
                  ? "Subida cancelada"
                  : uploadPanelError
                    ? uploadCompleted > 0 ? "Subida completada con avisos" : "No se pudo completar la subida"
                    : uploadCompleted === 1 ? "1 subida completada" : uploadCompleted + " subidas completadas"
                : uploadTotal === 1 ? "Subiendo 1 elemento" : "Subiendo " + uploadTotal + " elementos"}
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setUploadPanelExpanded((value) => !value)}
                aria-label={uploadPanelExpanded ? "Contraer ventana de subidas" : "Expandir ventana de subidas"}
                className="inline-flex size-7 items-center justify-center rounded-md text-[#aeb8b0] transition hover:bg-white/[.08] hover:text-white"
              >
                {uploadPanelExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setUploadPanelOpen(false)}
                aria-label="Cerrar ventana de subidas"
                className="inline-flex size-7 items-center justify-center rounded-md text-[#aeb8b0] transition hover:bg-white/[.08] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>
          {uploadPanelExpanded && (
            <>
              <div className="flex items-center justify-between gap-3 border-y border-[#303030] bg-[#202020] px-4 py-2">
                <p className="min-w-0 truncate text-xs text-[#aeb8b0]">
                  {uploadPanelDone
                    ? uploadPanelError || (uploadWasCancelled ? "Se detuvo la carga." : "Se completó la subida.")
                    : uploadStage}
                </p>
                {!uploadPanelDone && (
                  <button
                    type="button"
                    onClick={cancelUpload}
                    className="shrink-0 text-xs font-medium text-[#1a73e8] transition hover:text-[#1558b0] hover:underline"
                  >
                    Cancelar
                  </button>
                )}
              </div>
              <div className="flex min-w-0 items-center gap-3 px-4 py-3">
                <PdfFileIcon />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-[#edf1ed]">{uploadCurrentFile}</p>
                  <p className="mt-0.5 text-[10px] text-[#aab4ac]">
                    Versión {uploadCurrentVersion} · {formatSize(uploadCurrentBytes)}
                  </p>
                  {uploadCompressionSummary && (
                    <p className="mt-1 line-clamp-2 text-[10px] leading-4 text-[#83bd91]">
                      {uploadCompressionSummary}
                    </p>
                  )}
                </div>
                {uploadPanelDone
                  ? uploadWasCancelled
                    ? <X className="h-4 w-4 shrink-0 text-[#8a9099]" />
                    : uploadPanelError
                      ? <X className="h-4 w-4 shrink-0 text-[#d34b4b]" />
                      : <CheckCircle2 className="h-5 w-5 shrink-0 text-[#34a853]" />
                  : uploadStage.startsWith("Subiendo")
                    ? (
                      <svg aria-label={uploadPercent + "%"} viewBox="0 0 24 24" className="h-5 w-5 shrink-0 -rotate-90">
                        <circle cx="12" cy="12" r="9" fill="none" stroke="#3b3b3b" strokeWidth="2.5" />
                        <circle
                          cx="12"
                          cy="12"
                          r="9"
                          fill="none"
                          stroke="#4285f4"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeDasharray={String(2 * Math.PI * 9)}
                          strokeDashoffset={String(2 * Math.PI * 9 * (1 - uploadPercent / 100))}
                        />
                      </svg>
                    )
                    : <LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-[#697586]" />}
              </div>
            </>
          )}
        </aside>
      )}
    </section>
  );
}
