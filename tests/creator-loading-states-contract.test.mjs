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
  assert.match(player, /function SpiralLoader/);
  assert.match(player, /const \[isBuffering, setIsBuffering\] = useState\(true\)/);
  assert.match(player, /onCanPlay=\{\(event\) => \{/);
  assert.match(player, /event\.currentTarget\.play\(\)\.catch/);
  assert.match(player, /onWaiting=\{\(\) => setIsBuffering\(true\)\}/);
  assert.match(player, /onPlaying=\{\(\) => \{/);
  assert.match(player, /<SpiralLoader label="Cargando vídeo\.\.\." \/>/);
  assert.match(player, /const \[shouldAutoplayChapter, setShouldAutoplayChapter\] = useState\(true\)/);
  assert.match(player, /preload="auto"/);
});

const creatorChannel = read("../components/creator/CreatorChannelPage.tsx");
const creatorProfile = read("../components/creator/CreatorTeacherProfile.tsx");
const creatorServerPage = read("../app/profesor/page.tsx");
const creatorRouteLoader = read("../app/profesor/loading.tsx");

test("Creator renders immediately with verified claims and a lightweight route skeleton", () => {
  assert.doesNotMatch(creatorChannel, /CommunitySaturnLoader|minimumLoaderMs|maximumLoaderMs/);
  assert.match(creatorServerPage, /supabase\.auth\.getClaims\(\)/);
  assert.match(creatorServerPage, /AbortSignal\.timeout\(1800\)/);
  assert.doesNotMatch(creatorServerPage, /supabase\.auth\.getUser\(\)|Promise\.race|2350/);
  assert.match(creatorRouteLoader, /animate-pulse/);
  assert.match(creatorProfile, /useState<TeacherProfile \\| null>\\(initialProfile\\)/);
});

const creatorVideos = read("../components/creator/CreatorChannelVideos.tsx");

test("Creator videos use the modular color cube and only show loading cards for real videos", () => {
  assert.match(creatorVideos, /ModularCubeLoader/);
  assert.match(creatorVideos, /const \[contentLoadingCount, setContentLoadingCount\] = useState<number \| null>\(null\)/);
  assert.match(creatorVideos, /const visibleCount = currentRows\.length/);
  assert.match(creatorVideos, /const hasNextPage = fetchedRows\.length > ITEMS_PER_CAROUSEL_PAGE/);
  assert.match(creatorVideos, /\.range\(offset, offset \+ ITEMS_PER_CAROUSEL_PAGE\)/);
  assert.match(creatorVideos, /setContentLoadingCount\(result.visibleCount\)/);
  assert.match(creatorVideos, /Array\.from\(\{ length: contentLoadingCount \}/);
  assert.doesNotMatch(creatorVideos, /\[0, 1, 2, 3, 4\]\.map\(\(key\) => \([\s\S]*?Cargando vídeos/);
  assert.match(creatorVideos, /contentTotal - contentPage \* ITEMS_PER_CAROUSEL_PAGE/);
});

test("el estado visual de miniatura termina en 2,5 segundos sin cancelar el fotograma real", () => {
  assert.match(creatorVideos, /thumbnailTimerRef\.current = window\.setTimeout/);
  assert.match(creatorVideos, /setThumbnailTimedOut\(true\)/);
  assert.match(creatorVideos, /async function createVideoPoster\\(videoUrl: string, signal: AbortSignal\\)/);
  assert.match(creatorVideos, /timeoutMs = 8000/);
  assert.doesNotMatch(creatorVideos, /thumbnailDeadlineRef|thumbnailTimedOutRef|posterAbortRef\.current\?\.abort\(\)[\s\S]*?setThumbnailTimedOut/);
  assert.match(creatorVideos, /if \(cancelled \|\| abortController\.signal\.aborted\)/);
});

test("Material no simula tarjetas mientras consulta: muestra un solo loader y luego exactamente los PDFs reales", () => {
  assert.match(creatorVideos, /mode === "material" \? \([\s\S]*?documentLoading \|\| premiumMaterialLoading \? \([\s\S]*?<ModularCubeLoader \/>/);
  assert.doesNotMatch(creatorVideos, /Cargando portadas de documentos/);
  assert.match(creatorVideos, /pageDocuments\.map\(\(file\)/);
});

test("Creator no muestra un cubo global mientras espera el conteo real de videos", () => {
  assert.match(creatorVideos, /Array\.from\(\{ length: contentLoadingCount \}/);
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

test("Creator pagina por separado las secciones gratuitas y Premium de cinco en cinco", () => {
  assert.match(creatorVideos, /fetchCreatorChannelVideos\(userId, "free", contentPage\)/);
  assert.match(creatorVideos, /fetchCreatorChannelVideos\(ownerId, "premium", premiumContentPage\)/);
  assert.match(creatorVideos, /premiumContentTotal - premiumContentPage \* ITEMS_PER_CAROUSEL_PAGE/);
  assert.match(creatorVideos, /Ver más materiales Premium/);
});
