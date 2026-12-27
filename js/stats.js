// Reading time, counted on this device and sent nowhere: from one page to the next, with a pause of more than five
// minutes left out. Kept as day -> book -> [seconds, words], under 'read'.

import { isDone } from './shelf.js';
import { closeAll, openEl } from './sheets.js';
import { get, onChange, set } from './store.js';
import { $, fa, minutes, toast } from './util.js';

const PAUSE = 300, FASTEST = 15;  // seconds; words a second, past which pages are being leafed through, not read
const WPM = 200;  // a guess at Persian prose, until the reader's own pace is known
export const dayOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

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
const counted = () => Object.entries(get('read', {})).flatMap(([day, books]) => Object.entries(books).map(([book, [s, w]]) => ({ day, book, s, w })));
// With what the reader put down by hand for printed books (paper.js), which says nothing of the pace.
const PAPER = 'paper';
const rows = () => [...counted(), ...Object.entries(get('paper', {})).map(([day, list]) => ({ day, book: PAPER, s: sum(list, 'min') * 60, w: 0 }))];
const sum = (list, k) => list.reduce((n, r) => n + r[k], 0);
function pace() {
  const all = counted(), s = sum(all, 's'), w = sum(all, 'w');
  return s >= 600 && w >= 600 ? Math.max(80, Math.min(450, Math.round((w / s) * 60))) : null;
}
export const toRead = (count) => minutes(count / (pace() ?? WPM));
// The daily goal in minutes; goal.js sets it.
export const goal = () => get('goal', {}).min ?? 10;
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
export const dateOf = new Intl.DateTimeFormat('fa-IR', { weekday: 'long', day: 'numeric', month: 'long' });

// ---- the week, the month, the year and all of it, and a calendar of the days. Weeks begin on Saturday; months and years
// are those of the Persian calendar, reckoned day by day, so no length of a month has to be known here.
const MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
const persian = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric' });
const weekday = new Intl.DateTimeFormat('fa-IR', { weekday: 'long' });
function partsOf(date) {
  const p = Object.fromEntries(persian.formatToParts(date).map(({ type, value }) => [type, parseInt(value, 10)]));
  return { y: p.year ?? p.relatedYear, m: p.month, d: p.day };
}
export const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
const saturday = (d) => plus(d, -((d.getDay() + 1) % 7));
function perDay(all) {
  const secs = {};
  for (const r of all) secs[r.day] = (secs[r.day] ?? 0) + r.s;
  return secs;
}
export const dateFrom = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
function sumsOf(secs, now) {
  const today = partsOf(now), first = dayOf(saturday(now)), last = dayOf(plus(saturday(now), 6));
  const s = { week: 0, month: 0, year: 0, all: 0 };
  for (const [key, n] of Object.entries(secs)) {
    const p = partsOf(dateFrom(key));
    s.all += n;
    if (key >= first && key <= last) s.week += n;
    if (p.y === today.y) { s.year += n; if (p.m === today.m) s.month += n; }
  }
  return s;
}
export const week = () => time(sumsOf(perDay(rows()), new Date()).week);
// For the daily goal: the seconds read today and on each day of this week, and the run of days with at least `least`
// seconds that is still going (a day not yet read does not end it) and the longest there has been.
export function days(least) {
  const now = new Date(), secs = perDay(rows()), on = (d) => secs[dayOf(d)] ?? 0, first = saturday(now), key = dayOf(now);
  let run = 0;
  for (let d = on(now) >= least ? now : plus(now, -1); on(d) >= least; d = plus(d, -1)) run++;
  let best = 0, n = 0, last = null;
  for (const day of Object.keys(secs).filter((x) => secs[x] >= least).sort()) {
    n = last === dayOf(plus(dateFrom(day), -1)) ? n + 1 : 1;
    last = day; best = Math.max(best, n);
  }
  const week = Array.from({ length: 7 }, (_, i) => plus(first, i)).map((d) => ({ s: on(d), name: weekday.format(d), now: dayOf(d) === key, ahead: dayOf(d) > key }));
  return { today: on(now), week, run, best };
}
function line(name, note, value) {
  const d = el('div', ''), dt = el('dt', '', name);
  if (note) dt.append(' ', el('small', '', note));
  d.append(dt, el('dd', '', value));
  return d;
}

// The calendar shows the month that `shown`, any day of it, falls in; `chosen` is the day whose time is read out under it.
let shown = null, chosen = null;
export const picked = () => chosen;
const firstOf = (d) => plus(d, 1 - partsOf(d).d);
// The line around a day, out of 100. Its round ends reach past its length, so one not yet closed stops short enough to show it.
function ring(part) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 44 44');
  svg.setAttribute('aria-hidden', 'true');
  const circle = '<circle cx="22" cy="22" r="20" pathLength="100"';
  svg.innerHTML = `${circle}/>${part > 0 ? `${circle} class="on"${part < 1 ? ` stroke-dasharray="${Math.min(94, part * 100)} 200"` : ''}/>` : ''}`;
  return svg;
}
function calendar(secs, now) {
  const first = firstOf(shown ?? now), { y, m } = partsOf(first), today = dayOf(now), aim = goal() * 60, list = [];
  for (let d = first; partsOf(d).m === m; d = plus(d, 1)) list.push({ d, key: dayOf(d), s: secs[dayOf(d)] ?? 0 });
  const total = sum(list, 's'), name = `${MONTHS[m - 1]} ${fa(y)}`;
  $('stMonth').textContent = name;
  // Back as far as the first day read, and no further on than today.
  const start = Object.keys(secs).filter((k) => secs[k]).sort()[0] ?? today;
  $('stPrev').disabled = start >= list[0].key;
  $('stNext').disabled = today <= list.at(-1).key;
  $('stDays').replaceChildren(...list.map(({ d, key, s }) => {
    const b = Object.assign(el('button', key === today ? 'today' : ''), { type: 'button', disabled: key > today });
    b.append(el('b', '', fa(partsOf(d).d)));
    b.firstChild.append(ring(s / aim));
    b.setAttribute('aria-label', `${dateOf.format(d)}${key === today ? '، امروز' : ''}: ${s ? time(s) : 'نخوانده‌اید'}${s >= aim ? '، به هدف رسیدید' : ''}`);
    b.setAttribute('aria-pressed', String(key === chosen));
    b.addEventListener('click', () => {
      chosen = key === chosen ? null : key;
      paint();
      $('stDays').children[partsOf(d).d - 1].focus({ preventScroll: true });
    });
    return b;
  }));
  $('stDays').firstChild.style.gridColumnStart = ((first.getDay() + 1) % 7) + 1;
  const p = list.find((x) => x.key === chosen);
  $('stSay').textContent = p ? `${dateOf.format(p.d)}: ${p.s ? time(p.s) : 'نخوانده‌اید'}` : `${name}: ${total ? time(total) : 'نخوانده‌اید'}`;
  $('stAim').textContent = `حلقهٔ هر روز با ${fa(goal())} دقیقه خواندن کامل می‌شود`;
}
function turn(by) {
  const first = firstOf(shown ?? new Date());
  shown = by < 0 ? plus(first, -1) : plus(first, 31);  // no month is longer, and none so short that this passes over it
  chosen = null;
  paint();
}
$('stPrev').addEventListener('click', () => turn(-1));
$('stNext').addEventListener('click', () => turn(1));
$('stWeek').append(...[...'شیدسچپج'].map((x) => el('span', '', x)));

function paint() {
  const all = rows(), now = new Date(), secs = perDay(all), s = sumsOf(secs, now), today = partsOf(now);
  const speed = pace(), done = books.filter((b) => isDone(b.id)).length;
  $('stSums').replaceChildren(line('این هفته', '', time(s.week)), line('این ماه', MONTHS[today.m - 1], time(s.month)), line('امسال', fa(today.y), time(s.year)), line('در کل', '', time(s.all)));
  calendar(secs, now);
  $('stNums').replaceChildren(line('کتاب تمام‌شده', '', fa(done)), ...(speed ? [line('سرعت خواندن شما', '', `${fa(speed)} کلمه در دقیقه`)] : []));

  const per = [...books, { id: PAPER, title: 'کتاب کاغذی' }].map((b) => { const own = all.filter((r) => r.book === b.id); return { b, s: sum(own, 's'), n: own.length }; }).filter((x) => x.s).sort((x, y) => y.s - x.s);
  $('stBooks').replaceChildren(...per.map(({ b, s, n }) => {
    const li = el('li', ''), go = el('div', 'go'), t = el('span', '');
    t.append(el('span', 't', b.title), el('span', 's', `در ${fa(n)} روز`));
    go.append(t, el('span', 'n', time(s)));
    li.append(go);
    return li;
  }));
}
export function openStats(from) { shown = chosen = null; paint(); openEl($('stats'), from, '/stats'); $('stats').querySelector('.sh-scroll').scrollTop = 0; }
onChange(() => { if (!$('stats').hidden) paint(); });

// Asks once more on the button itself before the counts are gone.
const clear = $('stClear'), label = clear.textContent;
let sure = null;
const calm = () => { clearTimeout(sure); sure = null; clear.textContent = label; };
clear.addEventListener('click', () => {
  if (!sure) { clear.textContent = 'برای پاک شدن دوباره بزنید'; sure = setTimeout(calm, 4000); return; }
  calm();
  set('read', {});
  set('paper', {});
  closeAll();
  changed();
  toast('آمار خواندن پاک شد');
});
