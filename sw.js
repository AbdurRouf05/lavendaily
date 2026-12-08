// Service worker: offline-first.
// Semua file aplikasi + kurikulum disimpan saat pemasangan, lalu disajikan dari cache.
// NAIKKAN VERSION setiap kali ada file yang berubah supaya HP mengunduh versi baru.
const VERSION = 'v8';
const CACHE = `sakuradaily-${VERSION}`;
const ASSETS = [
  './', './index.html', './manifest.webmanifest',
  './style.css', './learn.css', './gallery.css',
  './icons.js', './deco.js', './backup.js', './store.js', './gallery.js', './learn.js', './app.js',
  './content/level1.json', './content/level2.json', './content/level3.json', './content/level4.json', './content/level5.json',
  './content/grammar-a.json', './content/grammar-b.json', './content/grammar-c.json', './content/grammar-d.json', './content/grammar-e.json',
  './content/placement.json',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => (k.startsWith('sakuradaily-') || k.startsWith('lavendaily-')) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === location.origin;
  if (same && url.pathname.startsWith('/api/')) return; // data selalu lewat jaringan
  const font = url.hostname.endsWith('googleapis.com') || url.hostname.endsWith('gstatic.com');
  if (!same && !font) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Halaman: selalu index.html dari cache (link #gabung=... tetap jalan offline)
    if (req.mode === 'navigate') {
      const shell = await cache.match('./index.html') || await cache.match('./');
      if (shell) return shell;
    }
    const hit = await cache.match(req, { ignoreSearch: same });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === 'navigate') return (await cache.match('./index.html')) || Response.error();
      return Response.error();
    }
  })());
});
