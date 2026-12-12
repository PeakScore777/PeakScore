import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const explorer = read("../components/aprender/LearningCatalog.tsx");
const actions = read("../components/aprender/CreatorContentActions.tsx");
const comments = read("../components/aprender/CreatorContentComments.tsx");
const watchPage = read("../app/explorador/[id]/page.tsx");
const player = read("../components/aprender/PublishedCreatorContent.tsx");
const migration = read("../supabase/migrations/20261212185500_creator_content_saves_and_explorer_interactions.sql");
const globalCss = read("../app/globals.css");

test("mobile Explorer keeps Chispas in its rail and wires normal-video actions", () => {
  assert.match(explorer, /\.eq\("is_short", false\)/);
  assert.match(explorer, /<ChispasChannelRail creatorId=\{null\} mode="explorer" mobileInline/);
  assert.match(explorer, /<CreatorContentActions[\s\S]*?initialCommentCount=\{item\.commentCount\}[\s\S]*?compact/);
  assert.match(explorer, /get_creator_explorer_card_interactions/);
  assert.match(explorer, /offset \+= 48/);
});

test("normal-video watch recommendations never request or render Chispas", () => {
  assert.match(watchPage, /\.eq\("is_short", false\)/);
  assert.doesNotMatch(watchPage, /chispasRows|chispasRecommendations|get_creator_chispas_engagement/);
  assert.doesNotMatch(player, /chispas/i);
  assert.match(player, /recommendations\.map/);
  assert.match(player, /initialSaved=\{content\.initialSaved\}/);
  assert.match(player, /commentPreview=\{content\.commentPreview\}/);
  assert.match(player, /mt-2 sm:hidden/);
  assert.match(player, /<h1 className="mt-5 text-2xl font-black tracking-tight sm:text-3xl">\{content\.title\}<\/h1>[\s\S]*?@\{content\.creatorHandle/);
  assert.match(player, /AnimatedNumber value=\{likeCount\}[\s\S]*?AnimatedNumber value=\{viewCount\}/);
  assert.match(player, /description\.trim\(\)\.length > 120/);
  assert.match(player, /descriptionExpanded \? "Mostrar menos" : "más"/);
  assert.match(player, /@\{content\.creatorHandle/);
  assert.match(player, /const steps = distance;/);\n  assert.match(player, /animate=\{\{ y: "-" \+ steps \+ "em" \}\}/);\n  assert.doesNotMatch(player, /: steps \+ "em"/);\n  assert.match(player, /AnimatedNumber value=\{likeCount\}/);
  assert.match(player, /AnimatedNumber value=\{viewCount\}/);
  assert.match(player, /description\.trim\(\)\.length > 120/);
  assert.match(player, /descriptionExpanded \? "Mostrar menos" : "más"/);
  assert.match(player, /descriptionExpanded \? "Mostrar menos" : "más"/);
  assert.match(actions, /onLikesCount\?: \(count: number\) => void/);
  assert.match(actions, /onLikesCount\?\.\(optimisticLikes\)/);
  assert.doesNotMatch(actions, /mobileIdentity\.handle|mobileIdentity\.subject/);
  assert.match(player, /function handleVideoClick\(event: React\.MouseEvent/);
  assert.match(player, /function handleVideoPointerUp\(event: React\.PointerEvent/);
  assert.match(player, /onPointerUp=\{handleVideoPointerUp\}/);
  assert.match(player, /function handleMobileVideoTap\(clientX: number\)/);
  assert.match(player, /matchMedia\("\(max-width: 639px\)"\)/);
  assert.match(player, /previousTap\.side === side/);
  assert.match(player, /skip\(side \* 10\)/);
  assert.match(player, /pointer-events-auto mb-\[3px\] flex h-8 items-end justify-between sm:hidden/);
  assert.match(player, /pointer-events-auto hidden items-center justify-between gap-2 text-white sm:flex/);
  assert.match(player, /absolute right-\[7px\] top-3 z-30 flex items-center gap-1 sm:hidden/);
  assert.match(player, /playbackFeedback === "rewind"[\s\S]*?left-\[calc\(12%-8px\)\][\s\S]*?>-10<\/span>/);
  assert.match(player, /playbackFeedback === "forward"[\s\S]*?right-\[calc\(12%-8px\)\][\s\S]*?>\+10<\/span>/);
  assert.match(player, /placement === "top" \? "size-9 bg-\[#707070\]\/80 text-white/);\n  assert.match(player, /size-9 items-center justify-center rounded-full bg-\[#707070\]\/80/);\n  assert.match(player, /placement === "top" \? "size-5" : "size-\[18px\]"/);
  assert.match(player, /playbackFeedback === "pause"/);
  assert.match(player, /playbackFeedback === "play"/);
  assert.match(player, /touchAction: "manipulation"/);
  assert.match(player, /showSave=\{content\.content_type === "course" && content\.access_type === "free"\}/);
  assert.match(player, /aspect-\[4\/3\] w-full overflow-hidden bg-black sm:aspect-video/);
  assert.match(player, /object-cover sm:object-contain/);
  assert.match(player, /data-ps-creator-video-player="true"/);
  assert.match(player, /orientation\.lock\?\.\("landscape"\)/);\n  assert.match(player, /orientationBeforeFullscreenRef\.current = orientation\.type/);\n  assert.match(player, /orientation\.lock\?\.\(previousOrientation\)/);\n  assert.match(player, /orientation\.unlock\?\(\)/);
  assert.match(player, /ps-video-mobile-fullscreen/);
  assert.match(globalCss, /html\.ps-video-mobile-fullscreen \[data-peakscore-global-navbar="true"\]/);
  assert.match(globalCss, /\[data-ps-creator-video-player="true"\]:fullscreen/);
  assert.match(player, /-mx-3 overflow-hidden rounded-none bg-black shadow-sm/);
  assert.match(player, /group hidden min-w-0 items-center gap-3[\s\S]*?sm:flex/);
  assert.match(player, /mobileIdentity=\{\{/);
  assert.match(watchPage, /\.select\("avatar_path,account_name"\)/);
  assert.match(watchPage, /creatorHandle,/);
  assert.match(player, /creatorHandle: string/);
  assert.match(watchPage, /\.is\("parent_id", null\)/);
  assert.match(watchPage, /commentPreview = \{/);
});

test("video actions persist saves and open the reusable comments bottom sheet", () => {
  assert.match(actions, /creator_content_saves/);
  assert.match(actions, /setCommentsOpen\(true\)/);
  assert.match(actions, /showComments && commentsOpen/);
  assert.match(actions, /<CreatorContentComments/);
  assert.match(actions, /h-\[min\(58dvh,780px\)\]/);
  assert.match(actions, /h-\[min\(84dvh,1280px\)\]/);
  assert.match(actions, /useDragControls/);
  assert.match(actions, /dragControls=\{commentsDragControls\}/);
  assert.match(actions, /dragListener=\{false\}/);
  assert.match(actions, /onPointerDown=\{\(event\) => commentsDragControls\.start\(event\)\}/);
  assert.doesNotMatch(actions, /<motion\.div[\s\S]*?drag="y"[\s\S]*?commentsDragControls/);
  assert.match(actions, /drag="y"/);
  assert.match(actions, /dragConstraints=\{\{ top: -160, bottom: 760 \}\}/);
  assert.match(actions, /setCommentsExpanded\(true\)/);
  assert.match(actions, /!compact && !isOwnContent/);
  assert.match(actions, /showSave &&/);
  assert.match(actions, /!compact && showComments && \(/);
  assert.match(actions, /Abrir comentarios del vídeo/);
  assert.match(actions, /mobileIdentity && \(/);
  assert.match(actions, /size-11 shrink-0 items-center justify-center overflow-hidden rounded-full sm:hidden/);
  assert.match(actions, /ml-\[3px\] inline-flex size-11 shrink-0 items-center.*sm:ml-\[25px\] sm:size-10/);
  assert.match(actions, /hidden -translate-x-1\/2 items-center gap-2[\s\S]*?sm:inline-flex/);
  assert.match(actions, /inline-flex size-11 items-center justify-center overflow-visible/);
  assert.match(actions, /hidden items-center gap-2 sm:inline-flex/);
  assert.match(actions, /w-full min-w-0 flex-nowrap items-center gap-1\.5/);
});

test("dark comment sheet supports featured and newest sorting", () => {
  assert.match(comments, /Destacados/);
  assert.match(comments, /Más recientes/);
  assert.match(comments, /sortMode === "featured"/);
  assert.match(comments, /reactionStats\.get\(a\.id\)/);
  assert.match(comments, /const expanded = forceExpanded \|\| expandedReplyIds\.has\(comment\.id\);/);
  assert.doesNotMatch(comments, /const expanded = forceExpanded \|\| expandedReplyIds\.has\(comment\.id\) \|\| replyingTo === comment\.id/);
  assert.doesNotMatch(comments, /bestReply/);
  assert.match(comments, /children\.map\(\(child\) => renderComment\(child, depth \+ 1, true\)\)/);
  assert.match(comments, /: null\}\s*\{!forceExpanded/);
});

test("normal-video saves are protected by authenticated RLS and bounded interaction RPC", () => {
  assert.match(migration, /create table if not exists public\.creator_content_saves/);
  assert.match(migration, /alter table public\.creator_content_saves enable row level security/);
  assert.match(migration, /user_id = \(select auth\.uid\(\)\)/);
  assert.match(migration, /too_many_explorer_content_ids/);
  assert.match(migration, /is_saved/);
});
