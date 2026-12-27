// Time spent with a printed book, put down by hand: so many minutes, today or on another day. Kept as
// day -> [{ at, min }], under 'paper', and counted with the rest of the reading time (stats.js).

import { closeEl, openEl } from './sheets.js';
import { dateFrom, dateOf, dayOf, picked, plus } from './stats.js';
import { get, onChange, set } from './store.js';
import { $, fa, toast } from './util.js';

const STEP = 5, LEAST = 5, MOST = 600, PRESETS = [10, 20, 30, 45, 60];
let day = '', other = null, min = 20;
let changed = () => {};
export const onPaper = (f) => { changed = f; };

const list = () => get('paper', {})[day] ?? [];
function save(next) {
  const { [day]: _, ...rest } = get('paper', {});
  set('paper', next.length ? { ...rest, [day]: next } : rest);
  changed();
}

// `on`: a day of the calendar to begin with, else today.
export function openPaper(from, on = null) {
  const today = dayOf(new Date());
  day = on ?? today;
  other = [today, dayOf(plus(new Date(), -1))].includes(day) ? null : day;
  paint();
  openEl($('paper'), from);
}
const radio = (textContent, on, pick) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent });
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-checked', String(on));
  b.addEventListener('click', () => { const { id } = b.parentNode; pick(); paint(); $(id).querySelector('[aria-checked="true"]')?.focus({ preventScroll: true }); });
  return b;
};
function paint() {
  const now = new Date();
  const days = [[dayOf(now), 'امروز'], [dayOf(plus(now, -1)), 'دیروز'], ...(other ? [[other, dateOf.format(dateFrom(other))]] : [])];
  $('ppDay').replaceChildren(...days.map(([d, name]) => radio(name, d === day, () => { day = d; })));
  $('ppOut').textContent = `${fa(min)} دقیقه`;
  $('ppLess').disabled = min <= LEAST;
  $('ppMore').disabled = min >= MOST;
  $('ppSet').replaceChildren(...PRESETS.map((n) => {
    const b = radio(fa(n), n === min, () => { min = n; });
    b.setAttribute('aria-label', `${fa(n)} دقیقه`);
    return b;
  }));
  // What is down for the day already, each with a way to take it back.
  $('ppList').replaceChildren(...list().map((x) => {
    const li = document.createElement('li'), t = Object.assign(document.createElement('span'), { className: 'go', textContent: `${fa(x.min)} دقیقه` });
    const del = Object.assign(document.createElement('button'), { type: 'button', className: 'del', innerHTML: '<svg aria-hidden="true"><use href="#i-trash"/></svg>' });
    del.setAttribute('aria-label', `حذف ${fa(x.min)} دقیقه`);
    del.addEventListener('click', () => { save(list().filter((y) => y.at !== x.at)); paint(); $('ppAdd').focus({ preventScroll: true }); });
    li.append(t, del);
    return li;
  }));
  $('ppHad').hidden = !list().length;
}
const step = (by) => { min = Math.max(LEAST, Math.min(MOST, min + by)); paint(); };
$('ppLess').addEventListener('click', () => step(-STEP));
$('ppMore').addEventListener('click', () => step(STEP));
$('ppAdd').addEventListener('click', () => {
  save([...list(), { at: Date.now(), min }]);
  closeEl($('paper'));
  toast(`${fa(min)} دقیقه ثبت شد`);
});
$('stPaper').addEventListener('click', () => openPaper($('statsBtn'), picked()));
onChange(() => { if (!$('paper').hidden) paint(); });
