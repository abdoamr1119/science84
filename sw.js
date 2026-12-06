/* service worker · علوم إسكندرية دفعة 84 */
const CACHE = 's84-v10';
const SHELL = ['/', '/index.html', '/style.css?v=10', '/app.js?v=10', '/logo.svg', '/manifest.webmanifest', '/icon-192.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== location.origin) return;
  if (u.pathname.indexOf('/api/') === 0 || u.pathname.indexOf('/f/') === 0) return;   /* الملفات والبيانات دايمًا من الشبكة */

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(r => {
        if (r && r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put('/index.html', c)).catch(() => {}); }
        return r;
      }).catch(() => caches.match('/index.html'))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(r => {
        if (r && r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)).catch(() => {}); }
        return r;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
