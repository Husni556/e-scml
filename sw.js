/* Service Worker E_SCML. Aturan: permintaan ke Apps Script TIDAK PERNAH di-cache. */
importScripts('./js/version.js'); // APP_VERSION satu sumber dengan label di aplikasi
const VER = 'escml-v' + APP_VERSION;
const SHELL = ['./', './index.html', './css/style.css', './js/version.js', './js/config.js', './js/app.js', './js/offline.js', './js/catatan.js', './js/lampiran.js', './js/laporan.js', './js/opsi.js', './js/ekspor.js',
  './data/panduan.json', './manifest.json', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VER).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VER && k !== 'escml-font').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;                                          // POST (API) langsung ke jaringan
  if (/(^|\.)script\.google(usercontent)?\.com$/.test(url.hostname)) return; // Apps Script: jangan disentuh
  if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {               // font: stale-while-revalidate
    e.respondWith(caches.open('escml-font').then(c => c.match(req).then(hit => {
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    })));
    return;
  }
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') {                                             // halaman: jaringan dulu, cadangan cache saat offline
    e.respondWith(fetch(req).then(r => { const cp = r.clone(); caches.open(VER).then(c => c.put('./index.html', cp)); return r; }).catch(() => caches.match('./index.html')));
    return;
  }
  if (/\/js\/config\.js$/.test(url.pathname)) {                               // config (alamat server): jaringan dulu, cache hanya saat offline
    e.respondWith(fetch(req, { cache: 'no-store' }).then(r => { if (r.ok) { const cp = r.clone(); caches.open(VER).then(c => c.put(req, cp)); } return r; }).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  e.respondWith(caches.match(req).then(hit => {                              // aset statis: cache dulu, segarkan di belakang
    const net = fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(VER).then(c => c.put(req, cp)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});
