// Highlights: painted over the words they cover, listed (and removed) in the contents sheet. Selecting text is
// left entirely to the browser, with its own menu, on every device.

import { get, onChange, set } from './store.js';
import { $ } from './util.js';

const prose = $('prose');
let book = null;

export function setBook(b) { book = b; paint(); }
export const list = () => (book ? get('highlights', {})[book.id] ?? [] : []);
export function save(next) { set('highlights', { ...get('highlights', {}), [book.id]: next }); paint(); }

const COLORS = ['yellow', 'green', 'blue', 'pink'];
export function paint() {
  if (!book) return;
  for (const el of prose.querySelectorAll('.hl')) { el.classList.remove('hl', ...COLORS.map((c) => `hl-${c}`)); delete el.dataset.h; }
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
