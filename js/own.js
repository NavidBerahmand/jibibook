// The books a reader brings, from EPUB files of their own. They stay on this device, in a database of the browser, and are
// sent nowhere. A book is known by its file's fingerprint, so the same file added again, here or on another device,
// finds the place and the highlights it had.

export const isOwn = (id) => id.startsWith('own-');

const changed = new Set(), fronts = new Map();
export const onOwn = (f) => changed.add(f);

let db = null;
const wait = (q) => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
function open() {
  return (db ??= new Promise((ok, no) => {
    const q = indexedDB.open('jibibook', 1);
    q.onupgradeneeded = () => { q.result.createObjectStore('about', { keyPath: 'id' }); q.result.createObjectStore('text', { keyPath: 'id' }); };
    q.onsuccess = () => { q.result.onclose = q.result.onversionchange = () => { q.result.close(); db = null; }; ok(q.result); };
    q.onerror = () => no(q.error);
  }).catch((e) => { db = null; throw e; }));
}
const get = async (store, id) => wait((await open()).transaction(store).objectStore(store).get(id));
// Both halves of a book are written, or taken away, together or not at all.
async function write(f) {
  const t = (await open()).transaction(['about', 'text'], 'readwrite');
  f(t.objectStore('about'), t.objectStore('text'));
  await new Promise((ok, no) => { t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error); });
  await Promise.all([...changed].map((g) => g()));
}

// The books as the catalogue would have them, the last added first.
export async function ownBooks() {
  let rows = [];
  try { rows = await wait((await open()).transaction('about').objectStore('about').getAll()); } catch { return []; }
  return rows.sort((a, b) => b.at - a.at).map(({ id, title, author, blurb, cover }) => {
    if (cover && !fronts.has(id)) fronts.set(id, URL.createObjectURL(cover));
    return { id, title, author, blurb, own: true, front: fronts.get(id) ?? '', at: `/my/${id}` };
  });
}

// A book's text, with an address for each of its pictures; those of the book before are given up.
export class Missing extends Error {}
let urls = [];
export async function ownText(id) {
  const row = await get('text', id);
  if (!row) throw new Missing(id);
  urls.forEach((u) => URL.revokeObjectURL(u));
  const pics = Object.fromEntries(Object.entries(row.pics).map(([k, blob]) => [k, URL.createObjectURL(blob)]));
  urls = Object.values(pics);
  return { ...row.book, pics };
}

// The number of words in a book, counted as the workshop's publish.py does for the site's own (`words` in index.json).
export async function ownWords(id) {
  const { book } = await get('text', id);
  return book.pages.reduce((n, p) => p.lines.reduce((m, l) => m + (Array.isArray(l) ? l[0] : l).split(' ').filter(Boolean).length, n), 0);
}

// Answers the book's id, and whether it was here already.
export async function add(file) {
  const { read, Unreadable } = await import('./epub.js');
  if (file.size > 200e6) throw new Unreadable('large');
  const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()));
  const id = `own-${[...sum.slice(0, 10)].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
  if (await get('about', id)) return { id, had: true };
  const { title, author, blurb, cover, book, pics } = await read(file);
  await write((about, text) => { about.put({ id, title, author, blurb, cover, at: Date.now() }); text.put({ id, book, pics }); });
  navigator.storage?.persist?.().catch(() => {});  // asks the browser not to clear it when the device runs low
  return { id, had: false };
}
export async function remove(id) {
  await write((about, text) => { about.delete(id); text.delete(id); });
  if (fronts.has(id)) { URL.revokeObjectURL(fronts.get(id)); fronts.delete(id); }
}
