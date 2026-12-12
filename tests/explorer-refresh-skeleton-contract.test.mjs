import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const loading = read("../app/explorador/[id]/loading.tsx");
const page = read("../components/aprender/PublishedCreatorContent.tsx");
const watchPageRoute = read("../app/explorador/[id]/page.tsx");
const learningCatalog = read("../components/aprender/LearningCatalog.tsx");
const chispasRail = read("../components/creator/ChispasChannelRail.tsx");
const explorerRoute = read("../app/aprender/mira-y-aprende/page.tsx");
const explorerRouteLoading = read("../app/aprender/mira-y-aprende/loading.tsx");
const omegaLauncher = read("../components/layout/GlobalOrbyClassroomLauncher.tsx");
const globalNavbar = read("../components/layout/GlobalNavbar.tsx");
const explorerMetadataMigration = read("../supabase/migrations/20261212174236_creator_explorer_mobile_feed_card_metadata.sql");
const chispasRoute = read("../app/chispas/page.tsx");
const chispasFeed = read("../components/aprender/ChispasFeed.tsx");

test("el Explorador intercala Chispas reales después de dos videos normales en móvil", () => {
  assert.match(learningCatalog, /<LearningExplorerSection \/>[\s\S]*<ChispasChannelRail creatorId=\{null\} mode="explorer" desktopOnly \/>/);
  assert.match(learningCatalog, /import ChispasChannelRail from "@\/components\/creator\/ChispasChannelRail"/);
  assert.match(learningCatalog, /index === Math\.min\(1, items\.length - 1\)/);
  assert.match(learningCatalog, /mobileInline/);
  assert.match(chispasRail, /mode\?: "channel" \| "explorer"/);
  assert.match(chispasRail, /mobileInline\?: boolean/);
  assert.match(chispasRail, /desktopOnly\?: boolean/);
  assert.match(chispasRail, /\.eq\("is_short", true\)/);
  assert.match(chispasRail, /\.eq\("publication_status", "published"\)/);
  assert.match(chispasRail, /\.eq\("access_type", "free"\)/);
  assert.match(chispasRail, /\.eq\("visibility", "public"\)/);
  assert.match(chispasRail, /\.limit\(mode === "explorer" && mobileInline \? 100 : 12\)/);
  assert.match(chispasRail, /shuffleItems\(fetchedRows\)\.slice\(0, 4\)/);
  assert.match(chispasRail, /grid grid-cols-2 gap-\[3px\] sm:hidden/);
  assert.match(chispasRail, /aspect-\[2\/3\] w-full rounded-none border-0/);
  assert.match(chispasRail, /aspect-\[9\/16\] w-\[calc/);
  assert.doesNotMatch(chispasRail, /Plus|Próxima Chispa|Espacio disponible para una próxima Chispa/);
});

test("F5 mantiene la estructura del Explorador con esqueletos hasta que llegan videos y Chispas", () => {
  assert.match(explorerRoute, /<LearningExplorerSection \/>[\s\S]*<ChispasChannelRail creatorId=\{null\} mode="explorer" desktopOnly \/>/);
  assert.match(explorerRouteLoading, /aria-label="Cargando el Explorador"/);
  assert.match(explorerRouteLoading, /aria-busy="true"/);
  assert.match(explorerRouteLoading, /grid gap-5 sm:grid sm:grid-cols-2 xl:grid-cols-3/);
  assert.match(explorerRouteLoading, /aspect-video/);
  assert.match(explorerRouteLoading, /aspect-\[9\/16\]/);
  assert.match(explorerRouteLoading, /grid grid-cols-2 gap-\[3px\]/);
  assert.match(explorerRouteLoading, /space-y-4 px-3 sm:hidden/);
  assert.match(learningCatalog, /EXPLORER_INITIAL_SKELETON_COUNT = 6/);
  assert.match(learningCatalog, /useState\(EXPLORER_INITIAL_SKELETON_COUNT\)/);
  assert.match(chispasRail, /if \(mode !== "explorer"\) return null/);
  assert.match(chispasRail, /aria-busy="true"/);
});

test("el botón flotante de OmegaX no se muestra en el Explorador", () => {
  assert.match(omegaLauncher, /path === "\/aprender" \|\| path\.startsWith\("\/aprender\/"\)/);
  assert.match(omegaLauncher, /path === "\/explorador" \|\| path\.startsWith\("\/explorador\/"\)/);
  assert.match(omegaLauncher, /if \(!isAuthenticated \|\| isExcludedPath\(pathname\)\) return null/);
});

test("los videos gratuitos del Explorador excluyen Chispas en la primera página y en Cargar más", () => {
  const freeQueries = learningCatalog.split('.eq("content_type", "course")').slice(1);
  assert.equal(freeQueries.length, 2);
  for (const query of freeQueries) {
    assert.match(query, /\.eq\("is_short", false\)/);
    assert.match(query, /\.eq\("access_type", "free"\)/);
  }
  assert.match(chispasRail, /\.eq\("is_short", true\)/);
});

test("Aprende no ofrece Niveles en su menú desplegable", () => {
  assert.doesNotMatch(globalNavbar, /label: "Niveles"/);
  assert.match(globalNavbar, /label: "Juegos"/);
  assert.match(globalNavbar, /label: "Mira y aprende"/);
  assert.match(globalNavbar, /const LEARN_ITEMS: NavigationItem\[\] = \[[\s\S]*?label: "Juegos"[\s\S]*?label: "Mira y aprende"[\s\S]*?\];/);
});

test("el reproductor conserva el SpiralLoader original de PeakScore y no usa el anillo nuevo", () => {
  assert.ok(loading.includes("const SPIRAL_DOTS = ["));
  assert.ok(loading.includes("function SpiralLoader({ label }: { label: string })"));
  assert.ok(loading.includes('animationDuration: "900ms"'));
  assert.ok(loading.includes('<SpiralLoader label="Cargando vídeo..." />'));
  assert.ok(!loading.includes("border-white/20 bg-white/[.08]"));
  assert.ok(!loading.includes("border-2 border-white/25 border-t-white/80"));
});

test("F5 reserva el reproductor con su proporción final mientras se resuelve el video", () => {
  assert.match(loading, /aria-busy="true"/);
  assert.match(loading, /aria-label="Cargando vídeo y contenido relacionado"/);
  assert.match(loading, /-mx-3 overflow-hidden rounded-none bg-black shadow-sm scroll-mt-24 sm:mx-0 sm:rounded-2xl/);\n  assert.match(loading, /group\/player relative aspect-\[4\/3\] w-full overflow-hidden bg-\[#080808\] sm:aspect-video/);
  assert.match(loading, /className="relative size-12 animate-spin"/);
  assert.match(loading, /SPIRAL_DOTS\.map\(\(dot, index\) =>/);
  assert.match(page, /aspect-\[4\/3\] w-full overflow-hidden bg-black sm:aspect-video/);
  assert.match(page, /-mx-3 overflow-hidden rounded-none bg-black shadow-sm/);
});

test("el título, canal, acciones y descripción tienen placeholders en su posición final", () => {
  assert.match(loading, /h-6 w-\[min\(72%,620px\)\]/);
  assert.match(loading, /size-10 shrink-0 rounded-full/);
  assert.match(loading, /Channel identity and video actions/);
  assert.match(loading, /View count and description/);
  assert.match(loading, /h-3 w-\[94%\]/);
});

test("la página normal solo reserva siete recomendaciones de videos, sin Chispas", () => {
  assert.match(loading, /grid-cols-\[minmax\(0,1fr\)_430px\]/);
  assert.match(page, /xl:grid-cols-\[minmax\(0,1fr\)_430px\]/);
  assert.match(loading, /aria-label="Cargando vídeos recomendados"/);
  assert.match(loading, /aria-label="Cargando más vídeos del Explorador"/);
  assert.match(loading, /Array\.from\(\{ length: 7 \}\)/);
  assert.match(loading, /w-\[142px\]/);
  assert.match(page, /recommendations\.map\(\(item\) =>/);
  assert.match(page, /w-\[142px\]/);
  assert.doesNotMatch(loading, /Chispas/i);
  assert.doesNotMatch(page, /Chispas/i);
  assert.doesNotMatch(watchPageRoute, /chispasRows|chispasRecommendations|get_creator_chispas_engagement/i);
});

test("el fallback mantiene la geometría responsive del explorador sin desplazar sus columnas", () => {
  assert.match(loading, /max-w-\[1600px\]/);
  assert.match(loading, /xl:grid-cols-\[minmax\(0,1fr\)_430px\]/);
  assert.match(loading, /aspect-video/);
  assert.match(loading, /sm:px-6/);
});


test("los videos normales se presentan en móvil como feed de YouTube con miniatura panorámica e identidad del creador", () => {
  assert.match(learningCatalog, /presentation="feed"/);
  assert.match(learningCatalog, /space-y-4 px-3 sm:hidden/);
  assert.match(learningCatalog, /aspect-video/);
  assert.match(learningCatalog, /creatorAvatarUrl/);
  assert.match(learningCatalog, /creatorHandle/);
  assert.match(learningCatalog, /formatExplorerViewCount\(item\.viewCount\)/);
  assert.match(learningCatalog, /formatExplorerRelativeDate\(item\.published_at\)/);
  assert.match(learningCatalog, /<CreatorContentActions/);
  assert.match(learningCatalog, /initialCommentCount=\{item\.commentCount\}/);
  assert.match(learningCatalog, /initialSaved=\{item\.initialSaved\}/);
  assert.match(learningCatalog, /compact/);
  assert.match(learningCatalog, /get_creator_explorer_card_interactions/);
  assert.match(explorerMetadataMigration, /get_creator_explorer_card_metadata/);
  assert.match(explorerMetadataMigration, /creator_content_views/);
  assert.match(explorerMetadataMigration, /community_member_profiles/);
  assert.match(explorerMetadataMigration, /c\.is_short/);
  assert.match(explorerMetadataMigration, /c\.access_type = 'free'/);
});

test("abrir una Chispa desde el Explorador permite volver a Mira y aprende", () => {
  assert.match(chispasRail, /\/aprender\/mira-y-aprende/);
  assert.match(chispasRoute, /requestedReturnTo === "\/aprender\/mira-y-aprende"/);
  assert.match(learningCatalog, /index === Math\.min\(1, items\.length - 1\)[\s\S]*mobileInline/);
});


test("F5 selecciona videos y Chispas aleatorios por usuario sin perder la paginación", () => {
  assert.match(learningCatalog, /function shuffleExplorerItems/);
  assert.match(learningCatalog, /const EXPLORER_PAGE_SIZE = 48/);
  assert.match(learningCatalog, /const EXPLORER_RANDOM_POOL_SIZE = 120/);
  assert.match(learningCatalog, /const shuffledCards = shuffleExplorerItems\(await attachExplorerCardMetadata/);
  assert.match(learningCatalog, /overflowCardsRef\.current = shuffledCards\.slice\(EXPLORER_PAGE_SIZE\)/);
  assert.match(learningCatalog, /nextOffsetRef\.current = start \+ rows\.length/);
  assert.match(chispasRail, /function shuffleItems/);
  assert.match(chispasRail, /\.limit\(mode === "explorer" && mobileInline \? 100 : 12\)/);
  assert.match(chispasRail, /shuffleItems\(fetchedRows\)\.slice\(0, 4\)/);
  assert.match(chispasRoute, /function shuffleChispaRows/);
  assert.match(chispasRoute, /let rows = shuffleChispaRows/);
  assert.match(chispasFeed, /function shuffleChispaFeedItems/);
  assert.match(chispasFeed, /const rows = shuffleChispaFeedItems/);
});

test("cada Chispa abierta inicia su cola con esa publicación y continúa con otras al azar", () => {
  assert.match(chispasRoute, /rows = \[[\s\S]*requestedVideoId[\s\S]*shuffleChispaRows\(rows\.filter/);
  assert.match(chispasRoute, /shuffleChispaRows\(\(latestRows \?\? \[\]\) as ChispaRow\[\]\)/);
  assert.match(chispasFeed, /const orderedItems = useMemo/);
  assert.match(chispasFeed, /initialVideoId/);
  assert.match(watchPageRoute, /function shuffleExplorerRecommendations/);
  assert.doesNotMatch(watchPageRoute, /chispasRows|chispasRaw|chispasRecommendations/);
});

test("las recomendaciones normales cambian al entrar a otro video del Explorador", () => {
  assert.match(watchPageRoute, /function shuffleExplorerRecommendations/);
  assert.match(watchPageRoute, /shuffleExplorerRecommendations\(recommendationRows \?\? \[\]\)\.slice/);
  assert.match(watchPageRoute, /\.limit\(48\)/);
  assert.match(page, /recommendations\.map\(\(item\) =>/);
});
