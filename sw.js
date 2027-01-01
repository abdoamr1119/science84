/* service worker · علوم إسكندرية دفعة 84 */
const CACHE = 's84-v60';
const SHELL = ['/', '/index.html', '/style.css?v=50', '/app.js?v=51', '/snow.js?v=44', '/fireworks.js?v=4', '/logo.svg', '/manifest.webmanifest', '/icon-192.png'];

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
  if (u.pathname.indexOf('/api/') === 0 || u.pathname.indexOf('/f/') === 0 || u.pathname.indexOf('/m/') === 0) return;   /* الملفات والبيانات والمرفقات دايمًا من الشبكة */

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

/* ===== الإشعارات الخارجية: إعلان جديد أو ميعاد جديد بس ===== */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { try { d = { body: e.data.text() }; } catch (e2) {} }
  const title = d.title || 'علوم إسكندرية · دفعة 84';
  const body = d.body || 'فيه جديد على الموقع';
  e.waitUntil(self.registration.showNotification(title, {
    body: body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    dir: 'rtl',
    lang: 'ar',
    tag: d.tag || 's84',
    image: d.image || undefined,
    data: { url: d.url || '/' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil((async () => {
    const list = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) {
      if ('focus' in c) {
        try { await c.focus(); if ('navigate' in c && url) await c.navigate(url); return; } catch (err) {}
      }
    }
    if (clients.openWindow) await clients.openWindow(url);
  })());
});
