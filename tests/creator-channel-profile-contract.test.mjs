import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const profile = read("../components/creator/CreatorTeacherProfile.tsx");
const channel = read("../components/creator/CreatorChannelPage.tsx");
const videos = read("../components/creator/CreatorChannelVideos.tsx");
const page = read("../app/profesor/page.tsx");
const assetRoute = read("../app/api/profile/assets/route.ts");
const manager = read("../components/creator/CreatorChannelContent.tsx");
const managerPage = read("../app/profesor/contenido/page.tsx");
const drive = read("../components/creator/CreatorDrive.tsx");

test("Creator abre en formato de canal con banner, avatar, nombre y descripción editables", () => {
  assert.match(page, /CreatorChannelPage/);
  assert.match(profile, /onContextMenu=\{\(event\) => openAssetMenu\(event, "banner"\)\}/);
  assert.match(profile, /onContextMenu=\{\(event\) => openAssetMenu\(event, "avatar"\)\}/);
  assert.match(profile, /setEditingName\(true\)/);
  assert.match(profile, /setEditingBio\(true\)/);
  assert.match(profile, /update_my_creator_profile/);
  assert.match(profile, /\/avatars\/default-user\.png/);
  assert.match(profile, /\/images\/profile\/default-new-member-banner\.png/);
  assert.match(profile, /closeBioEditorOnOutsideClick/);
  assert.match(profile, /border-b border-\[#4a4a4a\]/);
  assert.match(profile, /rows={1}/);
  assert.match(profile, /Insertar emoji educativo/);
  assert.match(profile, /closeNameEditorOnOutsideClick/);
  assert.match(profile, /stats\.likes/);
  assert.match(profile, /textarea\.style\.height = `\$\{Math\.max\(34, textarea\.scrollHeight\)\}px`/);
  assert.match(profile, /overflow-hidden border-0 border-b border-\[#4a4a4a\]/);
  assert.match(profile, /onClick=\{\(event\) => openAssetMenu\(event, "avatar"\)\}/);
  assert.match(profile, /group-hover\/avatar:opacity-100/);
  assert.match(profile, /Ajustar avatar/);
  assert.match(profile, /canvas\.toBlob\(resolve, "image\/webp", 0\.9\)/);
});

test("el menú contextual solo ofrece eliminar si la foto o el banner ya existen", () => {
  assert.match(profile, /assetMenu\.kind === "avatar" && Boolean\(profile\?\.avatar_url\)/);
  assert.match(profile, /assetMenu\.kind === "banner" && Boolean\(profile\?\.profile_banner_url\)/);
  assert.match(profile, /Subir foto de perfil/);
  assert.match(profile, /Eliminar foto de perfil/);
  assert.match(profile, /Subir banner/);
  assert.match(profile, /Eliminar banner/);
});

test("las imágenes se suben y eliminan mediante endpoints autenticados y del usuario", () => {
  assert.match(profile, /fetch\("\/api\/profile\/assets", \{ method: "POST"/);
  assert.match(profile, /method: "DELETE"/);
  assert.match(assetRoute, /export async function DELETE/);
  assert.match(assetRoute, /supabase\.auth\.getUser\(\)/);
  assert.match(assetRoute, /\.eq\("id", user\.id\)/);
  assert.match(assetRoute, /readBodyWithinLimit\(request, 128\)/);
  assert.match(assetRoute, /consume_peakstyle_asset_rate_limit/);
  assert.match(assetRoute, /getOwnedProfileAssetPath\(previousUrl, user\.id\)/);
  assert.match(assetRoute, /profile-assets/);
});

test("la página del canal muestra vídeos recientes y populares por visualizaciones", () => {
  assert.match(channel, /CreatorTeacherProfile/);
  assert.match(channel, /CreatorChannelVideos/);
  assert.match(videos, /Contenido/);
  assert.doesNotMatch(videos, /Más recientes/);
  assert.doesNotMatch(videos, /visualizaciones ·/);
  assert.match(videos, /role="group"/);
  assert.match(videos, /onPointerEnter=\{startVideoPreview\}/);
  assert.match(videos, /type="range"/);
  assert.doesNotMatch(videos, /group-hover\/thumbnail:scale/);
  assert.match(videos, /Popular/);
  assert.match(videos, /\.eq\("content_type", "course"\)/);
  assert.match(videos, /b\.view_count - a\.view_count/);
  assert.match(videos, /creator-public-thumbnails/);
  assert.match(videos, /\{item\.subject\}/);
  assert.match(videos, /\{item\.title\}/);
  assert.doesNotMatch(videos, /Los materiales públicos aparecerán aquí/);
  assert.match(videos, /const typedMetrics = \(metricRows \?\? \[\]\) as Array<\{/);
  assert.match(videos, /content_id: string/);
  assert.ok(videos.includes("view_count: number | string | null"));
  assert.match(videos, /\/explorador\//);
});

test("los botones administran vídeos y material desde la lista de publicaciones", () => {
  assert.match(profile, /href="\/profesor\/contenido\?tipo=course"/);
  assert.match(profile, /href="\/profesor\/contenido\?tipo=material"/);
  assert.match(managerPage, /tipo === "material" \? "material" : tipo === "course" \? "course" : "all"/);
  assert.doesNotMatch(drive, /<h2[^>]*>Biblioteca de documentos<\/h2>/);
  assert.doesNotMatch(channel, /CreatorDrive/);
  assert.match(manager, /filter === "material" && \([\s\S]*?<CreatorDrive \/>/);
  assert.match(manager, /initialFilter = "all"/);
  assert.match(manager, /requestAnimationFrame\(\(\) => \{/);
  assert.match(videos, /requestAnimationFrame\(\(\) => \{/);
  assert.match(profile, /<Image[\s\S]*?profile\?\.profile_banner_url/);
});
