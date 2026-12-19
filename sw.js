const CACHE = 'tripdog-v5';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest'
];
const IMAGE_ASSETS = [
  './assets/market-osaka-allinone.jpg?v=5',
  './assets/market-ryokan.jpg?v=5',
  './assets/market-charter.jpg?v=5',
  './assets/market-pickup.jpg?v=5',
  './assets/market-jeju.jpg?v=5',
  './assets/market-carrier.jpg?v=5'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(c =>
      Promise.all(
        [...CORE_ASSETS, ...IMAGE_ASSETS].map(url =>
          c.add(new Request(url, { cache: 'reload' })).catch(() => {})
        )
      )
    )
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  e.respondWith(
    fetch(e.request).then(res => {
      // Only cache successful responses so a transient error never sticks in the cache.
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
      }
      return res;
    }).catch(() =>
      caches.match(e.request)
        .then(r => r || caches.match(e.request, { ignoreSearch: true }))
        .then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : null))
        .then(r => r || Response.error())
    )
  );
});
