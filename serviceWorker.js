const CACHE_NAME = 'dev-escala-site-v0.4.9';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './escala.js',
  './feriados.js',
  './anotacoes.js',
  './novidades.js',
  './manifest.json',
  './images/icons/favicon.ico',
  './images/icons/icon-192x192.png',
  './images/icons/icon-512x512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const requests = ASSETS.map(
        (asset) => new Request(asset, { cache: 'reload' })
      );
      await cache.addAll(requests);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first com revalidação HTTP ('no-cache') e fallback para cache offline:
  // evita servir módulos ES de versões misturadas do cache HTTP de disco.
  event.respondWith(
    (async () => {
      try {
        const networkResponse = await fetch(request, { cache: 'no-cache' });
        if (networkResponse && networkResponse.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      } catch {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
          return caches.match('./index.html');
        }
        throw new Error('Recurso indisponível offline');
      }
    })()
  );
});
