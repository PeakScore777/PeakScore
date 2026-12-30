import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const uploader = read("../components/creator/CreatorChispasUploader.tsx");
const uploadProgressComponent = read("../components/creator/CreatorUploadProgress.tsx");
const feed = read("../components/aprender/ChispasFeed.tsx");
const globalCss = read("../app/globals.css");
const mobileNavigationCss = read("../app/mobile-navigation.css");
const globalNavbar = read("../components/layout/GlobalNavbar.tsx");
const musicPlayer = read("../components/layout/PeakScoreMusicPlayer.tsx");
const comments = read("../components/aprender/CreatorContentComments.tsx");
const feedPage = read("../app/chispas/page.tsx");
const mobileBottomNavigation = read("../components/layout/MobileBottomNavigation.tsx");
const explorerRootPage = read("../app/explorador/page.tsx");
const publicCreatorChannelPage = read("../app/canal/[creatorId]/page.tsx");
const channelVideos = read("../components/creator/CreatorChannelVideos.tsx");
const channelRail = read("../components/creator/ChispasChannelRail.tsx");
const globalOmegaLauncher = read("../components/layout/GlobalOrbyClassroomLauncher.tsx");
const publishedCreatorContent = read("../components/aprender/PublishedCreatorContent.tsx");
const spiralLoader = read("../components/loading-ui/SpiralLoader.tsx");
const channelContentManager = read("../components/creator/CreatorChannelContent.tsx");
const studio = read("../components/creator/CreatorStudioHome.tsx");
const courseWizard = read("../components/creator/CreatorCourseWizard.tsx");
const publicationEditor = read("../components/creator/CreatorPublicationEditor.tsx");
const migration = read("../supabase/migrations/20261211152122_creator_chispas_short_video_feed.sql");
const engagementMigration = read("../supabase/migrations/20261211153016_creator_chispas_bulk_engagement.sql");
const genericSubmitGuardMigration = read("../supabase/migrations/20261211153157_creator_content_generic_submit_disallow_short_bypass.sql");
const videoQuotaAuditMigration = read("../supabase/migrations/20261211191948_creator_video_daily_quota_and_human_audit.sql");
const videoAuditEvidenceMigration = read("../supabase/migrations/20261211192145_creator_video_audit_require_evidence.sql");
const realtimeMetricsMigration = read("../supabase/migrations/20261211233000_creator_realtime_metrics_and_comment_event_split.sql");
const chispasViewMigration = read("../supabase/migrations/20261212161041_creator_chispas_verified_views_owner_and_loop_progress.sql");
const chispasRepeatViewsMigration = read("../supabase/migrations/20261212170027_creator_chispas_count_every_verified_loop_realtime.sql");
const chispasViewDayMigration = read("../supabase/migrations/20261212170108_creator_chispas_restore_view_day_value_without_dedupe.sql");
const chispasCompletionMigration = read("../supabase/migrations/20261212170836_creator_chispas_count_view_only_after_full_playback.sql");
const explorer = read("../app/explorador/[id]/page.tsx");
const publishedExplorerContent = read("../components/aprender/PublishedCreatorContent.tsx");
const learningExplorer = read("../components/aprender/LearningCatalog.tsx");

test("el modal de Chispas mantiene el límite de descripción y elimina los textos redundantes", () => {
  assert.match(uploader, /maxLength=\{250\}/);
  assert.match(uploader, /Math\.min\(event\.currentTarget\.scrollHeight,\s*208\)/);
  assert.doesNotMatch(uploader, /required|minLength=/);
  assert.match(uploader, /SUBJECTS\.filter\(\(item\)\s*=>\s*item\s*!==\s*subject\)/);
  assert.doesNotMatch(uploader, /Información que verán los estudiantes|Usaremos un fotograma del video|Portada pendiente|Selecciona un video para generar una portada automáticamente|La vista previa representa/);
  assert.match(uploader, /Editar portada/);
});

test("el publicador de Chispas elimina la tarjeta de archivo y los ajustes y deja el preview como selector", () => {
  assert.doesNotMatch(uploader, /Archivo de video|Ningún video seleccionado|Selecciona un video vertical MP4 o WebM para comenzar|Archivo listo para preparar y subir a PeakScore/);
  assert.doesNotMatch(uploader, /Ajustes de publicación|Visibilidad|Acceso|Tras revisión|Las Chispas son gratuitas y públicas/);
  assert.match(uploader, /aria-label="Seleccionar video"/);
  assert.match(uploader, /onClick=\{\(\) => fileInputRef\.current\?\.click\(\)\}/);
  assert.match(uploader, /src="\/images\/branding\/peakscore-navbar-logo\.png"/);
  assert.match(uploader, /<h3 className="text-xs font-semibold text-white\/80">Portada<\/h3>/);
  assert.match(uploader, /h-\[135px\] w-\[76px\].*border border-white\/15 bg-\[#151515\]/);
  assert.match(uploader, /flex w-fit flex-col items-start gap-2/);
  assert.match(uploader, /Editar portada/);
  assert.match(uploader, /<section className="space-y-2">[\s\S]*?<h3 className="text-xs font-semibold text-white\/80">Portada/);
  assert.doesNotMatch(uploader, /rounded-xl border border-white\/10 bg-\[#101010\] p-4/);
  assert.match(uploader, /h-\[135px\] w-\[76px\] shrink-0 overflow-hidden rounded-lg border border-white\/15 bg-\[#151515\]/);
  assert.match(uploader, /Editar portada/);
  assert.match(uploader, /function choosePoster/);
  assert.match(uploader, /aspect-\[9\/16\]/);
  assert.match(uploader, /CreatorUploadProgress progress=\{progress\}/);
  assert.match(uploader, /const target = Math\.min\(0\.1, Math\.max\(video\.duration - 0\.01, 0\)\)/);
  assert.match(uploader, /className="fixed inset-0[^"]*overflow-hidden/);
  assert.match(uploader, /max-h-\[calc\(100dvh-2rem\)\][^"]*flex-col/);
  assert.match(uploader, /min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain/);
  assert.match(uploader, /scrollbar-color:#777_transparent/);
  assert.match(uploader, /scrollbar-width:thin/);
  assert.match(uploader, /\[&::-webkit-scrollbar-track\]:bg-transparent/);
  assert.match(uploader, /\[&::-webkit-scrollbar-thumb\]:bg-\[#666\]/);
  assert.doesNotMatch(uploader, /scrollbar-color:#777_#111/);

});

test("la portada personalizada acepta JPG PNG WebP hasta 2 MB y se usa al subir", () => {
  assert.match(uploader, /POSTER_LIMIT_BYTES/);
  assert.match(uploader, /posterFile \?\? await createPoster\(compressed\.file\)/);
  assert.match(uploader, /kind: "thumbnail"/);
});

test("el modal de Chispas usa una zona 9:16 clicable y una interfaz oscura sin textos auxiliares", () => {
  assert.match(uploader, /onClick=\{\(\) => fileInputRef\.current\?\.click\(\)\}/);
  assert.match(uploader, /aspect-\[9\/16\]/);
  assert.match(uploader, /maxLength=\{250\}/);
  assert.match(uploader, /description\.length\}\/250/);
  assert.match(uploader, /SUBJECTS\.filter\(\(item\)\s*=>\s*item\s*!==\s*subject\)/);
  assert.match(uploader, /role="listbox"/);
  assert.doesNotMatch(uploader, /Creator Studio|Elegir video|Video vertical 9:16|MP4 o WebM · vertical/);
  assert.doesNotMatch(uploader, /rounded-xl border border-white\/10 bg-white\/\[\.03\]/);
});

test("la carga de Chispas usa zona 9:16 amplia, selector compacto, cierre exterior y progreso de marca", () => {
  assert.match(uploader, /aria-label="Seleccionar video"/);
  assert.match(uploader, /lg:grid-cols-\[minmax\(0,1fr\)_270px\]/);
  assert.match(uploader, /max-h-36 overflow-y-auto/);
  assert.match(uploader, /document\.addEventListener\("pointerdown", onPointerDown\)/);
  assert.match(uploader, /CreatorUploadProgress progress=\{progress\}/);
  assert.match(uploadProgressComponent, /peakscore-upload-shimmer/);
  assert.match(uploadProgressComponent, /strokeDashoffset=\{offset\}/);
  assert.match(uploadProgressComponent, /video-icon\.webp/);
  assert.match(uploadProgressComponent, /role="progressbar"/);
  assert.match(uploadProgressComponent, /peakscore-upload-shimmer/);
});

test("los flujos de carga de cursos y Chispas usan el progreso premium", () => {
  assert.match(courseWizard, /CreatorUploadProgress/);
  assert.match(courseWizard, /fileName=\{videoFile\?\.name/);
  assert.match(uploader, /tone="neutral"/);
  assert.match(courseWizard, /tone="violet"/);
});

test("los botones de Chispas y curso son compactos, uniformes y usan un más discreto", () => {
  assert.match(uploader, /<Plus className="size-5 shrink-0" strokeWidth=\{2\.4\}/);
  assert.match(channelContentManager, /<Plus className="size-5 shrink-0" strokeWidth=\{2\.4\}/);
  assert.match(studio, /<Plus className="size-5 shrink-0" strokeWidth=\{2\.4\}/);
  assert.doesNotMatch(uploader, /video-icon\.webp/);
  assert.doesNotMatch(channelContentManager, /video-icon\.webp/);
  assert.doesNotMatch(studio, /video-icon\.webp/);
  assert.match(uploader, /h-11 items-center gap-1/);
  assert.match(channelContentManager, /h-11 items-center gap-1 rounded-full border border-\[#7145a5\]/);
  assert.doesNotMatch(channelContentManager, /Subir material/);
  assert.match(studio, /h-11 items-center gap-1/);
  assert.match(uploader, /<Upload className="size-4"\/>/);
  assert.match(uploader, /bg-\[#176b38\]/);
  assert.match(channelContentManager, /bg-\[#542b83\]/);
  assert.match(studio, /bg-\[#542b83\]/);
  assert.match(uploader, /border border-white\/10 bg-\[#141414\] px-3\.5 py-2\.5/);
  assert.doesNotMatch(uploader, /bg-red-500\/10/);
});
test("Creator mantiene los botones de Chispas y curso con su signo más y colores de marca", () => {
  assert.match(uploader, /<Plus className="size-5 shrink-0"/);
  assert.match(channelContentManager, /<Plus className="size-5 shrink-0"/);
  assert.match(studio, /<Plus className="size-5 shrink-0"/);
  assert.match(uploader, /bg-\[#176b38\]/);
  assert.match(channelContentManager, /bg-\[#542b83\]/);
  assert.match(studio, /bg-\[#542b83\]/);
  assert.doesNotMatch(uploader, /video-icon\.webp/);
  assert.match(uploader, /src="\/images\/branding\/peakscore-navbar-logo\.png"/);
  assert.doesNotMatch(channelContentManager, /video-icon\.webp|peakscore-navbar-logo\.png/);
  assert.doesNotMatch(studio, /video-icon\.webp|peakscore-navbar-logo\.png/);
});

test("el formulario de video no muestra el texto genérico de arrastrar y soltar", () => {
  assert.doesNotMatch(courseWizard, /Arrastra y suelta archivos de vídeo para subirlos/);
});

test("la visibilidad con enlace tiene una etiqueta más clara en Creator", () => {
  assert.match(courseWizard, /Solo con enlace/);
  assert.match(publicationEditor, /label: "Solo con enlace"/);
  assert.match(studio, /"Solo con enlace"/);
});

test("Creator limita y audita publicaciones de video sin mezclar materiales", () => {
  assert.match(videoQuotaAuditMigration, /quota_scope text not null check \(quota_scope in \('chispas', 'course_video'\)\)/);
  assert.match(videoQuotaAuditMigration, /hashtextextended/);
  assert.match(videoQuotaAuditMigration, /creator_daily_video_limit_reached/);
  assert.match(videoQuotaAuditMigration, /America\/Bogota/);
  assert.match(videoQuotaAuditMigration, /access_type/);
  assert.match(videoQuotaAuditMigration, /status = 'pending'/);
  assert.match(videoQuotaAuditMigration, /publication_status = 'rejected'/);
  assert.match(uploader, /get_creator_video_daily_quota/);
  assert.match(uploader, /rightsConfirmed/);
  assert.match(uploader, /derechos o permisos necesarios para todo el video/);
  assert.match(uploader, /Publicar Chispa/);
  assert.doesNotMatch(uploader, /Tu Chispa ya está publicada|<CheckCircle2|>Listo<\/button>/);
  assert.match(uploader, /onCreated\?\.\(\);/);
  assert.match(uploader, /setOpen\(false\);/);
  assert.match(courseWizard, /get_creator_video_daily_quota/);
  assert.match(courseWizard, /creator_daily_video_limit_reached/);
  assert.match(courseWizard, /videos tienen un límite de 2 publicaciones al día/);
});

test("Creator publica Chispas verticales usando compresión y subida reanudable existentes", () => {
  assert.match(uploader, /inspectVerticalVideo/);
  assert.match(uploader, /SHORT_DURATION_SECONDS = 90/);
  assert.match(uploader, /video\.videoHeight < video\.videoWidth \* 1\.03/);
  assert.match(uploader, /compressCreatorVideo\(/);
  assert.match(uploader, /uploadTus\(/);
  assert.match(uploader, /reserve_creator_content_upload/);
  assert.match(uploader, /complete_creator_content_upload/);
  assert.match(uploader, /asset_type: kind/);
  assert.match(uploader, /creator_content_chapters/);
  assert.match(uploader, /is_short: true/);
  assert.match(uploader, /submit_creator_short_video/);
  assert.match(uploader, /Publicar Chispa/);
  assert.match(uploader, /submit_creator_short_video/);
});

test("las Chispas se publican de inmediato y pasan a una auditoría humana independiente", () => {
  assert.match(videoQuotaAuditMigration, /publication_status = 'published'/);
  assert.match(videoQuotaAuditMigration, /publication_status = 'published'[\s\S]*?human_audit_status', 'pending'/);
  assert.match(videoQuotaAuditMigration, /creator_video_human_audits/);
  assert.doesNotMatch(videoQuotaAuditMigration, /publication_status = 'pending_review'/);
  assert.match(genericSubmitGuardMigration, /if v_content\.is_short then[\s\S]*?creator_short_requires_review_flow/);
  assert.match(migration, /access_type = 'free'/);
  assert.match(migration, /visibility = 'public'/);
  assert.match(migration, /creator_short_video_saves enable row level security/);
  assert.match(migration, /using \(user_id = \(select auth\.uid\(\)\)\)/);
  assert.match(migration, /grant execute on function public\.submit_creator_short_video\(uuid\) to authenticated/);
  assert.match(feedPage, /\.eq\("is_short", true\)/);
  assert.match(feedPage, /\.eq\("publication_status", "published"\)/);
  assert.match(feedPage, /\.eq\("access_type", "free"\)/);
  assert.match(feedPage, /\.eq\("visibility", "public"\)/);
  assert.match(feedPage, /initialHasMore=\{\(latestRows \?\? \[\]\)\.length === 24\}/);
  assert.match(feedPage, /initialOffset=\{\(latestRows \?\? \[\]\)\.length\}/);

});

test("Chispas permanece en el Explorador y nunca entra en videos normales", () => {
  assert.match(learningExplorer, /\.eq\("is_short", false\)/);
  assert.match(learningExplorer, /<ChispasChannelRail creatorId=\{null\} mode="explorer" mobileInline \/>/);
  assert.match(learningExplorer, /index === Math\.min\(1, items\.length - 1\)/);
  assert.match(explorer, /\.eq\("is_short", false\)/);
  assert.doesNotMatch(explorer, /chispasRows|chispasRecommendations|get_creator_chispas_engagement/);
  assert.doesNotMatch(publishedExplorerContent, /chispas/i);
  assert.match(publishedExplorerContent, /recommendations\.map\(\(item\) =>/);
  assert.match(publishedExplorerContent, /\/explorador\//);
});

test("Contenido mantiene solo videos normales y Chispas se muestra en una pestaña independiente", () => {
  assert.ok(channelVideos.includes('type ChannelMode = "content" | "chispas" | "material";'));
  assert.ok(channelVideos.includes('onClick={() => setMode("chispas")}'));
  assert.ok(channelVideos.includes('<ChispasChannelRail key={ownerId ?? "no-owner"} creatorId={ownerId} gridMode />'));
  assert.equal(channelVideos.includes('<ChispasChannelRail key={ownerId ?? "no-owner"} creatorId={ownerId} />'), false);
  assert.equal(channelVideos.split('.eq("is_short", false)').length - 1, 2);
  assert.ok(channelRail.includes('if (gridMode && mode === "channel" && creatorId)'));
  assert.ok(channelRail.includes('grid-cols-3 gap-x-1 gap-y-5 sm:grid-cols-4 sm:gap-3 xl:grid-cols-5'));
  assert.ok(channelRail.includes('/chispas?video='));
  assert.ok(channelRail.includes('Todavía no hay Chispas publicadas'));
  assert.ok(channelVideos.includes('visibleItems.length > 0'));
  assert.ok(channelVideos.includes('visiblePremiumItems.length > 0'));
});
test("Creator Studio permite subir y filtrar publicaciones Chispas", () => {
  assert.match(studio, /CreatorChispasUploader/);
  assert.match(studio, /id: "chispas", label: "Chispas"/);
  assert.match(studio, /if \(filter === "chispas"\) return item\.is_short/);
  assert.match(studio, /chispas: contents\.filter\(\(item\) => item\.is_short\)/);
  assert.match(studio, /Chispa · Video vertical/);
  assert.match(studio, /\/chispas\?video=/);
});

test("el perfil público del canal no tiene un panel gris detrás de la identidad", () => {
  assert.match(publicCreatorChannelPage, /<section className="overflow-hidden rounded-2xl">/);
  assert.doesNotMatch(publicCreatorChannelPage, /border border-white\/10 bg-\[#101010\]/);
  assert.match(publicCreatorChannelPage, /border-4 border-\[#080808\]/);
});

test("Chispas muestra la identidad del canal Creator y no el perfil de la comunidad", () => {
  assert.match(publicCreatorChannelPage, /get_public_creator_channel_profile/);
  assert.match(feedPage, /get_public_creator_channel_profile/);
  assert.match(feed, /get_public_creator_channel_profile/);
  assert.ok(feedPage.includes("profile?.full_name?.trim() || profile?.display_name?.trim()"));
  assert.ok(feed.includes("profile?.full_name?.trim() || profile?.display_name?.trim()"));
  assert.ok(feedPage.includes("profile?.avatar_url ||"));
  assert.ok(feed.includes("profile?.avatar_url ||"));
  assert.ok(feedPage.includes("profile?.account_name?.trim()"));
  assert.ok(feed.includes("profile?.account_name?.trim()"));
  assert.doesNotMatch(feedPage, /community_member_profiles|community-profile-avatars/);
  assert.doesNotMatch(feed, /community_member_profiles|community-profile-avatars/);
});

test("Chispas muestra comentarios TikTok con respuesta compacta y sin separadores ni scrollbar visible", () => {
  assert.ok(comments.includes('theme === "dark" ? ('));
  assert.ok(comments.includes('<Heart className={'));
  assert.ok(comments.includes('className="relative -top-[3px] mt-1 flex w-full items-center justify-between gap-3"'));
  assert.ok(comments.includes("ps-chispa-comment-meta-reply"));
  assert.ok(comments.includes('"relative -top-[5px] mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-white"'));
  assert.ok(comments.includes('className={"creator-comment-options-menu absolute right-0 top-8 z-[100]'));
  assert.ok(comments.includes("creator-comment-options-menu"));
  assert.ok(comments.includes('className="ps-chispa-comment-composer flex items-center gap-2"'));
  assert.ok(comments.includes('className="ps-chispa-reply-input-shell relative flex h-11 min-w-0 flex-1 items-center"'));
  assert.ok(comments.includes('className="ps-chispa-reply-text-input"'));
  assert.ok(!comments.includes('aria-label="Cancelar respuesta"'));
  assert.ok(comments.includes("scrollbar-width: none !important;"));
  assert.ok(comments.includes("border-top-width: 0 !important;"));
  assert.ok(feed.includes("ps-chispa-comments-viewport min-h-0 flex-1 overflow-hidden"));
  assert.ok(comments.includes("ps-chispa-comments-list mt-2 min-h-0 overflow-y-auto"));
  assert.doesNotMatch(comments, /creator-comments-panel-dark > \.mt-2\.divide-y/);
  assert.doesNotMatch(feed, /<header className="[^"]*border-b border-white\/10/);
});


test("Chispas keeps rapid likes/saves synchronized and uses its own mobile share and return UI", () => {
  assert.ok(feed.includes("const persistedReactionRef = useRef<Map<string, Reaction>>("));
  assert.ok(feed.includes("const savedIdsRef = useRef<Set<string>>("));
  assert.ok(feed.includes("const runningQueue = actionQueueRef.current.get(item.id)"));
  assert.ok(feed.includes("const runningQueue = saveQueueRef.current.get(item.id)"));
  assert.ok(feed.includes("persistedReactionRef.current.set(item.id, desiredReaction)"));
  assert.ok(feed.includes("persistedSavedIdsRef.current = nextPersisted"));
  assert.doesNotMatch(feed, /navigator\.share/);
  assert.ok(feed.includes("function ChispaMobileShareSheet"));
  assert.ok(feed.includes('aria-label="Salir de Chispas y volver"'));
  assert.ok(feed.includes("href={returnTo}"));
  assert.ok(channelRail.includes('const returnTo = mode === "explorer" ? "/aprender/mira-y-aprende" : "/canal/" + creatorId'));
  assert.ok(feedPage.includes('requestedReturnTo === "/aprender/mira-y-aprende"'));
});

test("guardar un comentario sin cambiar su texto no lo marca como editado", () => {
  assert.match(comments, /const originalBody = comment\.body\.trim\(\)\.slice\(0, 500\)/);
  assert.match(comments, /if \(nextBody === originalBody\)/);
  assert.match(comments, /if \(nextBody === originalBody\) \{[\s\S]*?setEditingId\(null\);[\s\S]*?return;/);
  assert.match(comments, /editingBody\.trim\(\)\.slice\(0, 500\) === comment\.body\.trim\(\)\.slice\(0, 500\)/);
  const editMigration = read("../supabase/migrations/20261211235830_creator_comment_skip_unchanged_edits.sql");
  assert.match(editMigration, /for update of comment/);
  assert.match(editMigration, /if v_existing_body is not distinct from v_body then\s+return v_existing_body;/);
  assert.match(editMigration, /set body = v_body,[\s\S]*edited_at = v_edited_at/);
});
test("fijar comentarios no los marca como editados y los espectadores reciben el cambio en tiempo real", () => {
  const pinMigration = read("../supabase/migrations/20261211234424_creator_comment_edit_and_pin_realtime.sql");
  assert.match(comments, /edited_at/);
  assert.match(comments, /comment\.edited_at && <span className="shrink-0 text-\[10px\] font-medium text-\[\#888\]">\(editado\)<\/span>/);
  assert.match(comments, /\.order\("is_pinned", \{ ascending: false \}\)/);
  assert.match(comments, /comments_updated/);
  assert.match(pinMigration, /add column if not exists edited_at timestamptz/);
  assert.match(pinMigration, /set is_pinned = p_pinned/);
  assert.match(pinMigration, /leave updated_at and edited_at alone/);
  assert.match(pinMigration, /'comments_updated'/);
});

test("AnimatedNumber muestra solo los dígitos necesarios y no da vueltas extra", () => {
  assert.match(comments, /const steps = distance;/);
  assert.doesNotMatch(comments, /10 \+ distance/);
  assert.match(comments, /duration: 0\.2 \+ Math\.min\(distance, 5\) \* 0\.045/);
  assert.match(comments, /delay: stagger \? Math\.min\(0\.08, ordinal \* 0\.018\) : 0/);
});

test("AnimatedNumber mantiene visible el cero al bajar de uno a cero", () => {
  assert.match(comments, /const reel = Array\.from\([\s\S]*from \+ step \* direction/);
  assert.match(comments, /animate=\{\{ y: "-" \+ steps \+ "em" \}\}/);
  assert.doesNotMatch(comments, /animate=\{\{ y: direction === 1/);
});

test("los likes y sus contadores se actualizan sin animación de entrada retardada", () => {
  assert.match(comments, /updateReactionStats\(commentId, \(current\) =>/);
  assert.doesNotMatch(comments, /animatedReactions|reactionAnimationTimersRef/);
  assert.doesNotMatch(comments, /creator-count-arrive tabular-nums/);
});

test("el selector rápido de emojis conserva el hover Uiverse sin recortar ni mover la zona de clic", () => {
  assert.match(comments, /From Uiverse\.io by Mayurwaghgpr/);
  assert.match(comments, /CHISPA_QUICK_REACTIONS/);
  assert.match(comments, /QuickReactionButtons onSelect=\{insertReplyEmoji\}/);
  assert.match(comments, /transform: scaleX\(1\.05\)/);
  assert.match(comments, /transition: transform \.3s ease/);
  assert.match(comments, /padding: 8px 7px !important/);
  assert.match(comments, /height: 54px !important/);
  assert.match(comments, /transform: translateY\(-20px\) scale\(1\.25\)/);
  assert.match(comments, /ps-chispa-comment-emoji-choice > span/);
  assert.match(comments, /pointer-events: none/);
  assert.doesNotMatch(comments, /data-label=\{label\}|title=\{label\}|emoji-choice::before/);
  assert.match(comments, /ps-chispa-comment-emoji-popover absolute bottom-full right-0 z-\[100\] mb-0/);
  assert.match(comments, /ps-chispa-comment-emoji-popover absolute bottom-full right-0 z-30 mb-0/);
});

test("El botón Enviar de Chispas conserva el tamaño compacto y la animación original de Uiverse", () => {
  assert.ok(comments.includes("ps-chispa-comment-composer"));
  assert.ok(comments.includes("ps-chispa-comment-input-shell"));
  assert.ok(comments.includes("ps-chispa-comment-emoji-button"));
  assert.ok(comments.includes("function ChispaSendCommentButton"));
  assert.ok(comments.includes("function insertReplyEmoji(emoji: string)"));
  assert.ok(comments.includes("overflow: visible !important;"));
  assert.ok(comments.includes("creator-comment-menu-item:hover"));
  assert.ok(comments.includes("creator-comment-options-trigger:hover"));
  assert.doesNotMatch(comments, /creator-comment-menu-jelly|creator-comment-menu-jelly/);
  assert.doesNotMatch(comments, /animatedReactions|reactionAnimationTimersRef/);
  assert.ok(comments.includes("creator-comment-delete-option"));
  assert.ok(comments.includes("From Uiverse.io by 00Kubi - https://uiverse.io/00Kubi/red-crab-76"));
  assert.ok(comments.includes("ps-chispa-send-state--default"));
  assert.ok(comments.includes("ps-chispa-send-state--sent"));
  assert.ok(comments.includes("ps-chispa-send-button.is-sent"));
  assert.ok(comments.includes('sending ? "is-sending" : sent ? "is-sent"'));
  assert.ok(comments.includes("ps-chispa-send-button.is-sending .ps-chispa-send-state--default .ps-chispa-send-icon svg"));
  assert.ok(feed.includes("get_creator_chispas_engagement"));
  assert.ok(feed.includes('event: "engagement_updated"'));
  assert.ok(feed.includes('event: "view_count_updated"'));
  assert.ok(feed.includes('event: "comments_updated"'));
  assert.ok(comments.includes('event: "comment_reactions_updated"'));
  assert.match(realtimeMetricsMigration, /'comment_reactions_updated'/);
  assert.match(realtimeMetricsMigration, /'views', coalesce\(v_views, 0\)/);
  assert.match(realtimeMetricsMigration, /from public\.creator_content_views v[\s\S]*?where c\.owner_id = p_creator_id/);
  assert.match(publicCreatorChannelPage, /views: Math\.max\(0, Number\(\(publicStatsData as Record<string, unknown>\)\.views \?\? 0\)\)/);
  assert.ok(feed.includes("const commentCount = Math.max(0, Number.isFinite(Number(item.commentCount))"));
  assert.match(feed, /<AnimatedNumber value=\{commentCount\}(?: stagger=\{false\})? \/>/);
  assert.ok(feed.includes("import CreatorContentComments, { AnimatedNumber }"));
  assert.ok(comments.includes("@keyframes ps-chispa-send-wave"));
  assert.ok(comments.includes("@keyframes ps-chispa-send-take-off"));
  assert.ok(comments.includes("translateX(36px)"));
  assert.ok(comments.includes("translateX(80px) rotate(45deg) scale(0)"));
  assert.ok(comments.includes("--primary: #4f46e5;"));
  assert.ok(comments.includes("@keyframes ps-chispa-send-contrail"));
  assert.ok(comments.includes("@keyframes ps-chispa-send-appear"));
  assert.ok(comments.includes('<p aria-label="Enviado">'));
  assert.ok(comments.includes("const success = await insertComment(null, body);"));
  assert.ok(comments.indexOf("setSent(true)") > comments.indexOf("const success = await insertComment(null, body);"));
  assert.ok(comments.includes("setTimeout(() => setSent(false), 1900)"));
  assert.ok(comments.includes("color: #111111 !important;"));
  assert.ok(comments.includes("-webkit-text-fill-color: #111111 !important;"));
  assert.ok(comments.includes("width: 80px;"));
  assert.ok(comments.includes("height: 40px;"));
});

test("el Me gusta de Chispas reproduce la animación Uiverse completa y conserva el estado real", () => {
  assert.match(feed, /From Uiverse\.io by catraco - https:\/\/uiverse\.io\/catraco\/plastic-moth-91/);
  assert.match(feed, /MIT License, Copyright \(c\) catraco \(Catraco\)/);
  assert.match(feed, /checked=\{checked\}/);
  assert.match(feed, /onChange=\{onChange\}/);
  assert.match(feed, /checked=\{stats\.reaction === "like"\}/);
  assert.match(feed, /count=\{likeCount\}/);
  assert.match(feed, /className="ps-chispa-heart-outline"/);
  assert.match(feed, /className="ps-chispa-heart-filled"/);
  assert.match(feed, /M17\.5,1\.917[\s\S]*?C19\.214,18\.48/);
  assert.match(feed, /<polygon points="10,10 20,20" \/>/);
  assert.match(globalCss, /animation: ps-chispa-heart-filled 1s cubic-bezier/);
  assert.match(globalCss, /animation: ps-chispa-heart-celebrate \.5s ease-out both/);
  assert.match(globalCss, /\.ps-chispa-heart-outline \{[\s\S]*?fill: #ffffff;[\s\S]*?stroke: none;[\s\S]*?stroke-width: 0;/);
  assert.match(globalCss, /\.ps-chispa-heart-filled \{[\s\S]*?fill: var\(--ps-chispa-heart-color\);[\s\S]*?stroke: none;[\s\S]*?stroke-width: 0;/);
  assert.match(globalCss, /\.ps-chispa-heart-celebrate \{[\s\S]*?top: 50%;[\s\S]*?left: 50%;[\s\S]*?right: auto;[\s\S]*?bottom: auto;[\s\S]*?translate: -50% -50%;/);
  assert.match(globalCss, /\.ps-chispa-heart-filled \{\s*animation: none;\s*display: none;/);
  assert.match(globalCss, /\.ps-chispa-heart-celebrate \{[\s\S]*?animation: none;[\s\S]*?display: none;/);
  assert.match(feed, /aria-label="Salir de Chispas y volver"/);
  assert.match(feed, /href=\{returnTo\}/);
  assert.match(feed, /<ArrowLeft className="size-\[21px\]"/);
  assert.match(feed, /bottom-\[17%\] right-2 z-30[\s\S]*?translate-y-\[90px\]/);
  assert.doesNotMatch(feed, /<style jsx global>/);
  assert.match(globalCss, /\.ps-chispa-heart-outline,[\s\S]*?top: 0;[\s\S]*?margin: auto;/);
  assert.match(globalCss, /width: 28px !important;[\s\S]*?height: 28px !important;/);
  assert.match(globalCss, /\.ps-chispa-sound-input,[\s\S]*?appearance: none;/);
  assert.match(globalCss, /\.ps-chispa-save-container input[\s\S]*?appearance: none;/);
  assert.match(globalCss, /ps-chispa-heart-checkbox:checked ~ \.ps-chispa-heart-svg-container \.ps-chispa-heart-filled/);
  assert.match(feed, /bg-transparent text-white transition sm:bg-black\/55 sm:backdrop-blur sm:hover:bg-black\/80/);
  const heartComponentStart = feed.indexOf("const ChispaHeartLike");
  const heartComponentEnd = feed.indexOf("function ChispaShareWheel", heartComponentStart);
  const heartComponent = feed.slice(heartComponentStart, heartComponentEnd);
  assert.doesNotMatch(heartComponent, /expandedDescriptionIds|descriptionExpanded|descriptionIsLong|Ver más|\bmenos\b/);
  assert.match(feed, /title="Ver descripción y detalles"/);
  assert.match(feed, /aria-label="Detalles de la Chispa"/);
  assert.match(feed, /setDescriptionDetailsOpen\(true\)/);
  assert.match(feed, /formatSocialCount\(activeItem\.likes\)/);
  assert.match(feed, /formatSocialCount\(activeItem\.views\)/);
  assert.match(feed, /formatSocialCount\(activeItem\.commentCount\)/);
  assert.match(feed, /activeItem\.description/);
  assert.match(globalCss, /\.ps-chispa-heart-filled[\s\S]*?fill: var\(--ps-chispa-heart-color\)/);
  assert.match(globalCss, /0% \{ transform: scale\(0\); \}/);
  assert.match(globalCss, /25% \{ transform: scale\(1\.2\); \}/);
  assert.match(globalCss, /50% \{ transform: scale\(1\); filter: brightness\(1\.5\); \}/);
  assert.match(globalCss, /100% \{ transform: scale\(1\.4\); opacity: 0; \}/);
  assert.match(feed, /const target: Reaction = previous\.reaction === "like" \? null : "like";/);
  assert.match(feed, /supabase\.from\("creator_content_reactions"\)/);
});

test("el panel de detalles de Chispas tiene el mismo formato que el reproductor vertical", () => {
  assert.match(feed, /h-\[min\(880px,calc\(100svh-100px\)\)\] w-\[min\(495px,calc\(\(100svh-100px\)\*0\.5625\)\)\]/);
  assert.match(feed, /aspect-\[9\/16\]/);
  assert.doesNotMatch(feed, /Información del video y su creador/);
  assert.match(feed, /flex shrink-0 items-start justify-between gap-4 px-5 py-4/);
  assert.match(feed, /lg:col-start-3/);
  assert.match(feed, /sm:translate-y-\[90px\]/);
});

test("Chispas usa controles accesibles y modernos y muestra comentarios en un panel lateral", () => {
  assert.doesNotMatch(feed, /<div className="pointer-events-none absolute left-4 top-4 z-30 text-xs font-black tracking-wide text-white">\s*CHISPAS\s*<\/div>/);
  assert.match(feed, /function ChispaSoundSwitch/);
  assert.match(feed, /ps-chispa-sound-toggle/);
  assert.ok(feed.includes("From Uiverse.io by vinodjangid07 - https://uiverse.io/vinodjangid07/average-jellyfish-29"));
  assert.match(feed, /function ChispaActionTooltip/);
  assert.ok(feed.includes('<ChispaActionTooltip label="Compartir">\n        <motion.button'));
  assert.ok(!feed.includes('<ChispaActionTooltip label="Compartir">\n                    <ChispaShareWheel'));
  assert.match(feed, /ps-chispa-action-tooltip/);
  assert.doesNotMatch(feed, /title="Like"|title="Compartir"|title=\{checked \? "Quitar de guardados"/);
  assert.match(feed, /Comentarios de la Chispa/);
  const commentsHeaderStart = feed.indexOf('<h2 className="text-[20px] font-bold tracking-tight">Comentarios</h2>');
  const commentsHeaderEnd = feed.indexOf("</div>", commentsHeaderStart);
  const commentsHeader = feed.slice(commentsHeaderStart, commentsHeaderEnd);
  assert.ok(commentsHeader.includes("{formatSocialCount(commentPanelCount)}"));
  assert.doesNotMatch(commentsHeader, /AnimatedNumber/);
  assert.match(feed, /max-w-\[760px\]/);
  assert.match(feed, /desktopCommentsLayout/);
  assert.match(feed, /\(min-width: 1024px\)/);
  assert.match(feed, /lg:pointer-events-none lg:items-center lg:justify-end lg:bg-transparent lg:backdrop-blur-0/);
  assert.match(feed, /lg:pr-\[clamp\(32px,8vw,120px\)\]/);
  assert.match(feed, /lg:h-\[min\(880px,calc\(100svh-100px\)\)\] lg:max-h-\[880px\] lg:w-\[min\(40vw,600px\)\] lg:max-w-\[600px\]/);
  assert.match(feed, /transform: desktopSidePanelOpen \? "translate3d\(clamp\(-420px, -24vw, -280px\), 0, 0\)" : "translate3d\(0, 0, 0\)"/);
  assert.match(feed, /transition: "transform 420ms cubic-bezier\(0\.22, 1, 0\.36, 1\)"/);
  assert.doesNotMatch(feed, /width: desktopCommentsOpen/);
  assert.match(feed, /opacity: desktopSidePanelOpen \? 0 : 1/);
  assert.match(feed, /sm:max-w-\[920px\].*lg:grid-cols-\[minmax\(0,250px\)_minmax\(0,495px\)_64px\] lg:gap-5/);
  assert.match(feed, /lg:col-start-2/);
  assert.match(feed, /lg:col-start-3/);
  assert.match(feed, /duration: 0\.42, ease: \[0\.22, 1, 0\.36, 1\]/);
  assert.match(feed, /style=\{desktopCommentsLayout \? \{ translate: "0 38px" \} : undefined\}/);
  assert.match(feed, /border-b border-white\/10 px-5 pb-3 lg:border-b-0/);
  assert.match(feed, /sm:px-5 sm:pt-3 lg:pt-0/);
  assert.match(comments, /@media \(min-width: 1024px\)[\s\S]*?margin-top: 0 !important;/);
  assert.match(feed, /initial=\{desktopCommentsLayout \? \{ x: "100%", y: 0, opacity: 1 \}/);
  assert.match(feed, /drag=\{desktopCommentsLayout \? false : "y"\}/);
  assert.match(feed, /theme="dark"/);
  assert.match(feed, /onCountChange=\{setCommentPanelCount\}/);
  assert.match(feed, /useDragControls/);
  assert.match(feed, /dragControls=\{commentsDragControls\}/);
  assert.match(feed, /dragListener=\{false\}/);
  assert.match(feed, /dragConstraints=\{\{ top: 0, bottom: 560 \}\}/);
  assert.match(feed, /h-\[min\(88dvh,1280px\)\]/);
  assert.match(feed, /h-\[min\(68dvh,840px\)\] sm:h-\[min\(84dvh,840px\)\]/);
  assert.doesNotMatch(feed, /showSorting/);
  assert.match(feed, /pb-\[max\(12px,env\(safe-area-inset-bottom\)\)\]/);
  assert.match(feed, /pt-0 sm:px-5 sm:pt-3/);
  assert.match(comments, /creator-comments-panel-dark > \.mb-2 \{\s*display: none;/);
  assert.match(comments, /creator-comments-panel-dark-chispa-feed \.ps-chispa-comments-list \{\s*margin-top: 0 !important;/);
  assert.match(feed, /<h2 className="text-\[20px\] font-bold tracking-tight">Comentarios<\/h2>/);
  assert.doesNotMatch(feed, /showSorting|Destacados|Más recientes/);
  assert.match(feed, /commentsExpanded \? "h-\[min\(88dvh,1280px\)\]"/);
  assert.match(comments, /theme\?: "light" \| "dark"/);
  assert.match(comments, /onCountChange\?: \(count: number\) => void/);
  assert.match(comments, /formatSocialCount\(commentCount\)/);
  assert.doesNotMatch(comments, /<AnimatedNumber value=\{commentCount\}/);
  assert.match(comments, /min-height: 56px;/);
  assert.match(comments, /min-height: 54px;[\s\S]*?padding: 15px 50px 14px 15px;/);
  assert.match(comments, /top: 50%;[\s\S]*?bottom: auto;[\s\S]*?transform: translateY\(-50%\);/);
  assert.match(comments, /ps-chispa-comment-composer flex items-center gap-2/);
  assert.match(comments, /ps-chispa-comment-form flex min-w-0 flex-1 items-center gap-1\.5/);
  assert.match(comments, /width: 80px; min-width: 80px; max-width: 80px; height: 40px; min-height: 40px; max-height: 40px;/);
  assert.match(comments, /flex: 0 0 80px/);
  assert.match(comments, /creator-comments-panel-dark/);
});


test("el navbar reserva los controles musicales durante la carga de sesión para evitar saltos en F5", () => {
  assert.match(globalNavbar, /<PeakScoreMusicPlayer[\s\S]*?isAuthenticated=\{isAuthenticated\}[\s\S]*?isAuthLoading=\{profileLoading\}/);
  assert.match(musicPlayer, /isAuthLoading\?: boolean/);
  assert.match(musicPlayer, /isAuthLoading = false/);
  assert.match(musicPlayer, /\(isAuthenticated \|\| isAuthLoading\) && !requiresAutomaticMusic/);
  assert.match(musicPlayer, /disabled=\{!isAuthenticated\}/);
});

test("Chispas ofrece un botón Copiar funcional cuando el navegador bloquea la copia", () => {
  assert.match(feed, /manualCopyUrl/);
  assert.match(feed, /role="dialog" aria-modal="true"/);
  assert.match(feed, /No se pudo copiar automáticamente/);
  assert.match(feed, /copyManualShareLink/);
  assert.match(feed, /onClick=\{\(\) => void copyManualShareLink\(\)\}/);
  assert.match(feed, /setManualCopyUrl\(url\)/);
  assert.doesNotMatch(feed, /Ctrl\+C|mantener pulsado para copiar|Seleccionar enlace/);
});

test("Chispas no rerenderiza toda la lista para actualizar la barra de progreso", () => {
  assert.match(feed, /progressBarRefs\.current\.get\(item\.id\)/);
  assert.match(feed, /progressBar\.style\.transform = "scaleX\("/);
  assert.doesNotMatch(feed, /setPlaybackProgress|playbackProgress/);
  assert.match(feed, /\}, \[activeIndex, muted, paused, orderedItems\]\);/);
});

test("los likes rápidos leen el estado optimista más reciente y no pisan clics posteriores", () => {
  assert.match(feed, /const previous = engagementRef\.current\.get\(item\.id\)/);
  assert.match(feed, /engagementRef\.current = optimistic/);
  assert.match(feed, /reactionRevisionRef\.current\.get\(item\.id\)/);
  assert.match(feed, /const runningQueue = actionQueueRef\.current\.get\(item\.id\)/);
  assert.match(feed, /persistedReactionRef\.current\.set\(item\.id, desiredReaction\)/);
  assert.match(feed, /const reactionRevisionAtRequest = reactionRevisionRef\.current\.get\(activeContentId\)/);
});

test("el corazón de cada Chispa está memoizado y usa el elemento actual sin refs durante el render", () => {
  assert.match(feed, /const ChispaHeartLike = memo\(function ChispaHeartLike/);
  assert.match(feed, /onChange=\{\(\) => \{ void updateReaction\(item\); \}\}/);
  assert.doesNotMatch(feed, /reactionHandlersRef|getReactionHandler|orderedItemsRef|updateReactionRef/);
});

test("la reacción visual reproduce la animación original de Uiverse al cambiar el checkbox", () => {
  assert.match(feed, /checked=\{checked\}/);
  assert.match(feed, /onChange=\{onChange\}/);
  assert.match(globalCss, /animation: ps-chispa-heart-filled 1s/);
  assert.match(globalCss, /animation: ps-chispa-heart-celebrate \.5s/);
  assert.match(globalCss, /0% \{ transform: scale\(0\); \}/);
  assert.match(globalCss, /25% \{ transform: scale\(1\.2\); \}/);
  assert.match(globalCss, /50% \{ transform: scale\(1\); filter: brightness\(1\.5\); \}/);
  assert.match(globalCss, /100% \{ transform: scale\(1\.4\); opacity: 0; \}/);
  assert.doesNotMatch(feed, /animation-delay: 0s !important;/);
});

test("el contador de likes es instantáneo y nunca oculta el cero", () => {
  assert.match(feed, /count=\{likeCount\}/);
  assert.match(feed, /count: number/);
  assert.ok(feed.includes('aria-live="polite">{formatSocialCount(count)}'));
  assert.match(globalCss, /animation: ps-chispa-heart-filled 1s/);
  assert.doesNotMatch(feed, /count=\{<AnimatedNumber value=\{likeCount\}/);
});

test("los contadores de likes y comentarios muestran cero cuando faltan datos", () => {
  assert.match(feed, /const likeCount = Math\.max\(0, Number\.isFinite\(Number\(stats\.likes\)\)/);
  assert.match(feed, /const commentCount = Math\.max\(0, Number\.isFinite\(Number\(item\.commentCount\)\)/);
  assert.match(feed, /count=\{likeCount\}/);
  assert.match(feed, /count: number/);
  assert.ok(feed.includes('aria-live="polite">{formatSocialCount(count)}'));
  assert.doesNotMatch(feed, /count=\{<AnimatedNumber value=\{likeCount\}/);
  assert.match(feed, /AnimatedNumber value=\{commentCount\}/);
  assert.match(feed, /setCommentPanelCount\(commentCount\)/);
});
test("el feed vertical reproduce, navega por gestos y teclado y conecta interacciones reales", () => {
  assert.match(feed, /snap-y snap-mandatory/);
  assert.match(feed, /loadMore = useCallback/);
  assert.match(feed, /CHISPAS_PAGE_SIZE = 12/);
  assert.match(feed, /activeIndex < orderedItems\.length - 3/);
  assert.match(feed, /requestAnimationFrame\(\(\) => \{\s*void loadMore\(\);\s*\}\)/);
  assert.match(feed, /requestAnimationFrame\(\(\) => \{\s*void loadMore\(\);\s*\}\)/);
  assert.match(feed, /supabase\.rpc\("get_creator_chispas_engagement"/);
  assert.match(feed, /Cargando más Chispas/);

  assert.match(feed, /IntersectionObserver/);
  assert.match(feed, /ArrowDown/);
  assert.match(feed, /ArrowUp/);
  assert.match(feed, /autoPlay=\{active && !paused\}/);
  assert.match(feed, /preload=\{active \? "auto"/);
  assert.match(feed, /index === activeIndex \+ 1 \? "metadata" : "none"/);
  assert.match(feed, /start_creator_content_view_session/);
  assert.match(feed, /heartbeat_creator_content_view_session/);
  assert.match(feed, /creator_content_reactions/);
  assert.match(feed, /creator_creator_follows/);
  assert.match(feed, /creator_short_video_saves/);
  assert.match(feed, /function ChispaBookmarkCheckbox/);
  assert.match(feed, /ps-chispa-save-solid/);
  assert.match(globalCss, /@keyframes ps-chispa-save-fill/);
  assert.match(feed, /ps-chispa-save-animating/);
  assert.match(feed, /onAnimationEnd=\{\(\) => setAnimating\(false\)\}/);
  assert.match(globalCss, /\.ps-chispa-save-container \.ps-chispa-save-regular,[\s\S]*?animation: none;/);
  assert.match(globalCss, /\.ps-chispa-save-container\.ps-chispa-save-animating input:not\(:checked\) ~ \.ps-chispa-save-regular,[\s\S]*?animation: ps-chispa-save-fill \.5s;/);
  assert.match(globalCss, /flex: 0 0 44px;/);
  assert.match(globalCss, /@media \(hover: hover\) and \(pointer: fine\)/);
  assert.match(feed, /checked=\{saved\}/);
  assert.match(feed, /¡Enlace copiado!/);
  assert.doesNotMatch(feed, /saved \? "Guardado" : "Guardar"/);
  assert.match(feed, /CreatorContentComments/);
  assert.match(feed, /function ChispaShareWheel/);
  assert.match(feed, /ps-chispa-share-card-whatsapp/);
  assert.match(feed, /ps-chispa-share-card-tiktok/);
  assert.match(feed, /ps-chispa-share-card-instagram/);
  assert.match(feed, /https:\/\/wa\.me\/\?text=/);
  assert.match(feed, /navigator\.clipboard\?\.writeText/);
  assert.match(feed, /document\.execCommand\("copy"\)/);
  assert.match(feed, /window\.open\(target, "_blank", "noopener,noreferrer"\)/);
  assert.match(feed, /shareFeedback/);
  assert.match(feed, /Enlace copiado\. Pégalo en /);
  assert.match(feed, /launchMobileApp\(/);
  assert.match(feed, /instagram\.com#Intent;scheme=https;package=com\.instagram\.android/);
  assert.match(feed, /tiktok\.com#Intent;scheme=https;package=com\.zhiliaoapp\.musically/);
  assert.doesNotMatch(feed, /navigator\.share|shareNativeItem/);
  assert.match(feed, /function ChispaMobileShareSheet/);
  assert.match(feed, /dragControls=\{dragControls\}/);
  assert.match(feed, /onPointerDown=\{\(event\) => dragControls\.start\(event\)\}/);
  assert.match(feed, /if \(info\.offset\.y > 85 \|\| info\.velocity\.y > 650\) onClose\(\)/);
  assert.match(feed, /whatsapp:\/\/send\?text=/);
  assert.match(feed, /tg:\/\/msg_url\?url=/);
  assert.match(feed, /instagram:\/\/app/);
  assert.match(feed, /tiktok:\/\//);
  assert.match(feed, /fb:\/\/facewebmodal/);
  assert.match(feed, /twitter:\/\/post\?message=/);
  assert.match(feed, /intent:\/\/send\?text=/);
  assert.match(feed, /window\.location\.assign\(webFallbackUrl\)/);
  assert.match(feed, /const isMobileShare = mobileShareItemId === item\.id/);
  assert.match(feed, /window\.matchMedia\("\(max-width: 639px\), \(pointer: coarse\) and \(max-width: 820px\)"\)\.matches/);
  assert.doesNotMatch(feed, /Enviar esta Chispa|<p className="mt-1 text-\[11px\] font-medium text-white\/45">/);
  assert.match(globalCss, /left: calc\(100% \+ 14px\)/);
  assert.match(globalCss, /left: calc\(100% \+ 8px\)/);
  assert.doesNotMatch(feed, /ps-chispa-share-card-x|ps-chispa-share-card-facebook|ps-chispa-share-card-linkedin/);
  assert.doesNotMatch(feed, /<style jsx global>/);
  assert.match(globalCss, /ps-chispa-share-wheel-main-container/);

});

test("el feed obtiene métricas en una consulta agregada y solo para Chispas públicas", () => {
  assert.match(feedPage, /get_creator_chispas_engagement/);
  assert.match(feedPage, /createSignedUrls/);
  assert.match(engagementMigration, /security definer/);
  assert.match(engagementMigration, /content\.is_short = true/);
  assert.match(engagementMigration, /content\.publication_status = 'published'/);
  assert.match(engagementMigration, /content\.access_type = 'free'/);
  assert.match(engagementMigration, /content\.visibility = 'public'/);
  assert.match(engagementMigration, /comment_count bigint/);
  assert.match(engagementMigration, /grant execute on function public\.get_creator_chispas_engagement\(uuid\[\]\) to authenticated/);
});

test("abrir una URL de una Chispa entra al reproductor vertical en lugar del explorador de cursos", () => {
  assert.match(explorer, /select\("id,owner_id,content_type,is_short,publication_status,access_type,visibility"\)/);
  assert.match(explorer, /if \(contentAccess\.is_short\) redirect\("\/chispas\?video="/);
});


test("El canal muestra todas sus Chispas públicas en cuadrícula y el Explorador conserva el carrusel", () => {
  assert.match(channelRail, /setItems\(rows\.map\(\(row\) => \(\{/);
  assert.match(channelRail, /setLoadedCreatorId\(scopeKey\);[\s\S]*if \(!rows\.length\) return;/);
  assert.match(channelRail, /Thumbnail enhancement failed; keeping Chispa cards visible/);
  assert.match(channelRail, /if \(!scopeKey\) return null/);
  assert.match(channelRail, /gridMode = false/);
  assert.match(channelRail, /if \(gridMode && mode === "channel" && creatorId\)/);
  assert.match(channelRail, /\.range\(offset, offset \+ pageSize - 1\)/);
  assert.match(channelRail, /grid-cols-3 gap-x-1 gap-y-5 sm:grid-cols-4 sm:gap-3 xl:grid-cols-5/);
  assert.match(channelRail, /Todavía no hay Chispas publicadas/);
  assert.match(channelRail, /mode === "explorer" \? "text-\[28px\] leading-9 text-white sm:text-base sm:leading-normal sm:text-\[#263329\]" : "text-\[#eef2ee\]"/);
});

test("Chispas tiene una pestaña propia y deja de mezclarse con los videos", () => {
  assert.match(channelVideos, /type ChannelMode = "content" \| "chispas" \| "material"/);
  assert.match(channelVideos, /onClick=\{\(\) => setMode\("chispas"\)\}/);
  assert.match(channelVideos, /<ChispasChannelRail key=\{ownerId \?\? "no-owner"\} creatorId=\{ownerId\} gridMode \/>/);
  assert.doesNotMatch(channelVideos, /<ChispasChannelRail key=\{ownerId \?\? "no-owner"\} creatorId=\{ownerId\} \/>/);
  assert.match(channelVideos, /onClick=\{\(\) => setMode\("content"\)\}/);
  assert.match(channelVideos, /onClick=\{\(\) => setMode\("material"\)\}/);
  assert.doesNotMatch(channelVideos, /Subir documentos/);
});

test("Chispas conserva el canal de origen, oculta el launcher y organiza el reproductor en tres columnas", () => {
  assert.match(channelRail, /returnTo=/);
  assert.doesNotMatch(channelRail, /bg-black\/55 px-2 py-1[^>]*>CHISPA</);
  assert.match(feedPage, /requestedReturnTo\.startsWith\("\/canal\/"\)/);
  assert.match(feedPage, /requestedReturnTo === "\/explorador"/);
  assert.match(feedPage, /encodeURIComponent\(returnTo\)/);
  assert.match(feed, /href=\{returnTo\}/);
  assert.match(feed, /sm:max-w-\[920px\].*lg:grid-cols-\[minmax\(0,250px\)_minmax\(0,495px\)_64px\] lg:gap-5/);
  assert.match(feed, /ChispaFollowAction/);
  assert.match(feed, /<UserPlus/);
  assert.match(feed, /<UserRoundCheck/);
  assert.match(feed, /whileTap/);
  assert.match(feed, /setShareOpenId\(\(current\) => current === item\.id \? null : item\.id\)/);
  assert.match(feed, /<ChispaShareWheel/);
  assert.match(feed, /encodeURIComponent\(returnTo\)/);
  assert.match(globalOmegaLauncher, /"\/chispas"/);
});

test("el gestor principal conserva Subir Chispa y Añadir curso sin mezclar la subida de material", () => {
  assert.match(channelContentManager, /import CreatorChispasUploader/);
  assert.match(channelContentManager, /<CreatorChispasUploader onCreated=/);
  assert.doesNotMatch(channelContentManager, /Subir material/);
  assert.match(channelContentManager, /Añadir curso/);
  assert.doesNotMatch(channelContentManager, /Buscar contenido|Sin resultados para esta búsqueda|Prueba otra búsqueda/);
  assert.match(channelContentManager, /Todavía no hay vídeos publicados/);
});


test("la auditoría humana es posterior a la publicación y está restringida a administradores", () => {
  const migration = read("../supabase/migrations/20261211191948_creator_video_daily_quota_and_human_audit.sql");
  const route = read("../app/api/admin/creator-video-audit/[id]/review/route.ts");
  const page = read("../app/dashboard/admin/creator-video-audit/page.tsx");
  const queue = read("../components/admin/CreatorVideoRightsAuditQueue.tsx");
  assert.match(migration, /creator_video_human_audits/);
  assert.match(videoAuditEvidenceMigration, /p_action is null or p_action not in \('clear', 'takedown'\)/);
  assert.match(videoAuditEvidenceMigration, /creator_video_audit_evidence_required/);
  assert.match(route, /profile\?\.role !== "admin"/);
  assert.match(route, /review_creator_video_human_audit/);
  assert.match(page, /requireAdmin\(\)/);
  assert.match(page, /createSignedUrl/);
  assert.match(queue, /Revisé la música y el audio/);
  assert.match(queue, /Revisé las imágenes, clips y fragmentos visuales/);
  assert.match(queue, /Retirar publicación/);
  assert.match(queue, /licencia, permiso o evidencia revisaste/);
  assert.match(route, /note\.length < 10/);
  assert.match(courseWizard, /derechos o permisos necesarios sobre este contenido, incluidos el video, la música, el audio/);
});


test("Chispas llena el viewport móvil y mantiene un único botón Seguir en el carril de acciones", () => {
  const leftAsideStart = feed.indexOf('className="hidden h-[70%] min-h-0 w-full min-w-0 max-w-[250px] flex-col justify-center gap-5 pr-2 lg:col-start-1 lg:flex lg:justify-self-end lg:translate-x-[70px] lg:translate-y-[220px]"');
  const leftAsideEnd = feed.indexOf("</aside>", leftAsideStart);
  const mobileOverlayStart = feed.indexOf('className="absolute inset-x-4 z-10 lg:hidden"');
  const mobileOverlayEnd = feed.indexOf('                  <div className="absolute inset-x-0 bottom-0 z-20 h-[2px]', mobileOverlayStart);
  const rightAsideClassStart = feed.indexOf('className="absolute bottom-[17%] right-2');
  const rightAsideStart = feed.lastIndexOf("<aside", rightAsideClassStart);
  const rightAsideEnd = feed.indexOf("</aside>", rightAsideStart);
  assert.ok(leftAsideStart >= 0 && leftAsideEnd > leftAsideStart);
  assert.ok(mobileOverlayStart >= 0 && mobileOverlayEnd > mobileOverlayStart);
  assert.ok(feed.includes('bottom: "calc(66px + env(safe-area-inset-bottom, 0px))"'));
  assert.ok(rightAsideClassStart >= 0 && rightAsideStart >= 0 && rightAsideEnd > rightAsideStart);
  const leftAside = feed.slice(leftAsideStart, leftAsideEnd);
  const mobileOverlay = feed.slice(mobileOverlayStart, mobileOverlayEnd);
  const rightAside = feed.slice(rightAsideStart, rightAsideEnd);
  assert.ok(leftAside.includes("max-w-[250px]"));
  assert.ok(leftAside.includes("[overflow-wrap:anywhere]"));
  assert.match(leftAside, /lg:translate-x-\[70px\] lg:translate-y-\[220px\]/);
  assert.doesNotMatch(leftAside, /<ChispaFollowAction/);
  assert.doesNotMatch(mobileOverlay, /<ChispaFollowAction/);
  assert.match(rightAside, /absolute bottom-\[17%\] right-2/);
  assert.match(rightAside, /translate-y-\[60px\]/);
  assert.match(rightAside, /sm:translate-y-\[90px\]/);
  assert.doesNotMatch(rightAside, /translate-y-\[50px\]/);
  assert.match(rightAside, /style=\{desktopCommentsLayout \? \{ position: "relative", left: -90 \} : undefined\}/);
  assert.match(rightAside, /sm:relative sm:bottom-auto sm:right-auto/);
  assert.doesNotMatch(rightAside, /ps-chispa-desktop-action-rail/);
  assert.match(rightAside, /sm:relative sm:bottom-auto sm:right-auto/);
  assert.ok(rightAside.indexOf("!item.isOwnContent") >= 0 && rightAside.indexOf("!item.isOwnContent") < rightAside.indexOf("<ChispaFollowAction") && rightAside.indexOf("<ChispaFollowAction") < rightAside.indexOf("<ChispaHeartLike"));
});

test("el video de Chispas ocupa todo el espacio móvil y recubre el fondo sin márgenes negros laterales", () => {
  assert.match(feed, /h-\[calc\(100svh-76px\)\][^"]*overflow-hidden px-0 py-0 sm:px-5 sm:py-3/);
  assert.match(feed, /grid h-full w-full max-w-none grid-cols-1 items-center gap-0 sm:max-h-\[880px\]/);
  assert.match(feed, /absolute inset-0 z-0 col-start-1 row-start-1 h-full max-h-none w-full max-w-none aspect-auto/);
  assert.match(feed, /rounded-none border-0 bg-black shadow-none sm:relative/);
  assert.match(feed, /size-full cursor-pointer bg-black object-cover sm:object-contain/);
});

test("el feed de Chispas no muestra materia ni visualizaciones sobre el video", () => {
  assert.equal((feed.match(/title="Visualizaciones"/g) ?? []).length, 0);
  assert.equal(feed.split("M2.2 12s3.5-6.1 9.8-6.1").length - 1, 0);
  assert.doesNotMatch(feed, /> vistas</);
  assert.doesNotMatch(feed, /<span>\{item\.subject\}<\/span>/);
  assert.doesNotMatch(feed, /<AnimatedNumber value=\{viewCounts\.get\(item\.id\)/);
});

test("Chispas acumula tiempo real a través de los bucles y cuenta reproducciones propias verificadas", () => {
  const viewSessionFlow = feed.slice(feed.indexOf("const startViewSession"), feed.indexOf("const setVideoRef"));
  assert.doesNotMatch(viewSessionFlow, /item\.isOwnContent/);
  assert.match(feed, /lastMediaPositionByIdRef/);
  assert.match(feed, /accumulatedPlaybackSecondsByIdRef/);
  const videoElement = feed.slice(feed.indexOf("<video"), feed.indexOf('className="size-full cursor-pointer bg-black object-cover sm:object-contain"'));
  const completionHandler = feed.slice(feed.indexOf("const handleVideoEnded"), feed.indexOf("const handleVideoTimeUpdate"));
  assert.ok(videoElement.includes("onEnded={(event) => {"));
  assert.ok(videoElement.includes("handleVideoEnded(item, index, event.currentTarget)"));
  assert.ok(completionHandler.includes("completeViewSession(item, video.duration, video.currentTime)"));
  assert.ok(completionHandler.includes("video.currentTime = 0"));
  assert.ok(completionHandler.includes("await video.play()"));
  assert.ok(!videoElement.split(String.fromCharCode(10)).some((line) => line.trim() === "loop"));
  assert.ok(feed.includes('supabase.rpc("complete_creator_content_view_session"'));
  assert.match(chispasViewMigration, /c\.is_short/);
  assert.match(chispasViewMigration, /v_owner = v_user and not coalesce\(v_is_short, false\)/);
  assert.match(chispasRepeatViewsMigration, /then 1 else 30 end/);
  assert.match(chispasViewMigration, /creator_heartbeat_content_view_session/);
  assert.match(chispasRepeatViewsMigration, /then 0\.75 else 8 end/);
  assert.ok(chispasRepeatViewsMigration.includes("drop index if exists public.creator_content_views_content_viewer_day_uidx"));
  assert.match(chispasRepeatViewsMigration, /v_recent_sessions >= 1200/);
  assert.ok(chispasViewDayMigration.includes("v_today := (v_now at time zone"));
  assert.ok(feed.includes("viewSessionUnavailableRef.current.delete(item.id)") && feed.includes("void startViewSession(item)"));
  assert.match(feed, /Date\.now\(\) - lastHeartbeat < 1000/);
});


test("cada repetición válida de una Chispa crea una vista nueva y actualiza el contador en tiempo real", () => {
  assert.match(feed, /view_count_updated/);
  assert.match(feed, /let refreshAgain = false/);
  assert.ok(feed.includes("if (refreshAgain && !disposed)"));
  assert.ok(feed.includes("setViewCounts((current) =>"));
  assert.match(chispasRepeatViewsMigration, /Every verified playback cycle can create its own view/);
  assert.ok(chispasRepeatViewsMigration.includes("drop index if exists public.creator_content_views_content_viewer_day_uidx"));
  assert.match(chispasRepeatViewsMigration, /v_recent_sessions >= 1200/);
  assert.ok(chispasRepeatViewsMigration.includes("on conflict (content_id, viewer_id, view_day) do nothing"));
  assert.match(chispasRepeatViewsMigration, /then 1 else 30 end/);
  assert.match(chispasViewDayMigration, /view_day/);
});


test("una vista de Chispas solo se inserta cuando termina el video completo", () => {
  const videoElement = feed.slice(feed.indexOf("<video"), feed.indexOf('className="size-full cursor-pointer bg-black object-cover sm:object-contain"'));
  const completionHandler = feed.slice(feed.indexOf("const handleVideoEnded"), feed.indexOf("const handleVideoTimeUpdate"));
  assert.ok(videoElement.includes("onEnded={(event) => {"));
  assert.ok(videoElement.includes("handleVideoEnded(item, index, event.currentTarget)"));
  assert.ok(completionHandler.includes("completeViewSession(item, video.duration, video.currentTime)"));
  assert.ok(!videoElement.split(String.fromCharCode(10)).some((line) => line.trim() === "loop"));
  assert.match(chispasCompletionMigration, /awaiting_completion/);
  assert.ok(chispasCompletionMigration.includes("p_position_seconds < p_duration_seconds - 0.15"));
  assert.match(chispasCompletionMigration, /video_not_fully_verified/);
  assert.match(chispasCompletionMigration, /creator_complete_content_view_session/);
  assert.ok(chispasCompletionMigration.includes("create or replace function public.complete_creator_content_view_session"));
});

test("la vista previa de Chispas usa skeletons grises y un avatar vacío", () => {
  assert.doesNotMatch(uploader, /Tu perfil|@tuusuario|Tu título aparecerá aquí|Tu descripción aparecerá aquí/);
  assert.match(uploader, /block size-8 shrink-0 rounded-full border border-white\/35 bg-neutral-400\/75/);
  assert.doesNotMatch(uploader, /bg-neutral-400\/75 shadow-sm">\s*<span/);
  assert.match(uploader, /animate-pulse rounded-full bg-neutral-200\/75/);
  assert.match(uploader, /animate-pulse rounded-full bg-neutral-400\/75/);
});


test("la creación móvil de Chispas pasa directamente de galería a detalles", () => {
  assert.match(uploader, /"select" \| "details"/);
  assert.match(uploader, /1 \/ 2/);
  assert.match(uploader, /2 \/ 2/);
  assert.doesNotMatch(uploader, /"select" \| "edit" \| "details"|CreatorChispaMobileEditor|handleMobileEditApplied|Editar video/);
  assert.match(uploader, /setMobileStep\("details"\)/);
  assert.match(uploader, /Publicar Chispa/);
});
test("la barra inferior móvil ocupa menos alto y conserva el espacio seguro del dispositivo", () => {
  assert.ok(mobileNavigationCss.includes("padding-bottom: calc(58px + env(safe-area-inset-bottom, 0px))"));
  assert.ok(mobileNavigationCss.includes("min-height: calc(54px + env(safe-area-inset-bottom, 0px))"));
  assert.ok(mobileNavigationCss.includes("padding: 3px 10px calc(3px + env(safe-area-inset-bottom, 0px))"));
  assert.ok(mobileNavigationCss.includes("min-height: 42px"));
});


test("el título y la descripción de Chispas en escritorio no invaden el reproductor", () => {
  const desktopAsideStart = feed.indexOf('className="hidden h-[70%] min-h-0 w-full min-w-0 max-w-[250px]');
  const desktopAsideEnd = feed.indexOf("</aside>", desktopAsideStart);
  assert.ok(desktopAsideStart >= 0 && desktopAsideEnd > desktopAsideStart);
  const desktopAside = feed.slice(desktopAsideStart, desktopAsideEnd);
  assert.match(desktopAside, /max-w-\[250px\]/);
  assert.match(desktopAside, /line-clamp-3 max-w-full break-words/);
  assert.match(desktopAside, /block w-full max-w-full truncate text-left text-xs leading-5 text-white\/70/);
    assert.match(desktopAside, /lg:translate-x-\[70px\] lg:translate-y-\[220px\]/);
  assert.match(feed, /sm:max-w-\[920px\]/);
  assert.match(feed, /lg:grid-cols-\[minmax\(0,250px\)_minmax\(0,495px\)_64px\] lg:gap-5/);
  const desktopGridStart = feed.indexOf('className="relative mx-auto grid h-full');
  const desktopAsideClassIndex = feed.indexOf('className="hidden h-[70%]', desktopGridStart);
  assert.ok(desktopGridStart >= 0 && desktopAsideClassIndex > desktopGridStart);
  assert.doesNotMatch(feed.slice(desktopGridStart, desktopAsideClassIndex), /lg:translate-x-\\[100px\\]|lg:translate-y-\\[4px\\]/);
  assert.doesNotMatch(feed, /lg:-translate-x-10|lg:-translate-x-\[370px\]/);
});


test("la descripción expandida de Chispas tiene más altura y crece desde el anclaje inferior en móvil", () => {
  assert.match(feed, /style=\{\{ bottom: "calc\(66px \+ env\(safe-area-inset-bottom, 0px\)\)" \}\}/);
  assert.match(feed, /max-h-\[min\(64dvh,560px\)\] overflow-y-auto overscroll-contain whitespace-pre-wrap/);
});

test("la entrada Videos del menú móvil llega al Explorador sin 404", () => {
  assert.match(mobileBottomNavigation, /href="\/explorador"/);
  assert.match(explorerRootPage, /redirect\("\/aprender"\)/);
});

test("la descripción de Chispas se resume a una línea en PC y restaura su expansión anterior en móvil", () => {
  assert.match(feed, /block w-full max-w-full truncate text-left text-xs leading-5 text-white\/70/);
  assert.match(feed, /line-clamp-2 whitespace-pre-wrap pr-14 text-\[13px\] leading-\[1\.4\] text-white\/95/);
  assert.match(feed, /Ver más/);
  assert.match(feed, /\bmenos\b/);
  assert.match(feed, /descriptionDetailsOpen && desktopCommentsLayout && activeItem/);
  assert.match(feed, /className="fixed inset-0 z-\[11990\] hidden items-center justify-end/);
  assert.match(feed, /key="chispa-description-details-backdrop"/);
  assert.match(feed, /w-\[min\(495px,calc\(\(100svh-100px\)\*0\.5625\)\)\] max-w-\[calc\(100vw-48px\)\]/);
  assert.match(feed, /h-\[min\(880px,calc\(100svh-100px\)\)\]/);
  assert.match(feed, /translate-y-\[38px\]/);
  assert.match(feed, /Detalles de la Chispa/);
  assert.doesNotMatch(feed, /Información del video y su creador/);
  assert.match(feed, /flex shrink-0 items-start justify-between gap-4 px-5 py-4/);
  assert.doesNotMatch(feed, /border-b border-white\/10 px-5 py-4/);
  assert.match(feed, /Me gusta/);
  assert.match(feed, /Vistas/);
  assert.match(feed, /Comentarios/);
  assert.match(feed, /Descripción/);
  assert.match(feed, /activeItem\.subject/);
  assert.match(feed, /desktopSidePanelOpen/);
  assert.match(feed, /setDescriptionDetailsOpen\(false\)/);
});

test("la ruta del editor móvil oculta OmegaX y Chispas muestra una carga de video neutra", () => {
  assert.match(globalOmegaLauncher, /path === "\/crear" \|\| path\.startsWith\("\/crear\/"\)/);
  assert.match(feed, /readyVideoIds/);
  assert.match(feed, /onLoadedData=\{\(\) => \{/);
  assert.match(feed, /<SpiralLoader label="Cargando vídeo\.\.\." \/>/);
  assert.match(publishedCreatorContent, /<SpiralLoader label="Cargando vídeo\.\.\." \/>/);
  assert.match(feed, /pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black\/15/);
  assert.match(spiralLoader, /const SPIRAL_DOTS = \[/);
  assert.doesNotMatch(feed, /Cargando Chispa|border-t-white\/85|animation-delay:120ms/);
  assert.match(channelRail, /#303030_0%,#171717_54%,#090909_100%/);
  assert.doesNotMatch(channelRail, /#443026/);
});
