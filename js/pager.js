// Cuts the running text into screen pages with CSS columns: every column is as tall as the viewport, a screen
// holds one column (two side by side on a wide screen), and turning a page moves the text by a screen's width.
// The text runs right to left, so the next page lies to the left and is brought in by moving the text right.
// In scroll mode the same text simply scrolls, and a "page" is a viewport's height.

import { get, set } from './store.js';
import { onApply, settings } from './theme.js';
import { close as closeScan, showScan } from './scan.js';
import { show as showNote } from './notes.js';
import { $, fa } from './util.js';

const reader = $('reader'), vp = $('viewport'), flow = $('prose');
const still = matchMedia('(prefers-reduced-motion: reduce)');
let book = null, active = false, mode = 'slide', shape = '';
let W = 0, H = 0, n = 1, step = 0, cur = 0, total = 1, anchor = 0, chapterPages = [];

export const state = () => ({ cur, total, chapterPages });
export const chapterIndex = () => chapterPages.findLastIndex((p) => p <= cur);

export async function open(b) {
  book = b; active = true; cur = 0;
  reader.classList.add('chrome');
  anchor = get('progress', {})[b.id]?.k ?? 0;
  await document.fonts.ready;
  if (book !== b) return;
  layout();
  goK(anchor, false);
}
export function close() { active = false; book = null; }

// ---- where things are
function columnOf(el) {
  const r = el.getBoundingClientRect(), f = flow.getBoundingClientRect();
  if (mode === 'scroll') return Math.max(0, Math.floor((r.top - f.top) / H));
  return Math.max(0, Math.floor((f.right - r.right + 1) / step));
}
const screenOf = (el) => (mode === 'scroll' ? columnOf(el) : Math.floor(columnOf(el) / n));
export const pageOfK = (k) => screenOf(book.entries[Math.min(k, book.entries.length - 1)].el);

function firstK(screen) {  // the first word on a screen; words run in page order, so halve the range
  let lo = 0, hi = book.entries.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (screenOf(book.entries[mid].el) >= screen) hi = mid; else lo = mid + 1;
  }
  return lo;
}

function layout() {
  const s = settings.get();
  mode = s.turn;
  reader.dataset.turn = mode;
  W = vp.clientWidth; H = vp.clientHeight;
  const maxText = parseFloat(getComputedStyle(flow).fontSize) * 34;
  flow.style.transition = 'none';
  if (mode === 'scroll') {
    n = 1; step = H;
    Object.assign(flow.style, { width: '', right: '', columnWidth: '', columnGap: '', transform: '', maxWidth: `${Math.round(maxText)}px` });
    reader.style.setProperty('--side', '0px');
  } else {
    n = W >= 980 && W > H * 1.1 ? 2 : 1;
    const base = Math.round((W < 600 ? 24 : 44) * s.margin);
    const col = Math.floor(W / n), m = Math.max(base, Math.round((col - maxText) / 2));
    step = col;
    Object.assign(flow.style, { width: `${col - 2 * m}px`, right: `${m}px`, columnWidth: `${col - 2 * m}px`, columnGap: `${2 * m}px`, maxWidth: '' });
    reader.style.setProperty('--side', `${m}px`);
  }
  flow.style.setProperty('--col-h', `${H}px`);
  total = screenOf(flow.lastElementChild) + 1;
  chapterPages = book.chapters.map((c) => screenOf(book.entries[c.k].el));
}

function relayout() {
  if (!active) return;
  const k = anchor;
  layout();
  goK(k, false);
}

// ---- turning
function place(anim, changed) {
  if (mode === 'scroll') return;
  const x = `translateX(${cur * n * step}px)`;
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

export function go(i, anim = true) {
  if (!book) return;
  i = Math.max(0, Math.min(total - 1, i));
  const changed = i !== cur;
  cur = i;
  if (mode === 'scroll') vp.scrollTo({ top: i * H, behavior: anim && !still.matches ? 'smooth' : 'instant' });
  else place(anim, changed);
  if (changed) { closeScan(); if (anim) reader.classList.remove('chrome'); }
  settle();
}

export function goK(k, anim = false) {
  if (!book) return;
  k = Math.max(0, Math.min(k, book.entries.length - 1));
  if (mode === 'scroll') {
    const r = book.entries[k].el.getBoundingClientRect();
    vp.scrollTo({ top: vp.scrollTop + r.top - vp.getBoundingClientRect().top - 24, behavior: 'instant' });
    cur = Math.floor((vp.scrollTop + H * .3) / H);
    settle(k);
    return;
  }
  go(pageOfK(k), anim);
  anchor = k;  // keep the very word, not the page's first word, so a later relayout returns to it
}

let saveTimer = null;
function settle(k) {
  const a = k ?? firstK(cur), b = cur + 1 < total ? firstK(cur + 1) - 1 : book.entries.length - 1;
  anchor = a;
  status(a, b);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (book) set('progress', { ...get('progress', {}), [book.id]: { k: anchor, frac: total > 1 ? cur / (total - 1) : 1, at: Date.now() } });
  }, 400);
}

function status(a, b) {
  $('pnum').textContent = `${fa(cur + 1)} از ${fa(total)}`;
  $('barFill').style.width = `${total > 1 ? (cur / (total - 1)) * 100 : 100}%`;
  document.dispatchEvent(new CustomEvent('reader:page', { detail: { cur, total, a, b } }));
}

// ---- gestures
const overlay = () => !!String(getSelection()).trim() || !!document.querySelector('.popmenu:not([hidden]), .panel:not([hidden])');
const busy = () => overlay() || !!document.querySelector('.pop.open');
// lastType comes from pointerdown: a tap's click event may call itself a mouse click (so it seemed in Safari on iPhone).
let down = null, wasBusy = false, swallow = false, lastType = 'mouse';

vp.addEventListener('pointerdown', (e) => {
  // A swipe that turned the page meant to swallow its own click, but a touch drag never sends one; left set,
  // it would eat the next tap instead.
  swallow = false;
  wasBusy = busy();
  lastType = e.pointerType;
  down = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, type: e.pointerType, moved: false, dx: 0 };
});
vp.addEventListener('pointermove', (e) => {
  if (!down || e.pointerId !== down.id || down.type === 'mouse' || mode === 'scroll' || wasBusy) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y;
  if (!down.moved) {
    if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
    if (e.timeStamp - down.t > 450 || String(getSelection()).trim()) { down = null; return; }  // a long press is selecting text
    down.moved = true;
    vp.setPointerCapture(e.pointerId);
    flow.style.transition = 'none';
  }
  down.dx = dx;
  if (mode === 'slide') {
    const edge = (dx > 0 && cur === total - 1) || (dx < 0 && cur === 0);
    flow.style.transform = `translateX(${cur * n * step + (edge ? dx / 3 : dx)}px)`;
  }
});
function release(e) {
  if (!down?.moved) { down = null; return; }
  const { dx, t } = down, v = dx / Math.max(1, e.timeStamp - t);
  down = null; swallow = true;
  if (dx > W * .18 || (dx > 30 && v > .4)) go(cur + 1);
  else if (dx < -W * .18 || (dx < -30 && v < -.4)) go(cur - 1);
  else place(true, false);
}
vp.addEventListener('pointerup', release);
vp.addEventListener('pointercancel', release);

vp.addEventListener('click', (e) => {
  if (swallow) { swallow = false; return; }
  // Tapping or clicking a word shows its scan, with the buttons around the page. While the card is open, a tap
  // anywhere outside it only closes it, so a stray tap on a word doesn't move the card there.
  const fn = !wasBusy && e.target.closest('.fn');
  if (fn) { showNote(fn); return; }
  const word = !wasBusy && !String(getSelection()).trim() && e.target.closest('.w');
  if (word) { showScan(+word.dataset.k); reader.classList.add('chrome'); return; }
  if (wasBusy || String(getSelection()).trim()) return;
  const f = (e.clientX - vp.getBoundingClientRect().left) / W;
  if (mode !== 'scroll' && lastType !== 'mouse') {
    if (f < .25) { go(cur + 1); return; }
    if (f > .75) { go(cur - 1); return; }
  }
  reader.classList.toggle('chrome');
});
for (const el of reader.querySelectorAll('.chrome-top, .chrome-bot')) {
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('.ctitle, .pnum')) reader.classList.toggle('chrome'); });
}
$('turnNext').addEventListener('click', () => go(cur + 1));
$('turnPrev').addEventListener('click', () => go(cur - 1));

$('bar').addEventListener('click', (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  go(Math.round(((r.right - e.clientX) / r.width) * (total - 1)), false);
});

addEventListener('keydown', (e) => {
  if (!active || e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, textarea') || (e.key === ' ' && e.target.closest('.fn')) || document.querySelector('.sheet:not([hidden])')) return;
  const next = { ArrowLeft: 1, PageDown: 1, ' ': 1, ArrowRight: -1, PageUp: -1 }[e.key];
  if (!next || (mode === 'scroll' && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
  e.preventDefault();
  go(cur + (e.shiftKey && e.key === ' ' ? -1 : next));
});

// A sideways trackpad swipe drags the page under the fingers, as a finger does on a phone, and turns it once it has
// gone far enough; the momentum that follows is ignored until it dies away or the fingers come down again.
// A mouse wheel, or an up-and-down swipe, turns one page per run of notches.
let wheelDrag = 0, wheelSum = 0, wheelLock = false, wheelLast = 0, wheelTimer = null;
vp.addEventListener('wheel', (e) => {
  if (mode === 'scroll' || e.ctrlKey) return;
  e.preventDefault();
  const side = Math.abs(e.deltaX) > Math.abs(e.deltaY), size = Math.abs(side ? e.deltaX : e.deltaY);
  if (wheelLock && size > Math.max(8, wheelLast * 2)) wheelLock = false;  // momentum only shrinks: a jump is a new swipe
  wheelLast = size;
  clearTimeout(wheelTimer);
  wheelTimer = setTimeout(wheelEnd, 140);
  if (wheelLock) return;
  if (side && mode === 'slide' && e.deltaMode === 0) {
    wheelDrag -= e.deltaX;
    const edge = (wheelDrag > 0 && cur === total - 1) || (wheelDrag < 0 && cur === 0);
    flow.style.transition = 'none';
    flow.style.transform = `translateX(${cur * n * step + (edge ? wheelDrag / 3 : wheelDrag)}px)`;
    if (!edge && Math.abs(wheelDrag) > Math.min(W * .2, 140)) wheelTurn(Math.sign(wheelDrag));
    return;
  }
  wheelSum += side ? -e.deltaX : e.deltaY;
  if (Math.abs(wheelSum) > 40) wheelTurn(Math.sign(wheelSum));
}, { passive: false });
function wheelTurn(d) { wheelLock = true; wheelDrag = 0; wheelSum = 0; go(cur + d); }
function wheelEnd() {
  wheelLock = false; wheelLast = 0; wheelSum = 0;
  if (!wheelDrag) return;
  const d = wheelDrag;
  wheelDrag = 0;
  if (Math.abs(d) > Math.min(W * .08, 60)) go(cur + Math.sign(d)); else place(true, false);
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
  const next = [s.font, s.size, s.weight, s.leading, s.margin, s.justify, s.turn, s.theme === 'bold'].join();
  if (next === shape) return;
  const fontChanged = shape.split(',')[0] !== s.font;
  shape = next;
  relayout();
  // A newly chosen font arrives after the first layout; lay out again once it is in, keeping the place.
  if (fontChanged && active) document.fonts.load(`${getComputedStyle(flow).fontWeight} 1em ${getComputedStyle(flow).fontFamily}`, 'آب').then(relayout, () => {});
});
