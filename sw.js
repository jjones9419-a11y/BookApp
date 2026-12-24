
const CACHE_NAME = 'my-book-catalogue-shell-v5';
const COVER_CACHE = 'my-book-catalogue-covers-v1';

const APP_FILES = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.webmanifest',
  './icon.svg'
];

// Install – cache the app shell
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES))
  );
});

// Activate – clean up old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(
        names
          .filter(name =>
            (name.startsWith('my-book-catalogue-shell-') && name !== CACHE_NAME) ||
            (name.startsWith('my-book-catalogue-covers-') && name !== COVER_CACHE)
          )
          .map(name => caches.delete(name))
      ))
      .then(() => self.clients.claim())
  );
});

// Fetch strategy
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  // Only handle GET requests
  if (request.method !== 'GET') return;

  // App shell assets (same origin)
  const isAppAsset =
    url.origin === self.location.origin &&
    (request.mode === 'navigate' ||
      /\/(index\.html|style\.css|app\.js|manifest\.webmanifest|icon\.svg)$/.test(url.pathname) ||
      url.pathname === '/' || url.pathname.endsWith('/'));

  if (isAppAsset) {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then(cached =>
            cached || (request.mode === 'navigate'
              ? caches.match('./index.html')
              : Response.error())
          )
        )
    );
    return;
  }

  // Cover images from Open Library or Google Books – cache them
  const isCover =
    url.hostname.includes('openlibrary.org') ||
    url.hostname.includes('covers.openlibrary.org') ||
    url.hostname.includes('books.google.com') ||
    url.hostname.includes('googleusercontent.com');

  if (isCover) {
    event.respondWith(
      caches.open(COVER_CACHE).then(cache =>
        cache.match(request).then(cached => {
          if (cached) return cached;
          return fetch(request).then(response => {
            // Only cache successful image responses
            if (response.ok && response.headers.get('content-type')?.startsWith('image/')) {
              cache.put(request, response.clone());
            }
            return response;
          }).catch(() => cached || Response.error());
        })
      )
    );
    return;
  }

  // Everything else – network first, fall back to cache if available
  event.respondWith(
    fetch(request)
      .then(response => {
        if (response.ok && url.origin === self.location.origin) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});
