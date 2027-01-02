/* Grades — offline app shell. Bump VERSION when the app files change.
   v79: the sheet no longer re-measures every cell on each keystroke, and كشف المتوسط prints
   its names and grades black and heavy (page BUILD='v79').
   v53: counters print Latin digits, always with the number (page BUILD='v53').
   v51: an update must reach the teacher on her next open with a connection, and a
   page left running an older build is moved onto the new one by itself.
   v61: the header comment above was split by a stray comment-close, which made this
   whole file invalid javascript, so no browser could ever install a newer worker and
   the update card looped forever. One comment block now, and the version moves to v61.
   v62: the wordmark bar keeps its shape at any width and any system text scale (page BUILD v62).
   v63: the usage guide is the eight picture steps, and the app checks for an update on every
   resume and on network reconnect instead of only on the first page load (page BUILD v63).
   v64: one «ثبت التطبيق» row in the menu: on Android it fetches and installs the APK, on
   iPhone and desktop it runs the browser install prompt (page BUILD v64).
   v65: the install row is driven by its own hidden attribute (the old CSS kept it off the
   page), and the wording that addressed the teacher in the feminine is now neutral (BUILD v65).
   v66: one type scale for the three sheets (13px cells, 11px headers, 40px rows, 46px header
   rows) and a fit pass that shrinks a value to 9px before it widens its column (BUILD v66).
   v67: the voice button stays the floating button it always was (BUILD v67).
   v68: the header's occasion layer is visible again (an old rule had it at display:none).
   v69: the motion belongs to the bar only — the mascot is still again (BUILD v69).
   v70: the body's install/share row is gone (both live in the menu), the home type is a step
   smaller and no label ends in an ellipsis (BUILD v70).
   v71: the eight guide pictures are separate files now, fetched when the guide is opened and
   kept by this worker for offline use (BUILD v71).
   v72: student names can be imported from an Excel file on the phone itself, and the
   guide's eight pictures are in the offline shell list (BUILD v72).
   v73: a restore now takes effect (the reload used to save the old state over it), a backup
   with nothing in it is refused, and leaving the app can no longer save an empty state over
   stored class lists (BUILD v73).
   v74: the import row is pink like the app's other action rows, in day and night mode (BUILD v74).
   v75: the Excel file picker shows every file again - the app no longer narrows the Android
   chooser to a MIME type, which was greying out .xlsx from WhatsApp, Drive and Downloads -
   and the import reads the file by its bytes instead of its name (BUILD v75).
   v76: a quiet copyright line at the bottom of the home page (BUILD v76).
   v77: «حذف أسماء الفصل» in the menu clears a whole class in one step, with a confirmation
   that names the class, and a one-tap undo that survives a reload (BUILD v77).
   v78: «حذف الأسماء» sits in the sheet's own row beside «غ غياب» and «كيبورد أرقام» (BUILD v78). */
const VERSION = 'grades-shell-v79';
const PREFIX = 'grades-shell-';
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;800&family=Poppins:wght@800&display=swap';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/icon-180.png',
  /* the guide's eight pictures, so the guide works offline in a browser too */
  './guide/g1.jpg',
  './guide/g2.jpg',
  './guide/g3.jpg',
  './guide/g4.jpg',
  './guide/g5.jpg',
  './guide/g6.jpg',
  './guide/g7.jpg',
  './guide/g8.jpg'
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

self.addEventListener('message', event => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') { self.skipWaiting(); return; }
  if (data.type === 'WHOAMI' && event.source) {
    try { event.source.postMessage({ type: 'VERSION', version: VERSION }); } catch (e) {}
  }
});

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
    /* Never wait for every tab to close. */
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
    /* Pages already open hear which build is now in charge; a page from an older
       build asks (WHOAMI) and shows its own update bar. */
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    open.forEach(c => { try { c.postMessage({ type: 'SW_UPDATED', version: VERSION }); } catch (e) {} });
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  /* The worker's own file is left to the browser, so its update check is never
     answered from a cache. */
  if (url.origin === self.location.origin && /\/sw\.js$/.test(url.pathname)) return;

  /* Pages: the network first, always revalidated, so the next open with a
     connection is the new version. The saved copy is only for offline or a
     network that does not answer. */
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const saved = async () =>
        (await caches.match('./index.html', { ignoreSearch: true })) ||
        (await caches.match('./', { ignoreSearch: true }));
      const net = fetch(request, { cache: 'no-cache' });
      const keep = r => { if (r && r.ok) { putInCache('./index.html', r); putInCache('./', r); } };
      try {
        const response = await Promise.race([
          net,
          new Promise((_, no) => setTimeout(() => no(new Error('slow')), 5000))
        ]);
        if (response && response.ok) { keep(response); return response; }
        return (await saved()) || response || offlinePage();
      } catch (e) {
        /* Slow or offline: show the saved shell now, and let the answer that is
           still on its way update the cache for the next open. */
        net.then(keep).catch(() => {});
        return (await saved()) || offlinePage();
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
