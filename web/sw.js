/**
 * Service worker: deixa o app instalável e abre a casca do app sem internet.
 * Estratégia "rede primeiro": sempre busca a versão nova e só usa o cache se estiver offline.
 * A API nunca é guardada em cache.
 */
const CACHE = 'radar-v3';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icons/logo.svg', '/icons/app-icon.svg',
  '/css/tokens.css', '/css/base.css', '/css/app.css', '/css/screens.css', '/css/biz.css', '/css/polish.css', '/css/motion.css'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

/** Toque no aviso do sistema: abre (ou foca) o app na tela certa. */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const link = (event.notification.data && event.notification.data.link) || '#/';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => new URL(c.url).origin === location.origin);
    if (open) { open.postMessage({ link }); return open.focus(); }
    return self.clients.openWindow('/' + link);
  }));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('/index.html')))
  );
});
