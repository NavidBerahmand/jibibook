// Moving far in a book: drawing the slider under the page, or going to a chapter, a bookmark or a search result.
// Each such leap can be taken back with the arrow beside the slider.

import { chapterAt, goK, kAt, pageOfK, place } from './pager.js';
import { $, fa } from './util.js';

const bar = $('bar'), fill = $('barFill'), tip = $('barTip'), undo = $('undoBtn');
let from = null, now = 0, dragging = false;

document.addEventListener('reader:page', (e) => { now = e.detail.a; });
function remember(k) {
  from = k;
  undo.hidden = k == null;
  if (k != null) undo.setAttribute('aria-label', `برگشت به صفحهٔ ${fa(pageOfK(k) + 1)}`);
}
export const forget = () => remember(null);
export function jump(k) {
  const was = now, page = pageOfK(was);
  goK(k);
  if (pageOfK(k) !== page) remember(was);
}
undo.addEventListener('click', () => { const k = from; remember(null); goK(k); });

const at = (e) => { const r = bar.getBoundingClientRect(); return Math.max(0, Math.min(1, (r.right - e.clientX) / r.width)); };
function preview(f) {
  const k = kAt(f), ch = chapterAt(k);
  fill.style.width = `${f * 100}%`;
  tip.style.setProperty('--f', f);
  tip.firstElementChild.textContent = /^صفحهٔ/.test(ch?.title ?? '') ? '' : ch?.title ?? '';  // a book without chapters lists its pages
  tip.lastElementChild.textContent = `صفحهٔ ${fa(pageOfK(k) + 1)}`;
}
bar.addEventListener('pointerdown', (e) => {
  dragging = true;
  bar.setPointerCapture(e.pointerId);
  bar.classList.add('held');
  preview(at(e));
});
bar.addEventListener('pointermove', (e) => { if (dragging) preview(at(e)); });
function drop(e, take) {
  if (!dragging) return;
  dragging = false;
  bar.classList.remove('held');
  if (take) jump(kAt(at(e))); else { goK(now); place(false); }
}
bar.addEventListener('pointerup', (e) => drop(e, true));
bar.addEventListener('pointercancel', (e) => drop(e, false));
