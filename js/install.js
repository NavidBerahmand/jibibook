// The site as an app: the service worker (sw.js) that keeps it working offline, and the button that puts it on the
// home screen. Chrome and Edge offer an install prompt of their own; on an iPhone or iPad there is none, so the
// button says where to tap. Opened as an app, the whole library is fetched once for reading offline.

import { $ } from './util.js';

const isApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function install(version, books) {
  const btn = $('install'), how = $('installHow');
  let ask = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; btn.hidden = isApp(); });
  addEventListener('appinstalled', () => { btn.hidden = how.hidden = true; });
  if (isApple && !isApp()) btn.hidden = false;
  btn.addEventListener('click', async () => {
    if (ask) { const e = ask; ask = null; btn.hidden = true; e.prompt(); await e.userChoice; return; }
    how.textContent = 'دکمهٔ «اشتراک» مرورگر را بزنید و Add to Home Screen را انتخاب کنید. اگر دکمهٔ اشتراک را نمی‌بینید، زیر دکمهٔ سه‌نقطه است.';
    how.hidden = !how.hidden;
  });

  if (!('serviceWorker' in navigator)) return;
  // The version in the address makes every release a new worker, which fetches the whole shell afresh.
  navigator.serviceWorker.register(`sw.js?v=${version}`).catch(() => {});
  if (isApp()) navigator.serviceWorker.ready.then(() => setTimeout(() => keepAll(books), 4000));
}

async function keepAll(books) {
  try {
    const kept = await caches.open('books');
    for (const { id } of await books()) {
      for (const url of [`library/${id}/text.json`, `img/covers/${id}.webp`]) {
        if (await kept.match(url)) continue;
        const r = await fetch(url);
        if (r.ok) await kept.put(url, r);
      }
    }
  } catch {}  // offline or out of room: the next start goes on from here
}
