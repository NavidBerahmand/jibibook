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

// ---- the week, the month, the year and all of it, each with the parts it is made of. Weeks begin on Saturday; months
// and years are those of the Persian calendar, reckoned day by day, so no length of a month has to be known here.
const MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
const persian = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric' });
const weekday = new Intl.DateTimeFormat('fa-IR', { weekday: 'long' });
function partsOf(date) {
  const p = Object.fromEntries(persian.formatToParts(date).map(({ type, value }) => [type, parseInt(value, 10)]));
  return { y: p.year ?? p.relatedYear, m: p.month, d: p.day };
}
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
const saturday = (d) => plus(d, -((d.getDay() + 1) % 7));
let span = 0;
function spansOf(all, now) {
  const secs = {};
  for (const r of all) secs[r.day] = (secs[r.day] ?? 0) + r.s;
  const on = (d) => secs[dayOf(d)] ?? 0, today = partsOf(now), day = dayOf(now);
  const first = saturday(now), week = Array.from({ length: 7 }, (_, i) => plus(first, i)).map((d) => ({ name: weekday.format(d), s: on(d), now: dayOf(d) === day }));
  const month = [];
  for (let d = plus(now, 1 - today.d); partsOf(d).m === today.m; d = plus(d, 1)) {
    const n = partsOf(d).d;
    if (!month.length || d.getDay() === 6) month.push({ from: n, s: 0 });
    const w = month.at(-1);
    w.to = n; w.s += on(d); w.now ||= dayOf(d) === day;
  }
  for (const w of month) w.name = w.from === w.to ? fa(w.from) : `${fa(w.from)} تا ${fa(w.to)}`;
  const year = MONTHS.map((name, i) => ({ name, s: 0, now: i + 1 === today.m })), years = { [today.y]: 0 };
  for (const [key, s] of Object.entries(secs)) {
    const [y, m, d] = key.split('-').map(Number), p = partsOf(new Date(y, m - 1, d, 12));
    years[p.y] = (years[p.y] ?? 0) + s;
    if (p.y === today.y) year[p.m - 1].s += s;
  }
  return [
    { tab: 'هفته', name: 'این هفته', note: '', here: 'امروز', parts: week },
    { tab: 'ماه', name: 'این ماه', note: MONTHS[today.m - 1], here: 'این هفته', parts: month },
    { tab: 'سال', name: 'امسال', note: fa(today.y), here: 'این ماه', parts: year },
    { tab: 'کل', name: 'در کل', note: '', here: 'امسال', parts: Object.entries(years).map(([y, s]) => ({ name: fa(y), s, now: +y === today.y })).reverse() },
  ];
}
export const week = () => time(sum(spansOf(rows(), new Date())[0].parts, 's'));
// For the daily goal: the seconds read today and on each day of this week, and the run of days with at least `least`
// seconds that is still going (a day not yet read does not end it) and the longest there has been.
export function days(least) {
  const now = new Date(), secs = {};
  for (const r of rows()) secs[r.day] = (secs[r.day] ?? 0) + r.s;
  const on = (d) => secs[dayOf(d)] ?? 0, first = saturday(now), key = dayOf(now);
  let run = 0;
  for (let d = on(now) >= least ? now : plus(now, -1); on(d) >= least; d = plus(d, -1)) run++;
  let best = 0, n = 0, last = null;
  for (const day of Object.keys(secs).filter((x) => secs[x] >= least).sort()) {
    const [y, m, d] = day.split('-').map(Number);
    n = last === dayOf(new Date(y, m - 1, d - 1, 12)) ? n + 1 : 1;
    last = day; best = Math.max(best, n);
  }
  const week = Array.from({ length: 7 }, (_, i) => plus(first, i)).map((d) => ({ s: on(d), name: weekday.format(d), now: dayOf(d) === key, ahead: dayOf(d) > key }));
  return { today: on(now), week, run, best };
}
function line(name, note, value, now) {
  const d = el('div', now ? 'cur' : ''), dt = el('dt', '', name);
  if (note) dt.append(' ', el('small', '', note));
  d.append(dt, el('dd', '', value));
  return d;
}

function paint() {
  const all = rows(), now = new Date();
  const days = Array.from({ length: DAYS }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (DAYS - 1 - i), 12);
    return { date, s: sum(all.filter((r) => r.day === dayOf(date)), 's') };
  });
  const speed = pace(), done = books.filter((b) => isDone(b.id)).length;
  const spans = spansOf(all, now);
  $('stSums').replaceChildren(...spans.map(({ name, note, parts }) => line(name, note, time(sum(parts, 's')))));
  $('stSpan').replaceChildren(...spans.map(({ tab }, i) => {
    const b = Object.assign(el('button', '', tab), { type: 'button' });
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(i === span));
    b.addEventListener('click', () => { span = i; paint(); $('stSpan').children[i].focus({ preventScroll: true }); });
    return b;
  }));
  $('stParts').replaceChildren(...spans[span].parts.map((p) => line(p.name, p.now && spans[span].here, p.s ? time(p.s) : '–', p.now)));
  $('stNums').replaceChildren(line('کتاب تمام‌شده', '', fa(done)), ...(speed ? [line('سرعت خواندن شما', '', `${fa(speed)} کلمه در دقیقه`)] : []));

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
