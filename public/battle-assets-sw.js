// Cache-first for immutable, same-origin assets used by Practice Battle.
// Installation is intentionally fast: asset warming happens after the arena paints.
const CACHE_NAME = "peakscore-battle-assets-v3";

const BATTLE_ASSETS = [
  "/images/battle/bosses/minotauro.webp",
  "/images/battle/bosses/ciclope.webp",
  "/images/battle/bosses/necrofago.webp",
  "/images/battle/bosses/licantro.webp",
  "/images/battle/bosses/dracula.webp",
  "/images/battle/bosses/terrakor.webp",
  "/images/battle/bosses/zeus.webp",
  "/images/battle/bosses/susanoo.webp",
  "/images/battle/bosses/medusa.webp",
  "/images/battle/bosses/anubis.webp",
  "/images/battle/bosses/leviatan.webp",
  "/images/battle/bosses/atlas.webp",
  "/images/battle/bosses/xenarion.webp",
  "/images/battle/bosses/minotauro-fight.webp",
  "/images/battle/bosses/ciclope-fight.webp",
  "/images/battle/bosses/necrofago-fight.webp",
  "/images/battle/bosses/licantro-fight.webp",
  "/images/battle/bosses/dracula-fight.webp",
  "/images/battle/bosses/terrakor-fight.webp",
  "/images/battle/bosses/zeus-fight.webp",
  "/images/battle/bosses/susanoo-fight.webp",
  "/images/battle/bosses/medusa-fight.webp",
  "/images/battle/bosses/anubis-fight.webp",
  "/images/battle/bosses/leviatan-fight.webp",
  "/images/battle/bosses/atlas-fight2.webp",
  "/images/battle/bosses/xenarion-fight.webp",
  "/audio/battle/announcer/minotauro.mp3",
  "/audio/battle/announcer/ciclope.mp3",
  "/audio/battle/announcer/necrofago.mp3",
  "/audio/battle/announcer/licantro.mp3",
  "/audio/battle/announcer/dracula.mp3",
  "/audio/battle/announcer/terrakor.mp3",
  "/audio/battle/announcer/zeus.mp3",
  "/audio/battle/announcer/susanoo.mp3",
  "/audio/battle/announcer/medusa.mp3",
  "/audio/battle/announcer/anubis.mp3",
  "/audio/battle/announcer/leviatan.mp3",
  "/audio/battle/announcer/atlas.mp3",
  "/audio/battle/announcer/xenarion.mp3",
  "/audio/battle/character-sfx/minotauro-sound.wav",
  "/audio/battle/character-sfx/ciclope-sound.wav",
  "/audio/battle/character-sfx/necrofago-sound.mp3",
  "/audio/battle/character-sfx/licantro-sound.wav",
  "/audio/battle/character-sfx/dracula-sound.mp3",
  "/audio/battle/character-sfx/terrakor-sound.mp3",
  "/audio/battle/character-sfx/zeus-sound.mp3",
  "/audio/battle/character-sfx/susanoo-sound.mp3",
  "/audio/battle/character-sfx/medusa-sound.mp3",
  "/audio/battle/character-sfx/anubis-sound.wav",
  "/audio/battle/character-sfx/leviatan-sound.mp3",
  "/audio/battle/character-sfx/atlas-sound.wav",
  "/audio/battle/character-sfx/xenarion-sound.mp3",
];

const BATTLE_ASSET_SET = new Set(BATTLE_ASSETS);

self.addEventListener("install", (event) => {
  // Never block activation while large media files download.
  event.waitUntil((async () => {
    await caches.open(CACHE_NAME);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key.startsWith("peakscore-battle-") && key !== CACHE_NAME)
        .map((key) => caches.delete(key)),
    );
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !BATTLE_ASSET_SET.has(url.pathname)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(url.pathname);
    if (cached) return cached;

    const response = await fetch(request);
    if (response.ok && response.type === "basic") {
      // Cache in the background without delaying the first uncached response.
      event.waitUntil(cache.put(url.pathname, response.clone()).catch(() => undefined));
    }
    return response;
  })());
});
