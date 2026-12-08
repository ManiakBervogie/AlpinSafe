const CACHE_NAME = 'alpinsafe-v1.1-offline';
const ASSETS = ['./', './index.html', './style.css', './alpinsafe_engine.js', './manifest.webmanifest', './icon.svg'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
    if (r && r.status === 200 && r.type === 'basic') { const cp = r.clone(); caches.open(CACHE_NAME).then((c) => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match('./index.html'))));
});
