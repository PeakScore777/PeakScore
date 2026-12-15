const CACHE_NAME = "peakscore-battle-fighters-v1";
const FIGHTER_IMAGES = [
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
  "/images/battle/bosses/atlas-fight.webp",
  "/images/battle/bosses/xenarion-fight.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // No bloquea la instalación completa si un único recurso falla:
    // cada imagen que responda correctamente queda guardada individualmente.
    await Promise.all(FIGHTER_IMAGES.map(async (path) => {
      try {
        const response = await fetch(path, { cache: "reload" });
        if (response.ok && response.type === "basic") {
          await cache.put(path, response);
        }
      } catch {
        // La siguiente visita o solicitud volverá a intentar descargarla.
      }
    }));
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
  if (url.origin !== self.location.origin || !FIGHTER_IMAGES.includes(url.pathname)) return;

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
