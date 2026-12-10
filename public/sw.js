/**
 * 星芽探知馆最小 Service Worker（体验升级第三批第 19 项）。
 *
 * 策略（避免缓存住旧版）：
 * - 导航请求：网络优先，成功才更新缓存；离线时回退到已缓存的首页，
 *   所以断网也能进首页，而新部署的 index.html 永远优先从网络取。
 * - Vite 产物 /assets/*：文件名自带内容哈希，不可变，缓存优先最安全。
 * - 其余同源 GET（图片、内容清单等）：stale-while-revalidate，
 *   先给缓存、后台更新，下次访问即新版，不会长期钉住旧资源。
 * - 只处理同源 GET；跨域与非 GET 请求一律放行，不缓存。
 */

const CACHE_NAME = 'starsprout-shell-v1';

const CORE_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

function isCacheableResponse(response) {
  return response && response.ok && response.type === 'basic';
}

function networkFirstNavigation(event) {
  return fetch(event.request)
    .then((response) => {
      if (isCacheableResponse(response)) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy)));
      }
      return response;
    })
    .catch(() => caches.match('./index.html'));
}

function cacheFirstHashedAsset(event) {
  return caches.match(event.request).then(
    (cached) =>
      cached ??
      fetch(event.request).then((response) => {
        if (isCacheableResponse(response)) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)));
        }
        return response;
      }),
  );
}

function staleWhileRevalidate(event) {
  const networkUpdate = fetch(event.request)
    .then((response) => {
      if (isCacheableResponse(response)) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)));
      }
      return response;
    })
    .catch(() => undefined);
  return caches.match(event.request).then((cached) => cached ?? networkUpdate);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(event));
    return;
  }
  if (url.pathname.includes('/assets/')) {
    event.respondWith(cacheFirstHashedAsset(event));
    return;
  }
  event.respondWith(staleWhileRevalidate(event));
});
