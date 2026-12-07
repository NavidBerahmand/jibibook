// The library page: the shelf with its shelves (tabs) and caption, the book page, and the full list with search.

import { get } from './store.js';
import { coverHTML } from './covers.js';
import { createShelf } from './shelf.js';
import { createDetail } from './detail.js';
import { createCursor } from './cursor.js';
import { $, fa } from './util.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const ALL = 'همه';
let books = [], view = [], shelfName = ALL, shelf = null, detail = null, built = false;

const progress = (b) => get('progress', {})[b.id]?.frac;
const pct = (f) => `٪${fa(Math.round(f * 100))}`;
const metaLine = (b) => [b.shelf, b.year && fa(b.year), `${fa(b.pages)} صفحه`].filter(Boolean).join(' · ');

// ---- caption: each line slides through its mask, the way the shelf moves
function swap(m, text, dir) {
  const old = [...m.children].filter((c) => !c.dataset.leaving);
  const n = Object.assign(document.createElement('span'), { className: m.dataset.cls, textContent: text });
  m.append(n);
  if (reduce.matches || !old.length) { old.forEach((o) => o.remove()); return; }
  const opt = { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' };
  n.animate([{ transform: `translateY(${dir * 105}%)` }, { transform: 'none' }], opt);
  for (const o of old) {
    o.dataset.leaving = '1';
    const now = getComputedStyle(o).transform;
    o.animate([{ transform: now === 'none' ? 'none' : now }, { transform: `translateY(${-dir * 105}%)` }], opt).onfinish = () => o.remove();
  }
}

function caption(i, dir) {
  const b = view[i], f = progress(b);
  swap($('capT'), b.title, dir);
  swap($('capA'), b.author, dir);
  swap($('capM'), f ? `${metaLine(b)} · خوانده‌شده ${pct(f)}` : metaLine(b), dir);
}

// ---- shelves
function tabs() {
  const names = [ALL, ...new Set(books.map((b) => b.shelf).filter(Boolean))];
  const nav = $('tabs');
  nav.querySelectorAll('button').forEach((x) => x.remove());
  for (const name of names) {
    const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'lbl', textContent: name });
    btn.addEventListener('click', () => pickShelf(name));
    nav.append(btn);
  }
  mark();
}
function mark() {
  const nav = $('tabs'), ind = nav.querySelector('.ind');
  for (const btn of nav.querySelectorAll('button')) {
    const on = btn.textContent === shelfName;
    btn.setAttribute('aria-pressed', on);
    if (on) { ind.style.width = `${btn.offsetWidth}px`; ind.style.transform = `translateX(${btn.offsetLeft}px)`; }
  }
}
function pickShelf(name, focusId) {
  shelfName = name;
  view = name === ALL ? books : books.filter((b) => b.shelf === name);
  const at = Math.max(0, view.findIndex((b) => b.id === focusId));
  shelf.setBooks(view, at);
  mark();
}

// ---- the book page
function fill(b) {
  const f = progress(b);
  $('dSub').textContent = b.author;
  $('dTitle').textContent = b.title;
  $('dMeta').textContent = [b.shelf, b.publisher, b.year && `چاپ ${fa(b.year)}`, `${fa(b.pages)} صفحه`].filter(Boolean).join(' · ');
  $('dBlurb').textContent = b.blurb ?? '';
  $('dCredit').textContent = b.naskban ? 'اسکن از نسکبان؛ متن با OCR بینا خوانده شده و هر کلمه به اسکن صفحه‌اش راه دارد.' : 'متن با OCR بینا خوانده شده و هر کلمه به اسکن صفحه‌اش راه دارد.';
  const read = $('dRead');
  read.href = `#book-${b.id}`;
  read.lastChild.textContent = f ? `ادامهٔ خواندن · ${pct(f)}` : 'شروع خواندن';
}
const openActive = () => {
  if (detail.isOpen || shelf.active < 0) return;
  shelf.settle(); shelf.setOpen(true);
  detail.open(view[shelf.active], () => shelf.frontRect());
};

// ---- the list
function list() {
  const q = $('libQ').value.trim().replace(/ي/g, 'ی').replace(/ك/g, 'ک');
  const hits = books.filter((b) => !q || `${b.title} ${b.author}`.includes(q));
  const ol = $('catList');
  ol.textContent = '';
  for (const b of hits) {
    const li = document.createElement('li'), a = document.createElement('a'), f = progress(b);
    a.href = `#book-${b.id}`;
    a.innerHTML = `<span class="mini">${coverHTML(b)}</span><span><b></b><small></small></span><span class="pct"></span>`;
    a.querySelector('b').textContent = b.title;
    a.querySelector('small').textContent = b.author;
    a.querySelector('.pct').textContent = f ? pct(f) : `${fa(b.pages)} صفحه`;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const mini = a.querySelector('.mini');
      shelf.setOpen(true);
      detail.open(b, () => { const r = mini.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, lean: 0 }; });
    });
    li.append(a);
    ol.append(li);
  }
  $('catEmpty').hidden = hits.length > 0;
}

function build() {
  built = true;
  const lib = $('lib');
  let cursorWake = null;
  shelf = createShelf({ root: lib, shelf: $('shelf'), stage: $('stage'), onActive: caption, onOpen: openActive, onFrame: () => cursorWake?.() });
  detail = createDetail({ el: $('detail'), art: $('dArt'), fill, onClosed: () => { shelf.setOpen(false); $('next').focus({ preventScroll: true }); } });
  cursorWake = createCursor($('cursor'), shelf, () => detail.isOpen);
  $('prev').addEventListener('click', () => shelf.step(-1));
  $('next').addEventListener('click', () => shelf.step(1));
  $('libQ').addEventListener('input', list);
  $('find').addEventListener('click', () => { $('all').scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth' }); $('libQ').focus({ preventScroll: true }); });
  addEventListener('keydown', (e) => {
    if (lib.hidden || detail.isOpen || e.target.closest?.('input')) return;
    if (e.key === 'ArrowLeft') shelf.step(1);
    else if (e.key === 'ArrowRight') shelf.step(-1);
    else if (e.key === 'Enter' && e.target === document.body) openActive();
  });
  // The tab widths change when the web fonts arrive, after the first mark().
  new ResizeObserver(mark).observe($('tabs'));
}

export async function show(index, focusId) {
  if (!built) build();
  books = [...index].sort((a, b) => (a.no ?? 1e9) - (b.no ?? 1e9));
  $('count').textContent = `${fa(books.length)} کتاب`;
  tabs();
  pickShelf(shelfName, focusId ?? view[shelf.active]?.id);
  list();
  shelf.start();
}
export const hide = () => { shelf?.stop(); };
