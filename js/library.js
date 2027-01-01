// The app outside a book: four screens under one bar, and a page for each author. Home goes on with what is being read and shows the
// newest books and the best-known of each kind, the books screen holds every book there is, the library only those the reader put there, and search
// finds one. Tapping a book being read opens it where it was left; any other shows its sheet first.

import { byCount, find, formOf, kinds as kindsOf, order, prepare, tally, onHome } from './catalog.js';
import { drawCover } from './covers.js';
import { onAuthor, onMark, openBook } from './book.js';
import { onMarked, openMarked, setBooks, total } from './marked.js';
import * as goal from './goal.js';
import { add } from './own.js';
import { onPaper } from './paper.js';
import { isBusy, isKept, keep, onKept, scan } from './offline.js';
import { setIds } from './settings.js';
import { go as goTo, nameOf, slugOf, where } from './paths.js';
import { closeAll, closeEl, closed, leave, openEl } from './sheets.js';
import { frac, isAway, isDone, isMine, isReading, mineAt, pct, putAway, readAt, setMine, stop } from './shelf.js';
import * as stats from './stats.js';
import { get, onChange, set } from './store.js';
import { $, fa, toast } from './util.js';

const TITLES = { home: 'خانه', books: 'همهٔ کتاب‌ها', library: 'کتابخانهٔ من', search: 'جست‌وجو', author: 'نویسنده' };
const NOW = 5;   // books being read that get a card of their own at the top of the home screen
const ROW = 10;  // books in a row on the home screen, before the tile that leads to the rest
const BIG = matchMedia('(min-width: 1800px)');  // the same width as in library.css: the menu stands at the side
const SORTS = { books: [['known', 'معروف‌ترین'], ['new', 'تازه‌ترین'], ['title', 'عنوان'], ['author', 'نویسنده']], library: [['recent', 'تازه‌ترین'], ['title', 'عنوان'], ['author', 'نویسنده']] };
const VIEWS = [['grid', 'جلدها'], ['list', 'فهرست']];
const SHELVES = [
  ['reading', 'در حال خواندن', (b) => isReading(b.id), 'هیچ کتابی نیمه‌کاره نیست.'],
  ['done', 'تمام‌شده', (b) => isDone(b.id), 'هنوز کتابی را تمام نکرده‌اید.'],
  ['mine', 'برگزیده‌ها', (b) => isMine(b.id), 'هنوز کتابی به کتابخانه‌تان اضافه نکرده‌اید. کنار هر کتاب، دکمهٔ + را بزنید.'],
  ['own', 'فایل‌های من', (b) => b.own, ''],
  ['kept', 'دانلودشده', (b) => !b.own && isKept(b.id), 'هنوز کتابی روی این دستگاه دانلود نشده است.'],
];

// Every book, and those of the site that everyone is shown.
let books = [], site = [], tab = 'home', built = false;
let pick = null;  // what the books screen is narrowed to: { key: 'shelf', value }, or everything
let person = '';  // whose page the author screen is
let bios = {};  // library/bios.json: an author's name -> { years, place, about }
export const setBios = (b) => { bios = b; };
let asked = null;  // the order the books screen was opened in from the newest row, until the reader leaves it or chooses another
let shelf = null;  // the part of the library that is open; until one is chosen, the books being read if there are any
let kind = null;   // the subject those are narrowed to
const ledger = () => shelf === 'reading' || shelf === 'done';
const scrolls = { home: 0, books: 0, library: 0, search: 0, author: 0 };

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const icon = (id) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<use href="#${id}"/>`; return s; };
// A hidden book (catalog.js) is still there for the reader who has begun it, put it in their library or downloaded it.
const has = (b) => isReading(b.id) || isDone(b.id) || isMine(b.id) || isKept(b.id);
const recent = (a, b) => readAt(b.id) - readAt(a.id);

// ---- a book, as a front on its own or as a row
function link(b, className, ...kids) {
  const a = el('a', { className, href: b.at }, ...kids);
  a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || isReading(b.id)) return;
    e.preventDefault();
    openBook(b, a);
  });
  return a;
}
function front(b) {
  const cv = el('span', { className: 'cv' });
  drawCover(cv, b);
  cv.setAttribute('aria-hidden', 'true');
  const a = link(b, 'front', cv);
  a.setAttribute('aria-label', `${b.title}، ${b.author}`);
  return a;
}
const status = (b) => (isReading(b.id) ? pct(b.id) : isDone(b.id) ? 'تمام‌شده' : '');
function foot(b) {
  const more = el('button', { type: 'button', className: 'ib' }, icon('i-more'));
  more.setAttribute('aria-label', `گزینه‌های «${b.title}»`);
  more.addEventListener('click', () => openBook(b, more));
  const kids = [el('span', { className: 'st', textContent: status(b) })];
  if (tab === 'library' && !isKept(b.id)) {
    const dl = el('button', { type: 'button', className: `ib${isBusy(b.id) ? ' busy' : ''}` }, icon('i-cloud'));
    dl.setAttribute('aria-label', `دانلود «${b.title}»`);
    dl.addEventListener('click', async () => { if (!await keep(b.id)) toast('دانلود نشد. اینترنت را بررسی کنید'); });
    kids.push(dl);
  }
  return el('div', { className: 'ft' }, ...kids, pin(b), more);
}
function pin(b) {
  const on = isMine(b.id), p = el('button', { type: 'button', className: 'ib pin' }, icon(on ? 'i-check' : 'i-plus'));
  p.setAttribute('aria-pressed', String(on));
  p.setAttribute('aria-label', `«${b.title}» در کتابخانهٔ من`);
  p.addEventListener('click', () => {
    setMine(b.id, !on);
    toast(on ? 'از کتابخانه‌تان برداشته شد' : 'به کتابخانه‌تان اضافه شد');
    marked();
  });
  return p;
}
function item(b, view) {
  const li = el('li', {}, view === 'grid' ? front(b) : row(b), foot(b));
  li.dataset.id = b.id;
  return li;
}
// A book being read, or finished: its line opens it, and the column that says how far opens its sheet.
function read(b) {
  const at = el('button', { type: 'button', className: 'at', textContent: isDone(b.id) ? 'تمام' : pct(b.id) });
  at.setAttribute('aria-label', `${status(b)}، گزینه‌های «${b.title}»`);
  at.addEventListener('click', () => openBook(b, at));
  return el('li', {}, link(b, '', icon('i-book'), el('span', { className: 'tx' }, el('b', { textContent: b.title }), el('small', { textContent: b.author }))), at);
}
function row(b) {
  const cv = el('span', { className: 'cv' });
  drawCover(cv, b);
  cv.setAttribute('aria-hidden', 'true');
  return link(b, 'line', cv, el('span', { className: 'tx' }, el('b', { textContent: b.title }), el('small', { textContent: b.author })));
}

// ---- home
// A book being read, with where it was left; tapping it goes on from there.
function card(b) {
  const a = front(b), { say, ch, left } = stop(b.id);
  a.className = 'now';
  a.append(el('span', { className: 'tx' }, el('small', { textContent: 'ادامهٔ خواندن' }), el('b', { textContent: b.title }),
    el('span', { textContent: b.author }), ...(say ? [el('q', { textContent: say })] : []), el('i', { className: 'pg' }),
    el('small', { textContent: [ch !== b.title && ch, pct(b.id), left && `${stats.toRead(left)} مانده`].filter(Boolean).join(' · ') })));
  a.querySelector('.pg').style.setProperty('--f', frac(b.id));
  const x = el('button', { type: 'button', className: 'ib off' }, icon('i-x'));
  x.setAttribute('aria-label', `برداشتن «${b.title}» از صفحهٔ خانه`);
  x.addEventListener('click', () => askOff(b, x));
  return el('li', {}, a, x);
}
// A finger may land on the x by chance, so it asks first.
function askOff(b, x) {
  $('offText').textContent = `«${b.title}» با جایی که در آن هستید در کتابخانه‌تان می‌ماند. هر وقت دوباره بازش کنید، به اینجا برمی‌گردد.`;
  $('offYes').onclick = () => {
    const at = [...document.querySelectorAll('.nows .off')].indexOf(x);
    closeEl($('offSheet'));
    putAway(b.id);
    redraw();
    const left = document.querySelectorAll('.nows .off');
    left[Math.min(Math.max(at, 0), left.length - 1)]?.focus({ preventScroll: true });
  };
  openEl($('offSheet'), x);
  $('offYes').focus({ preventScroll: true });
}
function home() {
  const reading = books.filter((b) => isReading(b.id)).sort(recent);
  const mine = books.filter((b) => isMine(b.id) && !isReading(b.id)).sort((a, b) => mineAt(b.id) - mineAt(a.id));
  const out = [], shown = site.filter(onHome), newest = order(shown, 'new');
  const fresh = reading.filter((b) => !isAway(b.id)), was = $('homeBody').querySelector('.nows')?.scrollLeft ?? 0;
  if (fresh.length) {
    const cards = fresh.slice(0, NOW).map(card);
    if (reading.length > 1) {
      const more = el('button', { type: 'button', className: 'more' }, el('b', { textContent: 'بیشتر' }), el('small', { textContent: `${fa(reading.length)} کتاب در حال خواندن` }), icon('i-chev'));
      more.addEventListener('click', () => show('library', 'reading'));
      cards.push(el('li', {}, more));
    }
    const row = el('ul', { className: `nows${reading.length > 1 ? '' : ' one'}` }, ...cards);
    row.setAttribute('aria-label', 'ادامهٔ خواندن');
    out.push(row);
  }
  if (newest.length) out.push(strip('تازه‌ترین‌ها', newest, () => show('books', null, 'new')));
  if (mine.length) out.push(strip('کتابخانهٔ من', mine, () => show('library', 'mine')));
  // Then a row for each kind of book, the best-known first.
  for (const [value, n] of kindsOf(site)) {
    out.push(strip(value, order(shown.filter((b) => b.shelf === value), 'known'), () => show('books', { key: 'shelf', value }), n));
    out.at(-1).classList.add('kind');
  }
  const day = goal.section(reading[0], () => show('books', null));
  $('side').querySelector('.goal')?.remove();
  if (BIG.matches) $('side').prepend(day); else out.push(day);
  $('homeBody').replaceChildren(...out);
  if (was) $('homeBody').querySelector('.nows')?.scrollTo(was, 0);  // where the reader had moved the cards to
}
function strip(title, list, go, works = 0) {
  const head = el('button', { type: 'button', className: 'sec' }, el('h2', { textContent: title }), icon('i-chev'));
  head.addEventListener('click', go);
  const tiles = list.slice(0, ROW).map((b) => el('li', {}, front(b)));
  if (works > ROW) {
    const all = el('button', { type: 'button', className: 'all' }, el('b', { textContent: 'همه' }), el('span', { textContent: title }), el('small', { textContent: `${fa(works)} کتاب` }), icon('i-chev'));
    all.addEventListener('click', go);
    tiles.push(el('li', {}, all));
  }
  const s = el('section', {}, head, el('ul', { className: 'strip' }, ...tiles));
  s.style.setProperty('--c', Math.min(tiles.length, ROW));  // how many of a large monitor's ten columns it takes
  return s;
}
// A mouse has no sideways swipe, so it takes a row and pulls it along; letting go does not open the book under it.
function drag(e) {
  const row = e.target.closest('.strip, .nows');
  if (!row || e.button || row.scrollWidth <= row.clientWidth || matchMedia('(pointer: coarse)').matches) return;
  const x = e.clientX, from = row.scrollLeft;
  const move = (m) => {
    if (!m.buttons) { end(); return; }
    if (!row.classList.contains('dragged') && Math.abs(m.clientX - x) < 6) return;
    row.classList.add('dragged');
    row.scrollLeft = from - (m.clientX - x);
  };
  const end = () => {
    removeEventListener('mousemove', move);
    removeEventListener('mouseup', end);
    if (!row.classList.contains('dragged')) return;
    row.classList.remove('dragged');
    const stop = (c) => { c.preventDefault(); c.stopPropagation(); };
    addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', stop, { capture: true }));
  };
  addEventListener('mousemove', move);
  addEventListener('mouseup', end);
}

// ---- every book, and the reader's own library
const viewOf = () => (get('libView') === 'list' ? 'list' : 'grid');
function fill(ul, list, view = viewOf()) {
  ul.className = `books ${view}`;
  ul.replaceChildren(...list.map((b) => item(b, view)));
}
const bookSort = () => asked ?? get('bookSort', 'known');
function all() {
  const list = pick ? find(site, { by: pick }) : site;
  $('shelfNow').textContent = pick?.value ?? 'همهٔ نویسندگان و دسته‌ها';
  $('shelfN').textContent = `${fa(list.length)} کتاب`;
  fill($('books'), order(list, bookSort()));
}
// ---- an author: the name, a few words about them, and their books, the best-known first
function author() {
  const by = { key: 'author', value: person }, { years, place, about } = bios[person] ?? {};
  let list = find(site, { by });
  // The link to an author whose books are all hidden goes on leading to them.
  if (!list.length) list = find(books.filter((b) => !b.own), { by });
  $('auName').textContent = person;
  $('auMeta').textContent = [years, place].filter(Boolean).join(' · ');
  $('auAbout').textContent = about ?? '';
  $('auN').textContent = `${fa(list.length)} کتاب`;
  fill($('auBooks'), order(list, 'known'), 'grid');
}
function library() {
  if (shelf === 'own' && !books.some((b) => b.own)) shelf = null;
  shelf ??= books.some((b) => isReading(b.id)) ? 'reading' : 'mine';
  const sort = get('libSort', 'recent'), [, , holds, none] = SHELVES.find((s) => s[0] === shelf);
  const every = books.filter((b) => holds(b)), kinds = ledger() ? kindsOf(every).map(([name]) => name) : [];
  if (!kinds.includes(kind)) kind = null;
  const list = kind ? every.filter((b) => b.shelf === kind) : every;
  const latest = (b) => Math.max(readAt(b.id), shelf === 'mine' ? mineAt(b.id) : 0);
  const sorted = sort === 'recent' ? order(list, 'known').sort((a, b) => latest(b) - latest(a)) : order(list, sort);
  if (ledger()) { $('mine').className = 'books reads'; $('mine').replaceChildren(...sorted.map(read)); } else fill($('mine'), sorted);
  $('libKind').hidden = kinds.length < 2;
  $('libKind').replaceChildren(...[null, ...kinds].map((name) => {
    const b = el('button', { type: 'button', textContent: name ?? 'همه' });
    b.setAttribute('aria-pressed', String(name === kind));
    b.addEventListener('click', () => { kind = name; library(); });
    return b;
  }));
  $('libSeg').replaceChildren(...SHELVES.filter(([key]) => key !== 'own' || books.some((b) => b.own)).map(([key, name]) => {
    const b = el('button', { type: 'button', textContent: name });
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(key === shelf));
    b.addEventListener('click', () => show('library', key));
    return b;
  }));
  $('markedBtn').hidden = !total();
  $('statsBtn').hidden = !stats.any();
  $('statsBtnN').textContent = `این هفته: ${stats.week()}`;
  $('markedBtnN').textContent = fa(total());
  $('emptyText').textContent = none;
  $('empty').hidden = list.length > 0;
}
// After a download or a mark only the line under each front changes, so no cover flickers.
function refoot() {
  for (const li of $({ books: 'books', author: 'auBooks' }[tab] ?? 'mine').children) li.lastElementChild.replaceWith(foot(books.find((b) => b.id === li.dataset.id)));
}
const redraw = () => { if (!$('lib').hidden) DRAW[tab](); };
const marked = () => (tab === 'books' || tab === 'author' ? refoot() : redraw());

function menu(ul, items, now, choose) {
  ul.replaceChildren(...items.map(([id, name]) => {
    const b = el('button', { type: 'button', textContent: name }, icon('i-check'));
    b.setAttribute('role', 'menuitemradio');
    b.setAttribute('aria-checked', String(id === now));
    b.addEventListener('click', () => { closeAll(); choose(id); redraw(); });
    return b;
  }));
}
function openSort() {
  const key = tab === 'books' ? 'bookSort' : 'libSort';
  $('mView').hidden = tab === 'library' && ledger();
  menu($('mView'), VIEWS, viewOf(), (v) => set('libView', v));
  menu($('mSort'), SORTS[tab], tab === 'books' ? bookSort() : get(key, SORTS[tab][0][0]), (v) => { if (tab === 'books') asked = null; set(key, v); });
  openEl($('sortMenu'), $('sortBtn'));
}

function shelfRow(to, name, n) {
  const go = el('button', { type: 'button', className: 'go' }, el('span', { className: 't', textContent: name }), el('span', { className: 'n', textContent: fa(n) }));
  go.addEventListener('click', () => {
    if (to?.key === 'author') { leave(pageOf(to.value)); return; }
    closeEl($('shelves')); closed(() => show('books', to));
  });
  const here = !$('shelves').hidden && (pick?.key ?? null) === (to?.key ?? null) && (pick?.value ?? null) === (to?.value ?? null);
  return el('li', { className: here ? 'here' : '' }, go);
}
const names = (key) => (key === 'shelf' ? kindsOf(site) : byCount(tally(site, key))).map(([value, n]) => shelfRow({ key, value }, value, n));
const everyName = () => [el('li', { className: 'cap', textContent: 'نویسندگان' }), ...names('author'), el('li', { className: 'cap', textContent: 'دسته‌ها' }), ...names('shelf')];
export function openShelves() {
  openEl($('shelves'), $('shelfBtn'), '/shelves');
  $('shelfList').replaceChildren(shelfRow(null, 'همهٔ کتاب‌ها', site.length), ...everyName());
}

// ---- search
function search() {
  const q = $('q').value.trim(), hits = q ? order(find(books.filter((b) => !b.hidden || has(b)), { q }), 'known', q) : [];
  $('qClear').hidden = !q;
  $('found').replaceChildren(...(q ? hits.map((b) => item(b, 'list')) : everyName()));
  $('found').className = q ? 'books list' : 'rows';
  $('none').hidden = !q || hits.length > 0;
}

// ---- moving between the screens
const AT = { home: '/', books: '/books', library: '/my-library', search: '/search' };
const pageOf = (name) => (slugOf(name) ? `/${slugOf(name)}` : `/books?${new URLSearchParams({ author: name })}`);
export let address = '';  // of the screen in view, without the sheet that may be over it
const DRAW = { home, books: all, library, search, author };
// `at` is what the screen is to show: for the books a subject (null for all), for the library its part, for an author the name;
// `sort` is an order for the books other than the reader's own choice.
export function show(to, at, sort = null) {
  const again = to === tab && !$('lib').hidden, chosen = at !== undefined;
  if (!$('lib').hidden) scrolls[tab] = scrollY;
  if (chosen) { if (to === 'books') { pick = at; asked = sort; } else if (to === 'author') person = at; else shelf = at; scrolls[to] = 0; }
  if (to !== 'author') scrolls.author = 0;  // each visit to an author begins at the name
  tab = to;
  for (const v of Object.keys(TITLES)) {
    $(`v-${v}`).hidden = v !== to;
    const b = $('tabs').querySelector(`[data-to="${v}"]`);
    if (!b) continue;
    if (v === to) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  $('lTitle').lastElementChild.textContent = to === 'home' ? 'کتاب جیبی' : TITLES[to];
  $('lTitle').classList.toggle('name', to === 'home');
  $('gear').hidden = to !== 'home';
  $('look').hidden = to === 'author';
  $('auClose').hidden = to !== 'author';
  $('sortBtn').hidden = !SORTS[to];
  document.title = to === 'home' ? 'کتاب جیبی' : `${to === 'author' ? person : TITLES[to]} · کتاب جیبی`;
  DRAW[to]();
  // Tabs are not steps to go back through: each takes the place of the one before in the address.
  const by = to === 'books' && pick;
  address = to === 'author' ? pageOf(person) : AT[to] + (by ? `?${new URLSearchParams({ [by.key]: by.value })}` : '');
  if (address !== where()) history.replaceState(history.state, '', address);
  scrollTo(0, again && !chosen ? 0 : scrolls[to]);
}

function build() {
  built = true;
  for (const b of $('tabs').querySelectorAll('[data-to]')) b.addEventListener('click', () => {
    const to = b.dataset.to, again = tab === to;
    // The bar's own button always leads to every book, and once more to the library's first part.
    show(to, to === 'books' ? (pick || asked || again ? null : undefined) : again && to === 'library' ? null : undefined);
    if (again && to === 'search') $('q').focus();
  });
  $('homeBody').addEventListener('mousedown', drag);
  $('homeBody').addEventListener('dragstart', (e) => e.preventDefault());
  $('sortBtn').addEventListener('click', () => ($('sortMenu').hidden ? openSort() : closeEl($('sortMenu'))));
  $('shelfBtn').addEventListener('click', openShelves);
  $('emptyGo').addEventListener('click', () => show('books', null));
  $('q').addEventListener('input', search);
  $('qForm').addEventListener('submit', (e) => { e.preventDefault(); $('q').blur(); });
  $('qClear').addEventListener('click', () => { $('q').value = ''; search(); $('q').focus(); });
  $('ownBtn').addEventListener('click', () => { if (!$('ownBtn').classList.contains('busy')) $('ownFile').click(); });
  $('ownFile').addEventListener('change', bring);
  $('markedBtn').addEventListener('click', () => openMarked($('markedBtn')));
  onMarked(redraw);
  $('statsBtn').addEventListener('click', () => stats.openStats($('statsBtn')));
  stats.onStats(redraw);
  goal.onGoal(redraw);
  BIG.addEventListener('change', redraw);
  onPaper(redraw);
  onMark(marked);
  onAuthor((to) => (!$('lib').hidden && to === address ? closeAll() : leave(to)));
  $('auClose').addEventListener('click', () => { if (history.state?.in) history.back(); else goTo('/', true); });
  onKept(() => { if (tab === 'library') { if (shelf === 'kept') redraw(); else if (!ledger()) refoot(); } });
  onChange(redraw);
}

// ---- the reader's own books
const WHY = {
  locked: 'این کتاب قفل دارد (DRM) و باز نمی‌شود', large: 'این فایل خیلی بزرگ است', empty: 'در این فایل متنی پیدا نشد',
  old: 'مرورگرتان قدیمی است. آن را به‌روز کنید', epub: 'این فایل EPUB سالم نیست',
};
async function bring() {
  const file = $('ownFile').files[0], b = $('ownBtn');
  $('ownFile').value = '';
  if (!file || b.classList.contains('busy')) return;
  b.classList.add('busy');
  $('ownBtnN').textContent = 'در حال آماده کردن…';
  try {
    const { id, had } = await add(file);
    if (had) toast('این کتاب را قبلاً اضافه کرده‌اید');
    const it = books.find((x) => x.id === id);
    if (tab !== 'library' || $('lib').hidden || !it) { if (!had) toast('کتاب اضافه شد'); return; }  // gone elsewhere in the meantime
    show('library', 'own');
    openBook(it, b);
  } catch (e) {
    console.error(e);
    toast(WHY[e.why] ?? (e.name === 'QuotaExceededError' ? 'روی این دستگاه جا نیست' : 'کتاب اضافه نشد'));
  } finally { b.classList.remove('busy'); $('ownBtnN').textContent = 'فایل EPUB'; }
}

// The app's address opened, or a book just closed: draws the screen the address names, or the one last left.
export function open(list) {
  if (!built) build();
  take(list);
  const url = new URL(where(), location.origin), p = url.searchParams, name = nameOf(url.pathname.slice(1)) ?? p.get('author'), kindOf = p.get('shelf');
  const to = name ? 'author' : kindOf ? 'books' : Object.keys(AT).find((k) => AT[k] === url.pathname) ?? 'home';
  const other = name ? name !== person : kindOf && formOf(kindOf) !== pick?.value;
  const at = name && other ? 0 : scrolls[to];
  show(to, other ? (name ?? { key: 'shelf', value: formOf(kindOf) }) : undefined);
  scrollTo(0, at);
  scan();
}
function take(list) {
  books = prepare(list);
  site = books.filter((b) => !b.own && !b.hidden);
  setIds(site.map((b) => b.id));
  setBooks(books);
  stats.setBooks(books);
}
// The list changed under the screen in view.
export function renew(list) { take(list); redraw(); }
export const hide = () => { scrolls[tab] = scrollY; };
