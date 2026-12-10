import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const drive = read("../components/creator/CreatorDrive.tsx");
const dialog = read("../components/creator/CreatorDriveSecurityDialog.tsx");
const migration = read("../supabase/migrations/20261209160316_creator_drive_folder_security.sql");
const hardeningMigration = read("../supabase/migrations/20261209160522_creator_drive_download_rpcs_invoker.sql");
const route = read("../app/api/creator/drive/[fileId]/route.ts");
const sharedPage = read("../app/biblioteca/[folderId]/page.tsx");
const sharedComponent = read("../components/creator/CreatorSharedDriveFolder.tsx");
const pdfViewer = read("../components/creator/CreatorPdfViewer.tsx");

test("carpetas y minicarpetas muestran Seguridad debajo de Editar", () => {
  assert.match(drive, /onClick=\{\(\) => openEditFolder\(folder\)\}/);
  assert.match(drive, /onClick=\{\(\) => openFolderSecurity\(folder\)\}/);
  assert.match(drive, /Seguridad/);
  assert.match(drive, /<CreatorDriveSecurityDialog/);
});

test("las minicarpetas heredan inicialmente los permisos de su carpeta padre", () => {
  assert.match(drive, /if \(folderParentId\) \{[\s\S]*?if \(!parentFolder\) throw[\s\S]*?folderPayload\.access_policy = parentFolder\.access_policy/);
  assert.match(drive, /folderPayload\.download_policy = parentFolder\.download_policy/);
});

test("la ventana elimina los iconos pedidos y las tarjetas de las opciones", () => {
  assert.doesNotMatch(dialog, /<ShieldCheck|<Users|<Download|<LockKeyhole/);
  assert.doesNotMatch(drive, /<ShieldCheck[^>]*> Seguridad/);
  assert.doesNotMatch(dialog, /rounded-xl border px-3\.5 py-3/);
  assert.doesNotMatch(dialog, /bg-\[#182330\]|border-\[#6687ad\]/);
  assert.match(dialog, /Guardar seguridad/);
});

test("los errores visibles no exponen detalles de Supabase ni de migraciones", () => {
  const visibleErrors = [...drive.matchAll(/setSecurityError\("([^"]+)"\)/g)].map((match) => match[1]).join("\\n");
  assert.doesNotMatch(visibleErrors, /Supabase|backend|migraci[oó]n/i);
  assert.match(visibleErrors, /No se pudieron guardar los cambios\. Inténtalo de nuevo\./);
});

test("un fallo al copiar el enlace no muestra mensajes técnicos ni prompts", () => {
  assert.doesNotMatch(dialog, /copyError|No se pudo copiar automáticamente|window\.prompt/);
  assert.match(dialog, /document\.execCommand\("copy"\)/);
  assert.match(dialog, /setCopied\(false\)/);
});

test("el scrollbar de seguridad tiene carril transparente y pulgar gris", () => {
  assert.match(dialog, /scrollbar-color:#858585_transparent/);
  assert.match(dialog, /\[&::-webkit-scrollbar-track\]:bg-transparent/);
  assert.match(dialog, /\[&::-webkit-scrollbar-thumb\]:bg-\[#858585\]/);
  assert.doesNotMatch(dialog, /scrollbar-color:#315b87|webkit-scrollbar-track\]:bg-\[#101010\]/);
});

test("copiar enlace muestra un toast centrado temporal y no un texto verde bajo el botón", () => {
  assert.match(dialog, /¡Enlace copiado!/);
  assert.match(dialog, /fixed bottom-5 left-1\/2/);
  assert.match(dialog, /setTimeout\(\(\) => setCopied\(false\), 2400\)/);
  assert.doesNotMatch(dialog, /Enlace copiado\.<\/p>/);
});

test("el botón de guardar deja solo el spinner centrado durante el guardado", () => {
  assert.match(dialog, /aria-label=\{saving \? "Guardando seguridad" : "Guardar seguridad"\}/);
  assert.match(dialog, /\{saving\s*\? <span aria-hidden="true" className="size-4 animate-spin/);
  assert.doesNotMatch(dialog, /saving \? "Guardando\.\.\."/);
});

test("el menú de carpeta no muestra los iconos de lápiz ni papelera", () => {
  const menu = drive.slice(drive.indexOf("onClick={() => openEditFolder(folder)}"), drive.indexOf("document.body", drive.indexOf("onClick={() => openEditFolder(folder)}")));
  assert.doesNotMatch(menu, /<Pencil|<Trash2/);
  assert.match(menu, /Editar carpeta/);
  assert.match(menu, /Eliminar carpeta/);
});

test("la ventana permite seleccionar acceso, descarga y copiar enlace", () => {
  assert.match(dialog, /professor_only/);
  assert.match(dialog, /paid_students/);
  assert.match(dialog, /all_students/);
  assert.match(dialog, /"nobody"/);
  assert.match(dialog, /Copiar enlace/);
  assert.match(dialog, /Guardar seguridad/);
});

test("las políticas consultan suscripción Premium activa y toda la cadena de carpetas", () => {
  assert.match(migration, /s\.plan = 'premium'/);
  assert.match(migration, /s\.status = 'active'/);
  assert.match(migration, /s\.expires_at > pg_catalog\.now\(\)/);
  assert.match(hardeningMigration, /creator_drive_can_download\(uuid\) security invoker/);
  assert.match(hardeningMigration, /creator_drive_downloadable_files\(uuid\[\]\) security invoker/);

  assert.match(migration, /create or replace function public\.creator_drive_can_download\(p_file_id uuid\)/);
  assert.match(migration, /create or replace function public\.creator_drive_downloadable_files\(p_file_ids uuid\[\]\)/);
  assert.match(hardeningMigration, /alter function public\.creator_drive_can_download\(uuid\) security invoker/);
  assert.match(hardeningMigration, /alter function public\.creator_drive_downloadable_files\(uuid\[\]\) security invoker/);

  assert.match(migration, /with recursive folder_chain/);
  assert.match(migration, /creator_drive_can_access_folder/);
  assert.match(migration, /creator_drive_can_download_file/);
  assert.match(migration, /create policy creator_drive_folders_read_accessible/);
  assert.match(migration, /create policy creator_drive_files_read_accessible/);
});

test("la API exige permiso para descarga explícita y no crea URLs de Storage", () => {
  assert.match(route, /searchParams\.get\("download"\) === "1"/);
  assert.match(route, /creator_drive_can_download/);
  assert.match(route, /supabaseAdmin\.storage/);
  assert.match(route, /downloadRequested \? "attachment" : "inline"/);
  assert.doesNotMatch(route, /\.createSignedUrl\(/);
});

test("el enlace compartido lista solo carpetas y archivos autorizados por RLS", () => {
  assert.match(sharedPage, /from\("creator_drive_folders"\)/);
  assert.match(sharedPage, /from\("creator_drive_files"\)/);
  assert.match(sharedPage, /creator_drive_downloadable_files/);
  assert.match(sharedComponent, /\?download=1/);
  assert.match(sharedComponent, /allowDownload=\{viewerFile\.canDownload\}/);
});

test("el visor permite ocultar el botón de descarga para una vista compartida", () => {
  assert.match(pdfViewer, /allowDownload\?: boolean/);
  assert.match(pdfViewer, /allowDownload = true/);
  assert.match(pdfViewer, /\{allowDownload && \(/);
  assert.match(pdfViewer, /fileUrl \+ \(fileUrl\.includes\("\?"\) \? "\&" : "\?"\) \+ "download=1"/);
});

test("crear nueva carpeta queda debajo del texto de ayuda y el signo más tiene un trazo más grueso", () => {
  const emptyState = drive.slice(
    drive.indexOf("rootFolders.length === 0"),
    drive.indexOf(") : (", drive.indexOf("rootFolders.length === 0")),
  );
  const helpTextIndex = emptyState.indexOf("documentos de tus clases.");
  const createButtonIndex = emptyState.indexOf("onClick={() => openCreateFolder(null)}");
  assert.ok(helpTextIndex >= 0 && createButtonIndex > helpTextIndex);
  assert.match(emptyState, /<Plus className="h-4 w-4 text-\[#f28b4b\]" strokeWidth=\{3\} \/>/);
});

test("crear carpeta recupera la sesión si aún no se ha cargado y muestra los errores dentro del modal", () => {
  assert.match(drive, /let currentUserId = userId;[\s\S]*?if \(!currentUserId\) \{[\s\S]*?supabase\.auth\.getUser\(\)/);
  assert.match(drive, /owner_id: currentUserId/);
  assert.match(drive, /\.insert\(folderPayload\)[\s\S]*?\.select\(responseSelection\)[\s\S]*?\.single\(\)/);
  assert.match(drive, /legacyFolderSelection = "id,name,color,created_at"/);
  assert.match(drive, /catch \(folderError\)[\s\S]*?setError\(getFolderSaveErrorMessage\(folderError\)\)/);
  assert.match(drive, /finally \{\s*setCreatingFolder\(false\)/);
  assert.match(drive, /role="alert" className="rounded-lg border border-\[#70403c\]/);
  assert.doesNotMatch(drive, /if \(!userId \|\| creatingFolder \|\| folderName\.trim\(\)\.length/);
});

test("el Drive permite cantidad ilimitada de documentos y pagina 17 por vista", () => {
  assert.match(drive, /const FILES_PER_PAGE = 17/);
  assert.match(drive, /async function loadAllDriveFiles\(ownerId: string\)/);
  assert.match(drive, /const batchSize = 1000/);
  assert.match(drive, /\.range\(offset, offset \+ batchSize - 1\)/);
  assert.match(drive, /if \(batch\.length < batchSize\) break/);
  assert.doesNotMatch(drive, /\.range\(0, 999\)/);
  assert.match(drive, /const pageCount = Math\.max\(1, Math\.ceil\(visibleFiles\.length \/ FILES_PER_PAGE\)\)/);
});

test("las cinco minicarpetas se mantienen separadas del límite de documentos", () => {
  assert.match(drive, /const childFolderLimitReached = childFolders\.length >= 5/);
  assert.match(drive, /Crear minicarpeta/);
  assert.match(drive, /childFolders\.length}\/5/);
  assert.match(drive, /creator_drive_max_five_child_folders/);
  assert.match(drive, /data-drive-folders="persistent"/);
});

test("la ruta de la carpeta aparece encima de Nombre y Crear minicarpeta queda junto a Subir documentos", () => {
  const driveToolbar = drive.slice(drive.indexOf('aria-label="Materiales privados del profesor"'), drive.indexOf('<aside className="max-h-48'));
  const table = drive.slice(drive.indexOf('className="min-w-[760px]'), drive.indexOf('data-drive-folders="persistent"'));
  assert.ok(driveToolbar.indexOf("Crear minicarpeta") < driveToolbar.indexOf("Subir documentos"));
  assert.doesNotMatch(driveToolbar, /Ruta de la carpeta actual/);
  assert.match(table, /aria-label="Carpeta actual"[\s\S]*?<span>Nombre<\/span>/);
});
