// Highlights: selecting words opens a bar of four colours, a note, copy, a picture and a report of a mistake; tapping a highlight opens the same bar
// for it, with its note and a way to remove it. With a mouse the bar stands by the words. On a touch screen the
// browser puts a menu of its own there, so the bar keeps to the foot of the screen, out of its way; on Android, where
// Chrome raises its search panel over the foot, it goes to the head, over the buttons of the page.

import { isOwn } from './own.js';
import { openReport } from './report.js';
import { closeEl, openEl } from './sheets.js';
import { openShot } from './shot.js';
import { get, onChange, set } from './store.js';
import { $, copy, textOf } from './util.js';

const COLORS = [['yellow', 'زرد'], ['green', 'سبز'], ['blue', 'آبی'], ['pink', 'صورتی']];
const prose = $('prose'), bar = $('selbar'), field = $('hNote');
let book = null;
let cur = null;  // the words the bar acts on: { a, b, id }, id being the highlight's if they are one

export function setBook(b) { book = b; $('selRep').hidden = isOwn(b.id); hide(); paint(); }
export const list = () => (book ? get('highlights', {})[book.id] ?? [] : []);
export function save(next) { set('highlights', { ...get('highlights', {}), [book.id]: next }); paint(); }
const byId = (id) => list().find((h) => h.id === id);

export function paint() {
  if (!book) return;
  for (const el of prose.querySelectorAll('.hl')) { el.classList.remove('hl', 'noted', ...COLORS.map(([c]) => `hl-${c}`)); delete el.dataset.h; }
  for (const h of list()) {
    for (let k = h.a; k <= h.b; k++) {
      const el = book.entries[k]?.el;
      if (!el) continue;
      const gap = k > h.a && el.previousSibling?.classList?.contains('sp') ? [el.previousSibling] : [];
      for (const x of [el, ...gap]) { x.classList.add('hl', `hl-${h.color}`); x.dataset.h = h.id; }
      if (h.note && k === h.b) el.classList.add('noted');
    }
  }
  reink();
  document.dispatchEvent(new Event('reader:inks'));
}
onChange(paint);

// ---- the words a selection touches. Only some sections of the book are in the page (pager.js); within them words
// stand in order, so both ends are found by halving.
function span(range) {
  const es = book.entries, first = es.findIndex((e) => e.el), last = es.findLastIndex((e) => e.el);
  const side = (k, end) => { const t = es[k].el.firstChild ?? es[k].el, n = t.length ?? 0; return range.comparePoint(t, end ? Math.max(0, n - 1) : Math.min(1, n)); };
  let lo = first, hi = last;
  while (lo < hi) { const m = (lo + hi) >> 1; if (side(m, true) >= 0) hi = m; else lo = m + 1; }
  const a = lo;
  hi = last;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (side(m, false) <= 0) lo = m; else hi = m - 1; }
  return side(a, true) === 0 || side(a, false) === 0 || a < lo ? [a, lo] : null;
}

// ---- the colour behind highlighted and selected words. Each word is an element of its own, and colouring those leaves
// hairlines between them; Safari also leaves out the stretched spaces of a selected justified line. So one box is drawn
// for each line, behind the text, in a layer that lies in the text and moves with it. The browser's own colour for a
// selection is off where there is a mouse (reader.css); on a phone the system draws the selection itself.
const mouse = matchMedia('(hover: hover) and (pointer: fine)');
const [inks, wash] = ['inks', 'wash'].map((className) => {
  const d = Object.assign(document.createElement('div'), { className });
  d.setAttribute('aria-hidden', 'true');
  return d;
});
// Words a..b as one box a line: { left, right, top, bottom }. `range`, if given, may cut the first and the last word.
// `full` boxes are as tall as the line and touch the next; others are as tall as the letters.
function lineBoxes(a, b, full, range) {
  const lines = [];
  let p = null, tall = 0, line = null;
  for (let k = a; k <= b; k++) {
    const el = book.entries[k]?.el, t = el?.firstChild;
    if (!t) { line = null; continue; }
    if (el.parentNode !== p) { p = el.parentNode; tall = parseFloat(getComputedStyle(p).lineHeight); line = null; }
    const part = document.createRange();
    part.selectNodeContents(t);
    if (range?.startContainer === t) part.setStart(t, range.startOffset);
    if (range?.endContainer === t) part.setEnd(t, range.endOffset);
    for (const r of part.getClientRects()) {
      if (!r.width) continue;
      const mid = (r.top + r.bottom) / 2, half = full ? tall / 2 : r.height / 2;
      // The same line goes on beside it, to the left or in Latin letters to the right; anything else is the next line, or the next page.
      if (line && Math.abs(line.mid - mid) < tall / 2 && r.left < line.right + tall * 4 && r.right > line.left - tall * 4) {
        line.left = Math.min(line.left, r.left); line.right = Math.max(line.right, r.right);
      } else lines.push(line = { mid, left: r.left, right: r.right, top: mid - half, bottom: mid + half });
    }
  }
  // Lines that touch share an edge, on a whole pixel, so nothing shows between them.
  lines.forEach((l, i) => {
    const up = lines[i - 1];
    l.top = full && up && Math.abs(up.bottom - l.top) < 2 ? up.bottom : Math.round(l.top);
    l.bottom = Math.round(l.bottom); l.left = Math.floor(l.left); l.right = Math.ceil(l.right);
  });
  return lines;
}
function fill(layer, sets) {  // sets: [[className, boxes], ...]
  if (!sets.length) { layer.remove(); return; }
  if (layer.parentNode !== prose) prose.prepend(layer);
  const from = layer.getBoundingClientRect();
  layer.replaceChildren(...sets.flatMap(([className, boxes]) => boxes.map((l) => {
    const i = Object.assign(document.createElement('i'), { className });
    i.style.cssText = `left:${l.left - from.left}px;top:${l.top - from.top}px;width:${l.right - l.left}px;height:${l.bottom - l.top}px`;
    return i;
  })));
}
function drawInks() { if (book) fill(inks, list().map((h) => [`hl-${h.color}`, lineBoxes(h.a, h.b)]).filter(([, boxes]) => boxes.length)); }
function drawWash() {
  const sel = getSelection(), r = mouse.matches && book && !sel.isCollapsed && sel.rangeCount ? sel.getRangeAt(0) : null;
  const words = r && r.intersectsNode(prose) && span(r);
  fill(wash, words ? [['', lineBoxes(...words, true, r)]] : []);
}
const soonDrawn = (draw) => { let due = 0; return () => { due ||= requestAnimationFrame(() => { due = 0; draw(); }); }; };
const reink = soonDrawn(drawInks), rewash = soonDrawn(drawWash);
document.addEventListener('selectionchange', rewash);
document.addEventListener('reader:layout', reink);
document.addEventListener('reader:page', rewash);

const touch = matchMedia('(pointer: coarse)'), android = /Android/.test(navigator.userAgent);
let dragging = false, timer = null;
document.addEventListener('pointerdown', (e) => {
  if (bar.contains(e.target)) return;
  dragging = e.pointerType === 'mouse';
  if (cur?.id) hide();
});
document.addEventListener('pointerup', () => { if (dragging) { dragging = false; soon(30); } });
document.addEventListener('pointercancel', () => { dragging = false; });
document.addEventListener('selectionchange', () => soon(260));
const soon = (ms) => { clearTimeout(timer); timer = setTimeout(fromSelection, ms); };

function fromSelection() {
  if (!book || dragging || $('reader').hidden) return;
  const sel = getSelection();
  if (sel.isCollapsed || !sel.rangeCount) { if (cur && !cur.id) hide(); return; }
  const r = sel.getRangeAt(0);
  const words = r.intersectsNode(prose) && !document.querySelector('.sheet:not([hidden])') && span(r);
  if (!words) { hide(); return; }
  cur = { a: words[0], b: words[1], id: null };
  show(r.getBoundingClientRect());
}
export function openHighlight(el) {
  const h = byId(el.dataset.h);
  if (!h) return;
  cur = { a: h.a, b: h.b, id: h.id };
  show(el.getBoundingClientRect());
}

// ---- the bar
const dots = COLORS.map(([color, name]) => {
  const d = Object.assign(document.createElement('button'), { type: 'button', className: `dot c-${color}` });
  d.setAttribute('aria-label', `هایلایت ${name}`);
  d.addEventListener('click', () => { if (cur) { mark(color); done(); } });
  return d;
});
$('dots').append(...dots);

// The highlights the bar would remove: the one tapped, or every one the selected words touch.
const touched = () => list().filter((h) => (cur.id ? h.id === cur.id : h.b >= cur.a && h.a <= cur.b));

function show(at) {
  const had = touched(), h = had.length === 1 ? had[0] : null;
  dots.forEach((d, i) => d.setAttribute('aria-pressed', String(h?.color === COLORS[i][0])));
  $('selNote').textContent = h?.note ?? '';
  $('selNote').hidden = !h?.note;
  $('selDel').hidden = !had.length;
  bar.hidden = false;
  bar.classList.toggle('foot', touch.matches);
  // Near the head the browser's menu would lie on the bar: there it stays at the foot, higher than the panel is tall.
  bar.classList.toggle('head', touch.matches && android && at.top > 150);
  bar.classList.toggle('high', touch.matches && android);
  if (touch.matches) { bar.style.top = bar.style.left = ''; return; }
  const w = bar.offsetWidth, tall = bar.offsetHeight, m = 10;
  const top = at.top - tall - m > 60 ? at.top - tall - m : Math.min(innerHeight - tall - m, at.bottom + m);
  bar.style.top = `${top}px`;
  bar.style.left = `${Math.max(m, Math.min(innerWidth - w - m, at.left + at.width / 2 - w / 2))}px`;
}
export function hide() { bar.hidden = true; cur = null; }
function done() { getSelection().removeAllRanges(); hide(); }

// Colours the words, or gives a highlight another colour. A new one takes in any it overlaps, notes and all, so a
// word never belongs to two.
function mark(color) {
  set('pen', color);
  const all = list();
  if (cur.id) { save(all.map((h) => (h.id === cur.id ? { ...h, color } : h))); return cur.id; }
  const over = all.filter((h) => h.b >= cur.a && h.a <= cur.b);
  const a = Math.min(cur.a, ...over.map((h) => h.a)), b = Math.max(cur.b, ...over.map((h) => h.b)), at = Date.now();
  const note = over.map((h) => h.note).filter(Boolean).join('\n');
  const h = { id: at.toString(36) + Math.random().toString(36).slice(2, 6), a, b, color, text: textOf(book.entries, a, b), page: book.entries[a].page.n, at, ...(note && { note }) };
  save([...all.filter((x) => !over.includes(x)), h]);
  return h.id;
}
$('selCopy').addEventListener('click', () => { if (cur) { copy(textOf(book.entries, cur.a, cur.b)); done(); } });
$('selShot').addEventListener('click', () => { if (cur) { const { a, b } = cur; done(); openShot(book, a, b, $('moreBtn')); } });
$('selRep').addEventListener('click', () => { if (cur) { const { a, b } = cur; done(); openReport(book, a, b, $('moreBtn')); } });
$('selDel').addEventListener('click', () => { if (cur) { const gone = touched(); save(list().filter((h) => !gone.includes(h))); done(); } });

// ---- the note, kept as it is typed so that no way of closing the sheet loses it
let noting = null;
$('selEdit').addEventListener('click', () => {
  if (!cur) return;
  noting = cur.id ?? mark(get('pen', 'yellow'));
  const h = byId(noting);
  done();
  $('hText').textContent = h.text;
  $('hText').className = `h-text c-${h.color}`;
  field.value = h.note ?? '';
  openEl($('hSheet'), $('moreBtn'));
  field.focus({ preventScroll: true });
});
field.addEventListener('input', () => {
  const note = field.value.trim();
  save(list().map((h) => { if (h.id !== noting) return h; const { note: _, ...rest } = h; return note ? { ...rest, note } : rest; }));
});
field.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) closeEl($('hSheet')); });

// A turned page puts the bar away, and the selection with it.
document.addEventListener('reader:turn', () => { if (cur) done(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !bar.hidden) done(); });
