// Books kept on the device for reading offline. What is kept is read from the cache itself, which the service worker
// answers from (sw.js), so a book is never promised that the browser has cleared away. A book that has been opened
// is kept too.

import { isOwn } from './own.js';

const CACHE = 'books', has = 'caches' in self;
const text = (id) => `/library/${id}/text.json`, cover = (id) => `/img/covers/${id}.webp`;
const kept = new Set(), busy = new Set(), listeners = new Set();
export const onKept = (f) => listeners.add(f);
const tell = () => listeners.forEach((f) => f());

export const isKept = (id) => kept.has(id) || isOwn(id);  // the reader's own are nowhere else
export const isBusy = (id) => busy.has(id);
export const count = () => kept.size;

export async function scan() {
  if (!has) return;
  const now = (await (await caches.open(CACHE)).keys()).map((r) => r.url.match(/library\/([\w-]+)\/text\.json/)?.[1]).filter(Boolean);
  if (now.length === kept.size && now.every((id) => kept.has(id))) return;
  kept.clear();
  now.forEach((id) => kept.add(id));
  tell();
}

export async function keep(id) {
  if (isOwn(id)) return true;
  if (!has || busy.has(id)) return kept.has(id);
  const quiet = kept.has(id);
  if (!quiet) { busy.add(id); tell(); }
  try {
    const c = await caches.open(CACHE);
    for (const url of [text(id), cover(id)]) {
      if (await c.match(url)) continue;
      const r = await fetch(url);
      if (!r.ok) throw new Error(url);
      await c.put(url, r);
    }
    kept.add(id);
    navigator.storage?.persist?.().catch(() => {});  // asks the browser not to clear it when the device runs low
    return true;
  } catch { return false; } finally { if (!quiet) { busy.delete(id); tell(); } }
}
// Its cover stays: the library shows it offline all the same.
export async function drop(id) {
  if (has) { const c = await caches.open(CACHE); await c.delete(text(id)); await c.delete(`/library/${id}/fixes.json`); }
  kept.delete(id);
  tell();
}
export async function keepAll(ids) {
  const todo = ids.filter((id) => !kept.has(id));
  let ok = true;
  const one = async () => { while (todo.length) ok = await keep(todo.shift()) && ok; };
  await Promise.all([one(), one(), one(), one()]);
  return ok;
}
// Every cover, fetched quietly, so the library looks whole offline too.
export async function keepCovers(ids) {
  if (!has) return;
  const c = await caches.open(CACHE);
  for (const id of ids) if (!await c.match(cover(id))) await c.add(cover(id)).catch(() => {});
}
export async function dropAll() { for (const id of [...kept]) await drop(id); }
