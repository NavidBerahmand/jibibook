// A phone keeps the app in memory for days, and coming back to it does not load the page again, so a release would not
// be seen. So the app asks the site for its version each time it is shown, and loads itself again when there is a newer
// one: at once from a screen of the library, after the book is closed while one is being read.

import { $, fa, toast } from './util.js';

const EVERY = 30000, AGAIN = 120000;
let mine = '', next = '', asked = 0;

const newer = (a, b) => a.localeCompare(b, 'en', { numeric: true }) > 0;
const free = () => $('reader').hidden && $('loading').hidden && !document.hidden && document.activeElement?.tagName !== 'INPUT'
  && !document.querySelector('.busy, .sheet:not([hidden]), .panel:not([hidden]), .popmenu:not([hidden])');

export async function look() {
  if (!next && Date.now() - asked > EVERY) {
    asked = Date.now();
    try {
      // The number in the address passes every cache on the way; sw.js lets it through untouched.
      const r = await fetch(`/js/app.js?now=${asked}`, { cache: 'no-store' });
      const v = r.ok && (await r.text()).match(/VERSION = '([\d.]+)'/)?.[1];
      if (v && newer(v, mine)) next = v;
    } catch { asked = 0; }
  }
  if (!next || !free()) return;
  // The same release is not tried over and over, should the site still hand out its old files.
  const [v, at] = (sessionStorage.getItem('update') ?? '').split(' ');
  if (v === next && Date.now() - at < AGAIN) return;
  sessionStorage.setItem('update', `${next} ${Date.now()}`);
  location.reload();
}

export function update(version) {
  mine = version;
  if (sessionStorage.getItem('update')?.split(' ')[0] === mine) {
    sessionStorage.removeItem('update');
    toast(`به نسخهٔ ${fa(mine)} به‌روز شد`);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); });
  setInterval(() => { if (!document.hidden) look(); }, 60000);
  setTimeout(look, 1500);
}
