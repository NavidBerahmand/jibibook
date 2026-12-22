// The app outside a book: three screens under one bar. Home goes on with what is being read, the library holds every
// book, search finds one. Tapping a book being read opens it where it was left; any other shows its sheet first.

import { find, order, prepare, tally, byCount } from './catalog.js';
import { coverHTML } from './covers.js';
import { onMark, openBook } from './book.js';
import { isBusy, isKept, keep, onKept, scan } from './offline.js';
import { setIds } from './settings.js';
import { closeAll, closeEl, closed, openEl } from './sheets.js';
import { isDone, isReading, isWanted, pct, readAt, wantedAt } from './shelf.js';
import { get, onChange, set } from './store.js';
import { $, fa, toast } from './util.js';

const TITLES = { home: 'خانه', library: 'کتابخانه', search: 'جست‌وجو' };
const ROW = 12;  // books in a row on the home screen, before «همه»
const SORTS = [['recent', 'تازه‌خوانده'], ['title', 'عنوان'], ['author', 'نویسنده']];
const VIEWS = [['grid', 'جلدها'], ['list', 'فهرست']];
const SHELVES = [
  ['all', 'همهٔ کتاب‌ها', 'i-books', () => true],
  ['reading', 'در حال خواندن', 'i-open', (b) => isReading(b.id)],
  ['want', 'می‌خواهم بخوانم', 'i-plus', (b) => isWanted(b.id)],
  ['done', 'تمام‌شده', 'i-done', (b) => isDone(b.id)],
  ['kept', 'دانلودشده', 'i-kept', (b) => isKept(b.id)],
];

let books = [], tab = 'home', built = false;
let pick = { key: 'all', value: null };  // the collection open in the library: a shelf, an author or a subject
const scrolls = { home: 0, library: 0, search: 0 };

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const icon = (id) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<use href="#${id}"/>`; return s; };
const recent = (a, b) => readAt(b.id) - readAt(a.id);

// ---- a book, as a front on its own or as a row
function link(b, className, ...kids) {
  const a = el('a', { className, href: `#book-${b.id}` }, ...kids);
  a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || isReading(b.id)) return;
    e.preventDefault();
    openBook(b, a);
  });
  return a;
}
function front(b) {
  const cv = el('span', { className: 'cv', innerHTML: coverHTML(b) });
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
  if (!isKept(b.id)) {
    const dl = el('button', { type: 'button', className: `ib${isBusy(b.id) ? ' busy' : ''}` }, icon('i-cloud'));
    dl.setAttribute('aria-label', `دانلود «${b.title}»`);
    dl.addEventListener('click', async () => { if (!await keep(b.id)) toast('دانلود نشد. اینترنت را بررسی کنید'); });
    kids.push(dl);
  }
  return el('div', { className: 'ft' }, ...kids, more);
}
function item(b, view) {
  const li = el('li', {}, view === 'grid' ? front(b) : row(b), foot(b));
  li.dataset.id = b.id;
  return li;
}
function row(b) {
  const cv = el('span', { className: 'cv', innerHTML: coverHTML(b) });
  cv.setAttribute('aria-hidden', 'true');
  return link(b, 'line', cv, el('span', { className: 'tx' }, el('b', { textContent: b.title }), el('small', { textContent: b.author })));
}

// ---- home
function home() {
  const reading = books.filter((b) => isReading(b.id)).sort(recent), [now, ...rest] = reading;
  const wanted = books.filter((b) => isWanted(b.id) && !isReading(b.id)).sort((a, b) => wantedAt(b.id) - wantedAt(a.id));
  const out = [];
  if (now) {
    const a = front(now);
    a.className = 'now';
    a.append(el('span', { className: 'tx' }, el('small', { textContent: 'ادامهٔ خواندن' }), el('b', { textContent: now.title }),
      el('span', { textContent: now.author }), el('i', { className: 'pg' }), el('small', { textContent: `${pct(now.id)} خوانده شده` })));
    a.querySelector('.pg').style.setProperty('--f', get('progress')[now.id].frac);
    out.push(a);
  }
  if (rest.length) out.push(strip('کتاب‌های نیمه‌خوانده', rest, { key: 'reading' }));
  if (wanted.length) out.push(strip('می‌خواهم بخوانم', wanted, { key: 'want' }));
  // Then what there is to begin, an author at a time; a joint or translated book is listed with its best-known name.
  const fresh = books.filter((b) => !isReading(b.id) && !isWanted(b.id) && !isDone(b.id)), seen = new Set();
  for (const [author] of byCount(tally(books, 'author'))) {
    const own = fresh.filter((b) => !seen.has(b.id) && b.authors.includes(author));
    own.forEach((b) => seen.add(b.id));
    if (own.length) out.push(strip(author, own, { key: 'author', value: author }));
  }
  $('homeBody').replaceChildren(...out);
}
function strip(title, list, to) {
  const head = el('button', { type: 'button', className: 'sec' }, el('h2', { textContent: title }), icon('i-chev'));
  head.addEventListener('click', () => show('library', to));
  return el('section', {}, head, el('ul', { className: 'strip' }, ...list.slice(0, ROW).map((b) => el('li', {}, front(b)))));
}

// ---- the library
const shelfOf = () => SHELVES.find((s) => s[0] === pick.key);
const held = (key, value) => (SHELVES.find((s) => s[0] === key) ? books.filter(SHELVES.find((s) => s[0] === key)[3]) : find(books, { by: { key, value } }));
function library() {
  const sort = get('libSort', 'recent'), view = get('libView') === 'list' ? 'list' : 'grid';
  const list = held(pick.key, pick.value);
  const sorted = sort === 'recent' ? order(list, 'lib').sort(recent) : order(list, sort);
  $('shelfNow').textContent = pick.value ?? shelfOf()[1];
  $('shelfN').textContent = `${fa(list.length)} کتاب`;
  $('books').className = `books ${view}`;
  $('books').replaceChildren(...sorted.map((b) => item(b, view)));
  $('empty').hidden = list.length > 0;
}
// After a download or a mark only the line under each front changes, so no cover flickers.
function refoot() {
  for (const li of $('books').children) li.lastElementChild.replaceWith(foot(books.find((b) => b.id === li.dataset.id)));
}

function menu(ul, items, now, choose) {
  ul.replaceChildren(...items.map(([id, name]) => {
    const b = el('button', { type: 'button', textContent: name }, icon('i-check'));
    b.setAttribute('role', 'menuitemradio');
    b.setAttribute('aria-checked', String(id === now));
    b.addEventListener('click', () => { closeAll(); choose(id); library(); });
    return b;
  }));
}
function openSort() {
  menu($('mView'), VIEWS, get('libView') === 'list' ? 'list' : 'grid', (v) => set('libView', v));
  menu($('mSort'), SORTS, get('libSort', 'recent'), (v) => set('libSort', v));
  openEl($('sortMenu'), $('sortBtn'));
}

function shelfRow(key, value, name, ico, n) {
  const go = el('button', { type: 'button', className: 'go' }, ...(ico ? [icon(ico)] : []), el('span', { className: 't', textContent: name }), el('span', { className: 'n', textContent: fa(n) }));
  go.addEventListener('click', () => { closeEl($('shelves')); closed(() => show('library', { key, value })); });
  const li = el('li', { className: !$('shelves').hidden && pick.key === key && (pick.value ?? null) === (value ?? null) ? 'here' : '' }, go);
  return li;
}
const names = (key) => byCount(tally(books, key)).map(([name, n]) => shelfRow(key, name, name, null, n));
function openShelves() {
  openEl($('shelves'), $('shelfBtn'));
  $('shelfList').replaceChildren(...SHELVES.map(([key, name, ico]) => shelfRow(key, null, name, ico, held(key).length)),
    el('li', { className: 'cap', textContent: 'نویسندگان' }), ...names('author'), el('li', { className: 'cap', textContent: 'موضوع‌ها' }), ...names('shelf'));
}

// ---- search
function search() {
  const q = $('q').value.trim(), hits = q ? order(find(books, { q }), 'lib', q) : [];
  $('qClear').hidden = !q;
  $('found').replaceChildren(...(q ? hits.map((b) => item(b, 'list'))
    : [el('li', { className: 'cap', textContent: 'نویسندگان' }), ...names('author'), el('li', { className: 'cap', textContent: 'موضوع‌ها' }), ...names('shelf')]));
  $('found').className = q ? 'books list' : 'rows';
  $('none').hidden = !q || hits.length > 0;
}

// ---- moving between the screens
const DRAW = { home, library, search };
export function show(to, shelf) {
  const again = to === tab && !$('lib').hidden;
  if (!$('lib').hidden) scrolls[tab] = scrollY;
  if (shelf) { pick = { value: null, ...shelf }; scrolls.library = 0; }
  tab = to;
  for (const v of Object.keys(TITLES)) {
    $(`v-${v}`).hidden = v !== to;
    const b = $('tabs').querySelector(`[data-to="${v}"]`);
    if (v === to) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  $('lTitle').lastElementChild.textContent = to === 'home' ? 'کتاب جیبی' : TITLES[to];
  $('lTitle').classList.toggle('name', to === 'home');
  $('gear').hidden = to !== 'home';
  $('sortBtn').hidden = to !== 'library';
  document.title = to === 'home' ? 'کتاب جیبی' : `${TITLES[to]} · کتاب جیبی`;
  DRAW[to]();
  // Tabs are not steps to go back through: each takes the place of the one before in the address.
  const q = to === 'library' && pick.value ? `?${new URLSearchParams({ [pick.key]: pick.value })}` : '';
  if (`#${to}${q}` !== location.hash) history.replaceState(history.state, '', `#${to}${q}`);
  scrollTo(0, again && !shelf ? 0 : scrolls[to]);
}

function build() {
  built = true;
  for (const b of $('tabs').querySelectorAll('[data-to]')) b.addEventListener('click', () => {
    const again = tab === b.dataset.to;
    show(b.dataset.to, again && tab === 'library' ? { key: 'all' } : undefined);
    if (again && tab === 'search') $('q').focus();
  });
  $('sortBtn').addEventListener('click', () => ($('sortMenu').hidden ? openSort() : closeEl($('sortMenu'))));
  $('shelfBtn').addEventListener('click', openShelves);
  $('q').addEventListener('input', search);
  $('qForm').addEventListener('submit', (e) => { e.preventDefault(); $('q').blur(); });
  $('qClear').addEventListener('click', () => { $('q').value = ''; search(); $('q').focus(); });
  const redraw = () => { if (!$('lib').hidden) DRAW[tab](); };
  onMark(() => (tab === 'library' && pick.key !== 'done' && pick.key !== 'want' ? refoot() : redraw()));
  onKept(() => { if (tab === 'library' && pick.key !== 'kept') refoot(); else if (tab !== 'home') redraw(); });
  onChange(redraw);
}

// The app's address opened, or a book just closed: draws the screen the address names, or the one last left.
export function open(list) {
  if (!built) build();
  books = order(prepare(list), 'lib');
  setIds(books.map((b) => b.id));
  const [, to, query] = location.hash.match(/^#(home|library|search)(?:\?(.*))?$/) ?? [];
  const p = new URLSearchParams(query ?? ''), key = ['author', 'shelf'].find((k) => p.get(k));
  const at = scrolls[to ?? tab];
  show(to ?? tab, key && p.get(key) !== pick.value ? { key, value: p.get(key) } : undefined);
  scrollTo(0, at);
  scan();
}
export const hide = () => { scrolls[tab] = scrollY; };
