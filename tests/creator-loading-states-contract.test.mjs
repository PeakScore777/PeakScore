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

test("el perfil Creator reutiliza Saturno y termina la carga en un máximo de 2,5 segundos", () => {
  assert.match(creatorChannel, /CommunitySaturnLoader label="Cargando perfil\.\.\."/);
  assert.match(creatorChannel, /top-\[76px\] bottom-0/);
  assert.match(creatorChannel, /setTimeout\(\(\) => setMinimumLoaderElapsed\(true\), 450\)/);
  assert.match(creatorChannel, /setTimeout\(\(\) => setProfileReady\(true\), 2500\)/);
  assert.match(creatorProfile, /Promise\.all\(\[/);
  assert.match(creatorProfile, /\.select\("full_name,email,avatar_url,profile_banner_url,profile_bio,created_at"\)/);
  assert.match(creatorProfile, /get_my_creator_dashboard_stats/);
  assert.match(creatorProfile, /community_member_profiles/);
  assert.match(creatorProfile, /get_my_creator_likes_count/);
  assert.match(creatorProfile, /\}, 2350\)/);
  assert.match(creatorProfile, /onLoaded\?\.\(\)/);
});
