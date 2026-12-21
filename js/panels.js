// Everything that opens over the page: the "more" menu, contents (chapters, bookmarks, highlights), search,
// themes and settings, the customise sheet, the line guide and the bookmark button.

import { get, onChange, set } from './store.js';
import { FONTS, LOOKS, settings, THEMES, TURNS, onApply } from './theme.js';
import * as pager from './pager.js';
import * as select from './select.js';
import { $, fa, share, textOf } from './util.js';

const reader = $('reader');
let book = null, tab = 'chapters', page = { cur: 0, total: 1, a: 0, b: 0 }, opener = null;

export function setBook(b) { book = b; closeAll(); index = null; $('bookQ').value = ''; $('hits').textContent = ''; $('bookFound').textContent = ''; guide(); }

// ---- opening and closing
function openEl(el, from) {
  closeAll();
  opener = from ?? document.activeElement;
  clearTimeout(el.closing);
  el.classList.remove('closing');
  el.hidden = false;
  if (el.id === 'more') $('moreBtn').setAttribute('aria-expanded', 'true');
}
function closeEl(el) {
  if (el.hidden) return;
  if (el.id === 'more') $('moreBtn').setAttribute('aria-expanded', 'false');
  if (el.matches('.sheet, .panel') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.classList.add('closing');
    el.closing = setTimeout(() => { el.hidden = true; el.classList.remove('closing'); }, 230);
  } else el.hidden = true;
  if (opener?.isConnected && !opener.closest('[hidden]')) opener.focus({ preventScroll: true });
  opener = null;
}
export function closeAll() { for (const el of document.querySelectorAll('.sheet, .panel, .popmenu:not(.sub)')) closeEl(el); $('choice').hidden = true; }
const top = () => [...document.querySelectorAll('.sheet:not([hidden]), .panel:not([hidden]), .popmenu:not([hidden])')].pop();

document.addEventListener('click', (e) => {
  const x = e.target.closest('[data-close]');
  if (x) closeEl(x.closest('.sheet, .panel'));
  else if (e.target.matches('.sheet')) closeEl(e.target);  // the dimmed space around the card
});
document.addEventListener('pointerdown', (e) => {
  for (const el of document.querySelectorAll('.popmenu:not([hidden]), .panel:not([hidden])')) {
    if (el.contains(e.target) || e.target.closest('#moreBtn, .sheet')) continue;
    if (el.id === 'choice') { if (!e.target.closest('#turnBtn, #lookBtn')) el.hidden = true; continue; }
    closeEl(el);
  }
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && top()) { e.preventDefault(); const t = top(); t.id === 'choice' ? (t.hidden = true) : closeEl(t); } });

// ---- the more menu
$('moreBtn').addEventListener('click', () => ($('more').hidden ? openEl($('more'), $('moreBtn')) : closeEl($('more'))));
$('mToc').addEventListener('click', () => openToc());
$('mSearch').addEventListener('click', () => openSearch());
$('mThemes').addEventListener('click', () => { renderThemes(); openEl($('themes'), $('moreBtn')); reader.classList.remove('chrome'); });
$('mShare').addEventListener('click', () => { closeAll(); share({ title: book.title, text: `«${book.title}»، ${book.author}` }); });
$('mGuide').addEventListener('click', () => { closeAll(); settings.set({ guide: !settings.get().guide }); });

// ---- where the reader is
document.addEventListener('reader:page', (e) => { page = e.detail; markState(); });

// ---- bookmarks
const marks = () => get('marks', {})[book.id] ?? [];
const saveMarks = (list) => set('marks', { ...get('marks', {}), [book.id]: list });
const here = (m) => m.k >= page.a && m.k <= page.b;
function markState() {
  if (!book) return;
  const on = marks().some(here);
  $('markBtn').setAttribute('aria-pressed', String(on));
  $('markBtn').setAttribute('aria-label', on ? 'برداشتن نشانک این صفحه' : 'نشانک گذاشتن روی این صفحه');
}
$('markBtn').addEventListener('click', () => {
  const list = marks();
  if (list.some(here)) saveMarks(list.filter((m) => !here(m)));
  else saveMarks([...list, { k: page.a, page: book.entries[page.a].page.n, text: textOf(book.entries, page.a, page.a + 14), at: Date.now() }]);
  markState();
});
onChange(() => { markState(); if (!$('toc').hidden) renderToc(); });

// ---- contents
const date = new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'long' });
function openToc() {
  $('tocTitle').textContent = book.title;
  $('tocSub').textContent = `صفحهٔ ${fa(page.cur + 1)} از ${fa(page.total)}`;
  renderToc();
  openEl($('toc'), $('moreBtn'));
  $('toc').querySelector('[aria-selected="true"]').focus({ preventScroll: true });
}
for (const b of $('toc').querySelectorAll('[data-tab]')) b.addEventListener('click', () => { tab = b.dataset.tab; renderToc(); });

function row({ title, sub, n, current, k, del, color }) {
  const li = document.createElement('li');
  if (current) li.className = 'here';
  if (color) { const c = document.createElement('i'); c.className = `swatch c-${color}`; li.append(c); }
  const go = Object.assign(document.createElement('button'), { type: 'button', className: 'go' });
  const t = document.createElement('span');
  t.innerHTML = '<span class="t"></span><span class="s"></span>';
  t.firstChild.textContent = title;
  if (sub) t.lastChild.textContent = sub; else t.lastChild.remove();
  const num = Object.assign(document.createElement('span'), { className: 'n', textContent: fa(n) });
  go.append(t, num);
  if (current) go.setAttribute('aria-current', 'true');
  go.addEventListener('click', () => { closeAll(); pager.goK(k); flash(k, k); });
  li.append(go);
  if (del) {
    const d = Object.assign(document.createElement('button'), { type: 'button', className: 'del', innerHTML: '<svg><use href="#i-trash"/></svg>' });
    d.setAttribute('aria-label', `حذف «${title.slice(0, 30)}»`);
    d.addEventListener('click', del);
    li.append(d);
  }
  return li;
}
function empty(list, title, hint) {
  const li = document.createElement('li');
  li.className = 'empty';
  li.innerHTML = '<b></b><span></span>';
  li.firstChild.textContent = title; li.lastChild.textContent = hint;
  list.append(li);
}
function renderToc() {
  // New highlights can't be made any more; the tab stays for a reader who still has some.
  const kept = select.list().length > 0;
  $('toc').querySelector('[data-tab="highlights"]').hidden = !kept;
  if (!kept && tab === 'highlights') tab = 'chapters';
  for (const b of $('toc').querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
  const list = $('tocList');
  list.textContent = '';
  if (tab === 'chapters') {
    const at = pager.chapterIndex();
    book.chapters.forEach((c, i) => list.append(row({ title: c.title, n: pager.pageOfK(c.k) + 1, current: i === at, k: c.k })));
  } else if (tab === 'marks') {
    const ms = [...marks()].sort((x, y) => x.k - y.k);
    if (!ms.length) empty(list, 'هنوز نشانکی نگذاشته‌اید', 'دکمهٔ نشانک بالای صفحه را بزنید تا این صفحه این‌جا بماند.');
    for (const m of ms) list.append(row({ title: `${m.text}…`, sub: `صفحهٔ چاپی ${fa(m.page)}، ${date.format(m.at)}`, n: pager.pageOfK(m.k) + 1, k: m.k,
      del: () => saveMarks(marks().filter((x) => x.at !== m.at)) }));
  } else {
    const hs = [...select.list()].sort((x, y) => x.a - y.a);
    for (const h of hs) list.append(row({ title: h.text, sub: `صفحهٔ چاپی ${fa(h.page)}، ${date.format(h.at)}`, n: pager.pageOfK(h.a) + 1, k: h.a, color: h.color,
      del: () => select.save(select.list().filter((x) => x.id !== h.id)) }));
  }
}

function flash(a, b) {
  const els = book.entries.slice(a, b + 1).map((e) => e.el).filter(Boolean);
  els.forEach((el) => { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); });
  setTimeout(() => els.forEach((el) => el.classList.remove('flash')), 1700);
}

// ---- search: letters only, so ي/ی, ك/ک, the half-space, spaces, vowel marks and punctuation never stop a match
let index = null;
const norm = (t) => t.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[آأإٱ]/g, 'ا').replace(/ۀ/g, 'ه')
  .replace(/[ً-ٰٟـ‌‍\s.،,:;؛!?؟()«»"'\[\]\-–]/g, '');
function buildIndex() {
  let s = '';
  const starts = [];
  for (const e of book.entries) { starts.push(s.length); s += norm(e.t); }
  index = { s, starts };
}
function wordAt(i) {  // the last word starting at or before letter i
  const st = index.starts;
  let lo = 0, hi = st.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (st[m] <= i) lo = m; else hi = m - 1; }
  return lo;
}

function openSearch(q) {
  openEl($('search'), $('moreBtn'));
  if (q != null) { $('bookQ').value = q; run(); }
  $('bookQ').focus({ preventScroll: true });
}
document.addEventListener('reader:find', (e) => openSearch(e.detail));

let searchTimer = null;
$('bookQ').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(run, 200); });
$('bookQ').addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(searchTimer); run(); $('bookQ').blur(); } });

function run() {
  if (!index) buildIndex();
  const q = norm($('bookQ').value), list = $('hits');
  list.textContent = '';
  if (q.length < 2) { $('bookFound').textContent = ''; return; }
  const hits = [];
  for (let i = index.s.indexOf(q); i !== -1 && hits.length < 300; i = index.s.indexOf(q, i + q.length)) hits.push([wordAt(i), wordAt(i + q.length - 1)]);
  $('bookFound').textContent = hits.length ? `${fa(hits.length)}${hits.length === 300 ? '+' : ''} نتیجه` : 'نتیجه‌ای پیدا نشد';
  for (const [a, b] of hits) {
    const li = document.createElement('li');
    const go = Object.assign(document.createElement('button'), { type: 'button', className: 'go' });
    const snip = document.createElement('span');
    snip.className = 't';
    snip.append(a > 6 ? '… ' : '', textOf(book.entries, a - 6, a - 1), a > 0 ? ' ' : '');
    snip.append(Object.assign(document.createElement('mark'), { textContent: textOf(book.entries, a, b) }));
    snip.append(' ', textOf(book.entries, b + 1, b + 8), ' …');
    go.append(snip, Object.assign(document.createElement('span'), { className: 'n', textContent: fa(pager.pageOfK(a) + 1) }));
    go.addEventListener('click', () => { closeAll(); pager.goK(a); flash(a, b); });
    li.append(go);
    list.append(li);
  }
}

// ---- themes and settings
const SIZES = [.8, .9, 1, 1.1, 1.2, 1.35, 1.5, 1.7, 1.9];
function renderThemes() {
  const s = settings.get(), tiles = $('tiles');
  tiles.textContent = '';
  for (const [id, name] of THEMES) {
    const t = Object.assign(document.createElement('button'), { type: 'button', className: 'tile' });
    t.dataset.tn = id;
    t.setAttribute('role', 'radio');
    t.setAttribute('aria-checked', String(s.theme === id));
    t.innerHTML = '<span class="aa">آب</span><span class="nm"></span>';
    t.lastChild.textContent = name;
    t.addEventListener('click', () => { settings.set({ theme: id }); renderThemes(); });
    tiles.append(t);
  }
  $('light').value = s.light;
  const i = SIZES.indexOf(s.size);
  $('szDown').disabled = i === 0;
  $('szUp').disabled = i === SIZES.length - 1;
}
const bump = (d) => {
  const s = settings.get().size, i = SIZES.indexOf(s) === -1 ? 2 : SIZES.indexOf(s);
  settings.set({ size: SIZES[Math.max(0, Math.min(SIZES.length - 1, i + d))] });
  renderThemes();
};
$('szDown').addEventListener('click', () => bump(-1));
$('szUp').addEventListener('click', () => bump(1));
$('light').addEventListener('input', (e) => settings.set({ light: +e.target.value }));

function choice(btn, items, key) {
  const menu = $('choice'), s = settings.get();
  if (!menu.hidden && menu.dataset.for === key) { menu.hidden = true; return; }
  menu.dataset.for = key;
  menu.textContent = '';
  for (const [id, name] of items) {
    const b = Object.assign(document.createElement('button'), { type: 'button', role: 'menuitemradio' });
    b.setAttribute('aria-checked', String(s[key] === id));
    b.innerHTML = '<span></span><svg aria-hidden="true"><use href="#i-check"/></svg>';
    b.firstChild.textContent = name;
    b.addEventListener('click', () => { settings.set({ [key]: id }); menu.hidden = true; });
    menu.append(b);
  }
  menu.style.setProperty('--x', `${btn.getBoundingClientRect().left - $('themes').getBoundingClientRect().left}px`);
  menu.hidden = false;
}
$('turnBtn').addEventListener('click', (e) => choice(e.currentTarget, TURNS, 'turn'));
$('lookBtn').addEventListener('click', (e) => choice(e.currentTarget, LOOKS, 'appearance'));

// ---- customise
$('customBtn').addEventListener('click', () => {
  $('preview').textContent = textOf(book.entries, page.a, page.a + 45);
  renderCustom();
  openEl($('custom'), $('customBtn'));
});
function renderCustom() {
  const s = settings.get(), fonts = $('cFont');
  fonts.textContent = '';
  // Names stay in Kahroba: the other faces show only in the book's text, once chosen.
  for (const [id, name] of FONTS) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: name });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(s.font === id));
    b.addEventListener('click', () => { settings.set({ font: id }); renderCustom(); });
    fonts.append(b);
  }
  $('cWeight').value = s.weight;
  $('cLeading').value = s.leading;
  $('cMargin').value = s.margin;
  $('cJustify').setAttribute('aria-checked', String(s.justify));
}
$('cWeight').addEventListener('input', (e) => settings.set({ weight: +e.target.value }));
$('cLeading').addEventListener('input', (e) => settings.set({ leading: +e.target.value }));
$('cMargin').addEventListener('input', (e) => settings.set({ margin: +e.target.value }));
$('cJustify').addEventListener('click', () => { settings.set({ justify: !settings.get().justify }); renderCustom(); });
$('cReset').addEventListener('click', () => { settings.resetLayout(); renderCustom(); });

// ---- line guide: a band of clear text across the page, the rest dimmed; dragged by its grip
let guideTop = null;
function guide() {
  const g = $('guide'), s = settings.get();
  g.hidden = !s.guide || !book;
  if (g.hidden) return;
  const vp = $('viewport').getBoundingClientRect(), r = reader.getBoundingClientRect();
  const lh = parseFloat(getComputedStyle($('prose')).fontSize) * s.leading;
  const h = Math.round(lh * 1.15);
  guideTop ??= vp.top - r.top + vp.height * .35;
  guideTop = Math.max(vp.top - r.top, Math.min(vp.bottom - r.top - h, guideTop));
  g.style.height = `${h}px`;
  g.style.top = `${guideTop}px`;
}
onApply(guide);
addEventListener('resize', guide);
$('guide').querySelector('.grip').addEventListener('pointerdown', (e) => {
  const grip = e.currentTarget, y0 = e.clientY, t0 = guideTop;
  grip.setPointerCapture(e.pointerId);
  const move = (m) => { guideTop = t0 + m.clientY - y0; guide(); };
  grip.addEventListener('pointermove', move);
  grip.addEventListener('pointerup', () => grip.removeEventListener('pointermove', move), { once: true });
});
