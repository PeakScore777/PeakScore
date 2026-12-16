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

async function createRangeResponse(cachedResponse, rangeHeader) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
  if (!match || (!match[1] && !match[2])) {
    return new Response(null, { status: 416 });
  }

  const bytes = await cachedResponse.arrayBuffer();
  const total = bytes.byteLength;
  const start = match[1] ? Number(match[1]) : Math.max(0, total - Number(match[2]));
  const end = match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;

  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end || start >= total) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${total}` },
    });
  }

  const headers = new Headers(cachedResponse.headers);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Content-Range", `bytes ${start}-${end}/${total}`);
  headers.set("Content-Length", String(end - start + 1));

  return new Response(bytes.slice(start, end + 1), {
    status: 206,
    statusText: "Partial Content",
    headers,
  });
}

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

  // The page performs these warm-up fetches and commits them to Cache Storage
  // itself, so the worker must not duplicate the cache write.
  if (request.headers.get("x-peakscore-battle-warmup") === "1") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !BATTLE_ASSET_SET.has(url.pathname)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(url.pathname);
    if (cached) {
      const rangeHeader = request.headers.get("range");
      // Media elements may request byte ranges; return a valid 206 response
      // from the complete cached file instead of sending an invalid full 200.
      if (rangeHeader && url.pathname.startsWith("/audio/")) {
        return createRangeResponse(cached, rangeHeader);
      }
      return cached;
    }

    const response = await fetch(request);
    // Only complete responses are safe to persist. Never store a partial 206 body.
    if (
      response.ok &&
      response.type === "basic" &&
      !request.headers.has("range")
    ) {
      event.waitUntil(cache.put(url.pathname, response.clone()).catch(() => undefined));
    }
    return response;
  })());
});
