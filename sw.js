const CACHE_PREFIX = 'pwa-geo-';
const CACHE_STATIC_NAME = CACHE_PREFIX + 'v3';
const STATIC_FILES = [
  './',
  './index.html',
  './styles.css?v=3',
  './geo-helper.js?v=3',
  './app.js?v=3',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// Instalación: precachea el App Shell y los iconos
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_STATIC_NAME)
      .then((cache) => cache.addAll(STATIC_FILES))
      .then(() => self.skipWaiting())
  );
});

// Activación: borra solo las versiones anteriores de esta app
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((nombresCaches) => {
        return Promise.all(
          nombresCaches.map((nombreCache) => {
            if (nombreCache.startsWith(CACHE_PREFIX) && nombreCache !== CACHE_STATIC_NAME) {
              console.log('[SW] Borrando caché anterior:', nombreCache);
              return caches.delete(nombreCache);
            }
          })
        );
      })
      .then(() => self.clients.claim())
  );
});

// Fetch: red primero para mostrar siempre la versión publicada.
// Si no hay conexión, responde con el App Shell guardado en caché.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((respuestaRed) => {
        if (respuestaRed && respuestaRed.ok && respuestaRed.type === 'basic') {
          const copia = respuestaRed.clone();
          caches.open(CACHE_STATIC_NAME)
            .then((cache) => cache.put(event.request, copia));
        }
        return respuestaRed;
      })
      .catch(() => {
        return caches.match(event.request)
          .then((respuestaCache) => {
            if (respuestaCache) return respuestaCache;

            // Navegación sin conexión: se entrega el index precacheado
            if (event.request.mode === 'navigate') {
              return caches.match('./index.html');
            }

            return new Response('', { status: 504, statusText: 'Sin conexión' });
          });
      })
  );
});
