// Revision 4.4: versioned shell + hint-photo cache. No API responses or player photos are cached here.
const CACHE = 'goessel-bingo-local-first-v4-4-20261211-' + self.registration.scope;
// Rev 4.4: hint photos use their own cache so app updates don't throw them away.
const HINT_CACHE = 'goessel-bingo-hints-v1-' + self.registration.scope;
const SHELL = ['index.html', 'app.js'].map(p => new URL(p, self.registration.scope).href);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil(Promise.all([
    caches.keys().then(keys => Promise.all(keys
      .filter(k => k.startsWith('goessel-bingo-local-first-') && k.endsWith(self.registration.scope) && k !== CACHE)
      .map(k => caches.delete(k)))),
    self.clients.claim()
  ]));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url), scope = new URL(self.registration.scope);
  if (u.origin !== scope.origin) return;
  // Rev 4.4: hint photos - show the saved copy right away, refresh it in the background.
  if (u.pathname.startsWith(new URL('hints/', scope).pathname)) {
    const net = caches.open(HINT_CACHE).then(c => fetch(u.href, { cache: 'no-cache' })
      .then(r => (r.ok ? c.put(u.href, r.clone()) : Promise.resolve()).then(() => r)));
    e.waitUntil(net.catch(() => {}));
    e.respondWith(caches.open(HINT_CACHE).then(c => c.match(u.href))
      .then(hit => hit || net.catch(() => Response.error())));
    return;
  }
  const nav = e.request.mode === 'navigate' && (u.pathname === scope.pathname || u.pathname === new URL('index.html', scope).pathname),
    asset = SHELL.includes(u.href);
  if (!nav && !asset) return;
  const key = nav ? SHELL[0] : u.href;
  e.respondWith(
    fetch(new Request(e.request, { cache: 'no-cache' }))
      .then(r => {
        if (r.ok) {
          const copy = r.clone();
          e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy)));
        }
        return r;
      })
      .catch(() => caches.open(CACHE).then(c => c.match(key)).then(r => r || Response.error()))
  );
});
// END OF sw.js
