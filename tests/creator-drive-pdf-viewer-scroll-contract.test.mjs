import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const drive = readFileSync(new URL("../components/creator/CreatorDrive.tsx", import.meta.url), "utf8");
const viewer = readFileSync(new URL("../components/creator/CreatorPdfViewer.tsx", import.meta.url), "utf8");
const channel = readFileSync(new URL("../components/creator/CreatorChannelVideos.tsx", import.meta.url), "utf8");
const pdfCover = channel.slice(channel.indexOf("const PDF_COVER_MAX_CONCURRENT"), channel.indexOf("\nfunction waitForVideoEvent("));
const shared = readFileSync(new URL("../components/creator/CreatorSharedDriveFolder.tsx", import.meta.url), "utf8");
const trackingMigration = readFileSync(new URL("../supabase/migrations/20261209235452_creator_drive_view_tracking_privacy.sql", import.meta.url), "utf8");
const annotationsMigration = readFileSync(new URL("../supabase/migrations/20261209233718_creator_drive_file_views_and_annotations.sql", import.meta.url), "utf8");
const annotationAccessMigration = readFileSync(new URL("../supabase/migrations/20261210010115_creator_drive_annotation_file_access.sql", import.meta.url), "utf8");

test("solo la barra larga del documento controla todas las páginas PDF", () => {
  assert.match(drive, /const viewerScrollRef = useRef<HTMLElement>\(null\)/);
  assert.match(drive, /ref=\{viewerScrollRef\}[\s\S]*?overflow-y-auto/);
  assert.match(drive, /scrollRootRef=\{viewerScrollRef\}/);
  assert.match(viewer, /scrollRootRef: React\.RefObject<HTMLElement \| null>/);
  assert.match(viewer, /pdfjs\.getDocument\(\{ data: bytes \}\)/);
  assert.match(viewer, /Array\.from\(\{ length: pdfDocument\.numPages \}/);
  assert.match(viewer, /data-pdf-page=\{pageNumber\}/);
  assert.match(viewer, /page\.render\(/);
  assert.match(viewer, /addEventListener\("scroll", handleScroll/);
  assert.match(viewer, /removeEventListener\("scroll", handleScroll/);
  assert.match(viewer, /scrollIntoView\(\{ behavior: "smooth"/);
  assert.doesNotMatch(viewer, /overflow-auto|overflow-y-auto|overflow-scroll/);
});

test("al abrir el PDF se oculta el scroll del navegador y queda el del documento", () => {
  assert.match(drive, /body\.style\.overflow = "hidden"/);
  assert.match(drive, /root\.style\.overflow = "hidden"/);
  assert.match(drive, /body\.style\.overflow = previousBodyOverflow/);
  assert.match(drive, /root\.style\.overflow = previousRootOverflow/);
  assert.match(drive, /overflow-hidden overscroll-none bg-\[#0b0b0b\]/);
  assert.match(drive, /\[scrollbar-width:thin\]/);
  assert.ok(drive.includes("[&::-webkit-scrollbar]:w-[6px]"));
  assert.match(drive, /scrollbar-color:#777777_#202124/);
  assert.match(drive, /fileId=\{viewerFile\.id\}/);
  assert.match(drive, /get_creator_drive_file_view_counts/);
  assert.match(drive, /<Eye className="h-3\.5 w-3\.5" \/>/);
  assert.match(viewer, /onViewed\?\.\(\)/);
  assert.match(viewer, /creator_drive_file_annotations/);
  assert.match(viewer, /highlighter/);
  assert.match(viewer, /handlePointerDown/);
  assert.doesNotMatch(viewer, /searchDocument|searchOpen|copyDocumentLink|shareDocument/);
  assert.doesNotMatch(viewer, /min-h-11 flex-wrap items-center gap-1|Resaltador amarillo activado/);
  assert.match(viewer, /aria-label="Deshacer"/);
  assert.match(viewer, /aria-label="Rehacer"/);
  assert.ok(viewer.indexOf('aria-label="Descargar PDF"') < viewer.indexOf('aria-label="Deshacer"'));
  assert.ok(viewer.indexOf('aria-label="Descargar PDF"') < viewer.indexOf('aria-label="Rehacer"'));
});

test("el lápiz, resaltador amarillo y borrador viven centrados junto a la navegación del PDF", () => {
  assert.match(viewer, /useState<PdfTool>\("pen"\)/);
  assert.doesNotMatch(viewer, /toolButton\("move"|<Eye\b|<Palette\b|<Pencil\b|<Highlighter\b|<Eraser\b/);
  assert.match(viewer, /flex min-w-\[180px\] flex-1 items-center justify-center gap-2[\s\S]*?<PdfPenIcon \/>[\s\S]*?<PdfHighlighterIcon \/>[\s\S]*?<PdfEraserIcon \/>/);
  assert.match(viewer, /const penToolsLeft = Math\.max\(150, \(viewportWidth - renderedPageWidth\) \/ 2 \+ renderedPageWidth \* 0\.21 \+ 130\)/);
  assert.match(viewer, /style=\{\{ left: penToolsLeft \}\}/);
  assert.match(viewer, /aria-label="Lápiz: color y tamaño"/);
  assert.match(viewer, /setPaletteOpen\(\(open\) => !open\)/);
  assert.match(viewer, /grid grid-cols-6 gap-x-3 gap-y-3/);
  assert.match(viewer, /Tamaño/);
  assert.match(viewer, /aria-label="Marcar resaltado"/);
  assert.match(viewer, /const HIGHLIGHTER_COLOR = "#fff000"/);
  assert.match(viewer, /color: kind === "highlighter" \? HIGHLIGHTER_COLOR : selectedColor/);
  assert.match(viewer, /aria-label="Borrador: grosor"/);
  assert.match(viewer, /aria-label="Grosor del borrador"/);
  assert.match(viewer, /min=\{4\} max=\{36\} step=\{2\}/);
  assert.match(viewer, /const \[eraserSize, setEraserSize\] = useState\(8\)/);
  assert.match(viewer, /const radiusPx = eraserSize \/ 2/);
  assert.match(viewer, /annotationCanvasRef\.current\?\.getBoundingClientRect\(\)/);
  assert.match(viewer, /annotationDistancePx\(point, annotation, visibleWidth, visibleHeight\)/);
  assert.match(viewer, /visibleStrokeWidth = annotation\.width \* \(visibleWidth \/ Math\.max\(1, pageSize\.width\)\)/);
  assert.match(viewer, /distanceToSegmentPx/);
  assert.match(viewer, /setActiveTool\("move"\)/);
});

test("PDF.js destruye la tarea de carga y no llama destroy en PDFDocumentProxy", () => {
  assert.match(viewer, /destroyLoadingTask = \(\) =>/);
  assert.match(viewer, /loadingTask\.destroy\(\)/);
  assert.match(viewer, /if \(destroyLoadingTask\) void destroyLoadingTask\(\)/);
  assert.doesNotMatch(viewer, /loadedDocument\.destroy\(\)/);
});

test("Creator channel Material uses gray narrow scroll and counts only rendered student views", () => {
  assert.match(channel, /\[scrollbar-width:thin\]/);
  assert.ok(channel.includes("[&::-webkit-scrollbar]:w-[6px]"));
  assert.match(channel, /const body = document\.body/);
  assert.match(channel, /body\.style\.overflow = "hidden"/);
  assert.match(channel, /fileId=\{activeDocument\.id\}/);
  assert.match(channel, /onViewed=\{recordActiveDocumentView\}/);
  assert.match(channel, /record_creator_drive_file_view/);
  assert.match(channel, /get_creator_drive_file_view_counts/);
  assert.match(channel, /const \[pendingForward, setPendingForward\] = useState\(false\)/);
  assert.match(channel, /disabled=\{loadingMore && pendingForward\}/);
  assert.doesNotMatch(channel, /disabled=\{loadingMore && pendingForwardRef\.current\}/);
  assert.match(channel, /<Eye className="h-3\.5 w-3\.5" \/>/);
  assert.match(viewer, /if \(viewedRef\.current\) return/);
  assert.match(viewer, /onViewed\?\.\(\)/);
  assert.match(shared, /fileId=\{viewerFile\.id\}/);
  assert.match(shared, /onViewed=\{recordDocumentView\}/);
  assert.match(shared, /record_creator_drive_file_view/);
  assert.match(shared, /scrollbar-color:#777777_#202124/);
  assert.match(drive, /fileViewCounts\[file\.id\] \?\? 0/);
  assert.match(drive, /get_creator_drive_file_view_counts/);
  assert.match(channel, /get_creator_drive_file_view_counts/);
  assert.doesNotMatch(channel, /get_creator_content_public_metrics/);
  assert.match(trackingMigration, /if v_owner <> v_user then[\s\S]*?return 0;/);
  assert.match(trackingMigration, /last_viewed_at = case[\s\S]*?else private\.creator_drive_file_views\.last_viewed_at/);
});


test("el visor confirma antes de salir cuando hay anotaciones pendientes", () => {
  assert.match(viewer, /onRegisterCloseRequest\?: \(handler: \(\(\) => void\) \| null\) => void/);
  assert.match(viewer, /setCloseConfirmationOpen\(true\)/);
  assert.match(viewer, /¿Estás seguro de salirte sin guardar los cambios\?/);
  assert.match(viewer, /No guardar[\s\S]*?Guardar[\s\S]*?Cancelar/);
  assert.match(viewer, /const saveAnnotations = useCallback\(async \(\): Promise<boolean> =>/);
  assert.doesNotMatch(viewer, /window\.setTimeout\(\(\) => \{\s*void saveAnnotations\(\)/);
  assert.match(drive, /onRegisterCloseRequest=\{registerViewerCloseRequest\}/);
  assert.match(shared, /onRegisterCloseRequest=\{registerViewerCloseRequest\}/);
  assert.match(channel, /onRegisterCloseRequest=\{registerViewerCloseRequest\}/);
});


test("las anotaciones de un PDF son privadas por archivo y por lector", () => {
  assert.match(viewer, /localStorage\.getItem\("peakscore:pdf-annotations:" \+ userId \+ ":" \+ fileId\)/);
  assert.match(viewer, /\.eq\("file_id", fileId\)\s*\.eq\("viewer_id", userId\)/);
  assert.match(viewer, /viewer_id: viewerUserId/);
  assert.match(viewer, /ref=\{canvasRef\}/);
  assert.match(viewer, /ref=\{annotationCanvasRef\}/);
  assert.match(annotationsMigration, /primary key \(file_id, viewer_id\)/);
  assert.match(annotationAccessMigration, /create policy creator_drive_file_annotations_read_own_accessible/);
  assert.match(annotationAccessMigration, /create policy creator_drive_file_annotations_insert_own_accessible/);
  assert.match(annotationAccessMigration, /create policy creator_drive_file_annotations_update_own_accessible/);
  assert.match(annotationAccessMigration, /create policy creator_drive_file_annotations_delete_own_accessible/);
  assert.ok((annotationAccessMigration.match(/viewer_id = \(select auth\.uid\(\)\)/g) ?? []).length >= 5);
  assert.match(annotationAccessMigration, /private\.creator_drive_can_access_file\(file_id, \(select auth\.uid\(\)\)\)/);
});

test("el borrador borra por distancia en píxeles y permite ajustar su grosor", () => {
  assert.match(viewer, /eraserSize: number/);
  assert.match(viewer, /annotationDistancePx/);
  assert.match(viewer, /const radiusPx = eraserSize \/ 2/);
  assert.match(viewer, /Grosor del borrador/);
  assert.match(viewer, /aria-label="Grosor del borrador"/);
  assert.match(viewer, /setEraserSize\(Number\(event\.target\.value\)\)/);
});


test("las miniaturas PDF usan cola limitada, plazo real y caché de sesión", () => {
  assert.match(pdfCover, /PDF_COVER_MAX_CONCURRENT = 2/);
  assert.match(pdfCover, /PDF_COVER_TIMEOUT_MS = 12_000/);
  assert.match(pdfCover, /activePdfCoverRenders < PDF_COVER_MAX_CONCURRENT/);
  assert.match(pdfCover, /schedulePdfCover\\(abortController\\.signal, async \\(\\) =>/);
  assert.match(pdfCover, /pdfCoverBlobCache\\.get\\(file\\.id\\)/);
  assert.match(pdfCover, /rememberPdfCover\\(file\\.id, blob\\)/);
  assert.match(pdfCover, /signal\\.addEventListener\\("abort", handleAbort/);
  assert.doesNotMatch(pdfCover, /}, 2500\\)/);
});
