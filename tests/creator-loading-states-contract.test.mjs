import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const drive = read("../components/creator/CreatorDrive.tsx");
const player = read("../components/aprender/PublishedCreatorContent.tsx");

test("Creator Drive muestra pulsating dots mientras cargan carpetas y biblioteca", () => {
  assert.match(drive, /function PulsatingDots/);
  assert.match(drive, /loading \? \([\s\S]*?PulsatingDots label="Cargando carpetas\.\.\."/);
  assert.match(drive, /PulsatingDots label="Cargando biblioteca\.\.\."/);
  assert.match(drive, /\) : rootFolders\.length === 0 \? \(/);
});

test("el reproductor muestra Spiral durante la carga y comienza al estar listo", () => {
  assert.match(player, /import \{ SpiralLoader \} from "@\/components\/loading-ui\/SpiralLoader"/);
  assert.match(player, /const \[isBuffering, setIsBuffering\] = useState\(true\)/);
  assert.match(player, /onCanPlay=\{\(event\) => \{/);
  assert.match(player, /autoPlayAttemptedRef\.current = true;\s*void video\.play\(\)\.catch/);
  assert.match(player, /onWaiting=\{\(\) => \{\s*if \(!hasStartedPlaybackRef\.current\) setIsBuffering\(true\)/);
  assert.match(player, /onPlaying=\{\(\) => \{/);
  assert.match(player, /<SpiralLoader label="Cargando vídeo\.\.\." \/>/);
  assert.match(player, /autoPlay=\{autoPlay\}/);
  assert.match(player, /preload=\{autoPlay \? "auto" : "none"\}/);
});

const creatorChannel = read("../components/creator/CreatorChannelPage.tsx");
const creatorProfile = read("../components/creator/CreatorTeacherProfile.tsx");
const creatorServerPage = read("../app/profesor/page.tsx");
const creatorRouteLoader = read("../app/profesor/loading.tsx");

test("Creator renders immediately with verified claims and a lightweight route skeleton", () => {
  assert.doesNotMatch(creatorChannel, /CommunitySaturnLoader|minimumLoaderMs|maximumLoaderMs/);
  assert.match(creatorServerPage, /supabase\.auth\.getClaims\(\)/);
  assert.match(creatorServerPage, /withTimeout\([\s\S]*?1200,/);
  assert.doesNotMatch(creatorServerPage, /supabase\.auth\.getUser\(\)|Promise\.race|2350/);
  assert.match(creatorRouteLoader, /animate-pulse/);
  assert.match(creatorProfile, /useState<TeacherProfile \| null>\(initialProfile\)/);
});

const creatorVideos = read("../components/creator/CreatorChannelVideos.tsx");

test("Creator videos use the modular color cube and only show loading cards for real videos", () => {
  assert.match(creatorVideos, /ModularCubeLoader/);
  assert.match(creatorVideos, /const \[contentLoadingCount, setContentLoadingCount\] = useState<number \| null>\(null\)/);
  assert.match(creatorVideos, /const visibleCount = currentRows\.length/);
  assert.match(creatorVideos, /const pageCount = Math\.max\(1, Math\.ceil\(total \/ ITEMS_PER_VIDEO_PAGE\)\)/);
  assert.match(creatorVideos, /\.range\(offset, offset \+ ITEMS_PER_VIDEO_PAGE - 1\)/);
  assert.match(creatorVideos, /setContentLoadingCount\(result.visibleCount\)/);
  assert.match(creatorVideos, /length: Math\.min\(ITEMS_PER_VIDEO_PAGE, Math\.max\(0, contentTotal - \(contentPage - 1\) \* ITEMS_PER_VIDEO_PAGE\)\)/);
  assert.doesNotMatch(creatorVideos, /\[0, 1, 2, 3, 4\]\.map\(\(key\) => \([\s\S]*?Cargando vídeos/);
  assert.match(creatorVideos, /const ITEMS_PER_VIDEO_PAGE = 20;/);
});

test("el estado visual de miniatura termina en 2,5 segundos sin cancelar el fotograma real", () => {
  assert.match(creatorVideos, /thumbnailTimerRef\.current = window\.setTimeout/);
  assert.match(creatorVideos, /setThumbnailTimedOut\(true\)/);
  assert.match(creatorVideos, /async function createVideoPoster\(videoUrl: string, signal: AbortSignal\)/);
  assert.match(creatorVideos, /timeoutMs = 8000/);
  assert.match(creatorVideos, /const startThumbnailDeadline = \(\) => \{[\s\S]*?setThumbnailTimedOut\(true\)[\s\S]*?\}, 2500\)/);
  assert.match(creatorVideos, /if \(cancelled \|\| abortController\.signal\.aborted\)/);
});

test("Material no simula tarjetas mientras consulta: muestra un solo loader y luego exactamente los PDFs reales", () => {
  assert.match(creatorVideos, /const \[documentLoading, setDocumentLoading\] = useState\(true\)/);
  assert.doesNotMatch(creatorVideos, /Cargando portadas de documentos/);
  assert.match(creatorVideos, /freeDriveDocuments\.map\(\(file\)/);
  assert.match(creatorVideos, /premiumDriveDocuments\.map\(\(file\)/);
});

test("Creator no muestra un cubo global mientras espera el conteo real de videos", () => {
  assert.match(creatorVideos, /length: Math\.min\(ITEMS_PER_VIDEO_PAGE, Math\.max\(0, contentTotal - \(contentPage - 1\) \* ITEMS_PER_VIDEO_PAGE\)\)/);
  assert.match(creatorVideos, /contentLoadingCount !== null && contentLoadingCount > 0 \?/);
  assert.doesNotMatch(
    creatorVideos,
    /role="status" aria-label="Cargando vídeos">\s*<ModularCubeLoader \/>/,
  );
});

test("una miniatura lenta puede aparecer después del límite visual de 2,5 segundos", () => {
  assert.match(creatorVideos, /thumbnailTimerRef\.current = window\.setTimeout/);
  assert.match(creatorVideos, /setThumbnailTimedOut\(true\)/);
  assert.match(creatorVideos, /\{displayedImageUrl \? \(/);
  assert.doesNotMatch(creatorVideos, /displayedImageUrl && !thumbnailTimedOut/);
  assert.match(creatorVideos, /!imageLoaded && !thumbnailTimedOut/);
});

test("Creator pagina por separado las secciones gratuitas y Premium con su propio total", () => {
  assert.match(creatorVideos, /fetchCreatorChannelVideos\(userId, "free", contentPage\)/);
  assert.match(creatorVideos, /fetchCreatorChannelVideos\(ownerId, "premium", premiumContentPage, managementMode\)/);
  assert.match(creatorVideos, /premiumContentTotal - \(premiumContentPage - 1\) \* ITEMS_PER_VIDEO_PAGE/);
  assert.match(creatorVideos, /premiumContentPageLoading \? "Cargando\.\.\." : "Ver más"/);
});

const explorerLoading = read("../app/explorador/[id]/loading.tsx");

test("YouTube conserva el reproductor, la información y las recomendaciones mientras F5 resuelve la página", () => {
  assert.match(explorerLoading, /aria-busy="true"/);
  assert.match(explorerLoading, /aspect-\[4\/3\] w-full overflow-hidden bg-\[#080808\] sm:aspect-video/);
  assert.match(explorerLoading, /grid-cols-\[minmax\(0,1fr\)_430px\]/);
  assert.match(explorerLoading, /Cargando reproductor e información/);
  assert.match(explorerLoading, /Cargando vídeos recomendados/);
  assert.match(explorerLoading, /Array\.from\(\{ length: 7 \}\)/);
  assert.match(explorerLoading, /Desktop channel identity\/actions/);
  assert.match(explorerLoading, /title, handle\/metrics, description, creator actions, comments/);
  assert.match(explorerLoading, /<SkeletonBlock className="h-/);
  assert.match(explorerLoading, /w-\[142px\]/);
});

