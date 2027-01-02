// 인터넷이 없을 때도 일정이 열리도록 화면 파일을 보관한다. 지도 그림은 보관하지 않는다.
const CACHE = 'travel-plan-38';
const FILES = ['./', 'app.js', 'cities.js', 'example.js', 'config.js', 'gmap.js', 'sync.js', 'link.js', 'account.js', 'move.js', 'extras.js', 'flight.js', 'airports.js', 'book.js', 'weather.js', 'copy.js', 'near.js', 'files.js', 'budget.js', 'been.js', 'paper.js', 'wish.js', 'lock.js', 'backup.js', 'now.js', 'home.js', 'pc.js', 'edit.js', 'style.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('travel-plan-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = e.request.url;
  if (e.request.method !== 'GET' || !u.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(async () => await caches.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
