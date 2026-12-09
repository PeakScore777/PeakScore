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

test("Creator muestra Saturno mientras el servidor termina de cargar todos los datos del perfil", () => {
  assert.match(creatorChannel, /CommunitySaturnLoader label="Cargando perfil\.\.\."/);
  assert.match(creatorChannel, /top-\[76px\] bottom-0/);
  assert.match(creatorChannel, /minimumLoaderMs = 450/);
  assert.match(creatorChannel, /maximumLoaderMs = 2500/);
  assert.match(creatorServerPage, /setTimeout\(\(\) => resolve\(null\), 2350\)/);
  assert.match(creatorServerPage, /Promise\.race\(\[loadCreatorProfile\(\), timeout\]\)/);
  assert.match(creatorServerPage, /remainingMaximumLoaderMs/);
  assert.match(creatorRouteLoader, /CommunitySaturnLoader label="Cargando perfil\.\.\."/);
  assert.match(creatorServerPage, /Promise\.all\(\[/);
  assert.match(creatorServerPage, /get_my_creator_dashboard_stats/);
  assert.match(creatorServerPage, /community_member_profiles/);
  assert.match(creatorServerPage, /get_my_creator_likes_count/);
  assert.match(creatorProfile, /initialProfile: CreatorTeacherProfileData \| null/);
  assert.match(creatorProfile, /useState<TeacherProfile \| null>\(initialProfile\)/);
});

const creatorVideos = read("../components/creator/CreatorChannelVideos.tsx");

test("Creator videos use the modular color cube and only show loading cards for real videos", () => {
  assert.match(creatorVideos, /ModularCubeLoader/);
  assert.match(creatorVideos, /const \[contentLoadingCount, setContentLoadingCount\] = useState<number \| null>\(null\)/);
  assert.match(creatorVideos, /const visibleCount = Math.min\(ITEMS_PER_CAROUSEL_PAGE, Math.max\(0, total - offset\)\)/);
  assert.match(creatorVideos, /setContentLoadingCount\(result.visibleCount\)/);
  assert.match(creatorVideos, /Array\.from\(\{ length: contentLoadingCount \}/);
  assert.doesNotMatch(creatorVideos, /\[0, 1, 2, 3, 4\]\.map\(\(key\) => \([\s\S]*?Cargando vídeos/);
  assert.match(creatorVideos, /contentTotal - contentPage \* ITEMS_PER_CAROUSEL_PAGE/);
});

test("las miniaturas de video y los PDFs terminan su estado de carga en un máximo de 2,5 segundos", () => {
  assert.match(creatorVideos, /thumbnailDeadlineRef\.current = deadline/);
  assert.match(creatorVideos, /Date\.now\(\) \+ 2500/);
  assert.match(creatorVideos, /thumbnailTimerRef\.current = window\.setTimeout\(\(\) => \{[\s\S]*?setThumbnailTimedOut\(true\)[\s\S]*?\}, 2500\)/);
  assert.match(creatorVideos, /function waitForVideoEvent\([\s\S]*?signal: AbortSignal[\s\S]*?deadline: number/);
  assert.match(creatorVideos, /async function createVideoPoster\(videoUrl: string, signal: AbortSignal, deadline: number\)/);
  assert.match(creatorVideos, /timeoutId = window\.setTimeout\(\(\) => \{[\s\S]*?setCoverState\("error"\)[\s\S]*?\}, 2500\)/);
  assert.match(creatorVideos, /abortController\.abort\(\)/);
});

test("Material no simula tarjetas mientras consulta: muestra un solo loader y luego exactamente los PDFs reales", () => {
  assert.match(creatorVideos, /mode === "material" \? \([\s\S]*?documentLoading \? \([\s\S]*?<ModularCubeLoader \/>/);
  assert.doesNotMatch(creatorVideos, /Cargando portadas de documentos/);
  assert.match(creatorVideos, /pageDocuments\.map\(\(file\)/);
});

test("Creator no muestra un cubo global mientras espera el conteo real de videos", () => {
  assert.match(creatorVideos, /contentLoadingCount !== null && contentLoadingCount > 0 \?/);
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
  assert.match(creatorVideos, /premiumMaterialTotal - premiumMaterialPage \* ITEMS_PER_CAROUSEL_PAGE/);
  assert.match(creatorVideos, /Ver más materiales Premium/);
});
