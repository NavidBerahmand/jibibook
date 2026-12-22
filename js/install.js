// Putting the app on the home screen, and the service worker (sw.js) that keeps it working offline. Chrome and Edge
// offer an install prompt of their own; on an iPhone or iPad there is none, so the card says where to tap.

import { get, set } from './store.js';
import { $ } from './util.js';

const isApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// Safari's own names and signs. Since iOS 27 its small bar has no Share button: Share is in the menu beside the address.
const sign = (icon, name) => `<span class="tap" dir="ltr"><svg aria-hidden="true"><use href="#${icon}"/></svg>${name}</span>`;
const STEPS = `دکمهٔ ${sign('i-share', 'Share')} را بزنید، بعد ${sign('i-addhome', 'Add to Home Screen')} را.
  <small>Share نیست؟ اول <span class="tap" role="img" aria-label="منوی سه‌خط"><svg><use href="#i-lines"/></svg></span> کنار نشانی را بزنید.</small>`;

export function install(version) {
  const card = $('install'), how = $('installHow');
  let ask = null;
  const offer = () => { card.hidden = isApp() || get('noInstall', false); };
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; offer(); });
  addEventListener('appinstalled', () => { card.hidden = true; });
  if (isApple) offer();
  $('installGo').addEventListener('click', async () => {
    if (ask) { const e = ask; ask = null; card.hidden = true; e.prompt(); await e.userChoice; return; }
    how.innerHTML = STEPS;
    $('installGo').hidden = true;
  });
  $('installNo').addEventListener('click', () => { set('noInstall', true); card.hidden = true; });

  // The version in the address makes every release a new worker, which fetches the whole shell afresh.
  navigator.serviceWorker?.register(`sw.js?v=${version}`).catch(() => {});
}
