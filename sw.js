/**
 * Service Worker for ระบบคลังไฟล์เอกสารสหกรณ์ (Datahub Native PWA)
 * Caches Local App Shell + External UI CDNs (Tailwind, Fonts, Icons, Charts)
 */

const CACHE_VERSION = 'v1.0.10';
const SHELL_CACHE = `datahub-shell-${CACHE_VERSION}`;
const CDN_CACHE = `datahub-cdn-${CACHE_VERSION}`;

const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './countdown-2027.html',
  './offline.html',
  './tailwind.min.css',
  './design-system.css',
  './app-overrides.css',
  './pwa-native.css',
  './pwa-store.js',
  './api-client.js',
  './js/app-core.js',
  './js/pages-render.js',
  './js/charts.js',
  './js/ui-events.js',
  './js/title-requests.js',
  './js/document-requests.js',
  './js/import-manager.js',
  './js/activity-log.js',
  './js/templates-hub.js',
  './js/user-guide.js',
  './js/countdown-2027-launcher.js',
  './pwa-app.js',
  './manifest.webmanifest',
  './icons/favicon-32.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/icon.svg'
];

const CDN_HOSTS = [
  'cdn.jsdelivr.net',
  'unpkg.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'cpd.go.th'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(async (cache) => {
      // Cache each shell asset individually so a single transient error never aborts install
      await Promise.allSettled(
        APP_SHELL_ASSETS.map((url) =>
          fetch(url, { cache: 'reload' }).then((res) => {
            if (res && res.ok) {
              return cache.put(url, res);
            }
          })
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== SHELL_CACHE && key !== CDN_CACHE)
          .map((oldKey) => caches.delete(oldKey))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;

  // Never intercept POST API calls (handled by api-client.js + IndexedDB SWR)
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Never intercept Google Apps Script or Drive dynamic endpoints
  if (
    url.hostname.includes('script.google.com') ||
    url.hostname.includes('googleusercontent.com') ||
    url.hostname.includes('drive.google.com')
  ) {
    return;
  }

  // 1. Navigation requests (HTML App Shell):
  //    - countdown-2027.html uses Network-First so updates appear immediately
  //    - main index.html uses Stale-While-Revalidate with Offline Fallback
  if (req.mode === 'navigate') {
    const isCountdownPage = url.pathname.endsWith('/countdown-2027.html');
    event.respondWith(
      (async () => {
        const shellCache = await caches.open(SHELL_CACHE);

        if (isCountdownPage) {
          try {
            const netRes = await fetch(req, { cache: 'no-cache' });
            if (netRes && netRes.ok) {
              shellCache.put('./countdown-2027.html', netRes.clone());
              return netRes;
            }
          } catch (_) {
            // offline fallback below
          }
          const cachedCountdown = await shellCache.match('./countdown-2027.html');
          if (cachedCountdown) return cachedCountdown;
          const offlinePage = await shellCache.match('./offline.html');
          return offlinePage || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain;charset=utf-8' } });
        }

        const cachedIndex = (await shellCache.match('./index.html')) || (await shellCache.match('./'));

        const networkFetch = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              shellCache.put('./index.html', res.clone());
            }
            return res;
          })
          .catch(() => null);

        if (cachedIndex) {
          event.waitUntil(networkFetch);
          return cachedIndex;
        }

        const netRes = await networkFetch;
        if (netRes) return netRes;

        const offlinePage = await shellCache.match('./offline.html');
        return offlinePage || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain;charset=utf-8' } });
      })()
    );
    return;
  }

  // 2. Same-Origin Static Assets: Stale-While-Revalidate
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const cached = await cache.match(req, { ignoreSearch: true });
        const fetchPromise = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              cache.put(req, res.clone());
            }
            return res;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(fetchPromise);
          return cached;
        }
        const net = await fetchPromise;
        return net || Response.error();
      })
    );
    return;
  }

  // 3. External UI CDN Libraries, Fonts & Logo: Cache-First + Background Refresh
  if (CDN_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith('.' + host))) {
    event.respondWith(
      caches.open(CDN_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const refreshPromise = fetch(req)
          .then((res) => {
            if (res && (res.status === 200 || res.type === 'opaque')) {
              cache.put(req, res.clone());
            }
            return res;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(refreshPromise);
          return cached;
        }
        const net = await refreshPromise;
        return net || Response.error();
      })
    );
  }
});
