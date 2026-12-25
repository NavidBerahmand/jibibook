// Reading time, counted on this device and sent nowhere: from one page to the next, with a pause of more than five
// minutes left out. Kept as day -> book -> [seconds, words], under 'read'.

import { isDone } from './shelf.js';
import { closeAll, openEl } from './sheets.js';
import { get, onChange, set } from './store.js';
import { $, fa, minutes, toast } from './util.js';

const PAUSE = 300, FASTEST = 15;  // seconds; words a second, past which pages are being leafed through, not read
const DAYS = 30, WPM = 200;       // WPM: a guess at Persian prose, until the reader's own pace is known
const dayOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ---- counting. `then` is when the page in view was last looked at; what is counted waits in memory for a moment, so
// that a turn of the page does not write to the disk each time.
let id = null, then = 0, at = 0, size = 0, seconds = 0, words = 0;
export function begin(book) { end(); id = book; then = 0; }
export function end() { tick(null); flush(); id = null; }
function tick(page) {
  if (!id) return;
  const now = Date.now(), s = (now - then) / 1000;
  if (then && s <= PAUSE) {
    seconds += s;
    // Only a turn to the page that follows was read; a leap to a chapter or a page back was not.
    const step = page ? page.a - at : 0;
    if (step > 0 && step <= size * 2) words += Math.min(step, s * FASTEST);
  }
  then = now;
  if (page) { at = page.a; size = page.b - page.a + 1; }
  if (seconds >= 20) flush();
}
function flush() {
  if (!id || seconds < 1) return;
  const day = dayOf(new Date()), all = get('read', {}), [s, w] = all[day]?.[id] ?? [0, 0];
  set('read', { ...all, [day]: { ...all[day], [id]: [Math.round(s + seconds), Math.round(w + words)] } });
  seconds = words = 0;
}
document.addEventListener('reader:page', (e) => tick(e.detail));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { tick(null); flush(); then = 0; } else if (id) then = Date.now();
});
addEventListener('pagehide', () => { tick(null); flush(); then = 0; });

// ---- the reader's pace, in words a minute, once ten minutes have been read
const rows = () => Object.entries(get('read', {})).flatMap(([day, books]) => Object.entries(books).map(([book, [s, w]]) => ({ day, book, s, w })));
const sum = (list, k) => list.reduce((n, r) => n + r[k], 0);
function pace() {
  const all = rows(), s = sum(all, 's'), w = sum(all, 'w');
  return s >= 600 && w >= 600 ? Math.max(80, Math.min(450, Math.round((w / s) * 60))) : null;
}
export const toRead = (count) => minutes(count / (pace() ?? WPM));
export const any = () => rows().length > 0;

// ---- the sheet
let books = [], changed = () => {};
export const setBooks = (list) => { books = list; };
export const onStats = (f) => { changed = f; };
const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
function time(s) {
  const m = Math.round(s / 60), h = Math.floor(m / 60);
  if (m < 1) return s ? 'کمتر از یک دقیقه' : 'صفر';
  return [h && `${fa(h)} ساعت`, m % 60 && `${fa(m % 60)} دقیقه`].filter(Boolean).join(' و ');
}
const dateOf = new Intl.DateTimeFormat('fa-IR', { weekday: 'long', day: 'numeric', month: 'long' });
const short = new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'long' });

function paint() {
  const all = rows(), now = new Date();
  const days = Array.from({ length: DAYS }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (DAYS - 1 - i), 12);
    return { date, s: sum(all.filter((r) => r.day === dayOf(date)), 's') };
  });
  const figure = (name, value) => { const d = el('div', ''); d.append(el('span', '', name), el('b', '', value)); return d; };
  const speed = pace(), done = books.filter((b) => isDone(b.id)).length;
  $('stNums').replaceChildren(figure('امروز', time(days.at(-1).s)), figure('هفت روز اخیر', time(sum(days.slice(-7), 's'))), figure('در مجموع', time(sum(all, 's'))),
    figure('کتاب تمام‌شده', fa(done)), ...(speed ? [figure('سرعت خواندن شما', `${fa(speed)} کلمه در دقیقه`)] : []));

  // One bar a day, the days running from right to left as the text does; pointing at one, or a finger on it, reads it out.
  const top = Math.max(...days.map((d) => d.s)), total = `${time(sum(days, 's'))} در ${fa(DAYS)} روز اخیر`, say = $('stSay');
  say.textContent = total;
  $('stBars').setAttribute('aria-label', `زمان خواندن در هر روز: ${total}`);
  $('stBars').replaceChildren(...days.map((d) => {
    const c = el('i', d.s ? '' : 'none');
    c.style.setProperty('--h', top ? d.s / top : 0);
    const read = () => { for (const x of $('stBars').children) x.classList.toggle('on', x === c); say.textContent = `${dateOf.format(d.date)}: ${d.s ? time(d.s) : 'نخوانده‌اید'}`; };
    c.addEventListener('pointerenter', read);
    c.addEventListener('pointerdown', read);
    return c;
  }));
  $('stBars').onpointerleave = (e) => { if (e.pointerType !== 'mouse') return; say.textContent = total; for (const x of $('stBars').children) x.classList.remove('on'); };
  $('stFrom').textContent = short.format(days[0].date);

  const per = books.map((b) => { const own = all.filter((r) => r.book === b.id); return { b, s: sum(own, 's'), n: own.length }; }).filter((x) => x.s).sort((x, y) => y.s - x.s);
  $('stBooks').replaceChildren(...per.map(({ b, s, n }) => {
    const li = el('li', ''), go = el('div', 'go'), t = el('span', '');
    t.append(el('span', 't', b.title), el('span', 's', `در ${fa(n)} روز`));
    go.append(t, el('span', 'n', time(s)));
    li.append(go);
    return li;
  }));
}
export function openStats(from) { paint(); openEl($('stats'), from); $('stats').querySelector('.sh-scroll').scrollTop = 0; }
onChange(() => { if (!$('stats').hidden) paint(); });

// Asks once more on the button itself before the counts are gone.
const clear = $('stClear'), label = clear.textContent;
let sure = null;
const calm = () => { clearTimeout(sure); sure = null; clear.textContent = label; };
clear.addEventListener('click', () => {
  if (!sure) { clear.textContent = 'برای پاک شدن دوباره بزنید'; sure = setTimeout(calm, 4000); return; }
  calm();
  set('read', {});
  closeAll();
  changed();
  toast('آمار خواندن پاک شد');
});
