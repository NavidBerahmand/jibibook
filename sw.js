// Offline reading. The shell (page, styles, scripts, lists) comes from the network whenever it answers, so a release
// shows at once, and from its last copy when it does not. Books, covers and fonts come from the copy on the device
// first and are refreshed behind it.

const SHELL = `shell-${new URL(location).searchParams.get('v')}`, BOOKS = 'books', WAIT = 4000;
const FILES = ['./', 'manifest.webmanifest', 'library/index.json', 'library/catalog.json',
  ...['app', 'themes', 'reader', 'sheets', 'covers', 'library'].map((f) => `css/${f}.css`),
  ...['app', 'theme', 'store', 'util', 'library', 'covers', 'detail', 'catalog', 'install', 'pager', 'panels', 'select', 'notes', 'sections', 'gestures'].map((f) => `js/${f}.js`)];
const MEDIA = ['fonts/kahroba-vf.woff2', 'icons/logo.svg', 'img/blot-0.webp', 'img/blot-1.webp', 'img/blot-2.webp'];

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
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  const media = /\/(img|fonts|icons)\/|\/text\.json$/.test(url.pathname);
  e.respondWith(media ? deviceFirst(e) : networkFirst(e, request.mode === 'navigate' ? './' : request));
});

async function deviceFirst(e) {
  const cache = await caches.open(BOOKS), kept = await cache.match(e.request);
  const fresh = fetch(e.request).then(async (r) => { if (r.status === 200) await cache.put(e.request, r.clone()); return r; });
  if (!kept) return fresh;
  e.waitUntil(fresh.catch(() => {}));
  return kept;
}

async function networkFirst(e, key) {
  const cache = await caches.open(SHELL);
  // no-cache asks the server whether the file changed, so scripts of two releases never mix.
  const fresh = fetch(e.request, { cache: 'no-cache' }).then(async (r) => { if (r.status === 200) await cache.put(key, r.clone()); return r; });
  const kept = await cache.match(key, { ignoreSearch: true });
  if (!kept) return fresh;
  e.waitUntil(fresh.catch(() => {}));
  return Promise.race([fresh.catch(() => kept), new Promise((r) => setTimeout(r, WAIT, kept))]);
}
