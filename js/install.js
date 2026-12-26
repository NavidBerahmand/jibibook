// Putting the app on the home screen, and the service worker (sw.js) that keeps it working offline. Chrome and Edge
// offer an install prompt of their own; on an iPhone or iPad, and in Android's other browsers, there is none, so the
// card says where to tap.

import { get, set } from './store.js';
import { $, isApple } from './util.js';

const isApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// Safari's own names and signs. Since iOS 27 its small bar has no Share button: Share is in the menu beside the address.
const sign = (icon, name) => `<span class="tap" dir="ltr"><svg aria-hidden="true"><use href="#${icon}"/></svg>${name}</span>`;
const APPLE = `دکمهٔ ${sign('i-share', 'Share')} را بزنید، بعد ${sign('i-addhome', 'Add to Home Screen')} را.
  <small>Share نیست؟ اول <span class="tap" role="img" aria-label="منوی سه‌خط"><svg><use href="#i-lines"/></svg></span> کنار نشانی را بزنید.</small>`;

// Android: each browser's own names, in Persian where the phone is and the browser has them in Persian.
const ua = navigator.userAgent, isAndroid = /Android/.test(ua) && !/; wv\)/.test(ua);  // an app's inner browser cannot install
const fa = /^fa/i.test(navigator.language);
const name = (en, per) => (fa && per ? `<span class="tap">«${per}»</span>` : `<span class="tap" dir="ltr">${en}</span>`);
const menu = (icon, label) => `<span class="tap" role="img" aria-label="${label}"><svg><use href="#${icon}"/></svg></span>`;
const dots = menu('i-dots', 'منوی سه‌نقطه'), lines = menu('i-lines', 'منوی سه‌خط');
function android() {
  if (/Firefox\//.test(ua)) {
    return `${dots} کنار نشانی را بزنید، بعد ${name('Add app to Home screen', 'افزودن برنامه به صفحهٔ اصلی')} را.
      <small>این گزینه نیست؟ اول ${name('More', 'بیشتر')} را در همان منو بزنید.</small>`;
  }
  if (/SamsungBrowser\//.test(ua)) return `${lines} پایین صفحه را بزنید، بعد ${name('Add page to')} و بعد ${name('Home screen')} را.`;
  const pick = `${name('Install', 'نصب')} یا ${name('Add to Home screen', 'افزودن به صفحهٔ اصلی')}`;
  if (/EdgA\/|OPR\//.test(ua)) return `منوی مرورگر را باز کنید، بعد ${pick} را بزنید.`;
  return `${dots} کنار نشانی را بزنید، بعد ${pick} را.`;
}
// Whether it is on this phone already; Chrome can say (it reads related_applications in the manifest).
const installed = async () => { try { return (await navigator.getInstalledRelatedApps?.())?.length > 0; } catch { return false; } };

export function install(version) {
  const card = $('install'), how = $('installHow');
  let ask = null;
  const offer = () => { card.hidden = isApp() || get('noInstall', false); };
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; $('installGo').hidden = false; offer(); });
  addEventListener('appinstalled', () => { card.hidden = true; });
  if (isApple) offer();
  // Time for a browser with a prompt of its own to make it, so that its button comes first where there is one.
  if (isAndroid) setTimeout(async () => { if (!ask && !(await installed())) offer(); }, 3000);
  $('installGo').addEventListener('click', async () => {
    if (ask) { const e = ask; ask = null; card.hidden = true; e.prompt(); await e.userChoice; return; }
    how.innerHTML = isApple ? APPLE : android();
    $('installGo').hidden = true;
  });
  $('installNo').addEventListener('click', () => { set('noInstall', true); card.hidden = true; });

  // The version in the address makes every release a new worker, which fetches the whole shell afresh.
  navigator.serviceWorker?.register(`sw.js?v=${version}`).catch(() => {});
}
