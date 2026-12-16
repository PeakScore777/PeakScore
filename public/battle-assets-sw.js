const CACHE_NAME = "peakscore-battle-fighters-v2";

const BATTLE_IMAGES = [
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
];

const BATTLE_IMAGE_SET = new Set(BATTLE_IMAGES);

async function precacheBattleImages(cache) {
  const queue = [...BATTLE_IMAGES];

  // Descarga con concurrencia limitada para no saturar la red al abrir la arena.
  const worker = async () => {
    while (queue.length) {
      const path = queue.shift();
      if (!path) continue;

      try {
        const response = await fetch(path, { cache: "reload" });
        if (response.ok && response.type === "basic") {
          await cache.put(path, response);
        }
      } catch {
        // Un recurso fallido se volverá a intentar cuando se solicite.
      }
    }
  };

  await Promise.all([worker(), worker(), worker()]);
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await precacheBattleImages(cache);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith("peakscore-battle-fighters-") && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !BATTLE_IMAGE_SET.has(url.pathname)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(url.pathname);
    if (cached) return cached;

    const response = await fetch(request);
    if (response.ok && response.type === "basic") {
      await cache.put(url.pathname, response.clone());
    }
    return response;
  })());
});
