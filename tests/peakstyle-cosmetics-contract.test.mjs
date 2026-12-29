import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const [migration, nameplateDeleteMigration, bannerSourceMigration, route, nameplateRoute, assetRoute, bannerCollectionRoute, bannerApplyRoute, sanitizer, publicRoute, editor, publicPage, , communityGlobalBaseStyles, profileGlobalStyles, editorGlobalStyles, communityPage, communityStudio, nameplateMedia, nameplateCatalog, nameplateUploadApi, assets, communityTheme, nameStyleCss, communityMemberProfileUi] = await Promise.all([
  readFile(new URL("../supabase/migrations/20261121019000_peakstyle_profile_cosmetics.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261129090000_peakstyle_admin_remove_nameplate.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../supabase/migrations/20261129091500_peakstyle_banner_source_tracking.sql", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/profile/cosmetics/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/nameplate-collection/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/profile/assets/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/poster-collection/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/poster-collection/apply/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../lib/security/sanitize-raster-image.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/profile/public/[userId]/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/perfil/estilo/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/perfil/ver/[userId]/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/perfil/avatar/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/community-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/community-profile-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-editor-global.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/comunidad/page.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunityProfileStudio.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunityNameplateMedia.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../components/community/CommunityNameplateCatalog.tsx", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/api/community/nameplate-collection/route.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  Promise.all([
    "../public/profile-cosmetics/frames/aurora-pixel.svg",
    "../public/profile-cosmetics/frames/legendary-forge.svg",
    "../public/profile-cosmetics/banners/celestial-rift.svg",
    "../public/profile-cosmetics/banners/emerald-circuit.svg",
    "../public/profile-cosmetics/effects/starfall.svg",
    "../public/profile-cosmetics/effects/pixel-burst.svg",
  ].map((path) => readFile(new URL(path, import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")))),
  readFile(new URL("../app/comunidad/peakscore-community-theme.module.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-name-style.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
  readFile(new URL("../app/community-member-profile-ui.css", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n")),
]);
const profileSidebar = await readFile(new URL("../components/perfil/PerfilSidebar.tsx", import.meta.url), "utf8");
const nameEditorCss = await readFile(new URL("../app/community-name-editor.css", import.meta.url), "utf8");
const styles = communityGlobalBaseStyles + "\n" + profileGlobalStyles + "\n" + editorGlobalStyles;


testCase("PeakStyle uses the existing profiles.coins wallet and never adds a real-money payment path", () => {
  assert.match(migration, /coins = coins - v_cosmetic\.price_coins/);
  assert.match(migration, /purchase_profile_cosmetic/);
  assert.doesNotMatch(migration, /stripe|paypal|checkout_session|payment_intent/i);
  assert.match(editor, /PeakCoins|mutateCosmetic/);
});

testCase("cosmetic ownership and public equipment are separated with owner-scoped RLS", () => {
  assert.match(migration, /user_profile_cosmetics_own_read[\s\S]*?using \(user_id = \(select auth\.uid\(\)\)\)/i);
  assert.match(migration, /user_profile_cosmetic_equipment_public_read[\s\S]*?using \(true\)/i);
  assert.match(migration, /revoke all on public\.user_profile_cosmetics from public, anon, authenticated, service_role/i);
  assert.doesNotMatch(migration, /grant\s+(insert|update|delete|all)\s+on\s+public\.user_profile_cosmetics\s+to\s+authenticated/i);
});

testCase("PeakCoin purchases lock the wallet, are idempotent and ledger the resulting balance", () => {
  const start = migration.indexOf("create or replace function public.purchase_profile_cosmetic");
  const end = migration.indexOf("$function$;", start);
  const purchase = migration.slice(start, end);
  assert.match(purchase, /for update/);
  assert.ok(purchase.indexOf("for update") < purchase.indexOf("if exists"));
  assert.match(purchase, /if exists[\s\S]*?return query select false/);
  assert.match(purchase, /insert into private\.peakcoin_cosmetic_ledger/);
  assert.match(migration, /amount integer not null check \(amount >= 0\)/);
  assert.match(migration, /unique \(user_id, cosmetic_id\)/);
});

testCase("equip RPC verifies ownership and exact slot match; users cannot write equipment tables directly", () => {
  const start = migration.indexOf("create or replace function public.equip_profile_cosmetic");
  const end = migration.indexOf("$function$;", start);
  const equip = migration.slice(start, end);
  assert.match(equip, /v_category <> p_slot/);
  assert.match(equip, /user_profile_cosmetics[\s\S]*?user_id = v_user_id and cosmetic_id = p_cosmetic_id/);
  assert.match(equip, /on conflict \(user_id, slot\) do update/);
  assert.match(migration, /revoke all on public\.user_profile_cosmetic_equipment from public, anon, authenticated, service_role/i);
});

testCase("profile text is validated in PostgreSQL and can only be updated by auth.uid()", () => {
  assert.match(migration, /update_my_peakstyle_profile/);
  assert.match(migration, /revoke update on table public\.profiles from anon, authenticated/i);
  assert.match(migration, /v_user_id uuid := auth\.uid\(\)/);
  assert.match(migration, /char_length\(v_display_name\) < 2/);
  assert.match(migration, /char_length\(v_bio\) > 160/);
  assert.match(migration, /v_display_name ~ '\[<>\]' or v_bio ~ '\[<>\]'/);
  assert.match(migration, /where id = v_user_id/);
});

testCase("nameplate catalog deletion accepts generated and safe legacy IDs", () => {
  const patternSource = nameplateRoute.match(/const NAMEPLATE_ID = \/(.+)\/i;/)?.[1];
  assert.ok(patternSource, "nameplate deletion ID guard exists");
  const nameplateId = new RegExp(patternSource, "i");
  assert.equal(nameplateId.test("nameplate-550e8400-e29b-41d4-a716-446655440000"), true);
  assert.equal(nameplateId.test("plate-founder-tech"), true);
  assert.equal(nameplateId.test("../founder-tech"), false);
  assert.match(nameplateRoute, /\.rpc\("admin_remove_community_nameplate"/);
  assert.match(nameplateRoute, /Solo el administrador puede retirar placas/);
  assert.doesNotMatch(nameplateRoute, /from\("user_profile_cosmetic_equipment"\)[\s\S]*?delete\(/);
  assert.match(nameplateRoute, /\.rpc\("admin_remove_community_nameplate", \{ p_cosmetic_id: id, p_actor_user_id: user\.id \}\)/);
  assert.match(nameplateDeleteMigration, /security definer[\s\S]*?set search_path = ''/);
  assert.match(nameplateDeleteMigration, /coalesce\(v_role, ''\) <> 'admin'/);
  assert.match(nameplateDeleteMigration, /delete from public\.user_profile_cosmetic_equipment/);
  assert.match(nameplateDeleteMigration, /delete from public\.user_profile_cosmetics/);
  assert.match(nameplateDeleteMigration, /set is_active = false/);
  assert.match(nameplateDeleteMigration, /auth\.jwt\(\) ->> 'role'[\s\S]*?<> 'service_role'/);
  assert.match(nameplateDeleteMigration, /grant execute on function public\.admin_remove_community_nameplate\(text, uuid\)\s+to service_role/);
});

testCase("profile mutation endpoint rejects cross-origin writes and calls only bounded RPCs", () => {
  assert.match(route, /isSameOriginMutation\(request\)/);
  assert.match(route, /readBodyWithinLimit\(request, 4_096\)/);
  assert.match(route, /supabase\.auth\.getUser\(\)/);
  assert.match(route, /purchase_profile_cosmetic/);
  assert.match(route, /equip_profile_cosmetic/);
  assert.match(route, /update_my_peakstyle_profile/);
  assert.doesNotMatch(route, /\.from\("profiles"\)\s*\.update/);
});

testCase("avatar and banner uploads are authenticated, rate-limited and re-encoded before public storage", () => {
  assert.match(migration, /profile-assets/);
  assert.match(migration, /allowed_mime_types = array\[\x27image\/png\x27,\x27image\/jpeg\x27,\x27image\/webp\x27\]/);
  assert.match(migration, /consume_peakstyle_asset_rate_limit/);
  assert.match(migration, /return v_count <= 10/);
  assert.match(migration, /coalesce\(auth\.jwt\(\) ->> 'role', ''\) <> 'service_role'/i);
  assert.doesNotMatch(migration, /auth\.role\(\)/i);
  assert.match(migration, /update_my_peakstyle_asset\(uuid, text, text\) to service_role/);
  assert.ok(migration.includes("peakstyle_profile_assets_block_client_insert"));
  assert.ok(migration.includes("peakstyle_profile_assets_block_client_update"));
  assert.ok(migration.includes("peakstyle_profile_assets_block_client_delete"));
  assert.match(assetRoute, /isSameOriginMutation\(request\)/);
  assert.match(assetRoute, /readFormDataWithinLimit\(request, MAX_REQUEST_BYTES\)/);
  assert.match(assetRoute, /sanitizeRasterImage\(/);
  assert.match(assetRoute, /supabaseAdmin\.storage[\s\S]*?\.upload\(/);
  assert.match(assetRoute, /supabaseAdmin\.rpc\("update_my_peakstyle_asset"/);
  assert.match(assetRoute, /getOwnedProfileAssetPath/);
  assert.match(sanitizer, /canvas\.encode\("png"\)/);
  assert.match(sanitizer, /hasPersonalMetadata\(output, outputMime\)/);
  assert.match(sanitizer, /No se permiten imágenes animadas/);
  assert.match(sanitizer, /chunkType === "ANIM" \|\| chunkType === "ANMF"/);
  assert.match(sanitizer, /bytes\[dataOffset\] & 0x02/);
  assert.match(editor, /uploadAsset\("avatar"/);
  assert.match(editor, /uploadAsset\("banner"/);
});

testCase("public profile RPC returns an explicit safe projection and equipped public cosmetics", () => {
  assert.match(migration, /get_peakstyle_public_profile/);
  assert.match(migration, /get_peakstyle_member_cosmetics/);
  assert.match(migration, /profile\.profile_bio/);
  assert.match(migration, /profile\.profile_pronouns/);
  assert.match(migration, /jsonb_build_object\([\s\S]*?'assetPath'/);
  assert.doesNotMatch(migration.slice(migration.indexOf("create or replace function public.get_peakstyle_public_profile"), migration.indexOf("$function$;", migration.indexOf("create or replace function public.get_peakstyle_public_profile"))), /profile\.email|profile\.phone|profile\.password/i);
  assert.match(publicRoute, /get_peakstyle_public_profile/);
  assert.match(publicRoute, /community_public_role_badges/);
  assert.match(route, /community_public_role_badges/);
  assert.match(publicPage, /profile\.roleBadges/);
  assert.match(editor, /profile\?\.roleBadges/);
  assert.match(publicRoute, /badgeColor: badge\.badge_color/);
  assert.match(publicRoute, /UUID_PATTERN/);
});

testCase("community identity editor is a native full-screen studio, separate from PeakStyle inventory", () => {
  assert.match(communityStudio, /id="ps-community-editor-title"/);
  assert.match(communityPage, /CommunityProfileStudio/);
  assert.match(communityPage, /!communityProfileStudioOpen && !communityProfileLoading && selectedCommunityProfile && \(/);
  assert.match(communityPage, /setCommunityProfileStudioOpen\(true\)/);
  assert.match(communityStudio, /Editar perfil/);
  assert.match(communityStudio, /Vista previa/);
  assert.match(communityStudio, /Marcos/);
  assert.match(communityStudio, /banner/i);
  assert.match(communityStudio, /Guardar cambios/);
  assert.match(communityStudio, /createPortal\(/);
  assert.doesNotMatch(communityStudio, /PeakCoins|selectedCharacter|mutateCosmetic|activeCosmeticTab|profileEffectUrl/);
  // The community studio may equip or unequip its single visual-nameplate slot,
  // but it must not open or mutate the broader PeakStyle inventory.
  assert.match(communityStudio, /if \(nameplateChanged\) \{[\s\S]*?fetch\("\/api\/profile\/cosmetics"/);
  assert.match(communityStudio, /slot: "nameplate"/);
  assert.doesNotMatch(communityStudio, /action: "buy"|selectedCharacter|activeCosmeticTab/);
  assert.match(editor, /PeakCoins|mutateCosmetic/);
  assert.match(styles, /\.ps-community-editor-preview-card/);
});
testCase("community chat identity stays separate from PeakStyle cosmetics and game profiles", () => {
  assert.doesNotMatch(communityPage, /get_peakstyle_member_cosmetics|community-chat-nameplate|community-chat-avatar-frame|community-chat-avatar-frame-wrap/);
  assert.match(communityPage, /openCommunityProfile/);
  assert.match(communityPage, /CommunityProfileStudio/);
  assert.match(communityPage, /setCommunityProfileStudioOpen\(true\)/);
  assert.doesNotMatch(communityPage, /router\.push\("\/perfil\/estilo"\)/);
  assert.doesNotMatch(communityPage, /\/perfil\/ver\//);
  assert.match(publicPage, /get_peakstyle_public_profile|\/api\/profile\/public\//);
  assert.match(profileSidebar, /href: "\/perfil\/avatar"/);
});


testCase("PeakStyle editor loads catalogue, inventory and equipment and supports buy/equip/unequip", () => {
  assert.match(route, /community_profile_cosmetics/);
  assert.match(route, /user_profile_cosmetics/);
  assert.match(route, /user_profile_cosmetic_equipment/);
  assert.match(route, /action === "purchase"/);
  assert.match(route, /action === "equip"/);
  assert.match(route, /action === "unequip"/);
  assert.match(route, /action !== "unequip"/);
  assert.match(editor, /activeCosmeticTab/);
  assert.match(editor, /mutateCosmetic\("purchase"/);
  assert.match(editor, /mutateCosmetic\("equip"/);
  assert.match(editor, /mutateCosmetic\("unequip"/);
  assert.match(editor, /peakstyle-loadout/);
});

testCase("public profile renders all equipped PeakStyle slots without exposing private inventory", () => {
  assert.match(publicPage, /equippedCosmetics: EquippedCosmetic\[\]/);
  assert.match(publicPage, /equipped\.avatar_frame/);
  assert.match(publicPage, /equipped\.profile_banner/);
  assert.match(publicPage, /equipped\.profile_effect/);
  assert.match(publicPage, /equipped\.nameplate/);
  assert.match(publicPage, /equipped\.profile_theme/);
  assert.match(publicPage, /peak-public-equipped-frame/);
  assert.match(publicPage, /peak-public-profile-effect/);
  assert.match(publicPage, /peak-public-nameplate-art/);
  assert.match(styles, /peak-public-equipped-frame/);
  assert.match(styles, /peak-public-profile-effect/);
  assert.match(styles, /has-peakstyle-theme/);
  assert.doesNotMatch(publicRoute, /user_profile_cosmetics/);
});

testCase("public profile display name aligns to the same left content guide as handle and biography", () => {
  assert.match(communityPage, /ps-community-profile-nameplate-stage/);
  assert.match(communityMemberProfileUi, /ps-community-editor-preview-body\.ps-community-profile-live-readonly-body > \.ps-community-profile-nameplate-stage[\s\S]*?left:0!important;[\s\S]*?margin:0 0 6px 0!important;/);
  assert.match(communityMemberProfileUi, /ps-community-profile-nameplate-stage > \.ps-community-editor-preview-name-static[\s\S]*?left:0!important;[\s\S]*?margin:0!important;[\s\S]*?padding:0!important;/);
  assert.doesNotMatch(communityMemberProfileUi, /ps-community-profile-nameplate-stage[\s\S]{0,400}margin-left:-8px/);
});

testCase("the equipped nameplate stays off the profile card and member-list font placement is normalized", () => {
  assert.match(communityTheme, /community-member-row \.community-member-nameplate\)[\s\S]*?top: 5px;[\s\S]*?line-height: 1\.3 !important;/);
  assert.doesNotMatch(communityPage, /selectedCommunityProfile\.nameplate/);
  assert.match(communityPage, /ps-community-profile-nameplate-stage/);
  assert.match(communityPage, /CommunityAnimatedName[\s\S]*?ps-community-profile-name/);
  assert.match(nameEditorCss, /ps-community-name-member-copy[\s\S]*?top: 5px !important;[\s\S]*?padding-left: 6px !important;/);
  assert.match(nameStyleCss, /community-member-nameplate[\s\S]*?line-height: 1\.3 !important;/);
  assert.match(communityTheme, /community-member-row > \.community-member-copy[\s\S]*?padding-left: 6px;/);
});

testCase("profile editor orders avatar before nameplate and shows the full member identity without the add icon", () => {
  const avatarControl = communityStudio.indexOf('className="ps-community-editor-avatar-tile"');
  const nameplateControl = communityStudio.indexOf('className={"ps-community-editor-nameplate-tile');
  const nameplateCatalog = communityStudio.indexOf("nameplateCatalogOpen && (", nameplateControl);
  const nameplateBlock = communityStudio.slice(nameplateControl, nameplateCatalog);
  assert.ok(avatarControl >= 0 && nameplateControl > avatarControl, "Avatar control must appear before identification plate control");
  assert.match(nameplateBlock, /community-member-nameplate/);
  assert.doesNotMatch(nameplateBlock, /profileAccountName/);
  assert.doesNotMatch(nameplateBlock, /PlusCircle/);
  assert.match(nameStyleCss, /ps-community-editor-nameplate-copy > \.community-member-nameplate[\s\S]*?border: 0 !important;[\s\S]*?box-shadow: none !important;/);
});

testCase("equipped nameplates animate in the identification tile and fill member rows behind identity", () => {
  assert.match(communityStudio, /ps-community-editor-nameplate-tile[\s\S]*?ps-community-editor-nameplate-background/);
  assert.doesNotMatch(communityStudio, /ps-community-editor-nameplate-anchor/);
  assert.match(communityPage, /community-member-nameplate-background/);
  assert.match(communityPage, /ps-community-member-nameplate-stage/);
  assert.match(communityPage, /isSafeAsset/);
  assert.match(communityPage, /nameplateByUser\.set\(plate\.userId/);
  assert.match(communityTheme, /community-member-row > \.community-member-nameplate-background/);
  assert.match(communityTheme, /community-member-row > \.community-member-copy/);
  assert.match(communityTheme, /community-member-row \.community-member-nameplate[\s\S]*?border: 0 !important;[\s\S]*?box-shadow: none !important;/);
  assert.match(nameEditorCss, /ps-community-editor-nameplate-background/);
});

testCase("unequipping a nameplate updates the preview silently without a generic success banner", () => {
  const start = nameplateCatalog.indexOf("async function deleteEquippedPlate()");
  const end = nameplateCatalog.indexOf("const closeCatalog", start);
  const handler = nameplateCatalog.slice(start, end);
  assert.match(handler, /setEquippedId\(null\)/);
  assert.match(handler, /onEquippedRef\.current\?\.\(null\)/);
  assert.match(handler, /setNotice\("?"?\)/);
  assert.doesNotMatch(handler, /setNotice\("Placa retirada del perfil\."/);
  assert.doesNotMatch(handler, /setNotice\("Placa eliminada/);
});

testCase("equipping an identification plate is silent and banner UI uses banner terminology", () => {
  const equipStart = nameplateCatalog.indexOf("async function equipPlate(");
  const equipEnd = nameplateCatalog.indexOf("async function publishPlate(", equipStart);
  const equipHandler = nameplateCatalog.slice(equipStart, equipEnd);
  assert.match(equipHandler, /setEquippedId\(plate\.id\)/);
  assert.match(equipHandler, /onEquippedRef\.current\?\./);
  assert.doesNotMatch(equipHandler, /setNotice\("[^"]+\)/);
  assert.match(communityStudio, /Decorar banner del perfil/);
  assert.match(communityStudio, /Elegir banner/);
  assert.doesNotMatch(communityStudio, /Decorar cartel de perfil|Elegir cartel/);
});

testCase("nameplates show an equipped state and do not re-equip the active plate", () => {
  assert.match(nameplateCatalog, /if \(!equipped\) void equipPlate\(plate\)/);
  assert.match(nameplateCatalog, /disabled=\{busy \|\| Boolean\(applyingId\) \|\| equipped\}/);
  assert.match(nameplateCatalog, /ps-community-nameplate-equipped/);
  assert.match(nameplateCatalog, /aria-label="Firma visual activa"/);
  assert.match(route, /currentEquipment\?\.cosmetic_id === cosmeticId/);
  assert.match(route, /alreadyEquipped: true/);
});

testCase("banner collection marks the active poster and prevents applying it twice", () => {
  assert.match(bannerCollectionRoute, /activePosterId: memberProfile\?\.banner_poster_id/);
  assert.match(bannerApplyRoute, /previous\.banner_poster_id === poster\.id/);
  assert.match(bannerApplyRoute, /alreadyApplied: true/);
  assert.match(bannerApplyRoute, /banner_poster_id: poster\.id/);
  assert.match(communityStudio, /activePosterId === poster\.id\s*\? <span className="ps-community-nameplate-equipped"[\s\S]*?<Check size=\{15\} strokeWidth=\{3\}\/>/);
  assert.match(communityStudio, /activePosterId === poster\.id \|\| posterCollectionBusy/);
  assert.match(communityStudio, /if \(!profile\.isOwnProfile \|\| applyingPosterId \|\| posterCollectionBusy \|\| activePosterId === poster\.id \|\| pendingPosterId === poster\.id\) return;/);
  assert.match(bannerSourceMigration, /add column if not exists banner_poster_id uuid/);
  assert.match(bannerSourceMigration, /clear_stale_banner_poster_source/);
});

testCase("nameplate previews fill the plaque shape and only admins can add catalog animations", () => {
  assert.match(nameplateCatalog, /is-nameplate-admin/);
  assert.match(nameplateCatalog, /canManage && <button type="button" className="ps-community-poster-add-trigger"/);
  assert.doesNotMatch(nameplateCatalog, /canManage && !owned && !equipped/);
  assert.match(nameplateCatalog, /\{canManage && uploadOpen && \(/);
  assert.match(nameplateCatalog, /aspect-ratio:16\/5/);
  assert.match(nameplateCatalog, /padding:4px 22px 20px!important/);
  assert.match(nameplateCatalog, /outline:0!important;outline-offset:0!important;box-shadow:none!important/);
  assert.match(nameplateCatalog, /padding:4px 14px 16px!important/);
  assert.doesNotMatch(nameplateCatalog, /outline:2px solid #8e9cff/);
  assert.match(nameplateCatalog, /object-fit:cover!important;transform:none!important/);
  assert.doesNotMatch(nameplateCatalog, /object-fit:contain!important;transform:none!important/);
  assert.doesNotMatch(nameplateCatalog, /ps-community-nameplate-remove/);
});

testCase("nameplate upload stores a validated clip and persistent visual framing", () => {
  assert.match(nameplateCatalog, /Ajustar encuadre de la firma visual/);
  assert.match(nameplateCatalog, /VISTA DE LA FIRMA/);
  assert.match(nameplateCatalog, /onPointerMove/);
  assert.match(nameplateCatalog, /Restablecer encuadre/);
  assert.match(nameplateCatalog, /form\.set\("trimStartSeconds"/);
  assert.match(nameplateCatalog, /form\.set\("trimEndSeconds"/);
  assert.match(nameplateCatalog, /form\.set\("cropX"/);
  assert.match(nameplateCatalog, /form\.set\("cropY"/);
  assert.match(nameplateCatalog, /form\.set\("cropZoom"/);
  assert.match(nameplateUploadApi, /trimEndSeconds <= trimStartSeconds/);
  assert.match(nameplateUploadApi, /cropX < 0 \|\| cropX > 100/);
  assert.match(nameplateUploadApi, /cropY < 0 \|\| cropY > 100/);
  assert.match(nameplateUploadApi, /cropZoom < 1 \|\| cropZoom > 2\.5/);
  assert.match(nameplateUploadApi, /cropX,[\s\S]*?cropY,[\s\S]*?cropZoom/);
  assert.match(nameplateMedia, /cropX/);
  assert.match(nameplateMedia, /cropY/);
  assert.match(nameplateMedia, /cropZoom/);
  assert.match(nameplateMedia, /objectPosition: cropX/);
  assert.match(nameplateMedia, /video\.currentTime >= end/);
});

testCase("choosing a nameplate displays the same Applying state as poster animations", () => {
  assert.match(nameplateCatalog, /setApplyingId\(plate\.id\)/);
  assert.match(nameplateCatalog, /ps-community-poster-applying/);
  assert.match(nameplateCatalog, /Aplicando…/);
});

testCase("original PeakStyle SVG art exists for all seeded cosmetic visual assets", () => {
  assert.doesNotMatch(migration, /plate-founder-tech|Founder Tech|founder-tech\\.svg/i);
  assert.equal(assets.length, 6);
  for (const asset of assets) {
    assert.match(asset, /<svg/);
    assert.doesNotMatch(asset, /discord|nitro/i);
  }
});

testCase("banner and nameplate profile-delete actions use the scoped Uiverse 3D button", () => {
  assert.match(communityStudio, /ps-community-poster-clear-banner ps-community-delete3d/);
  assert.match(communityStudio, /ps-community-delete3d-top[\s\S]*?ps-community-delete3d-bottom[\s\S]*?ps-community-delete3d-base/);
  assert.match(communityStudio, /toggleBannerDeleteCountdown/);
  assert.match(communityStudio, /From Uiverse\.io by njesenberger - https:\/\/uiverse\.io\/njesenberger\/thin-owl-11/);
  assert.match(nameplateCatalog, /ps-community-nameplate-delete ps-community-delete3d/);
  assert.match(nameplateCatalog, /deleteEquippedPlate\(\)/);
  assert.match(nameplateCatalog, /ps-community-delete3d-top[\s\S]*?ps-community-delete3d-bottom[\s\S]*?ps-community-delete3d-base/);
  assert.match(nameplateCatalog, /From Uiverse\.io by njesenberger - https:\/\/uiverse\.io\/njesenberger\/thin-owl-11/);
  assert.match(communityStudio, /radial-gradient\(#cd3f64,#9d3656\)/);
  assert.match(nameplateCatalog, /radial-gradient\(#cd3f64,#9d3656\)/);
  assert.match(communityStudio, /:active:not\(:disabled\) \.ps-community-delete3d-top/);
  assert.match(nameplateCatalog, /:active:not\(:disabled\) \.ps-community-delete3d-top/);
});
