// BUZZ CLASH Service Worker: アプリ本体をキャッシュして、オフラインでも起動できるようにする。
// ファイルを更新したら VERSION を上げると、利用者の端末のキャッシュが入れ替わる。
const VERSION = 'buzzclash-v1.3.1';
const RUNTIME = 'buzzclash-runtime-v1';

const SHELL = [
  './', './index.html', './style.css', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png',
  './js/main.js', './js/config.js', './js/brand.js',
  './js/data/cards.js', './js/data/effects.js', './js/data/elements.js', './js/data/origins.js', './js/data/starter.js', './js/data/shop.js',
  './js/engine/rng.js', './js/engine/status.js', './js/engine/combat.js', './js/engine/rules.js', './js/engine/view.js', './js/engine/deck.js',
  './js/players/cpu.js',
  './js/session/base.js', './js/session/localSession.js', './js/session/onlineSession.js',
  './js/net/transport.js', './js/store/storage.js', './js/store/economy.js',
  './js/ui/dom.js', './js/ui/overlay.js', './js/ui/format.js',
  './js/ui/components/card.js', './js/ui/components/picker.js', './js/ui/components/elementInfo.js', './js/ui/components/cardDetail.js', './js/ui/components/help.js', './js/ui/components/gold.js',
  './js/ui/screens/home.js', './js/ui/screens/deck.js', './js/ui/screens/cpu.js', './js/ui/screens/lobby.js', './js/ui/screens/battle.js', './js/ui/screens/rules.js', './js/ui/screens/origins.js', './js/ui/screens/shop.js',
];

// 外部から読むもの(通信ライブラリとフォント)だけ、取得できたらキャッシュしておく
const RUNTIME_HOSTS = ['unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== RUNTIME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    // アプリ本体: キャッシュ優先。なければネットワーク。ページ移動はオフラインでも index.html を返す
    e.respondWith(
      caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))),
    );
    return;
  }

  if (RUNTIME_HOSTS.includes(url.hostname)) {
    // 外部ファイル: キャッシュがあればすぐ返し、裏で最新を取り直す
    e.respondWith(
      caches.open(RUNTIME).then((cache) => cache.match(req).then((hit) => {
        const net = fetch(req).then((res) => { if (res.ok || res.type === 'opaque') cache.put(req, res.clone()); return res; }).catch(() => hit);
        return hit || net;
      })),
    );
  }
});
