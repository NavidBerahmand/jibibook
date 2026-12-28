// Everything that opens over the page: the "more" menu, contents (chapters, bookmarks, highlights), search,
// themes and settings, the sheet for the layout of the text and the bookmark button.

import { get, onChange, set } from './store.js';
import { FILLS, FONTS, PAGES, pageOf, settings, SPREADS, TURNS } from './theme.js';
import * as pager from './pager.js';
import { jump } from './jump.js';
import * as select from './select.js';
import { isOwn } from './own.js';
import { closeAll, closeEl, openEl } from './sheets.js';
import { play } from './sound.js';
import { $, fa, share, textOf } from './util.js';

const reader = $('reader');
let book = null, tab = 'chapters', page = { cur: 0, total: 1, a: 0, b: 0 };

export function setBook(b) { book = b; closeAll(); $('mShare').hidden = isOwn(b.id); index = null; $('bookQ').value = ''; $('hits').textContent = ''; $('bookFound').textContent = ''; }

// ---- the more menu
$('moreBtn').addEventListener('click', () => ($('more').hidden ? openEl($('more'), $('moreBtn')) : closeEl($('more'))));
$('mToc').addEventListener('click', () => openToc());
$('mSearch').addEventListener('click', () => openSearch());
$('mThemes').addEventListener('click', () => { renderThemes(); openEl($('themes'), $('moreBtn')); reader.classList.remove('chrome'); });
$('mShare').addEventListener('click', () => { closeAll(); share({ title: book.title, text: `«${book.title}»، ${book.author}`, url: location.href }); });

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

function row({ title, note, sub, n, current, k, del, color }) {
  const li = document.createElement('li');
  if (current) li.className = 'here';
  if (color) { const c = document.createElement('i'); c.className = `swatch c-${color}`; li.append(c); }
  const go = Object.assign(document.createElement('button'), { type: 'button', className: 'go' });
  const t = document.createElement('span');
  t.innerHTML = '<span class="t"></span><span class="s"></span>';
  t.firstChild.textContent = title;
  if (sub) t.lastChild.textContent = sub; else t.lastChild.remove();
  if (note) t.firstChild.after(Object.assign(document.createElement('span'), { className: 'nt', textContent: note }));
  if (color) t.firstChild.classList.add('clip');
  const num = Object.assign(document.createElement('span'), { className: 'n', textContent: fa(n) });
  go.append(t, num);
  if (current) go.setAttribute('aria-current', 'true');
  go.addEventListener('click', () => { closeAll(); jump(k); flash(k, k); });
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
  for (const b of $('toc').querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
  const list = $('tocList');
  list.textContent = '';
  if (tab === 'chapters') {
    const at = pager.chapterIndex();
    book.chapters.forEach((c, i) => list.append(row({ title: c.title, n: pager.pageOfK(c.k) + 1, current: i === at, k: c.k })));
  } else if (tab === 'marks') {
    const ms = [...marks()].sort((x, y) => x.k - y.k);
    if (!ms.length) empty(list, 'هنوز نشانکی نگذاشته‌اید', 'دکمهٔ نشانک بالای صفحه را بزنید تا این صفحه این‌جا بماند.');
    for (const m of ms) list.append(row({ title: `${m.text}…`, sub: date.format(m.at), n: pager.pageOfK(m.k) + 1, k: m.k,
      del: () => { saveMarks(marks().filter((x) => x.at !== m.at)); markState(); renderToc(); } }));
  } else {
    const hs = [...select.list()].sort((x, y) => x.a - y.a);
    if (!hs.length) empty(list, 'هنوز هایلایتی ندارید', 'روی متن نگه دارید، بخشی را انتخاب کنید و یک رنگ بزنید.');
    for (const h of hs) list.append(row({ title: h.text, note: h.note, sub: date.format(h.at), n: pager.pageOfK(h.a) + 1, k: h.a, color: h.color,
      del: () => { select.save(select.list().filter((x) => x.id !== h.id)); renderToc(); } }));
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
    go.addEventListener('click', () => { closeAll(); jump(a); flash(a, b); });
    li.append(go);
    list.append(li);
  }
}

// ---- themes and settings
const SIZES = [.8, .9, 1, 1.1, 1.2, 1.35, 1.5, 1.7, 1.9];
function renderThemes() {
  const s = settings.get(), tiles = $('tiles');
  tiles.textContent = '';
  for (const [id, name] of PAGES) {
    const t = Object.assign(document.createElement('button'), { type: 'button', className: 'tile' });
    t.dataset.tn = id;
    t.setAttribute('role', 'radio');
    t.setAttribute('aria-checked', String(pageOf(s) === id));
    t.innerHTML = '<span class="aa">آب</span><span class="nm"></span>';
    t.lastChild.textContent = name;
    t.addEventListener('click', () => { settings.set({ page: id }); renderThemes(); });
    tiles.append(t);
  }
  // Each choice is a small screen with as many lines on it as it leaves.
  $('fills').replaceChildren(...FILLS.map(([fill, name]) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', innerHTML: '<i aria-hidden="true"></i><span></span>' });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(s.fill === fill));
    b.style.setProperty('--fill', fill);
    b.lastChild.textContent = name;
    b.addEventListener('click', () => { settings.set({ fill }); renderThemes(); });
    return b;
  }));
  $('spread').hidden = s.turn === 'scroll' || !pager.wide();
  $('spread').replaceChildren(...SPREADS.map(([pages, name]) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: name });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(s.pages === pages));
    b.addEventListener('click', () => { settings.set({ pages }); renderThemes(); $('spread').querySelector('[aria-checked="true"]').focus({ preventScroll: true }); });
    return b;
  }));
  $('turnNow').textContent = TURNS.find(([id]) => id === s.turn)?.[1] ?? 'ورق زدن';
  $('turnBtn').setAttribute('aria-label', `شیوهٔ ورق زدن: ${$('turnNow').textContent}`);
  $('contrast').value = s.contrast;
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
$('contrast').addEventListener('input', (e) => settings.set({ contrast: +e.target.value }));

// Under the ways of turning: whether a turn is heard. The menu stays open, and switching it on lets it be heard once.
function soundRow() {
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'g-sound', innerHTML: '<span>صدای ورق زدن</span><span class="sw" aria-hidden="true"><i></i></span>' });
  b.setAttribute('role', 'menuitemcheckbox');
  b.setAttribute('aria-checked', String(settings.get().sound));
  b.addEventListener('click', () => {
    const sound = !settings.get().sound;
    settings.set({ sound });
    b.setAttribute('aria-checked', String(sound));
    if (sound) play(true);
  });
  return b;
}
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
    b.addEventListener('click', () => { settings.set({ [key]: id }); menu.hidden = true; renderThemes(); });
    menu.append(b);
  }
  if (key === 'turn' && s.turn !== 'scroll') menu.append(soundRow());
  menu.style.setProperty('--x', `${btn.getBoundingClientRect().left - $('themes').getBoundingClientRect().left}px`);
  menu.hidden = false;
}
$('turnBtn').addEventListener('click', (e) => choice(e.currentTarget, TURNS, 'turn'));

// ---- customise
function openLayout() {
  $('preview').textContent = textOf(book.entries, page.a, page.a + 45);
  renderCustom();
  openEl($('custom'), $('moreBtn'));
}
$('customBtn').addEventListener('click', openLayout);
// A row with a button either side of its value: [id, setting, least, most, step, how the value reads]
const STEPS = [['cMargin', 'margin', .25, 3, .25, (x) => `٪${fa(Math.round(x * 100))}`], ['cLeading', 'leading', 1.45, 2.85, .1, (x) => fa(x.toFixed(2)).replace('.', '٫')]].map(([id, key, min, max, by, say]) => {
  const out = document.createElement('output');
  const [less, more] = [[-1, '−', 'کمتر'], [1, '+', 'بیشتر']].map(([d, textContent, label]) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent });
    b.setAttribute('aria-label', `${label}: ${$(id).textContent.trim()}`);
    b.addEventListener('click', () => { settings.set({ [key]: Math.max(min, Math.min(max, +(settings.get()[key] + d * by).toFixed(2))) }); renderCustom(); });
    return b;
  });
  $(id).append(less, out, more);
  return (s) => { out.textContent = say(s[key]); less.disabled = s[key] <= min; more.disabled = s[key] >= max; };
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
  STEPS.forEach((paint) => paint(s));
  $('cJustify').setAttribute('aria-checked', String(s.justify));
}
$('cWeight').addEventListener('input', (e) => settings.set({ weight: +e.target.value }));
$('cJustify').addEventListener('click', () => { settings.set({ justify: !settings.get().justify }); renderCustom(); });
$('cReset').addEventListener('click', () => { settings.resetLayout(); renderCustom(); });
