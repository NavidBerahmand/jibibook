// The day's reading against a goal the reader sets: the section at the foot of the home screen, and the sheet that
// changes the goal. A day is drawn as a page whose lines are inked in as the time is read.

import { openPaper } from './paper.js';
import { openEl } from './sheets.js';
import { days, goal } from './stats.js';
import { set } from './store.js';
import { $, fa } from './util.js';

const STEP = 5, LEAST = 5, MOST = 240;  // minutes a day
const PRESETS = [5, 10, 20, 30, 60];
const READ = 60;  // seconds that make a day one of reading, whatever the goal; so changing the goal breaks no run of days
const LETTERS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const icon = (id) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<use href="#${id}"/>`; return s; };
const two = (n) => String(n).padStart(2, '0');
function clock(s) {
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return fa(h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`);
}
function sheet(part, lines) {
  const p = el('span', { className: `leaf${part >= 1 ? ' full' : ''}` });
  p.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < lines; i++) {
    const l = el('i');
    l.style.setProperty('--f', Math.max(0, Math.min(1, part * lines - i)));
    p.append(l);
  }
  return p;
}
const say = (n) => (n > 1 ? `${fa(n)} روز پشت سر هم خوانده‌اید` : n ? 'امروز خواندید. فردا هم بیایید' : 'هر روز کمی بخوانید');

// One button for good: the screen is drawn anew while its sheet is open, and focus has to find it again after.
const tune = el('button', { type: 'button', className: 'cbtn' }, icon('i-tune'));
tune.setAttribute('aria-label', 'تنظیم هدف روزانه');
tune.setAttribute('aria-haspopup', 'dialog');
export function openGoal() { paint(); openEl($('goal'), tune, '/goal'); }
tune.addEventListener('click', openGoal);

const byHand = el('button', { type: 'button', className: 'gl-paper' }, icon('i-plus'), 'ثبت کتاب کاغذی');
byHand.setAttribute('aria-haspopup', 'dialog');
byHand.addEventListener('click', () => openPaper(byHand));

// `book` is the one to go on with, if there is one; `pick` leads to all of them.
export function section(book, pick) {
  const { today, week, run, best } = days(READ), aim = goal() * 60, done = today >= aim;
  const time = el('p', { className: 'gl-time', textContent: clock(today) });
  time.dir = 'ltr';
  const go = book ? el('a', { className: 'go-btn', href: book.at }, el('b', { textContent: 'ادامهٔ خواندن' }), el('small', { textContent: book.title }))
    : el('button', { type: 'button', className: 'go-btn' }, el('b', { textContent: 'انتخاب کتاب' }));
  if (!book) go.addEventListener('click', pick);
  const row = el('ol', { className: 'gl-week' }, ...week.map(({ s, name, now, ahead }, i) => {
    const li = el('li', { className: now ? 'gl-now' : ahead ? 'ahead' : '' }, sheet(s / aim, 5), el('span', { textContent: LETTERS[i] }));
    li.setAttribute('aria-label', `${name}: ${s >= aim ? 'به هدف رسیدید' : s >= 60 ? `${fa(Math.floor(s / 60))} دقیقه` : 'نخوانده'}`);
    return li;
  }));
  const s = el('section', { className: 'goal' },
    el('header', {}, el('h2', { textContent: 'خواندن امروز' }), tune),
    el('div', { className: 'gl-day' }, sheet(today / aim, 9), el('div', {}, time, el('p', { className: 'gl-of', textContent: done ? `به هدف ${fa(goal())} دقیقه‌ای امروز رسیدید` : `از هدف ${fa(goal())} دقیقه‌ای` }), go, byHand)),
    el('div', { className: 'gl-run' }, row, el('p', {}, el('b', { textContent: say(run) }), ...(best > run ? [' ', el('small', { textContent: `بیشترین: ${fa(best)} روز` })] : []))));
  s.setAttribute('aria-label', 'هدف روزانه');
  return s;
}

// ---- the sheet
let changed = () => {};
export const onGoal = (f) => { changed = f; };
function choose(min) { set('goal', { min: Math.max(LEAST, Math.min(MOST, min)) }); paint(); changed(); }
function paint() {
  const now = goal();
  $('glOut').textContent = `${fa(now)} دقیقه`;
  $('glLess').disabled = now <= LEAST;
  $('glMore').disabled = now >= MOST;
  $('glSet').replaceChildren(...PRESETS.map((n) => {
    const b = el('button', { type: 'button', textContent: fa(n) });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(n === now));
    b.setAttribute('aria-label', `${fa(n)} دقیقه`);
    b.addEventListener('click', () => { choose(n); $('glSet').querySelector('[aria-checked="true"]').focus({ preventScroll: true }); });
    return b;
  }));
}
$('glLess').addEventListener('click', () => choose(goal() - STEP));
$('glMore').addEventListener('click', () => choose(goal() + STEP));
