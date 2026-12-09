/* Learnivo AI service worker — offline app shell.
 * - Only same-origin GET requests for the app itself are cached.
 * - API calls (/api/…), other origins (Supabase, AI providers) and anything with
 *   credentials are never cached. Student data lives in IndexedDB, not here.
 */
// Filled in by scripts/build-sw.mjs after `expo export`: every file the app needs offline,
// so screens a student has never opened still work without internet.
const BUILD = { version: 'dev', files: [] };
const VERSION = 'learnivo-' + BUILD.version;
const PRECACHE = [...new Set(['/', '/manifest.webmanifest', '/icons/pwa-192.png', '/icons/pwa-512.png', ...BUILD.files])];
// On a slow connection, show the saved app after this long instead of a blank page.
const NAV_TIMEOUT_MS = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((c) => c.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || req.headers.has('authorization')) return;
  // App downloads and the version file always come straight from the network, and are never stored here.
  if (url.pathname.startsWith('/download/') || url.pathname === '/app-version.json') return;

  // Page navigations: network first; fall back to the cached app page when offline or when the
  // network is too slow (every route serves the same page, the app then routes itself).
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const network = fetch(req).then((res) => {
          // Only the app page itself is kept as the offline copy, never another kind of file.
          if (res.ok && (res.headers.get('content-type') || '').includes('text/html')) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put('/', copy));
          }
          return res;
        });
        const slow = new Promise((resolve) => setTimeout(resolve, NAV_TIMEOUT_MS));
        try {
          const first = await Promise.race([network, slow]);
          if (first) return first;
          return (await caches.match('/')) || (await network);
        } catch {
          return (await caches.match('/')) || Response.error();
        }
      })(),
    );
    return;
  }

  // Static, content-hashed bundles and assets: cache first.
  if (url.pathname.startsWith('/_expo/') || url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname === '/favicon.ico') {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(VERSION).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});
