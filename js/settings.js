// The app's settings: light or dark, the books kept offline, the backup file, and what the app is made of.

import { count, dropAll, isKept, keepAll, onKept } from './offline.js';
import { openEl } from './sheets.js';
import { backup, restore } from './store.js';
import { isDark, LOOKS, onApply, settings } from './theme.js';
import { $, fa, toast } from './util.js';

let ids = [], busy = false;
export const setIds = (list) => { ids = list; paintKept(); };

// ---- light and dark: the button at the top of every screen, and the choice in the settings
const looks = LOOKS.map(([id, name]) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: name });
  b.setAttribute('role', 'radio');
  b.addEventListener('click', () => settings.set({ appearance: id }));
  $('sLook').append(b);
  return [id, b];
});
function paintLook() {
  const dark = isDark();
  $('look').querySelector('use').setAttribute('href', dark ? '#i-sun' : '#i-moon');
  $('look').setAttribute('aria-label', dark ? 'حالت روشن' : 'حالت تیره');
  for (const [id, b] of looks) b.setAttribute('aria-checked', String(settings.get().appearance === id));
}
$('look').addEventListener('click', () => settings.set({ appearance: isDark() ? 'light' : 'dark' }));
onApply(paintLook);
paintLook();
export const openSettings = () => openEl($('settings'), $('gear'), '/settings');
export function openAbout() { openEl($('about'), $('gear'), '/about'); $('about').querySelector('.sh-scroll').scrollTop = 0; }
// The pages in two languages, each opened by the links to its address too, and with a button down to its English half.
function twoTongued(id, address) {
  const open = (from) => { openEl($(id), from, address); $(id).querySelector('.sh-scroll').scrollTop = 0; };
  for (const a of document.querySelectorAll(`a[href="${address}"]`)) a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    open(a);
  });
  $(`${id}ToEn`).addEventListener('click', () => $(`${id}En`).scrollIntoView());
  return open;
}
export const openCopyright = twoTongued('copy', '/copyright'), openOpenSource = twoTongued('open', '/open-source');
$('gear').addEventListener('click', openSettings);
$('sAbout').addEventListener('click', openAbout);

// ---- offline
function paintKept() {
  const n = ids.filter(isKept).length, all = ids.length > 0 && n >= ids.length;
  $('sKept').textContent = all ? 'همهٔ کتاب‌ها روی دستگاه است' : `${fa(n)} از ${fa(ids.length)} کتاب روی دستگاه است`;
  $('sKeepBar').style.setProperty('--f', ids.length ? n / ids.length : 0);
  $('sKeepAll').textContent = busy ? 'در حال دانلود…' : 'دانلود همهٔ کتاب‌ها';
  $('sKeepAll').hidden = all;
  $('sKeepAll').disabled = busy;
  $('sDropAll').hidden = !count() || busy;
}
onKept(paintKept);
$('sKeepAll').addEventListener('click', async () => {
  busy = true; paintKept();
  const ok = await keepAll(ids);
  busy = false; paintKept();
  toast(ok ? 'همهٔ کتاب‌ها بدون اینترنت هم باز می‌شوند' : 'دانلود کامل نشد. دوباره امتحان کنید');
});
$('sDropAll').addEventListener('click', async () => { await dropAll(); toast('دانلودها حذف شد'); });

// ---- backup: through the phone's own share sheet where there is one, else as a download
$('sOut').addEventListener('click', async () => {
  const name = `jibibook-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([JSON.stringify(backup())], name, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
});
$('sIn').addEventListener('click', () => $('sFile').click());
$('sFile').addEventListener('change', async () => {
  const f = $('sFile').files[0];
  $('sFile').value = '';
  if (!f) return;
  try { restore(JSON.parse(await f.text())); toast('پشتیبان بارگذاری شد'); } catch { toast('این فایل پشتیبان کتاب جیبی نیست'); }
});
