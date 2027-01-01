// Offline reading, after سُرایش. The shell (page, styles, scripts, lists) comes from the network whenever it answers in
// time, so a release shows at once, and from its last copy when it does not. Books, covers and fonts live in a cache
// of their own that a release leaves alone; the app decides which books are kept there (js/offline.js).

const SHELL = `shell-${new URL(location).searchParams.get('v')}`, BOOKS = 'books', WAIT = 3000, SLOW = 15000;
const FILES = ['./', 'manifest.webmanifest', 'library/index.json', 'library/catalog.json', 'library/authors.json', 'library/bios.json',
  ...['app', 'themes', 'reader', 'sheets', 'covers', 'library'].map((f) => `css/${f}.css`),
  ...['app', 'awake', 'book', 'catalog', 'covers', 'edges', 'epub', 'fixes', 'gestures', 'goal', 'install', 'jump', 'library', 'marked', 'notes', 'offline', 'own', 'pager', 'panels', 'paper', 'paths',
    'report', 'sections', 'select', 'settings', 'sheets', 'shelf', 'shot', 'sound', 'stats', 'store', 'sync', 'theme', 'update', 'util', 'visits'].map((f) => `js/${f}.js`)];
const MEDIA = ['fonts/kahroba-vf.woff2', 'icons/logo.svg', 'sounds/leaf.mp3'];

self.addEventListener('install', (e) => e.waitUntil((async () => {
  await (await caches.open(SHELL)).addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
  await (await caches.open(BOOKS)).addAll(MEDIA);
  await self.skipWaiting();
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== SHELL && k !== BOOKS) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.searchParams.has('now')) return;  // now: js/update.js asking for the newest version
  if (url.pathname.includes('/epub/') || url.pathname.endsWith('/privacy.html')) return;  // not part of the app
  // Every address of the app (js/paths.js) is the one page.
  const media = /\/(img|fonts|icons|sounds)\/|\/text\.json$/.test(url.pathname);
  e.respondWith(media ? deviceFirst(e) : networkFirst(e, request.mode === 'navigate' ? new Request('./') : request));
});

async function deviceFirst(e) {
  const cache = await caches.open(BOOKS), kept = await cache.match(e.request);
  // A refresh never brings back a book that was removed from the device in the meantime.
  const fresh = fetch(e.request).then(async (r) => { if (r.status === 200 && (!kept || await cache.match(e.request))) await cache.put(e.request, r.clone()); return r; });
  if (!kept) return fresh;
  e.waitUntil(fresh.catch(() => {}));
  return kept;
}

// After one slow or failed answer the rest of the page comes from the saved copy for a while, so its files stay of
// one release and a weak connection is waited for once, not once a file.
let slowUntil = 0;
async function networkFirst(e, request) {
  const cache = await caches.open(SHELL);
  // no-cache asks the server whether the file changed, so scripts of two releases never mix.
  const fresh = fetch(request, { cache: 'no-cache' }).then(async (r) => { if (r.status === 200) await cache.put(request, r.clone()); return r; });
  const kept = await cache.match(request, { ignoreSearch: true });
  if (!kept) return fresh;
  e.waitUntil(fresh.catch(() => {}));
  if (Date.now() < slowUntil) return kept;
  let timer;
  const saved = () => { slowUntil = Date.now() + SLOW; return kept; };
  const late = new Promise((r) => { timer = setTimeout(() => r(saved()), WAIT); });
  return Promise.race([fresh.then((r) => (r.ok ? r : saved()), saved).finally(() => clearTimeout(timer)), late]);
}
