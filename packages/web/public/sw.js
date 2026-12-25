/**
 * 星芽探知馆 Service Worker（离线可用三批）。
 *
 * 策略：
 * - 导航：缓存优先 + 后台更新（SWR）。有缓存先秒开骨架/首页，弱网刷新不再
 *   白屏干等网络；后台拉到新版 index 后更新缓存，页面走轻提示刷新不强制。
 * - 构建生成 precache-manifest.json 分级清单：T0 外壳安装即预缓存，
 *   T1 核心玩法 / T2 大资源由页面空闲时 postMessage 指挥串行下载。
 * - 缓存匹配统一 ignoreVary：自部署/CDN 返回 Vary 头时离线也不误判未命中。
 * - activate 按清单清理旧版本缓存与不在新清单内的旧哈希文件，防累积。
 * - 只处理同源 GET；跨域与非 GET 一律放行。Pages mock 模式不变。
 */

const CACHE_NAME = 'starsprout-shell-v3';
const MANIFEST_URL = './precache-manifest.json';

async function fetchManifest() {
  const res = await fetch(MANIFEST_URL, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`manifest ${res.status}`);
  return res.json();
}

async function cacheUrls(cache, urls, onProgress) {
  let done = 0;
  for (const url of urls) {
    try {
      const hit = await cache.match(url, { ignoreVary: true });
      if (!hit) await cache.add(url);
      done += 1;
    } catch {
      /* 单个失败跳过，可重试，不阻塞整包 */
    }
    if (onProgress) onProgress(done, urls.length);
  }
  return done;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const manifest = await fetchManifest();
        await cacheUrls(cache, manifest.tiers.t0);
      } catch {
        await cacheUrls(cache, ['./', './index.html', './manifest.webmanifest', './favicon.svg']);
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)));
      try {
        const manifest = await fetchManifest();
        const keep = new Set(
          [...manifest.tiers.t0, ...manifest.tiers.t1, ...manifest.tiers.t2].map((u) =>
            new URL(u, self.registration.scope).pathname,
          ),
        );
        keep.add(new URL(MANIFEST_URL, self.registration.scope).pathname);
        const cache = await caches.open(CACHE_NAME);
        const requests = await cache.keys();
        await Promise.all(
          requests
            .filter((req) => !keep.has(new URL(req.url).pathname))
            .map((req) => cache.delete(req, { ignoreVary: true })),
        );
      } catch {
        /* 清单拉不到时不清理，旧版继续可用 */
      }
      await self.clients.claim();
    })(),
  );
});

function isCacheableResponse(response) {
  return response && response.ok && response.type === 'basic';
}

async function putInCache(request, response) {
  const cache = await caches.open(CACHE_NAME);
  await cache.put(request, response);
}

function navigationSWR(event) {
  const network = fetch(event.request)
    .then((response) => {
      if (isCacheableResponse(response)) {
        event.waitUntil(putInCache('./index.html', response.clone()));
      }
      return response;
    })
    .catch(() => undefined);
  return caches
    .match('./index.html', { ignoreVary: true })
    .then((cached) => cached ?? network.then((res) => res ?? caches.match('./', { ignoreVary: true })));
}

function cacheFirst(event) {
  return caches.match(event.request, { ignoreVary: true }).then(
    (cached) =>
      cached ??
      fetch(event.request).then((response) => {
        if (isCacheableResponse(response)) {
          event.waitUntil(putInCache(event.request, response.clone()));
        }
        return response;
      }),
  );
}

function staleWhileRevalidate(event) {
  const networkUpdate = fetch(event.request)
    .then((response) => {
      if (isCacheableResponse(response)) {
        event.waitUntil(putInCache(event.request, response.clone()));
      }
      return response;
    })
    .catch(() => undefined);
  return caches.match(event.request, { ignoreVary: true }).then((cached) => cached ?? networkUpdate);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/precache-manifest.json')) return;

  // 只接管 HTML 导航：favicon 等静态文件导航不能误返回首页缓存。
  if (request.mode === 'navigate' && !/\.[a-z0-9]+$/i.test(url.pathname.replace(/\.html$/, ''))) {
    event.respondWith(navigationSWR(event));
    return;
  }
  if (url.pathname.includes('/assets/')) {
    event.respondWith(cacheFirst(event));
    return;
  }
  event.respondWith(staleWhileRevalidate(event));
});

/** 页面指挥分级下载：串行 cache.add，失败单个跳过，进度回报设置页。 */
self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type !== 'download-tiers') return;
  const port = event.ports && event.ports[0];
  const tiers = Array.isArray(data.tiers) ? data.tiers : ['t1', 't2'];
  event.waitUntil(
    (async () => {
      try {
        const manifest = await fetchManifest();
        const all = [...manifest.tiers.t0, ...manifest.tiers.t1, ...manifest.tiers.t2];
        const tierUrls = tiers.flatMap((tier) => manifest.tiers[tier] || []);
        // 页面按入口同域排好序的显式清单优先（只认清单内 URL，防任意下载）。
        const allowed = new Set(tierUrls);
        const wanted =
          Array.isArray(data.urls) && data.urls.length > 0
            ? data.urls.filter((url) => allowed.has(url))
            : tierUrls;
        const cache = await caches.open(CACHE_NAME);
        let done = 0;
        for (const url of all) {
          if (await cache.match(url, { ignoreVary: true })) done += 1;
        }
        for (const url of wanted) {
          try {
            if (!(await cache.match(url, { ignoreVary: true }))) {
              await cache.add(url);
              done += 1;
            }
          } catch {
            /* 单个失败跳过，下次空闲/手动重试 */
          }
          if (port) port.postMessage({ type: 'offline-progress', done, total: all.length });
        }
      } catch {
        /* 清单不可用：静默结束，页面按现状刷新状态 */
      }
      if (port) port.postMessage({ type: 'offline-done' });
    })(),
  );
});
