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
