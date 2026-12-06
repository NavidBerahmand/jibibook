// With a mouse, selecting text opens a menu of highlight colours, copy, the scan behind the words, search and
// share; clicking a highlight opens the same menu for it, with a way to remove it. On a touch screen the
// browser's own selection and menu are left alone: this menu would only appear beside the system one.

import { get, onChange, set } from './store.js';
import { showScan } from './scan.js';
import { $, copy, share, textOf } from './util.js';

export const COLORS = [['yellow', 'زرد'], ['green', 'سبز'], ['blue', 'آبی'], ['pink', 'صورتی']];
const menu = $('selmenu'), dots = $('dots'), prose = $('prose');
let book = null, cur = null;  // cur: { a, b, hid } — the words the menu acts on, and the highlight if it is one

for (const [c, name] of COLORS) {
  const d = Object.assign(document.createElement('button'), { type: 'button', className: `dot c-${c}` });
  d.dataset.color = c;
  d.setAttribute('aria-label', `هایلایت ${name}`);
  dots.append(d);
}

export function setBook(b) { book = b; hide(); paint(); }
export const list = () => (book ? get('highlights', {})[book.id] ?? [] : []);
export function save(next) { set('highlights', { ...get('highlights', {}), [book.id]: next }); paint(); }

export function paint() {
  if (!book) return;
  for (const el of prose.querySelectorAll('.hl')) { el.classList.remove('hl', ...COLORS.map(([c]) => `hl-${c}`)); delete el.dataset.h; }
  for (const h of list()) {
    for (let k = h.a; k <= h.b; k++) {
      const el = book.entries[k]?.el;
      if (!el) continue;
      const gap = k > h.a && el.previousSibling?.classList?.contains('sp') ? [el.previousSibling] : [];
      for (const x of [el, ...gap]) { x.classList.add('hl', `hl-${h.color}`); x.dataset.h = h.id; }
    }
  }
}
onChange(paint);

// The words a range touches. Words are in document order, so both ends are found by halving.
function span(range) {
  const es = book.entries;
  const hit = (k, at) => { const t = es[k].el.firstChild; return range.comparePoint(t, at === 'end' ? Math.max(0, t.length - 1) : Math.min(1, t.length)); };
  let lo = 0, hi = es.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (hit(m, 'end') >= 0) hi = m; else lo = m + 1; }
  const a = lo;
  lo = a; hi = es.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (hit(m, 'start') <= 0) lo = m; else hi = m - 1; }
  return [a, lo];
}

let pressing = false, timer = null;
document.addEventListener('pointerdown', (e) => {
  pressing = true;
  if (!e.target.closest('#selmenu')) hide();
});
document.addEventListener('pointercancel', () => { pressing = false; });
document.addEventListener('pointerup', () => { pressing = false; clearTimeout(timer); timer = setTimeout(fromSelection, 30); });
document.addEventListener('selectionchange', () => { clearTimeout(timer); timer = setTimeout(fromSelection, 260); });

function fromSelection() {
  if (!book || touch() || pressing) return;  // pressing: a mouse still dragging out the selection
  const sel = getSelection();
  if (sel.isCollapsed || !sel.rangeCount) { if (cur && !cur.hid) hide(); return; }
  const r = sel.getRangeAt(0);
  if (!prose.contains(r.commonAncestorContainer)) return;
  const [a, b] = span(r);
  if (a > b) return;
  cur = { a, b, hid: null };
  show(r.getBoundingClientRect());
}

export function openHighlight(el) {
  const h = list().find((x) => x.id === el.dataset.h);
  if (!h) return;
  cur = { a: h.a, b: h.b, hid: h.id };
  const r1 = book.entries[h.a].el.getBoundingClientRect(), r2 = book.entries[h.b].el.getBoundingClientRect();
  const same = Math.abs(r1.top - r2.top) < 4;
  show(same ? { top: r1.top, bottom: r1.bottom, left: Math.min(r1.left, r2.left), width: Math.abs(r1.right - r2.left) || r1.width }
    : el.getBoundingClientRect());
}

function show(rect) {
  const h = cur.hid && list().find((x) => x.id === cur.hid);
  for (const d of dots.children) d.setAttribute('aria-pressed', String(!!h && h.color === d.dataset.color));
  menu.querySelector('[data-act="unmark"]').hidden = !h;
  menu.hidden = false;
  const mw = menu.offsetWidth, mh = menu.offsetHeight, m = 10;
  let top = rect.top - mh - 12;
  if (top < 64) top = rect.bottom + 14;
  if (top + mh > innerHeight - m) top = Math.max(m, Math.min(rect.top - mh - 12, innerHeight - mh - m));
  menu.style.top = `${top}px`;
  menu.style.left = `${Math.min(innerWidth - mw - m, Math.max(m, rect.left + rect.width / 2 - mw / 2))}px`;
}
export const touch = () => matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches;

export function hide() { menu.hidden = true; cur = null; }
const text = () => textOf(book.entries, cur.a, cur.b);
const done = () => { getSelection().removeAllRanges(); hide(); };

menu.addEventListener('click', (e) => {
  if (!cur) return;
  const dot = e.target.closest('.dot'), act = e.target.closest('[data-act]')?.dataset.act;
  if (dot) {
    const all = list();
    if (cur.hid) save(all.map((h) => (h.id === cur.hid ? { ...h, color: dot.dataset.color } : h)));
    else {
      // A new highlight swallows any it overlaps, so a word never belongs to two.
      const over = all.filter((h) => h.b >= cur.a && h.a <= cur.b);
      const a = Math.min(cur.a, ...over.map((h) => h.a)), b = Math.max(cur.b, ...over.map((h) => h.b));
      const h = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), a, b, color: dot.dataset.color,
        text: textOf(book.entries, a, b), page: book.entries[a].page.n, at: Date.now() };
      save([...all.filter((x) => !over.includes(x)), h]);
    }
    done();
    return;
  }
  if (act === 'copy') copy(text());
  else if (act === 'scan') showScan(cur.a);
  else if (act === 'find') document.dispatchEvent(new CustomEvent('reader:find', { detail: text() }));
  else if (act === 'share') share({ title: book.title, text: `«${text()}»\n${book.title}، ${book.author}` });
  else if (act === 'unmark') save(list().filter((h) => h.id !== cur.hid));
  else return;
  done();
});
