import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const learningCatalog = read("../components/aprender/LearningCatalog.tsx");
const chispasRail = read("../components/creator/ChispasChannelRail.tsx");
const explorerRoute = read("../app/aprender/mira-y-aprende/page.tsx");
const explorerRouteLoading = read("../app/aprender/mira-y-aprende/loading.tsx");
const watchLoading = read("../app/explorador/[id]/loading.tsx");
const watchPage = read("../components/aprender/PublishedCreatorContent.tsx");
const watchRoute = read("../app/explorador/[id]/page.tsx");
const globalNavbar = read("../components/layout/GlobalNavbar.tsx");
const chispasRoute = read("../app/chispas/page.tsx");
const chispasFeed = read("../components/aprender/ChispasFeed.tsx");
const omegaLauncher = read("../components/layout/GlobalOrbyClassroomLauncher.tsx");
const metadataMigration = read("../supabase/migrations/20261212174236_creator_explorer_mobile_feed_card_metadata.sql");

test("el Explorador intercala Chispas reales tras dos vídeos normales y mantiene el rail de escritorio", () => {
  assert.match(learningCatalog, /index === Math\.min\(1, items\.length - 1\)/);
  assert.match(learningCatalog, /<ChispasChannelRail creatorId=\{null\} mode="explorer" mobileInline \/>/);
  assert.match(learningCatalog, /<ChispasChannelRail creatorId=\{null\} mode="explorer" desktopOnly \/>/);
  assert.match(learningCatalog, /EXPLORER_INITIAL_SKELETON_COUNT = 6/);
  assert.match(learningCatalog, /const EXPLORER_PAGE_SIZE = 48/);
});

test("Chispas solo consulta publicaciones cortas, públicas, gratuitas y publicadas", () => {
  assert.match(chispasRail, /\.eq\("is_short", true\)/);
  assert.match(chispasRail, /\.eq\("publication_status", "published"\)/);
  assert.match(chispasRail, /\.eq\("access_type", "free"\)/);
  assert.match(chispasRail, /\.eq\("visibility", "public"\)/);
  assert.match(chispasRail, /\.limit\(mode === "explorer" \? \(mobileInline \? 100 : 5\) : 12\)/);
  assert.match(chispasRail, /shuffleItems\(fetchedRows\)\.slice\(0, 4\)/);
  assert.match(chispasRail, /if \(mode !== "explorer"\) return null/);
});

test("la página normal del Explorador solo obtiene vídeos largos y conserva la paginación", () => {
  assert.match(learningCatalog, /\.eq\("is_short", false\)/);
  assert.match(learningCatalog, /\.eq\("access_type", "free"\)/);
  assert.match(learningCatalog, /function shuffleExplorerItems/);
  assert.match(learningCatalog, /const EXPLORER_RANDOM_POOL_SIZE = 120/);
  assert.match(learningCatalog, /overflowCardsRef\.current = shuffledCards\.slice\(EXPLORER_PAGE_SIZE\)/);
  assert.match(learningCatalog, /nextOffsetRef\.current = start \+ rows\.length/);
  assert.doesNotMatch(watchRoute, /chispasRows|chispasRecommendations|get_creator_chispas_engagement/i);
});

test("la ruta normal muestra el catálogo una sola vez y F5 dispone de skeletons equivalentes", () => {
  assert.match(explorerRoute, /<LearningExplorerSection \/>/);
  assert.doesNotMatch(explorerRoute, /<ChispasChannelRail/);
  assert.match(explorerRouteLoading, /aria-label="Cargando el Explorador"/);
  assert.match(explorerRouteLoading, /aria-busy="true"/);
  assert.match(explorerRouteLoading, /aspect-video/);
  assert.match(explorerRouteLoading, /aspect-\[9\/16\]/);
  assert.match(explorerRouteLoading, /grid-cols-2/);
  assert.match(learningCatalog, /loadingCardCount/);
});

test("Aprende ofrece Minijuegos y Mira y aprende, no una categoría obsoleta de Niveles", () => {
  assert.doesNotMatch(globalNavbar, /label: "Niveles"/);
  assert.match(globalNavbar, /label: "Minijuegos"/);
  assert.match(globalNavbar, /label: "Mira y aprende"/);
});

test("F5 reserva el reproductor y el aside del vídeo con las proporciones reales", () => {
  assert.match(watchLoading, /aria-busy="true"/);
  assert.match(watchLoading, /group\/player relative aspect-\[4\/3\] w-full overflow-hidden bg-\[#080808\] sm:aspect-video/);
  assert.match(watchLoading, /h-7 w-\[min\(72%,620px\)\]/);
  assert.match(watchLoading, /aria-label="Cargando contenido del curso y vídeos recomendados"/);
  assert.match(watchLoading, /Array\.from\(\{ length: 7 \}\)/);
  assert.match(watchPage, /aspect-\[4\/3\] w-full overflow-hidden bg-black sm:aspect-video/);
});

test("los vídeos normales muestran identidad, interacciones y metadatos del creador en móvil", () => {
  assert.match(learningCatalog, /presentation="feed"/);
  assert.match(learningCatalog, /creatorAvatarUrl/);
  assert.match(learningCatalog, /creatorHandle/);
  assert.match(learningCatalog, /formatSocialCount\(item\.viewCount\)/);
  assert.match(learningCatalog, /formatExplorerRelativeDate\(item\.published_at\)/);
  assert.match(learningCatalog, /<CreatorContentActions/);
  assert.match(learningCatalog, /initialCommentCount=\{item\.commentCount\}/);
  assert.match(metadataMigration, /get_creator_explorer_card_metadata/);
  assert.match(metadataMigration, /creator_content_views/);
  assert.match(metadataMigration, /community_member_profiles/);
});

test("el botón flotante de OmegaX está excluido y las Chispas conservan el retorno al Explorador", () => {
  assert.match(omegaLauncher, /path === "\/explorador" \|\| path\.startsWith\("\/explorador\/"\)/);
  assert.match(omegaLauncher, /if \(!isAuthenticated \|\| isExcludedPath\(pathname\)\) return null/);
  assert.match(chispasRail, /\/aprender\/mira-y-aprende/);
  assert.match(chispasRoute, /requestedReturnTo === "\/aprender\/mira-y-aprende"/);
  assert.match(chispasFeed, /initialVideoId/);
});
