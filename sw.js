/*
 * Service worker Kas Event TK
 * PENTING: setiap kali index.html / app.js / style.css / mock.js / gambar diubah,
 * naikkan VERSI di bawah ini supaya HP mengunduh versi baru.
 */
const VERSI = 'kas-v6';
const FONT = 'kas-font';
const SHELL = [
  './', 'index.html', 'style.css', 'app.js', 'mock.js', 'config.js', 'manifest.webmanifest',
  'img/hero.jpg', 'img/jerapah.png', 'img/jerapah-pdf.jpg', 'img/banner.jpg',
  'img/icon-v2-192.png', 'img/icon-v2-512.png', 'img/maskable-v2-512.png', 'img/apple-touch-icon-v2.png', 'img/favicon-v2-32.png',
  'pdf.js', 'intro.js', 'lib/jspdf.umd.min.js', 'lib/jspdf.plugin.autotable.min.js'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSI).then(function (c) {
    return c.addAll(SHELL.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSI && k !== FONT; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('message', function (e) { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;            // API (POST ke Apps Script) tidak disentuh
  const url = new URL(req.url);

  // Font Google: pakai cache, perbarui di latar belakang
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONT).then(function (c) {
      return c.match(req).then(function (hit) {
        const net = fetch(req).then(function (r) { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(function () { return hit; });
        return hit || net;
      });
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;

  // config.js: utamakan jaringan (supaya ganti API_URL langsung terpakai), cadangan dari cache
  if (url.pathname.endsWith('/config.js')) {
    e.respondWith(fetch(req).then(function (r) {
      if (r.ok) { const cp = r.clone(); caches.open(VERSI).then(function (c) { c.put('config.js', cp); }); }
      return r;
    }).catch(function () { return caches.match('config.js'); }));
    return;
  }

  // Halaman: selalu index.html dari cache (bisa dibuka tanpa sinyal)
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('index.html').then(function (hit) { return hit || fetch(req); }));
    return;
  }

  // File aplikasi lain: cache dulu, baru jaringan
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) { return hit || fetch(req); }));
});
