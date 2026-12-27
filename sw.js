/* Grades — offline app shell. Bump VERSION when the app files change. */
const VERSION = 'grades-shell-v5';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/icon-180.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(VERSION)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const putInCache = (key, response) => {
  if (!response) return;
  if (response.status === 200 || response.type === 'opaque') {
    const copy = response.clone();
    caches.open(VERSION).then(cache => cache.put(key, copy)).catch(() => {});
  }
};

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Pages: try the network first so an update lands, fall back to the cached shell offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          putInCache('./index.html', response);
          return response;
        })
        .catch(() => caches.match('./index.html').then(hit => hit || caches.match('./')))
    );
    return;
  }

  // Same-origin assets: serve from cache, refresh in the background.
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then(hit => {
        const network = fetch(request).then(response => {
          putInCache(request, response);
          return response;
        }).catch(() => hit);
        return hit || network;
      })
    );
    return;
  }

  // Fonts and anything else off-site: cache-first after the first visit.
  event.respondWith(
    caches.match(request).then(hit => {
      const network = fetch(request).then(response => {
        putInCache(request, response);
        return response;
      }).catch(() => hit);
      return hit || network;
    })
  );
});
