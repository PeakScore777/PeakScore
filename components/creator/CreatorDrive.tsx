"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  Download,
  FileText,
  Folder,
  FolderPlus,
  LoaderCircle,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase/browser";

type DriveFolder = {
  id: string;
  name: string;
  color: string;
  created_at: string;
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

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const DRIVE_QUOTA_BYTES = 100 * 1024 * 1024;

const DOCUMENT_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  txt: "text/plain",
  csv: "text/csv",
};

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

function safeStorageFilename(filename: string) {
  const extension = filename.split(".").pop()?.toLowerCase() ?? "";
  const base = filename
    .replace(/\.[^.]+$/, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 110) || "documento";
  return base + (extension ? "." + extension : "");
}

function documentMime(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const expected = DOCUMENT_TYPES[extension];
  if (!expected) return "";
  if (file.type && file.type !== "application/octet-stream" && file.type !== expected) return "";
  return expected;
}

export default function CreatorDrive() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [folders, setFolders] = useState<DriveFolder[]>([]);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [error, setError] = useState("");
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [folderColor, setFolderColor] = useState(FOLDER_COLORS[1]);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [search, setSearch] = useState("");
  const [busyFileId, setBusyFileId] = useState<string | null>(null);

  const loadDrive = useCallback(async (knownUserId?: string) => {
    setLoading(true);
    setError("");

    let currentUserId = knownUserId ?? userId;
    if (!currentUserId) {
      const { data, error: authError } = await supabase.auth.getUser();
      if (authError || !data.user) {
        setError("Tu sesión no está disponible. Inicia sesión nuevamente.");
        setLoading(false);
        return;
      }
      currentUserId = data.user.id;
      setUserId(currentUserId);
    }

    const [folderResult, fileResult] = await Promise.all([
      supabase.from("creator_drive_folders")
        .select("id,name,color,created_at")
        .eq("owner_id", currentUserId)
        .order("created_at", { ascending: true }),
      supabase.from("creator_drive_files")
        .select("id,folder_id,object_path,original_filename,mime_type,file_size_bytes,created_at")
        .eq("owner_id", currentUserId)
        .eq("upload_status", "uploaded")
        .order("created_at", { ascending: false })
        .limit(250),
    ]);

    if (folderResult.error || fileResult.error) {
      setError("No se pudo cargar la biblioteca de documentos.");
      setLoading(false);
      return;
    }

    setFolders((folderResult.data ?? []) as DriveFolder[]);
    setFiles((fileResult.data ?? []) as DriveFile[]);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void loadDrive();
  }, [loadDrive]);

  const selectedFolder = folders.find((folder) => folder.id === selectedFolderId) ?? null;
  const visibleFiles = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es");
    return files.filter((file) => {
      if (selectedFolderId && file.folder_id !== selectedFolderId) return false;
      if (!query) return true;
      return file.original_filename.toLocaleLowerCase("es").includes(query);
    });
  }, [files, search, selectedFolderId]);

  const folderCounts = useMemo(() => {
    const counts = new Map<string, number>();
    files.forEach((file) => {
      if (file.folder_id) counts.set(file.folder_id, (counts.get(file.folder_id) ?? 0) + 1);
    });
    return counts;
  }, [files]);

  const usedBytes = files.reduce((total, file) => total + Number(file.file_size_bytes || 0), 0);
  const usedPercent = Math.min(100, (usedBytes / DRIVE_QUOTA_BYTES) * 100);

  async function createFolder() {
    if (!userId || creatingFolder || folderName.trim().length < 1 || folderName.trim().length > 60) return;
    setCreatingFolder(true);
    setError("");

    const { data, error: insertError } = await supabase
      .from("creator_drive_folders")
      .insert({ owner_id: userId, name: folderName.trim(), color: folderColor })
      .select("id,name,color,created_at")
      .single();

    if (insertError || !data) {
      setError(insertError?.code === "23505" ? "Ya existe una carpeta con ese nombre." : "No se pudo crear la carpeta.");
      setCreatingFolder(false);
      return;
    }

    setFolders((current) => [...current, data as DriveFolder]);
    setSelectedFolderId(data.id);
    setFolderName("");
    setFolderColor(FOLDER_COLORS[1]);
    setFolderModalOpen(false);
    setCreatingFolder(false);
  }

  async function uploadFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!selected.length || !userId || uploading) return;

    const invalid = selected.find((file) => !documentMime(file) || file.size <= 0 || file.size > MAX_FILE_BYTES);
    if (invalid) {
      setError(invalid.size > MAX_FILE_BYTES
        ? "Cada documento debe pesar máximo 15 MB."
        : "Solo se permiten PDF, Word, PowerPoint, Excel, TXT y CSV. No se admiten imágenes ni videos.");
      return;
    }

    setUploading(true);
    setError("");
    let completed = 0;
    let uploadFailureMessage = "";

    for (const file of selected) {
      const fileId = crypto.randomUUID();
      const mimeType = documentMime(file);
      const filename = safeStorageFilename(file.name);
      const objectPath = userId + "/" + fileId + "/" + filename;
      let inserted = false;
      let uploadedToStorage = false;

      setUploadProgress("Subiendo " + (completed + 1) + " de " + selected.length + "…");

      try {
        const { error: insertError } = await supabase.from("creator_drive_files").insert({
          id: fileId,
          owner_id: userId,
          folder_id: selectedFolderId,
          bucket_id: "creator-drive",
          object_path: objectPath,
          original_filename: file.name.slice(0, 180),
          mime_type: mimeType,
          file_size_bytes: file.size,
          upload_status: "awaiting_upload",
        });
        if (insertError) throw insertError;
        inserted = true;

        const { error: reserveError } = await supabase.rpc("reserve_creator_drive_upload", { p_file_id: fileId });
        if (reserveError) throw reserveError;

        const { data: signedUpload, error: signedError } = await supabase.storage
          .from("creator-drive")
          .createSignedUploadUrl(objectPath);
        if (signedError || !signedUpload?.token) {
          throw signedError ?? new Error("No se pudo preparar la carga del documento.");
        }

        const { error: storageError } = await supabase.storage
          .from("creator-drive")
          .uploadToSignedUrl(objectPath, signedUpload.token, file, {
            contentType: mimeType,
            upsert: false,
          });
        if (storageError) throw storageError;
        uploadedToStorage = true;

        const { error: completeError } = await supabase.rpc("complete_creator_drive_upload", { p_file_id: fileId });
        if (completeError) throw completeError;
        completed += 1;
      } catch (uploadError) {
        if (uploadedToStorage) {
          await supabase.storage.from("creator-drive").remove([objectPath]).catch(() => undefined);
        }
        if (inserted) {
          await supabase.from("creator_drive_files").delete().eq("id", fileId).eq("owner_id", userId);
        }
        uploadFailureMessage = uploadError instanceof Error
          ? uploadError.message.includes("creator_drive_storage_quota_exceeded")
            ? "Has alcanzado el límite de 100 MB de tu biblioteca."
            : uploadError.message
          : "No se pudo subir " + file.name + ".";
        break;
      }
    }

    setUploadProgress("");
    setUploading(false);
    await loadDrive(userId);
    if (uploadFailureMessage) setError(uploadFailureMessage);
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

  async function deleteFile(file: DriveFile) {
    if (!userId || busyFileId) return;
    const confirmed = window.confirm("¿Eliminar " + file.original_filename + " de tu biblioteca?");
    if (!confirmed) return;

    setBusyFileId(file.id);
    setError("");
    const { error: storageError } = await supabase.storage.from("creator-drive").remove([file.object_path]);
    if (storageError) {
      setError("No se pudo eliminar el archivo del almacenamiento.");
      setBusyFileId(null);
      return;
    }

    const { error: rowError } = await supabase
      .from("creator_drive_files")
      .delete()
      .eq("id", file.id)
      .eq("owner_id", userId);
    if (rowError) {
      setError("El archivo se retiró del almacenamiento, pero no se pudo limpiar su registro. Actualiza la biblioteca.");
      setBusyFileId(null);
      return;
    }

    setFiles((current) => current.filter((item) => item.id !== file.id));
    setBusyFileId(null);
  }

  return (
    <section className="mt-6 overflow-hidden rounded-[22px] border border-[#303030] bg-[#0d0d0d]" aria-labelledby="creator-drive-title">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2b2b2b] px-4 py-4 sm:px-5">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#89938c]">Espacio del profesor</p>
          <h2 id="creator-drive-title" className="mt-1 text-lg font-extrabold tracking-[-.025em] text-white">Biblioteca de documentos</h2>
          <p className="mt-1 text-xs text-[#7e8881]">Guarda tus PDF y documentos para tenerlos organizados en un solo lugar.</p>
        </div>
        <div className="flex items-center gap-2">
          <input ref={fileInputRef} type="file" multiple accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv" onChange={(event) => void uploadFiles(event)} disabled={uploading || !userId} className="sr-only" />
          <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading || !userId} className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-white px-4 text-xs font-extrabold text-[#111] transition hover:bg-[#e7e7e7] disabled:opacity-45">
            {uploading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {uploading ? uploadProgress || "Subiendo…" : "Subir documentos"}
          </button>
        </div>
      </div>

      <div className="grid min-h-[290px] lg:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="border-b border-[#2a2a2a] bg-[#101010] p-3 lg:border-b-0 lg:border-r">
          <div className="mb-3 flex items-center justify-between px-2">
            <p className="text-xs font-extrabold text-[#dce2dc]">Carpetas</p>
            <button type="button" onClick={() => setFolderModalOpen(true)} aria-label="Crear carpeta" title="Crear carpeta" className="inline-flex size-8 items-center justify-center rounded-lg text-[#c8d0ca] transition hover:bg-white/[.07] hover:text-white">
              <FolderPlus className="h-4 w-4" />
            </button>
          </div>

          <button type="button" onClick={() => setSelectedFolderId(null)} className={"mb-1 flex min-h-10 w-full items-center justify-between gap-3 rounded-xl px-3 text-left text-xs font-semibold transition " + (!selectedFolderId ? "bg-[#242424] text-white" : "text-[#a8b0aa] hover:bg-white/[.045] hover:text-white")}>
            <span className="flex min-w-0 items-center gap-2.5"><FileText className="h-4 w-4 shrink-0" /> Todos los documentos</span>
            <span className="text-[10px] tabular-nums text-[#7f8982]">{files.length}</span>
          </button>

          {folders.length === 0 ? (
            <div className="mt-7 flex flex-col items-center px-3 py-5 text-center">
              <Folder className="h-9 w-9 text-[#656d67]" strokeWidth={1.6} />
              <p className="mt-3 text-xs font-semibold text-[#c6cdc7]">Aún no hay carpetas</p>
              <p className="mt-1 max-w-[190px] text-[11px] leading-5 text-[#7f8981]">Crea tu primera carpeta para organizar los documentos de tus clases.</p>
            </div>
          ) : (
            <div className="mt-3 space-y-1">
              {folders.map((folder) => (
                <div key={folder.id} className="group flex items-center gap-1">
                  <button type="button" onClick={() => { setSelectedFolderId(folder.id); }} className={"flex min-h-10 min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-3 text-left text-xs font-semibold transition " + (selectedFolderId === folder.id ? "bg-[#242424] text-white" : "text-[#a8b0aa] hover:bg-white/[.045] hover:text-white")}>
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Folder className="h-4 w-4 shrink-0" style={{ color: folder.color }} />
                      <span className="truncate">{folder.name}</span>
                    </span>
                    <span className="shrink-0 text-[10px] tabular-nums text-[#7f8982]">{folderCounts.get(folder.id) ?? 0}</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          <button type="button" onClick={() => setFolderModalOpen(true)} className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#353535] bg-[#1b1b1b] px-3 text-xs font-bold text-[#d5d9d5] transition hover:bg-[#242424]">
            <Plus className="h-4 w-4" /> Crear nueva carpeta
          </button>

          <div className="mt-5 rounded-xl border border-[#2e2e2e] bg-[#151515] p-3">
            <div className="flex items-center justify-between gap-2 text-[10px]">
              <span className="font-bold text-[#9da69f]">Almacenamiento</span>
              <span className="tabular-nums text-[#bdc4be]">{formatSize(usedBytes)} / 100 MB</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#303030]">
              <div className="h-full rounded-full bg-[#9ba69e] transition-[width]" style={{ width: usedPercent + "%" }} />
            </div>
            <p className="mt-2 text-[9px] text-[#727c74]">Máximo 15 MB por documento.</p>
          </div>
        </aside>

        <div className="min-w-0 p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-base font-extrabold text-white">{selectedFolder?.name ?? "Todos los documentos"}</h3>
              <p className="mt-1 text-[10px] text-[#7d877f]">{visibleFiles.length} {visibleFiles.length === 1 ? "documento" : "documentos"}</p>
            </div>
            <label className="relative w-full max-w-[230px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#737d75]" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar documentos" aria-label="Buscar documentos" className="h-9 w-full rounded-full border border-[#373737] bg-[#151515] pl-9 pr-3 text-xs text-white outline-none transition placeholder:text-[#747d76] focus:border-[#777]" />
            </label>
          </div>

          {error && <p role="alert" className="mb-3 rounded-lg border border-[#633b3b] bg-[#241414] px-3 py-2 text-xs text-[#edaaaa]">{error}</p>}

          {uploading && (
            <div className="mb-3 flex items-center gap-2 rounded-lg border border-[#373737] bg-[#171717] px-3 py-2 text-xs text-[#c4ccc5]" role="status">
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> {uploadProgress}
            </div>
          )}

          {loading ? (
            <div className="flex min-h-[190px] items-center justify-center text-xs text-[#7d877f]"><LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> Cargando biblioteca…</div>
          ) : visibleFiles.length === 0 ? (
            <div className="flex min-h-[190px] flex-col items-center justify-center rounded-xl border border-dashed border-[#393939] px-4 text-center">
              <Folder className="h-9 w-9 text-[#6e7770]" strokeWidth={1.5} />
              <p className="mt-3 text-sm font-bold text-[#d1d7d2]">{search ? "No hay coincidencias" : selectedFolder ? "Esta carpeta está vacía" : "Aún no hay documentos"}</p>
              <p className="mt-1 max-w-sm text-xs leading-5 text-[#7f8981]">{search ? "Prueba con otro nombre." : "Sube PDF, documentos de Word, presentaciones o hojas de cálculo para organizarlos aquí."}</p>
              {!search && <button type="button" onClick={() => fileInputRef.current?.click()} className="mt-4 inline-flex h-9 items-center gap-2 rounded-full border border-[#414141] px-4 text-xs font-bold text-white transition hover:bg-white/[.06]"><Upload className="h-3.5 w-3.5" /> Subir documentos</button>}
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#303030]">
              <div className="hidden grid-cols-[minmax(0,1fr)_100px_112px_76px] gap-3 border-b border-[#303030] bg-[#141414] px-4 py-2.5 text-[9px] font-bold uppercase tracking-[.1em] text-[#778179] sm:grid">
                <span>Nombre</span><span>Tipo</span><span>Fecha</span><span className="text-right">Tamaño</span>
              </div>
              {visibleFiles.map((file) => {
                const extension = file.original_filename.split(".").pop()?.toUpperCase() || "DOC";
                return (
                  <div key={file.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-[#292929] px-3 py-3 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_100px_112px_76px] sm:px-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-[#363636] bg-[#1b1b1b] text-[#d6ddd7]"><FileText className="h-4 w-4" /></div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#e5e9e5]">{file.original_filename}</p>
                        <p className="mt-1 text-[9px] text-[#747e76] sm:hidden">{extension} · {formatSize(Number(file.file_size_bytes))}</p>
                      </div>
                    </div>
                    <span className="hidden text-[10px] font-semibold text-[#aab2ac] sm:block">{extension}</span>
                    <span className="hidden text-[10px] text-[#808a82] sm:block">{formatDate(file.created_at)}</span>
                    <div className="flex items-center justify-end gap-1">
                      <span className="hidden text-right text-[10px] tabular-nums text-[#808a82] sm:block">{formatSize(Number(file.file_size_bytes))}</span>
                      <button type="button" onClick={() => void downloadFile(file)} disabled={busyFileId === file.id} aria-label={"Descargar " + file.original_filename} title="Descargar" className="inline-flex size-8 items-center justify-center rounded-lg text-[#aeb8b0] transition hover:bg-white/[.07] hover:text-white disabled:opacity-40">
                        {busyFileId === file.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                      </button>
                      <button type="button" onClick={() => void deleteFile(file)} disabled={busyFileId === file.id} aria-label={"Eliminar " + file.original_filename} title="Eliminar" className="inline-flex size-8 items-center justify-center rounded-lg text-[#c77d7d] transition hover:bg-[#351c1c] hover:text-[#ffb5b5] disabled:opacity-40">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {folderModalOpen && (
        <div className="fixed inset-0 z-[10030] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[3px]" onMouseDown={(event) => { if (event.target === event.currentTarget && !creatingFolder) setFolderModalOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="creator-drive-folder-title" className="w-full max-w-[440px] overflow-hidden rounded-[22px] border border-[#393939] bg-[#111] text-white shadow-[0_25px_80px_rgba(0,0,0,.7)]">
            <header className="flex items-center justify-between border-b border-[#2d2d2d] px-5 py-4">
              <h3 id="creator-drive-folder-title" className="text-base font-extrabold">Crear nueva carpeta</h3>
              <button type="button" onClick={() => setFolderModalOpen(false)} disabled={creatingFolder} aria-label="Cerrar" className="inline-flex size-8 items-center justify-center rounded-lg text-[#9ca49d] transition hover:bg-white/[.07] hover:text-white"><X className="h-4 w-4" /></button>
            </header>
            <div className="space-y-5 p-5">
              <div>
                <label htmlFor="creator-drive-folder-name" className="mb-2 block text-xs font-bold text-[#c9d0ca]">Nombre</label>
                <input id="creator-drive-folder-name" value={folderName} onChange={(event) => setFolderName(event.target.value.slice(0, 60))} maxLength={60} autoFocus placeholder="Nombre de la carpeta" className="h-11 w-full rounded-lg border border-[#414141] bg-[#191919] px-3 text-sm text-white outline-none transition placeholder:text-[#717a73] focus:border-[#929b94]" />
              </div>
              <div>
                <p className="mb-2 text-xs font-bold text-[#c9d0ca]">Color</p>
                <div className="grid grid-cols-5 gap-2">
                  {FOLDER_COLORS.map((color) => (
                    <button key={color} type="button" onClick={() => setFolderColor(color)} aria-label={"Seleccionar color " + color} aria-pressed={folderColor === color} className={"flex h-10 items-center justify-center rounded-lg border transition " + (folderColor === color ? "border-white ring-2 ring-white/30" : "border-transparent hover:border-white/50")} style={{ backgroundColor: color }}>
                      {folderColor === color ? <span className="text-sm font-black text-white">✓</span> : null}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <footer className="flex items-center justify-end gap-2 border-t border-[#2d2d2d] px-5 py-4">
              <button type="button" onClick={() => setFolderModalOpen(false)} disabled={creatingFolder} className="h-10 rounded-full px-5 text-xs font-bold text-[#aeb6af] transition hover:bg-white/[.06]">Cancelar</button>
              <button type="button" onClick={() => void createFolder()} disabled={creatingFolder || !folderName.trim()} className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-xs font-extrabold text-[#111] transition hover:bg-[#e5e5e5] disabled:opacity-40">
                {creatingFolder ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <FolderPlus className="h-3.5 w-3.5" />}
                Crear carpeta
              </button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}
