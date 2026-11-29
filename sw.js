// 安裝到手機桌面用的 Service Worker。
// HTML／頁面本身不進快取，一律向網路要最新版，避免 LINE 內建瀏覽器卡在舊的接龍卡程式。
// 圖示才用快取。抓不到網路時，離線才退回上次存的靜態檔。
const CACHE = 'signup-v1.59.2';
const ASSETS = ['./manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
    const cs = await self.clients.matchAll({ type: 'window' });
    cs.forEach(c => { try { c.postMessage({ type: 'SW_UPDATED', ver: CACHE }); } catch (err) {} });
  })());
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // LINE 登入、後端等外部請求不經過這裡
  const path = url.pathname;
  // 頁面、sw.js 本身：不攔截快取，直接網路（並避開瀏覽器 HTTP 快取）
  if (e.request.mode === 'navigate' || path.endsWith('/sw.js') || /\/(index\.html)?$/.test(path)) {
    e.respondWith(fetch(e.request, { cache: 'no-store' }));
    return;
  }
  // 圖示與 logo 幾乎不會變：直接用存好的，省下網路往返
  if (/\/(icons|img)\//.test(path)) {
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res; })));
    return;
  }
  e.respondWith(
    fetch(e.request, { cache: 'no-store' })
      .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
