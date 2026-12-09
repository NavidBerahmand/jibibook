// The library page, laid out as a book is: a title page with the search field, the subjects as its contents, the
// books as flat fronts (or as a list), and an index of authors, subjects and publishers. Nothing here depends on
// how many books there are: subjects, index and counts all come from the catalogue.

import { get, set } from './store.js';
import { coverHTML } from './covers.js';
import { createDetail } from './detail.js';
import { prepare, find, order, tally, byName, byCount, initial } from './catalog.js';
import { $, fa } from './util.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 767px)');
const PAGE = 60;  // books listed at first, and added by each «نمایش … کتاب دیگر»
const TABS = 7;   // subjects that get a tab of their own; the index holds them all
const LETTERS = 60;  // an index with more names than this is read one letter at a time
const RESUME = 3;  // books being read that the title page offers to go on with
const SORTS = [['lib', 'پیش‌فرض'], ['title', 'عنوان'], ['author', 'نویسنده'], ['year', 'سال چاپ']];
const VIEWS = [['grid', 'جلد'], ['list', 'فهرست']];
const INDEXES = [['author', 'نویسندگان'], ['shelf', 'موضوع‌ها'], ['publisher', 'ناشران']];
const KIND = { author: 'نویسنده', publisher: 'ناشر' };

let books = [], hits = [], detail = null, built = false, opener = null, after = null, leftAt = 0, noteTimer = 0;
// What is listed: a search, a subject, and one author or publisher (by = { key, value }) picked from the index.
const state = { q: '', shelf: null, by: null, sort: 'lib', view: 'grid', shown: PAGE, index: 'author', letter: null };

const progress = (b) => get('progress', {})[b.id]?.frac;
const pct = (f) => `٪${fa(Math.round(f * 100))}`;
const num = (n) => fa(n.toLocaleString('en-US')).replace(/,/g, '٬');
const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const glide = () => (reduce.matches ? 'auto' : 'smooth');
const go = (patch) => { Object.assign(state, { shown: PAGE }, patch); render(); };

// ---- a row of boxed labels, a red block sliding under the chosen one. items: [value, label, count?]
function segment(nav, items, active, pick) {
  const key = items.map((i) => i[0]).join('\n');
  if (nav.dataset.key !== key) {  // rebuilt only when the labels change, so a focused one keeps the focus
    nav.dataset.key = key;
    nav.querySelectorAll('button').forEach((x) => x.remove());
    nav.append(...items.map(([value, label, count]) => {
      const btn = el('button', { type: 'button', className: 'lbl' }, label, ...(count == null ? [] : [el('i')]));
      btn.addEventListener('click', () => pick(value));
      return btn;
    }));
  }
  nav.querySelectorAll('button').forEach((btn, i) => {
    const [value, , count] = items[i];
    btn.setAttribute('aria-pressed', value === active);
    if (count != null) btn.lastChild.textContent = fa(count);
    btn.classList.toggle('none', count === 0);
  });
  slide(nav);
}
function slide(nav) {
  const on = nav.querySelector('[aria-pressed="true"]'), ind = nav.querySelector('.ind');
  ind.style.opacity = on ? 1 : 0;
  if (!on) return;
  const r = on.getBoundingClientRect(), n = nav.getBoundingClientRect();  // not offsetWidth: a label's width is rarely a whole pixel
  Object.assign(ind.style, { width: `${r.width}px`, height: `${r.height}px`, transform: `translate(${r.left - n.left}px,${r.top - n.top}px)` });
}

// ---- the title page's figures
function stats() {
  const pages = books.reduce((n, b) => n + (b.pages || 0), 0);
  $('stats').replaceChildren(...[[books.length, 'کتاب'], [tally(books, 'author').size, 'نویسنده'], [pages, 'صفحه']]
    .map(([n, unit]) => el('span', {}, el('b', { textContent: num(n) }), ` ${unit}`)));
}

// ---- the books being read, the last one opened first: each is one step from where it was left
function resume() {
  const p = get('progress', {});
  const open = books.filter((b) => p[b.id]?.frac > 0 && p[b.id].frac < 1).sort((a, b) => (p[b.id].at ?? 0) - (p[a.id].at ?? 0)).slice(0, RESUME);
  $('resume').hidden = !open.length;
  $('resume').replaceChildren('ادامهٔ خواندن', ...open.map((b) => el('a', { className: 'box', href: `#book-${b.id}` }, el('span', { textContent: b.title }), el('i', { textContent: pct(p[b.id].frac) }))));
}

// ---- the books
function render() {
  const pool = find(books, { q: state.q, by: state.by });  // before the subject, so each tab can say how many it holds
  hits = order(state.shelf ? pool.filter((b) => b.shelf === state.shelf) : pool, state.sort, state.q);
  subjects(pool);
  $('found').textContent = state.q || state.shelf || state.by ? `${num(hits.length)} کتاب` : 'همهٔ کتاب‌ها';
  $('chip').hidden = !state.by;
  if (state.by) $('chip').firstChild.textContent = `${KIND[state.by.key]}: ${state.by.value}`;
  $('qClear').hidden = !state.q;
  $('sort').value = state.sort;
  $('sortNow').textContent = SORTS.find((s) => s[0] === state.sort)[1];
  segment($('views'), VIEWS, state.view, (view) => { set('libView', view); state.view = view; render(); });
  const list = $('books'), fresh = !$('lib').classList.contains('ready');
  list.className = `books ${state.view}${fresh ? ' rise' : ''}`;  // the first books rise onto the page, one after another
  list.replaceChildren(...hits.slice(0, state.shown).map(item));
  if (fresh) [...list.children].slice(0, 24).forEach((li, i) => li.style.setProperty('--i', i));
  $('empty').hidden = hits.length > 0;
  rest();
  mark();
  note();
}

function subjects(pool) {
  const all = byCount(tally(books, 'shelf')), held = tally(pool, 'shelf');
  const top = all.slice(0, TABS).map(([name]) => name);
  if (state.shelf && !top.includes(state.shelf)) top.push(state.shelf);
  const items = [[null, 'همه', pool.length], ...top.map((name) => [name, name, held.get(name) ?? 0])];
  if (all.length > top.length) items.push(['+', 'بیشتر']);
  segment($('tabs'), items, state.shelf, (v) => (v === '+' ? openIndex('shelf') : go({ shelf: v })));
}

function item(b) {
  const f = progress(b), grid = state.view === 'grid';
  const a = el('a', { href: `#book-${b.id}`, className: grid ? 'bk' : 'rw' });
  a.innerHTML = `<span class="cv" aria-hidden="true">${coverHTML(b)}</span>`;  // the caption says the same to a screen reader
  const title = el('b', { textContent: b.title }), author = el('small', { textContent: b.author });
  if (grid) a.append(title, author, ...(f ? [el('span', { className: 'lbl bk-p', textContent: `خوانده‌شده ${pct(f)}` })] : []));
  else a.append(el('span', { className: 'rw-t' }, title, author), el('span', { className: 'rw-s', textContent: b.shelf ?? '' }),
    el('span', { className: 'rw-p', textContent: [b.publisher, b.year && fa(b.year)].filter(Boolean).join('، ') }),
    el('span', { className: 'rw-n', textContent: f ? pct(f) : `${fa(b.pages)} صفحه` }));
  a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;  // a new tab or window goes straight to the book
    e.preventDefault();
    opener = a; after = null;
    detail.open(b, () => { const r = a.firstChild.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height } : null; });
  });
  return el('li', {}, a);
}

function rest() {
  const n = hits.length - state.shown;
  $('more').hidden = n <= 0;
  if (n > 0) $('more').textContent = `نمایش ${num(Math.min(PAGE, n))} کتاب دیگر`;
}
function more() {
  const from = state.shown;
  state.shown += PAGE;
  $('books').append(...hits.slice(from, state.shown).map(item));
  rest();
}

// ---- the index
function index() {
  const lists = Object.fromEntries(INDEXES.map(([key]) => [key, byName(tally(books, key))]));
  const tabs = INDEXES.filter(([key]) => lists[key].length);
  if (!lists[state.index]?.length) state.index = tabs[0]?.[0];
  const all = lists[state.index] ?? [];
  const letters = all.length > LETTERS ? [...new Set(all.map(([name]) => initial(name)))] : [];
  if (letters.length && !letters.includes(state.letter)) state.letter = letters[0];
  $('index').hidden = !tabs.length;
  $('ixLetters').hidden = !letters.length;
  segment($('ixTabs'), tabs.map(([key, label]) => [key, label, lists[key].length]), state.index, (key) => { state.index = key; index(); });
  segment($('ixLetters'), letters.map((l) => [l, l]), state.letter, (letter) => { state.letter = letter; index(); });
  $('ixList').replaceChildren(...all.filter(([name]) => !letters.length || initial(name) === state.letter).map(([name, n]) => {
    const btn = el('button', { type: 'button' }, el('span', { textContent: name }), el('i'), el('b', { textContent: fa(n) }));
    btn.dataset.name = name;
    btn.addEventListener('click', () => choose(state.index, name));
    return el('li', {}, btn);
  }));
  mark();
}
// The entry the books above are listed by, if it is in the open index.
function mark() {
  const now = state.index === 'shelf' ? state.shelf : state.by?.key === state.index ? state.by.value : null;
  for (const btn of $('ixList').querySelectorAll('button')) btn.setAttribute('aria-current', btn.dataset.name === now);
}
function openIndex(key) {
  state.index = key;
  index();
  $('index').scrollIntoView({ behavior: glide() });
}
// Lists the books of one subject, author or publisher, from the top.
function choose(key, value) {
  $('q').value = '';
  go(key === 'shelf' ? { q: '', shelf: value, by: null } : { q: '', shelf: null, by: { key, value } });
  $('catalog').scrollIntoView({ behavior: glide() });
}

// ---- a book's page
function fill(b) {
  const f = progress(b);
  $('dSub').replaceChildren(...b.authors.flatMap((name, i) => {
    const btn = el('button', { type: 'button', textContent: name, title: `همهٔ کتاب‌های ${name}` });
    btn.addEventListener('click', () => { after = () => choose('author', name); detail.close(); });
    return i ? ['، ', btn] : [btn];
  }));
  $('dTitle').textContent = b.title;
  $('dMeta').textContent = [b.shelf, b.publisher, b.year && `چاپ ${fa(b.year)}`, `${fa(b.pages)} صفحه`].filter(Boolean).join(' · ');
  $('dBlurb').textContent = b.blurb ?? '';
  $('dCredit').textContent = b.naskban ? 'اسکن از نسکبان؛ متن با Ketab OCR خوانده شده و هر کلمه به اسکن صفحه‌اش راه دارد.' : 'متن با Ketab OCR خوانده شده و هر کلمه به اسکن صفحه‌اش راه دارد.';
  const read = $('dRead');
  read.href = `#book-${b.id}`;
  read.lastChild.textContent = f ? `ادامهٔ خواندن · ${pct(f)}` : 'شروع خواندن';
}

// ---- the address carries what is listed (#library?q=…&shelf=…&author=…), so one author's books can be linked to
function recall() {
  const p = new URLSearchParams(location.hash.split('?')[1] ?? '');
  const key = Object.keys(KIND).find((k) => p.get(k));
  Object.assign(state, { q: p.get('q') ?? '', shelf: p.get('shelf') || null, by: key ? { key, value: p.get(key) } : null });
}
function note() {
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => {
    if ($('lib').hidden || location.hash.startsWith('#book-')) return;
    const p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.shelf) p.set('shelf', state.shelf);
    if (state.by) p.set(state.by.key, state.by.value);
    const query = String(p), hash = query ? `#library?${query}` : '#library';
    if (hash === location.hash || (!query && !location.hash.includes('?'))) return;
    try { history.replaceState(null, '', hash); } catch {}  // Safari allows only so many a minute
  }, 400);
}

function build() {
  built = true;
  const lib = $('lib'), q = $('q');
  if (get('libView') === 'list') state.view = 'list';
  detail = createDetail({ el: $('detail'), art: $('dArt'), fill, onClosed: () => { opener?.focus({ preventScroll: true }); after?.(); after = null; } });
  $('sort').append(...SORTS.map(([value, label]) => el('option', { value, textContent: label })));
  $('sort').addEventListener('change', (e) => go({ sort: e.target.value }));
  q.addEventListener('input', () => go({ q: q.value.trim() }));
  // On a phone the field goes up under the header, so the keyboard leaves room for what it finds.
  q.addEventListener('focus', () => { if (narrow.matches) $('qForm').scrollIntoView({ behavior: glide(), block: 'start' }); });
  $('qForm').addEventListener('submit', (e) => { e.preventDefault(); q.blur(); });
  $('qClear').addEventListener('click', () => { q.value = ''; go({ q: '' }); q.focus({ preventScroll: true }); });
  $('find').addEventListener('click', () => { if (!narrow.matches) scrollTo({ top: 0, behavior: glide() }); q.focus({ preventScroll: true }); });
  $('toIndex').addEventListener('click', () => $('index').scrollIntoView({ behavior: glide() }));
  $('chip').addEventListener('click', () => go({ by: null }));
  $('more').addEventListener('click', more);
  $('reset').addEventListener('click', () => { q.value = ''; go({ q: '', shelf: null, by: null }); });
  addEventListener('keydown', (e) => {
    if (lib.hidden || detail.isOpen) return;
    if (e.key === '/' && !e.target.closest?.('input, select, textarea')) { e.preventDefault(); $('find').click(); }
    else if (e.key === 'Escape' && e.target === q && q.value) { q.value = ''; go({ q: '' }); }
  });
  // The labels' widths change when the web font arrives, and when the page comes back from behind a book.
  for (const nav of lib.querySelectorAll('.l-tabs')) new ResizeObserver(() => slide(nav)).observe(nav);
}

// focusId: the book just closed. The page comes back where it was left.
export function show(list, focusId) {
  if (!built) build();
  books = order(prepare(list), 'lib');
  if (location.hash.includes('?')) recall();
  $('q').value = state.q;
  stats();
  resume();
  render();
  index();
  $('lib').classList.add('ready');
  if (focusId) scrollTo(0, leftAt);
}
export const hide = () => { leftAt = scrollY; };
