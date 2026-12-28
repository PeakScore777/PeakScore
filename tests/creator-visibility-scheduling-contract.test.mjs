import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

const [wizard, migration, cronMigration, explorer, detailPage, detailView, creatorHome, priceBandMigration, publicationEditor, accessEditorMigration, storageCleanupMigration, premiumProfileMigration] = await Promise.all([
  read("components/creator/CreatorCourseWizard.tsx"),
  read("supabase/migrations/20261208153334_creator_visibility_and_scheduling.sql"),
  read("supabase/migrations/20261208154236_creator_supabase_cron.sql"),
  read("components/aprender/LearningCatalog.tsx"),
  read("app/explorador/[id]/page.tsx"),
  read("components/aprender/PublishedCreatorContent.tsx"),
  read("components/creator/CreatorStudioHome.tsx"),
  read("supabase/migrations/20261208130000_creator_premium_price_band_optional.sql"),
  read("components/creator/CreatorPublicationEditor.tsx"),
  read("supabase/migrations/20261210144844_creator_publication_access_editor.sql"),
  read("supabase/migrations/20261210150050_creator_public_thumbnail_storage_api_cleanup.sql"),
  read("supabase/migrations/20261210153612_creator_premium_profile_previews.sql"),
]);

testCase("visibility and student access are independent selections", () => {
  assert.match(wizard, /type ContentVisibility = "private" \| "unlisted" \| "public"/);
  assert.match(wizard, /setVisibility\("private"\)/);
  assert.match(wizard, /setVisibility\("unlisted"\)/);
  assert.match(wizard, /setVisibility\("public"\)/);
  assert.match(wizard, /setAccess\("free"\)/);
  assert.match(wizard, /setAccess\("premium"\)/);
  assert.match(wizard, /Acceso para estudiantes/);
});

testCase("the upload persists visibility and an optional scheduled timestamp", () => {
  assert.match(wizard, /visibility: submissionVisibility,\s*scheduled_at: access === "free" && publicationTiming === "scheduled" \? scheduledAtIso : null/);
  assert.match(migration, /add column if not exists visibility text not null default 'public'/);
  assert.match(migration, /add column if not exists scheduled_at timestamptz/);
  assert.match(migration, /set visibility = 'private'\s*where publication_status = 'draft'/);
});

testCase("private, unlisted and public access is protected by database policies", () => {
  assert.match(migration, /publication_status = 'published'\s*and access_type = 'free'\s*and visibility in \('public', 'unlisted'\)/);
  assert.match(migration, /owner_id = \(select auth\.uid\(\)\)/);
  assert.match(migration, /drop policy if exists creator_content_read_owner_or_free on storage\.objects/);
  assert.match(migration, /scheduled_at is null\s*or \(visibility in \('public', 'unlisted'\) and access_type = 'free'\)/);
});

testCase("only public free content is discoverable in the Explorer", () => {
  assert.match(explorer, /\.eq\("publication_status", "published"\)/);
  assert.match(explorer, /\.eq\("access_type", "free"\)/);
  assert.match(explorer, /\.eq\("visibility", "public"\)/);
  assert.match(detailPage, /\.eq\("id", id\)\s*\.maybeSingle\(\)/);
  assert.match(detailView, /content\.publication_status === "published"[\s\S]*content\.access_type === "free"[\s\S]*content\.visibility !== "private"/);
  assert.match(detailPage, /contentAccess\.access_type === "premium" && !canPreviewPremium/);
  assert.match(detailPage, /<PremiumCreatorContentGate/);
});

testCase("Premium videos publish directly to the teacher profile and stay out of Explorer", () => {
  assert.match(premiumProfileMigration, /when v_content\.content_type = 'course' and v_content\.access_type = 'premium' then 'published'/);
  assert.match(premiumProfileMigration, /content_type = 'course' and access_type = 'premium'/);
  assert.match(premiumProfileMigration, /v_next_status := 'published'/);
  assert.match(wizard, /createBlurredPremiumThumbnail\(thumbnailToUpload\)/);
  assert.match(wizard, /set_creator_premium_preview_path/);
  assert.match(wizard, /Publicar video Premium/);
  assert.doesNotMatch(wizard, /if \(access === "premium" && intent === "normal"\) return/);
  assert.doesNotMatch(wizard, /Banda de precio propuesta|priceBand|PRICE_BANDS|price_band/);
  assert.match(priceBandMigration, /drop constraint if exists creator_contents_price_band/);
  assert.match(priceBandMigration, /price_band is null/);
  assert.match(priceBandMigration, /price_band in \('Inicial', 'Básica', 'Intermedia', 'Avanzada', 'Especializada'\)/);
});

testCase("student access options use the visibility-row pattern with a visible Premium surface", () => {
  assert.match(wizard, /role="radiogroup" aria-label="Acceso para estudiantes"/);
  assert.match(wizard, /aria-checked=\{access === "free"\}/);
  assert.match(wizard, /aria-checked=\{access === "premium"\}/);
  assert.match(wizard, /backgroundColor: "#fbfbfa"/);
  assert.match(wizard, /backgroundImage: "linear-gradient\(#fbfbfa, #fbfbfa\) padding-box/);
  assert.match(wizard, /creator-premium-word/);
  assert.match(wizard, /peakscore-premium-border-shift/);
});

testCase("publication editor changes Gratis and Premium through an owner-checked RPC", () => {
  assert.match(publicationEditor, /role="listbox" aria-label="Acceso para estudiantes"/);
  assert.match(publicationEditor, /aria-selected=\{selected\}/);
  assert.match(publicationEditor, /accessType === option\.value/);
  assert.match(publicationEditor, /bg-\[#050505\]/);
  assert.match(publicationEditor, /bg-\[#fbfbfa\]/);
  assert.match(publicationEditor, /creator-premium-word/);
  assert.match(publicationEditor, /supabase\.rpc\("update_creator_publication_details"/);
  assert.match(accessEditorMigration, /create or replace function private\.update_creator_publication_details/);
  assert.match(accessEditorMigration, /c\.owner_id = v_user/);
  assert.match(premiumProfileMigration, /v_next_status := 'published'/);
  assert.match(premiumProfileMigration, /premium_preview_required/);
  assert.match(accessEditorMigration, /revoke all on function public\.update_creator_publication_details/);
  assert.doesNotMatch(accessEditorMigration, /grant update\s*\([^)]*access_type/i);
});

testCase("publication editor uses one visibility-style access menu and removes the save checkmark", () => {
  assert.match(publicationEditor, /id="creator-edit-access"/);
  assert.match(publicationEditor, /aria-haspopup="listbox"/);
  assert.match(publicationEditor, /role="listbox" aria-label="Acceso para estudiantes"/);
  assert.match(publicationEditor, /label: "Gratis"/);
  assert.match(publicationEditor, /label: "Premium"/);
  assert.doesNotMatch(publicationEditor, /role="radiogroup" aria-label="Acceso para estudiantes" className="grid grid-cols-2/);
  assert.match(publicationEditor, /setAccessMenuOpen\(false\)/);
  assert.match(publicationEditor, /isPremiumOption/);
  assert.match(publicationEditor, /creator-premium-word/);
  const saveButtonStart = publicationEditor.indexOf('onClick={() => void saveChanges()}');
  const saveButtonEnd = publicationEditor.indexOf("</button>", saveButtonStart);
  const saveButton = publicationEditor.slice(saveButtonStart, saveButtonEnd);
  assert.ok(saveButtonStart >= 0 && saveButtonEnd > saveButtonStart);
  assert.match(saveButton, /\{saving && <LoaderCircle/);
  assert.doesNotMatch(saveButton, /<Check className=/);
});

testCase("public thumbnail copies are removed through Storage before changing a published free item's access", () => {
  const cleanup = publicationEditor.indexOf("removedPublicThumbnailAssets = await removePublicThumbnailCopies(userData.user.id)");
  const save = publicationEditor.indexOf('supabase.rpc("update_creator_publication_details"');
  assert.ok(cleanup >= 0);
  assert.ok(save > cleanup);
  assert.ok(publicationEditor.includes('.from("creator-public-thumbnails")\n      .remove(paths);'));
  assert.match(publicationEditor, /restorePublicThumbnailCopies\(removedPublicThumbnailAssets\)/);
  assert.match(publicationEditor, /creator-public-thumbnail/);
});

testCase("public thumbnail cleanup no longer issues forbidden SQL DELETE statements", () => {
  assert.match(storageCleanupMigration, /drop trigger if exists creator_public_thumbnail_visibility_sync/);
  assert.match(storageCleanupMigration, /drop trigger if exists creator_public_thumbnail_asset_delete_sync/);
  assert.match(storageCleanupMigration, /drop function if exists private\.sync_creator_public_thumbnail_visibility/);
  assert.match(storageCleanupMigration, /drop function if exists private\.sync_creator_public_thumbnail_asset_delete/);
  assert.ok(publicationEditor.includes('.from("creator-public-thumbnails")\n      .remove(paths);'));
});

testCase("YouTube-style scheduling uses a compact date calendar, direct time input and Bogota timezone", () => {
  assert.ok(wizard.includes('const SCHEDULE_TIME_ZONE = "America/Bogota";'));
  assert.ok(wizard.includes("addDaysToDateInput(formatDateInputInTimeZone(new Date()), 1)"));
  assert.ok(wizard.includes('const [scheduledTime, setScheduledTime] = useState("00:00");'));
  assert.ok(wizard.includes('role="dialog" aria-label="Seleccionar fecha de publicación"'));
  assert.ok(wizard.includes("const visibleCalendarMonths = useMemo("));
  assert.ok(wizard.includes("new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)"));
  assert.ok(wizard.includes(".map(buildCalendarMonth)"));
  assert.ok(wizard.includes('id="creator-schedule-time"'));
  assert.ok(wizard.includes('type="time"'));
  assert.ok(wizard.includes('lang="es-CO"'));
  assert.ok(wizard.includes("#creator-schedule-time::-webkit-calendar-picker-indicator"));
  assert.ok(wizard.includes("display: none;"));
  assert.doesNotMatch(wizard, /isScheduleZoneHelpOpen|scheduleTimeZone|UTC−5|Zona horaria/);
  assert.ok(wizard.includes("dateTimeInTimeZone(scheduledDate, scheduledTime, SCHEDULE_TIME_ZONE)"));
  assert.ok(wizard.includes("const [scheduleClock, setScheduleClock] = useState<number | null>(null);"));
  assert.ok(wizard.includes("setScheduleClock(Date.now())"));
  assert.match(wizard, /const minimumScheduleDate = scheduleClock === null[\s\S]*?new Date\(scheduleClock \+ 16 \* 60 \* 1000\)/);
  assert.match(wizard, /scheduledAtDate\.getTime\(\) >= scheduleClock \+ 16 \* 60 \* 1000/);
  assert.doesNotMatch(wizard, /Seleccionar hora de publicación|Fecha rápida|label: "Mañana"|label: "Pasado mañana"/);
});

testCase("access cards never shift or scale on hover", () => {
  assert.doesNotMatch(wizard, /translate-y-\[-2px\]|scale-\[1\.005\]/);
  assert.match(wizard, /hover:border-\[#777\]/);
  assert.match(wizard, /transition-colors duration-150/);
});

testCase("Premium video publishing is separate from Premium material review", () => {
  assert.match(wizard, /async function submitContent\(intent: "normal" \| "premium_draft" = "normal"\)/);
  assert.match(wizard, /const isPremiumDraft = access === "premium" && intent === "premium_draft"/);
  assert.match(wizard, /isPremiumDraft \? "private" : "public"/);
  assert.match(wizard, /contentType === "course" \? "Publicar video Premium" : "Publicar material Premium"/);
  assert.match(wizard, /const submissionVisibility: ContentVisibility = access === "premium"[\s\S]*contentType === "course" \? "public"/);
  assert.match(premiumProfileMigration, /content_type = 'course' and access_type = 'premium'/);
  assert.match(premiumProfileMigration, /access_type = 'free'[\s\S]*or \(content_type = 'course' and access_type = 'premium'\)/);
});

testCase("Premium private saving leaves the content editable as a draft", () => {
  assert.match(wizard, /if \(isPremiumDraft\) \{[\s\S]*Leave the row as "draft"/);
  assert.match(wizard, /setPublishedStatus\("draft"\)/);
  assert.match(wizard, /Tu contenido Premium se guardó en Borradores privados/);
  assert.match(creatorHome, /"draft", label: "Borradores"/);
  assert.match(creatorHome, /publication_status === "draft"/);
});

testCase("Premium videos publish without commercial review while pending materials remain visibly in review", () => {
  assert.match(creatorHome, /case "pending_review": return "En revisión"/);
  assert.match(wizard, /contentType === "course" \? "Publicar video Premium" : "Publicar material Premium"/);
  assert.match(premiumProfileMigration, /when v_content\.content_type = 'course' and v_content\.access_type = 'premium' then 'published'/);
});

testCase("scheduled content is released by the Supabase database scheduler", () => {
  assert.match(migration, /create or replace function public\.publish_due_creator_contents\(\)/);
  assert.match(migration, /scheduled_at <= pg_catalog\.now\(\)/);
  assert.match(migration, /revoke all on function public\.publish_due_creator_contents\(\) from public, anon, authenticated/);
  assert.match(migration, /grant execute on function public\.publish_due_creator_contents\(\) to service_role/);
  assert.match(cronMigration, /cron\.schedule\(/);
  assert.match(cronMigration, /'creator-publish-due'/);
  assert.match(cronMigration, /'\* \* \* \* \*'/);
  assert.match(cronMigration, /select public\.publish_due_creator_contents\(\);/);
  assert.match(cronMigration, /where jobname = 'creator-publish-due'/);
});

testCase("Creator Studio exposes scheduled status and the scheduled publication date", () => {
  assert.match(creatorHome, /"scheduled", label: "Programados"/);
  assert.match(creatorHome, /case "scheduled": return "Programado"/);
  assert.match(creatorHome, /scheduled_at: string \| null/);
  assert.match(creatorHome, /item\.scheduled_at \?\? item\.published_at \?\? item\.created_at/);
  assert.match(wizard, /publishedContentUrl/);
  assert.match(wizard, /Copiar enlace/);
});
