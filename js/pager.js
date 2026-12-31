// Cuts the running text into screen pages with CSS columns: every column is as tall as the viewport, a screen
// holds one column (two side by side on a wide screen), and turning a page moves the text by a screen's width.
// The text runs right to left, so the next page lies to the left and is brought in by moving the text right.
// In scroll mode the pages turn upwards, one at a time. The columns lie side by side all the same, so the pages
// over and under the open one are shown by copies of their paragraphs (`cards`), which move along with the text.
// Only a few sections of the book (sections.js) are in the page at once: the next comes in as the reader nears
// the end of what is there, and a far one goes. Page numbers for the rest of the book are reckoned from how many
// words the sections in the page fit on a screen.
// A browser paints all columns of a text anew for each move of it, near or far, which on a weak phone took longer than
// the turn itself. So only the paragraphs on the screens around the reader are visible; the rest keep their place unseen.

import { get, set } from './store.js';
import { onApply, settings } from './theme.js';
import { marks } from './notes.js';
import { paint } from './select.js';
import { render } from './sections.js';
import { finish, keepFinished } from './shelf.js';
import { toRead } from './stats.js';
import { $, fa, textOf } from './util.js';

const reader = $('reader'), vp = $('viewport'), flow = $('prose');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const NEAR = 3, FAR = 7;  // screens of text kept ready either side of the reader, and those past which a section goes
const SEEN = 2;  // screens either side that are painted
const ENOUGH = 3000;  // words a page count can be reckoned from
const SLIDE = 300;  // milliseconds a page takes to slide
const EASE = `transform ${SLIDE}ms cubic-bezier(.2,.75,.25,1)`;
let book = null, active = false, mode = 'slide', shape = '';
let W = 0, H = 0, top = 0, n = 1, step = 0, cur = 0, total = 1, anchor = 0;
// H: the height of the text on a screen, and `top` the empty space over it, as much again lying below.
// lo..hi: the sections in the page, each with its top-level nodes. meas: screens each section took at this size.
// off: on a two-page spread, how far the pairing of columns into screens is shifted, so that a section coming in or
// going before the text in view leaves the open spread as it was.
// blocks: every paragraph in the page with its first and last column. held: a finger is on the page, which lies `lag`
// off its place if it was caught still moving; `rests` is when it will have stopped.
let lo = 0, hi = -1, nodes = [], meas = [], measKey = '', off = 0, tidyTimer = null, blocks = [], fixed = null;
let held = false, lag = 0, rests = 0;

export const wide = () => W >= 980 && W > vp.clientHeight * 1.1;  // room for two pages
export const view = () => ({ mode, cur, total, W, tall: vp.clientHeight, open: !!book });
export const state = () => ({ cur: before(lo) + cur, total: before(book.sections.length) });
export const chapterIndex = () => book.chapters.findLastIndex((c) => c.k <= anchor);
export const chapterAt = (k) => book.chapters.findLast((c) => c.k <= k);

export async function open(b) {
  book = b; active = true; cur = 0; off = 0; lo = 0; hi = -1; nodes = []; meas = []; measKey = ''; blocks = []; held = false;
  clearCards(); going = 0;
  flow.replaceChildren();
  reader.classList.add('chrome');
  keepFinished(b.id);
  anchor = Math.min(get('progress', {})[b.id]?.k ?? 0, b.entries.length - 1);
  await document.fonts.ready;
  if (book !== b) return;
  around(secOf(anchor));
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

// Section s with the one before it, and enough after it to reckon pages from.
function around(s) {
  let b = s, words = book.sections[s].words;
  while (b < last() && words < ENOUGH) words += book.sections[++b].words;
  span(Math.max(0, s - 1), b);
}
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

// How far down its column a paragraph starts (by its first part: it may go on in the next). A section that opens in the
// middle of a column is pinned to that height when the text before it goes, or its lines, and all after them, would move
// up under the reader's eyes.
const depth = (el) => el.getClientRects()[0].top - flow.getBoundingClientRect().top + (parseFloat(el.style.paddingTop) || 0);
function pin(el, y, fresh) {
  Object.assign(el.style, { marginTop: '0', paddingTop: y >= 1 ? `${y}px` : '', breakBefore: fresh ? 'column' : '', webkitColumnBreakBefore: fresh ? 'always' : '' });
}
const unpin = (el) => { Object.assign(el.style, { marginTop: '', paddingTop: '', breakBefore: '', webkitColumnBreakBefore: '' }); };
const unpinAll = () => { for (let s = lo; s <= hi; s++) unpin(nodes[s][0]); };

// Changes the sections in the page while the words in view stay where they are on screen.
function reshape(a, b) {
  const k = firstK(cur), el0 = book.entries[k].el, c0 = columnOf(el0);
  // Words may begin only on a later screen than this one: the title page has none.
  const ahead = screenOf(el0) - cur, number = before(lo) + cur, rest = away(), edge = a !== lo ? nodes[Math.max(a, lo)][0] : null, y = edge && depth(edge), back = a < lo;
  if (back) unpin(edge);
  span(a, b);
  // Coming before a section already in view, the text may not end where that one starts: then it starts a column of its own.
  if (edge && (!back || Math.abs(depth(edge) - y) >= 1)) pin(edge, y, back);
  const el = book.entries[k].el;
  off = (((off - (columnOf(el) - c0)) % n) + n) % n;
  measure();
  cur = screenOf(el) - ahead;
  if (back && fixed !== null) keepNumber(number);
  light();
  flow.style.transition = 'none';
  flow.style.transform = at(rest);
  if (rest) { void flow.offsetWidth; if (!held) place(true, false); }
}

const starts = (s) => screenOf(nodes[s][0]);

// After a pause: bring in the next (or previous) section before the reader reaches it, or let a far one go. Never while
// the page is under a finger or on its way.
function tidy() {
  if (!book) return;
  if (held || going || performance.now() < rests) { later(); return; }
  if (cur >= total - NEAR && hi < last()) reshape(lo, hi + 1);
  else if (cur < NEAR && lo > 0) reshape(lo - 1, hi);
  else {
    // All the far ones at once: after a jump there may be many.
    let a = lo, b = hi;
    while (b > a && starts(b) > cur + FAR) b--;
    while (a < b && starts(a + 1) < cur - FAR) a++;
    if (a === lo && b === hi) { if (mode === 'scroll') deal(); return; }
    reshape(a, b);
  }
  status(anchor, cur + 1 < total ? firstK(cur + 1) - 1 : book.sections[hi].k1);
  later(150);
}
function later(ms = 700) { clearTimeout(tidyTimer); tidyTimer = setTimeout(tidy, ms); }

// Shows the paragraphs on the screens around the reader and hides the others.
function light() {
  const from = (cur - SEEN) * n - off, to = (cur + SEEN + 1) * n - off;
  for (const x of blocks) {
    const on = x.b >= from && x.a < to;
    if (on !== x.on) { x.on = on; x.el.style.visibility = on ? '' : 'hidden'; }
  }
}

// ---- page numbers: measured for the sections in the page, reckoned by their words for the others
function rate() {
  let screens = 0, words = 0;
  meas.forEach((m, s) => { if (m != null) { screens += m; words += book.sections[s].words; } });
  return words ? screens / words : 1 / 160;
}
// What lies before the text in the page is reckoned at a rate of its own, or the page's number would change as the
// reader sits there.
const est = (s, r) => meas[s] ?? book.sections[s].words * (s < lo ? fixed ?? r : r);
// A section just brought in before the page is seldom as long as was reckoned; those still further back make up for it.
function keepNumber(number) {
  let known = 0, words = 0;
  for (let s = 0; s < lo; s++) if (meas[s] == null) words += book.sections[s].words; else known += meas[s];
  if (words) fixed = Math.max(rate() / 4, (number - cur - known) / words);
}
function before(s) {
  const r = rate();
  let o = 0;
  for (let i = 0; i < s; i++) o += est(i, r);
  return Math.round(o);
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
  return Math.max(0, Math.floor((f.right - r.right + 1) / step));
}
const screenOf = (el) => Math.floor((columnOf(el) + off) / n);
// The screen the text in the page ends on. The last paragraph may run over many screens, so where it starts will not do:
// tidy() would take the reader to be near the end, bring in a section, find it far off, let it go, and so on for ever.
function lastScreen() {
  const r = flow.lastElementChild.getBoundingClientRect(), f = flow.getBoundingClientRect();
  return Math.max(0, Math.floor((Math.floor((f.right - r.left - 1) / step) + off) / n));
}
const base = () => ((cur - going) * n - off) * step;  // `going`: see below; 0 but for pages that turn upwards
// The text moved to the open screen, and `by` off its place: sideways, or down where pages turn upwards.
const at = (by = 0) => (mode === 'scroll' ? `translate(${base()}px, ${by}px)` : `translateX(${base() + by}px)`);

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
  const open = wide();
  n = open && s.pages !== 1 ? 2 : 1;
  // A wide screen has air over and under the text even when full; five lines are the least there is.
  H = Math.min(full, Math.max(Math.round(full * s.fill * (open ? .86 : 1)), Math.round(em * s.leading * 5)));
  top = Math.round((full - H) / 2);
  flow.style.transition = 'none';
  // m: the space at either side of the screen. Two pages have the same between them, and a little more, which
  // keeps the next spread, and the letters that lean out of its lines, out of sight.
  const m = n === 2 ? Math.round(Math.min(Math.max(W * .085 * s.margin, (W - em * 80) / 3), (W - em * 28) / 3))
    // One page on a wide screen stands in the middle, and the reader's margin makes it narrower or wider.
    : Math.max(inset, Math.round(open ? Math.max(W * .12, (W - maxText) / 2) + inset - 44 : (W - maxText) / 2));
  const col = Math.floor((W - (n + 1) * m) / n) - (n === 2 ? 6 : 0), gap = n === 2 ? W - 2 * m - 2 * col : 2 * m;
  step = col + gap;
  Object.assign(flow.style, { width: `${col}px`, right: `${m}px`, columnWidth: `${col}px`, columnGap: `${gap}px`, maxWidth: '' });
  reader.style.setProperty('--side', `${m}px`);
  vp.style.setProperty('--col-h', `${H}px`);
  vp.style.setProperty('--top', `${top}px`);
  const key = [shape, mode, W, H, n].join();
  if (key !== measKey) { measKey = key; meas = []; off = 0; fixed = null; unpinAll(); }
  measure();
}
function measure() {
  clearCards();
  total = lastScreen() + 1;
  for (let s = lo; s <= hi; s++) meas[s] = (s < hi ? screenOf(nodes[s + 1][0]) : total) - screenOf(nodes[s][0]);
  if (fixed === null && (hi === last() || meas.reduce((w, m, s) => w + book.sections[s].words, 0) >= ENOUGH)) fixed = rate();
  const f = flow.getBoundingClientRect();
  blocks = nodes.slice(lo, hi + 1).flat().map((el) => {
    const r = el.getBoundingClientRect();
    return { el, a: Math.floor((f.right - r.right + 1) / step), b: Math.floor((f.right - r.left - 1) / step), on: el.style.visibility !== 'hidden' };
  });
  document.dispatchEvent(new Event('reader:layout'));
}

function relayout() {
  if (!active || hi < lo) return;
  const k = anchor, title = !k && !lo && !cur;
  layout();
  if (title) front(); else goK(k, false);
}

// ---- turning
let fading = null;
// changed: 0, or which way the page was turned: 1 on, -1 back.
export function place(anim, changed) {
  held = false;
  const put = (transition) => { flow.style.transition = transition; flow.style.transform = at(); };
  if (!anim || still.matches) { going = 0; put('none'); clearCards(); if (mode === 'scroll') deal(SLIDE); return; }
  if (mode === 'fade') {
    // A page turned while one is still fading out only changes which page comes in.
    if (!changed || fading) return;
    rests = performance.now() + 240;
    fading = flow.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, easing: 'ease-in', fill: 'forwards' });
    fading.onfinish = () => {
      const out = fading;
      fading = null;
      put('none');
      flow.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' });
      out.cancel();
    };
    return;
  }
  rests = performance.now() + SLIDE;
  if (mode === 'scroll') { rise(changed); return; }
  put(EASE);
}
// How far the page is from its place, on its way there.
const away = () => {
  if (mode === 'fade') return 0;
  const m = new DOMMatrixReadOnly(getComputedStyle(flow).transform);
  return mode === 'scroll' ? m.m42 + going * leap() : m.m41 - base();
};

// ---- turning upwards
// Each card is a sheet the size of the screen, the colour of the page, with the paragraphs of one screen on it, in columns
// like those of the text, so that every line falls where it does there. The cards of the pages before and after are laid
// out in a pause, over and under the open page, and are painted by the time a finger comes: a turn then only moves
// what is there. Painting anything as the finger sets off, or as it lets go, made the page tremble on an iPhone.
// So the text itself changes screens only once the turn is over, under the card that has come to rest above it. Until
// then it still shows the page before, and `going` is which way the turn goes, 1 or -1.
const cards = new Map();  // by the number of their screen
let going = 0, landTimer = null, dealTimer = null;
const leap = () => vp.clientHeight + 40;  // from one page to the next; the gap keeps marks over a first line out of sight
function clearCards() {
  clearTimeout(landTimer);
  clearTimeout(dealTimer);
  for (const el of cards.values()) el.remove();
  cards.clear();
}
function need(screen) {
  if (cards.has(screen) || screen < 0 || screen >= total) return;
  const from = screen * n - off, some = blocks.filter((x) => x.b >= from && x.a < from + n);
  if (!some.length) return;
  const card = Object.assign(document.createElement('div'), { className: 'card' }), el = flow.cloneNode(false), space = document.createElement('div');
  card.setAttribute('aria-hidden', 'true');
  el.removeAttribute('id');
  el.style.transition = 'none';
  el.style.transform = `translateX(${(from - some[0].a) * step}px)`;
  // The first paragraph begins as far down its column as in the text.
  space.style.height = `${Math.max(0, some[0].el.getClientRects()[0].top - flow.getBoundingClientRect().top)}px`;
  el.append(space, ...some.map((x) => { const c = x.el.cloneNode(true); c.style.visibility = ''; return c; }));
  Object.assign(space.nextSibling.style, { marginTop: '0', breakBefore: 'auto', webkitColumnBreakBefore: 'auto' });
  // The colour behind highlighted words (select.js) is measured from the head of the text.
  const inks = flow.querySelector(':scope > .inks')?.cloneNode(true);
  if (inks) { inks.style.transform = `translateX(${some[0].a * step}px)`; el.prepend(inks); }
  card.append(el);
  card.style.transform = `translateY(${(screen - cur) * leap()}px)`;
  vp.append(card);
  cards.set(screen, card);
}
// In a pause: away with the cards that are no longer next to the open page, and the missing ones made, one at a time.
function deal(ms = 0) {
  clearTimeout(dealTimer);
  dealTimer = setTimeout(() => {
    if (!book || mode !== 'scroll' || held || going) return;
    for (const [s, el] of cards) if (Math.abs(s - cur) !== 1) { el.remove(); cards.delete(s); }
    const s = [cur + 1, cur - 1].find((x) => x >= 0 && x < total && !cards.has(x));
    if (s === undefined) return;
    need(s);
    if (cards.has(s)) deal(30);
  }, ms);
}
// Highlights have changed: the cards no longer look like the text.
document.addEventListener('reader:inks', () => { if (cards.size && !held && !going) { clearCards(); deal(100); } });
// Puts the text `y` below its place, and the cards along with it.
function pose(y, transition) {
  const far = leap();
  flow.style.transition = transition;
  flow.style.transform = at(y);
  for (const [s, el] of cards) {
    el.style.transition = transition;
    el.style.transform = `translateY(${y + (s - cur + going) * far}px)`;
  }
}
// The turn is over: the text goes to the open page, beneath its card, which is taken away once the text is painted.
function land() {
  clearTimeout(landTimer);
  if (!going) return;
  going = 0;
  pose(0, 'none');
  deal(100);
}
// Brings the open screen to its place, from where the finger left it or, just turned to (`by` 1 or -1), from a page away.
function rise(by) {
  if (by) {
    need(cur);
    const far = leap(), y = new DOMMatrixReadOnly(getComputedStyle(flow).transform).m42;
    going = by;
    pose(Math.max(-far, Math.min(far, y)), 'none');
    void flow.offsetWidth;
    pose(-by * far, EASE);
  } else pose(0, EASE);
  rests = performance.now() + SLIDE + 150;
  clearTimeout(landTimer);
  landTimer = setTimeout(by ? land : deal, SLIDE + 20);
}

// Follows a finger or trackpad dragging the page, from wherever it is if it was still moving; past the book's first or
// last page it gives only a little. dx: how far towards the next page, which is to the right, or up.
export function drag(dx) {
  if (!held) {
    lag = away();
    held = true;
    clearTimeout(dealTimer);
    land();
  }
  const edge = (dx > 0 && cur === total - 1 && hi === last()) || (dx < 0 && cur === 0 && lo === 0);
  const by = edge ? dx / 3 : dx;
  if (mode === 'scroll') {
    const far = leap(), y = Math.max(-far, Math.min(far, lag - by));
    if (y) need(cur + (y > 0 ? -1 : 1));
    pose(y, 'none');
    return edge;
  }
  flow.style.transition = 'none';
  flow.style.transform = at(lag + by);
  return edge;
}

export function go(i, anim = true) {
  if (!book) return;
  land();  // a turn still on its way is over
  const by = i - cur;
  // The first and the last screen of what is in the page may be half empty until more text comes, so neither is shown.
  while (cur + by >= total - 1 && hi < last()) reshape(lo, hi + 1);
  while (cur + by < 1 && lo > 0) reshape(lo - 1, hi);
  i = Math.max(0, Math.min(total - 1, cur + by));
  const changed = Math.sign(i - cur);
  cur = i;
  light();
  place(anim, changed);
  if (changed && anim) reader.classList.remove('chrome');
  if (changed) document.dispatchEvent(new Event('reader:turn'));
  if (changed && anim) document.dispatchEvent(new Event('reader:leaf'));  // turned by hand, as a leaf
  // Read to its end; a leap there, to look something up, does not finish a book.
  if (changed > 0 && anim && cur === total - 1 && hi === last()) finish(book.id);
  settle();
}

export function goK(k, anim = false) {
  if (!book) return;
  k = Math.max(0, Math.min(k, book.entries.length - 1));
  const s = secOf(k);
  if (s < lo || s > hi) { around(s); unpinAll(); off = 0; measure(); }
  go(screenOf(book.entries[k].el), anim);
  anchor = k;  // keep the very word, not the page's first word, so a later relayout returns to it
}

let saveTimer = null;
function settle() {
  const a = firstK(cur), b = cur + 1 < total ? firstK(cur + 1) - 1 : book.sections[hi].k1;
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
