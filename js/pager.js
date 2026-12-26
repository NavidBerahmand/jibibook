// Cuts the running text into screen pages with CSS columns: every column is as tall as the viewport, a screen
// holds one column (two side by side on a wide screen), and turning a page moves the text by a screen's width.
// The text runs right to left, so the next page lies to the left and is brought in by moving the text right.
// In scroll mode the same text simply scrolls, and a "page" is a viewport's height.
// Only a few sections of the book (sections.js) are in the page at once: the next comes in as the reader nears
// the end of what is there, and a far one goes. Page numbers for the rest of the book are reckoned from how many
// words the sections in the page fit on a screen.

import { get, set } from './store.js';
import { onApply, settings } from './theme.js';
import { marks } from './notes.js';
import { paint } from './select.js';
import { render } from './sections.js';
import { toRead } from './stats.js';
import { $, fa, textOf } from './util.js';

const reader = $('reader'), vp = $('viewport'), flow = $('prose');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const MAX = 3;  // sections in the page at once
let book = null, active = false, mode = 'slide', shape = '';
let W = 0, H = 0, top = 0, n = 1, step = 0, cur = 0, total = 1, anchor = 0;
// H: the height of the text on a screen, and `top` the empty space over it, as much again lying below.
// lo..hi: the sections in the page, each with its top-level nodes. meas: screens each section took at this size.
// off: on a two-page spread, how far the pairing of columns into screens is shifted, so that a section coming in or
// going before the text in view leaves the open spread as it was.
let lo = 0, hi = -1, nodes = [], meas = [], measKey = '', off = 0, tidyTimer = null;

export const wide = () => W >= 980 && W > vp.clientHeight * 1.1;  // room for two pages
export const view = () => ({ mode, cur, total, W, open: !!book });
export const state = () => ({ cur: before(lo) + cur, total: before(book.sections.length) });
export const chapterIndex = () => book.chapters.findLastIndex((c) => c.k <= anchor);
export const chapterAt = (k) => book.chapters.findLast((c) => c.k <= k);

export async function open(b) {
  book = b; active = true; cur = 0; off = 0; lo = 0; hi = -1; nodes = []; meas = []; measKey = '';
  flow.replaceChildren();
  reader.classList.add('chrome');
  anchor = Math.min(get('progress', {})[b.id]?.k ?? 0, b.entries.length - 1);
  await document.fonts.ready;
  if (book !== b) return;
  span(secOf(anchor), secOf(anchor));
  layout();
  if (anchor) goK(anchor, false); else front();
}
// A book not begun yet opens on its title page, which holds no word of the text.
function front() { go(0, false); anchor = 0; }
export function close() { savePlace(); active = false; book = null; clearTimeout(tidyTimer); }

// ---- the sections in the page
function secOf(k) {
  const ss = book.sections;
  let a = 0, b = ss.length - 1;
  while (a < b) { const m = (a + b + 1) >> 1; if (ss[m].k0 <= k) a = m; else b = m - 1; }
  return a;
}
const last = () => book.sections.length - 1;

function span(a, b) {
  if (hi < lo || b < lo || a > hi) { for (let s = lo; s <= hi; s++) drop(s); lo = a; hi = a - 1; }
  while (lo > a) { lo--; nodes[lo] = add(lo, true); }
  while (hi < b) { hi++; nodes[hi] = add(hi, false); }
  while (lo < a) drop(lo++);
  while (hi > b) drop(hi--);
  paint();
}
function add(s, first) {
  const frag = render(book, s, marks), list = [...frag.children];
  if (first) flow.prepend(frag); else flow.append(frag);
  return list;
}
function drop(s) {
  const sec = book.sections[s];
  for (let k = sec.k0; k <= sec.k1; k++) book.entries[k].el = null;
  for (const x of nodes[s]) x.remove();
  nodes[s] = null;
}

// Changes the sections in the page while the words in view stay where they are on screen.
function reshape(a, b) {
  const k = firstK(cur), el0 = book.entries[k].el, y0 = el0.getBoundingClientRect().top, c0 = columnOf(el0);
  span(a, b);
  const el = book.entries[k].el;
  if (mode === 'scroll') {
    measure();
    vp.scrollTop += el.getBoundingClientRect().top - y0;
    cur = Math.min(total - 1, Math.floor((vp.scrollTop + H * .3) / H));
    return;
  }
  off = (((off - (columnOf(el) - c0)) % n) + n) % n;
  measure();
  cur = screenOf(el);
  flow.style.transition = 'none';
  flow.style.transform = `translateX(${base()}px)`;
}

// After a pause: bring in the next (or previous) section before the reader reaches it, or let a far one go.
function tidy() {
  if (!book) return;
  const grow = cur >= total - 2 && hi < last() ? 1 : cur <= 1 && lo > 0 ? -1 : 0;
  if (grow > 0) reshape(lo, hi + 1);
  if (grow < 0) reshape(lo - 1, hi);
  if (hi - lo + 1 > MAX) { const s = secOf(anchor); if (s - lo >= hi - s) reshape(lo + 1, hi); else reshape(lo, hi - 1); } else if (!grow) return;
  status(anchor, cur + 1 < total ? firstK(cur + 1) - 1 : book.sections[hi].k1);
  later();
}
function later() { clearTimeout(tidyTimer); tidyTimer = setTimeout(tidy, 700); }

// ---- page numbers: measured for the sections in the page, reckoned by their words for the others
function rate() {
  let screens = 0, words = 0;
  meas.forEach((m, s) => { if (m != null) { screens += m; words += book.sections[s].words; } });
  return words ? screens / words : 1 / 160;
}
const est = (s, r) => meas[s] ?? Math.max(1, Math.round(book.sections[s].words * r));
function before(s) {
  const r = rate();
  let o = 0;
  for (let i = 0; i < s; i++) o += est(i, r);
  return o;
}
export function pageOfK(k) {
  k = Math.max(0, Math.min(k, book.entries.length - 1));
  const e = book.entries[k];
  if (e.el) return before(lo) + screenOf(e.el);
  const s = secOf(k), sec = book.sections[s];
  return before(s) + Math.floor(((k - sec.k0) / Math.max(1, sec.words)) * est(s, rate()));
}
export function kAt(frac) {  // the word a fraction of the way through the book's pages
  const r = rate(), g = frac * Math.max(0, before(book.sections.length) - 1);
  let o = 0;
  for (let s = 0; s <= last(); s++) {
    const e = est(s, r), sec = book.sections[s];
    if (o + e > g || s === last()) return sec.k0 + Math.floor(Math.max(0, Math.min(1, (g - o) / e)) * Math.max(0, sec.words - 1));
    o += e;
  }
  return 0;
}

// ---- where things are
function columnOf(el) {
  const r = el.getBoundingClientRect(), f = flow.getBoundingClientRect();
  if (mode === 'scroll') return Math.max(0, Math.floor((r.top - f.top - top) / H));
  return Math.max(0, Math.floor((f.right - r.right + 1) / step));
}
const screenOf = (el) => (mode === 'scroll' ? columnOf(el) : Math.floor((columnOf(el) + off) / n));
const base = () => (cur * n - off) * step;

function firstK(screen) {  // the first word on a screen; words run in page order, so halve the range
  let a = book.sections[lo].k0, b = book.sections[hi].k1;
  while (a < b) {
    const mid = (a + b) >> 1;
    if (screenOf(book.entries[mid].el) >= screen) b = mid; else a = mid + 1;
  }
  return a;
}

function layout() {
  const s = settings.get();
  mode = s.turn;
  reader.dataset.turn = mode;
  W = vp.clientWidth;
  const full = vp.clientHeight, em = parseFloat(getComputedStyle(flow).fontSize), maxText = em * 34, inset = Math.round((W < 600 ? 24 : 44) * s.margin);
  const open = mode !== 'scroll' && wide();
  n = open && s.pages !== 1 ? 2 : 1;
  // A wide screen has air over and under the text even when full; five lines are the least there is.
  H = Math.min(full, Math.max(Math.round(full * s.fill * (open ? .86 : 1)), Math.round(em * s.leading * 5)));
  top = Math.round((full - H) / 2);
  flow.style.transition = 'none';
  if (mode === 'scroll') {
    step = H;
    Object.assign(flow.style, { width: '', right: '', columnWidth: '', columnGap: '', transform: '', maxWidth: `${Math.round(maxText + 2 * inset)}px` });
    reader.style.setProperty('--side-in', `${inset}px`);
    reader.style.setProperty('--side', '0px');
  } else {
    // m: the space at either side of the screen. Two pages have the same between them, and a little more, which
    // keeps the next spread, and the letters that lean out of its lines, out of sight.
    const m = n === 2 ? Math.round(Math.min(Math.max(W * .085 * s.margin, (W - em * 80) / 3), (W - em * 28) / 3))
      // One page on a wide screen stands in the middle, and the reader's margin makes it narrower or wider.
      : Math.max(inset, Math.round(open ? Math.max(W * .12, (W - maxText) / 2) + inset - 44 : (W - maxText) / 2));
    const col = Math.floor((W - (n + 1) * m) / n) - (n === 2 ? 6 : 0), gap = n === 2 ? W - 2 * m - 2 * col : 2 * m;
    step = col + gap;
    Object.assign(flow.style, { width: `${col}px`, right: `${m}px`, columnWidth: `${col}px`, columnGap: `${gap}px`, maxWidth: '' });
    reader.style.setProperty('--side', `${m}px`);
  }
  vp.style.setProperty('--col-h', `${H}px`);
  vp.style.setProperty('--top', `${top}px`);
  vp.classList.toggle('part', top > 0);
  const key = [shape, mode, W, H, n].join();
  if (key !== measKey) { measKey = key; meas = []; off = 0; }
  measure();
}
function measure() {
  total = screenOf(flow.lastElementChild) + 1;
  for (let s = lo; s <= hi; s++) meas[s] = (s < hi ? screenOf(nodes[s + 1][0]) : total) - screenOf(nodes[s][0]);
}

function relayout() {
  if (!active || hi < lo) return;
  const k = anchor, title = !k && !lo && !cur;
  layout();
  if (title) front(); else goK(k, false);
}

// ---- turning
export function place(anim, changed) {
  if (mode === 'scroll') return;
  const x = `translateX(${base()}px)`;
  if (!anim || still.matches) { flow.style.transition = 'none'; flow.style.transform = x; return; }
  if (mode === 'fade') {
    if (!changed) { flow.style.transition = 'transform .2s ease'; flow.style.transform = x; return; }
    const out = flow.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: 'ease-in', fill: 'forwards' });
    out.onfinish = () => {
      flow.style.transition = 'none'; flow.style.transform = x;
      flow.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 170, easing: 'ease-out' });
      out.cancel();
    };
    return;
  }
  flow.style.transition = 'transform .42s cubic-bezier(.2,.75,.25,1)';
  flow.style.transform = x;
}

// Follows a finger or trackpad dragging the page; past the book's first or last page it gives only a little.
export function drag(dx) {
  const edge = (dx > 0 && cur === total - 1 && hi === last()) || (dx < 0 && cur === 0 && lo === 0);
  flow.style.transition = 'none';
  flow.style.transform = `translateX(${base() + (edge ? dx / 3 : dx)}px)`;
  return edge;
}

export function go(i, anim = true) {
  if (!book) return;
  if (i >= total && hi < last()) reshape(lo, hi + 1);
  else if (i < 0 && lo > 0) { reshape(lo - 1, hi); i = cur - 1; }
  i = Math.max(0, Math.min(total - 1, i));
  const changed = i !== cur;
  cur = i;
  if (mode === 'scroll') vp.scrollTo({ top: i * H, behavior: anim && !still.matches ? 'smooth' : 'instant' });
  else place(anim, changed);
  if (changed && anim) reader.classList.remove('chrome');
  if (changed) document.dispatchEvent(new Event('reader:turn'));
  settle();
}

export function goK(k, anim = false) {
  if (!book) return;
  k = Math.max(0, Math.min(k, book.entries.length - 1));
  const s = secOf(k);
  if (s < lo || s > hi) { span(s, s); off = 0; measure(); }
  if (mode === 'scroll') {
    const r = book.entries[k].el.getBoundingClientRect();
    vp.scrollTo({ top: vp.scrollTop + r.top - vp.getBoundingClientRect().top - top - 24, behavior: 'instant' });
    cur = Math.floor((vp.scrollTop + H * .3) / H);
    settle(k);
    return;
  }
  go(screenOf(book.entries[k].el), anim);
  anchor = k;  // keep the very word, not the page's first word, so a later relayout returns to it
}

let saveTimer = null;
function settle(k) {
  const a = k ?? firstK(cur), b = cur + 1 < total ? firstK(cur + 1) - 1 : book.sections[hi].k1;
  anchor = a;
  status(a, b);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(savePlace, 400);
  later();
}
// Kept soon after a page is turned, and at once when the book or the app is left.
function savePlace() {
  if (!saveTimer || !book) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  const st = state(), ch = chapterAt(anchor);
  set('progress', { ...get('progress', {}), [book.id]: { k: anchor, frac: st.total > 1 ? st.cur / (st.total - 1) : 1, at: Date.now(),
    say: line(anchor), ch: ch && !ch.auto ? ch.title : '', left: book.entries.length - anchor } });
}
// The words the page opens with, for the card on the home screen: from the start of their sentence where that is near.
function line(k) {
  const es = book.entries, ends = (i) => /[.!؟?…]»?$/.test(es[i].t);
  let a = k;
  while (a > 0 && k - a < 12 && !ends(a - 1)) a--;
  const whole = a === 0 || ends(a - 1);
  if (!whole) a = k;
  return `${whole ? '' : '…'}${textOf(es, a, a + 34)}${a + 34 < es.length - 1 ? '…' : ''}`;
}
// How long is left: to the end of the chapter, or of the book in its last chapter and where none are marked.
function toEnd(k) {
  const next = book.chapters.find((c) => c.k > k && !c.auto);
  return `${toRead((next?.k ?? book.entries.length) - k)} تا پایان ${next ? 'فصل' : 'کتاب'}`;
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') savePlace(); });
addEventListener('pagehide', savePlace);

function status(a, b) {
  const st = state();
  $('pnum').firstElementChild.textContent = `${fa(st.cur + 1)} از ${fa(st.total)}`;
  $('pnum').lastElementChild.textContent = ` · ${toEnd(a)}`;
  $('barFill').style.width = `${st.total > 1 ? (st.cur / (st.total - 1)) * 100 : 100}%`;
  document.dispatchEvent(new CustomEvent('reader:page', { detail: { cur: st.cur, total: st.total, a, b } }));
}

let scrollFrame = 0;
vp.addEventListener('scroll', () => {
  if (mode !== 'scroll' || !book || scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    const i = Math.min(total - 1, Math.floor((vp.scrollTop + H * .3) / H));
    if (i !== cur) { cur = i; settle(); }
  });
}, { passive: true });

let sizeTimer = null;
new ResizeObserver(() => { clearTimeout(sizeTimer); sizeTimer = setTimeout(relayout, 120); }).observe(vp);
onApply((s) => {
  const next = [s.font, s.size, s.weight, s.leading, s.margin, s.justify, s.turn, s.fill, s.pages].join();
  if (next === shape) return;
  const fontChanged = shape.split(',')[0] !== s.font;
  shape = next;
  relayout();
  // A newly chosen font arrives after the first layout; lay out again once it is in, keeping the place.
  if (fontChanged && active) document.fonts.load(`${getComputedStyle(flow).fontWeight} 1em ${getComputedStyle(flow).fontFamily}`, 'آب').then(relayout, () => {});
});
