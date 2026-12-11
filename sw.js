/* 台股籌碼雷達 Service Worker：讓 App 秒開、離線時仍能打開畫面。
   行情與 AI 請求一律走網路、不快取，確保資料是最新的。 */
const CACHE = 'chip-radar-v12';
const SHELL = ['./index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
const LIB = 'https://unpkg.com/lightweight-charts@4.2.0/dist/lightweight-charts.standalone.production.js';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).then(() => c.add(LIB).catch(() => {}))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // 行情／AI／集保：不攔截
  if (/finmindtrade|anthropic|googleapis\.com\/v1|generativelanguage|openai|tdcc/.test(url.hostname + url.pathname)) return;
  // 主頁：網路優先（有新版就用新版），離線才用快取
  // 主頁（含根路徑 ./）：一律先向伺服器確認最新版（no-cache），離線才用快取
  if (e.request.mode === 'navigate' || url.origin === location.origin && (url.pathname.endsWith('/') || url.pathname.endsWith('/index.html'))) {
    e.respondWith(fetch(url.origin + url.pathname, { cache: 'no-cache' }).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put('./index.html', cp)); return r; }).catch(() => caches.match('./index.html')));
    return;
  }
  // 圖表函式庫、字型、圖示：快取優先
  if (url.origin === location.origin || /unpkg\.com|fonts\.(googleapis|gstatic)\.com/.test(url.hostname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); return r; })));
  }
});
