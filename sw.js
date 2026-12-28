/* Grades — offline app shell. Bump VERSION when the app files change. */
const VERSION = 'grades-shell-v15';
const PREFIX = 'grades-shell-';
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;800&family=Poppins:wght@800&display=swap';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/icon-180.png'
];

const putInCache = (key, response) => {
  if (!response) return;
  if (response.status === 200 || response.type === 'opaque') {
    const copy = response.clone();
    caches.open(VERSION).then(cache => cache.put(key, copy)).catch(() => {});
  }
};

const refresh = request =>
  fetch(request).then(response => { putInCache(request, response); return response; });

const empty = (type, body) =>
  new Response(body === undefined ? '' : body, { status: 200, headers: { 'Content-Type': type } });

/* Offline, a file from another site that was never cached answers with an empty body of
   the right type instead of failing. A stylesheet or font that fails outright is an
   error in the console and can hold up or unstyle the page; an empty one is simply
   skipped and the fallback fonts carry it. */
const blank = request => {
  switch (request.destination) {
    case 'style': return empty('text/css', '/* offline */');
    case 'script': return empty('text/javascript');
    case 'font': return empty('font/woff2');
    case 'image': return empty('image/png');
    default: return empty('text/plain');
  }
};

const offlinePage = () => new Response(
  '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Grades</title>' +
  '<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;text-align:center;background:#fffafd;color:#1f1b33;font:16px Tahoma,sans-serif;padding:24px;line-height:1.9">' +
  '<div><b>Grades</b><br>افتحوا التطبيق مرة واحدة والنت شغال، وبعد كده هيشتغل من غير نت.</div></body></html>',
  { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });

/* The page's own web fonts, kept so it looks exactly the same with no network. */
async function cacheFonts(cache) {
  try {
    const css = await fetch(FONT_CSS, { cache: 'reload' });
    if (!css || !css.ok) return;
    const text = await css.clone().text();
    await cache.put(FONT_CSS, css);
    const urls = (text.match(/url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/g) || [])
      .map(m => m.slice(4, -1).replace(/["']/g, ''));
    await Promise.all(urls.map(async url => {
      try { const r = await fetch(url, { cache: 'reload' }); if (r && r.ok) await cache.put(url, r); } catch (e) {}
    }));
  } catch (e) {}
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    /* One file at a time: a single missing file must not leave the app with no
       offline copy at all, which is what addAll would do. */
    await Promise.all(SHELL.map(async url => {
      try {
        const r = await fetch(new Request(url, { cache: 'reload' }));
        if (r && (r.ok || r.type === 'opaque')) await cache.put(url, r);
      } catch (e) {}
    }));
    await cacheFonts(cache);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    /* Only this app's own caches. Both apps live on the same site, and clearing the
       other app's cache would stop it opening offline until it is opened online again. */
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(k => k.indexOf(PREFIX) === 0 && k !== VERSION)
      .map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  // Pages: the network first so a new version lands, the saved shell when there is none.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const shell = (await caches.match('./index.html')) || (await caches.match('./'));
      try {
        const response = await Promise.race([
          fetch(request),
          new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000))
        ]);
        putInCache('./index.html', response);
        return response;
      } catch (e) {
        return shell || offlinePage();
      }
    })());
    return;
  }

  // Everything else: saved copy first, then the network, then a blank stand-in offline.
  event.respondWith((async () => {
    const hit = await caches.match(request);
    if (hit) { refresh(request).catch(() => {}); return hit; }
    try { return await refresh(request); } catch (e) { return blank(request); }
  })());
});
