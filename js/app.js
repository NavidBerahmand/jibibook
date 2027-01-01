// The app: its screens (library.js) and a book (/<author>/<book>, js/paths.js). A book is laid out as running paragraphs of word spans;
// sections.js puts it into the page a few thousand words at a time and pager.js cuts that into screen pages.

import { setPage } from './theme.js';
import { authorsOf, prepare } from './catalog.js';
import { openBook as openInfo } from './book.js';
import * as library from './library.js';
import { rest } from './awake.js';
import { applyFixes, fixesOf } from './fixes.js';
import { openGoal } from './goal.js';
import { openMarked } from './marked.js';
import { begin, end, openStats } from './stats.js';
import { install } from './install.js';
import { isKept, keep, keepCovers } from './offline.js';
import { openAbout, openCopyright, openOpenSource, openSettings } from './settings.js';
import { isOwn, Missing, onOwn, ownBooks, ownText } from './own.js';
import { bookAt, go, onGo, setNames, settle, where } from './paths.js';
import { closeAll } from './sheets.js';
import { onMoved, start } from './sync.js';
import { look, update } from './update.js';
import { $, fa, toast } from './util.js';
import { countVisits } from './visits.js';

// Shown at the foot of the home screen and nowhere else. Bump it with every release.
const VERSION = '0.96.0';
$('siteVer').textContent = `نسخهٔ ${fa(VERSION)}`;
history.scrollRestoration = 'manual';

const cache = {};
const json = (url) => (cache[url] ??= fetch(url).then((r) => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json(); })
  .catch((e) => { delete cache[url]; throw e; }));
const everyBook = async () => {
  const [index, own, catalog, names, bios] = await Promise.all([json('/library/index.json'), ownBooks(), ...['catalog', 'authors', 'bios'].map((f) => json(`/library/${f}.json`).catch(() => ({})))]);
  setNames(names);
  library.setBios(bios);
  return [...index.map((b) => ({ ...b, ...catalog[b.id], at: bookAt(b.id, authorsOf(b)[0]) })), ...own];
};
// The reader's code is fetched with the first book, not with the library.
let R = null;
const reader = () => (R ??= Promise.all(['pager', 'panels', 'select', 'notes', 'sections', 'jump', 'gestures'].map((m) => import(`./${m}.js`)))
  .then(([pager, panels, select, notes, sections, jump]) => ({ pager, panels, select, notes, sections, jump })).catch((e) => { R = null; throw e; }));

// How the book was reached: from a screen of the app its close button steps back, from a link it opens the home screen.
let inside = false;
// Each address opened takes a number, so a book that arrives after the reader has gone elsewhere stays closed.
let turn = 0;
let address = '';  // of the book in the reader

async function showLibrary() {
  const from = !$('reader').hidden, mine = turn;
  if (!from) $('loading').hidden = true;  // a book still on its way was given up
  if (R) { const { pager, notes } = await R; pager.close(); notes.close(); }
  rest();
  end();
  setPage(false);
  // Leaving a book tears down the sections of its text in the page; the loading screen covers that the way it
  // covers opening one.
  if (from) { $('loading').hidden = false; await frame(); }
  try {
    $('reader').hidden = true; $('lib').hidden = false;
    // Dropped rather than kept hidden, so the library's own layouts stay quick and the memory comes back.
    if (from) $('prose').replaceChildren();
    const list = await everyBook();
    if (mine !== turn) return;
    library.open(list);
    inside = true;
  } finally {
    if (from) { await frame(); if (mine === turn) $('loading').hidden = true; }
    look();
  }
}

// A long book takes a moment to fetch and lay out; the loading screen covers it, and fades in only if it lasts.
const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)));

async function showBook(id, at) {
  const mine = turn;
  setPage(true);
  $('loading').hidden = false;
  try { await openBook(id, mine, at); } catch (e) {
    if (mine !== turn) return;
    console.error(e);
    toast(e instanceof Missing ? 'این کتاب روی این دستگاه نیست. فایلش را دوباره اضافه کنید' : /^404 /.test(e.message) ? 'این کتاب در کتاب جیبی نیست' : isKept(id) ? 'این کتاب باز نشد' : 'این کتاب دانلود نشده است. اینترنت را بررسی کنید');
    go('/', true);
  } finally { await frame(); if (mine === turn) $('loading').hidden = true; }
}

async function openBook(id, mine, at) {
  const [book, { pager, panels, select, notes, sections, jump }, list, fixes] = await Promise.all([isOwn(id) ? ownText(id) : json(`/library/${id}/text.json`), reader(), everyBook().catch(() => []), isOwn(id) ? [] : fixesOf(id)]);
  await frame();  // let the loading screen paint before the long synchronous layout
  if (mine !== turn) return;
  book.id = id;
  applyFixes(book, fixes);
  document.title = book.title;
  address = list.find((b) => b.id === id)?.at ?? (isOwn(id) ? `/my/${id}` : bookAt(id));
  history.replaceState(history.state, '', address);
  if (!$('lib').hidden) library.hide();
  $('lib').hidden = true; $('reader').hidden = false;
  notes.setBook(book);
  Object.assign(book, sections.plan(book));
  $('cTitle').textContent = book.title;
  $('cTitle').dataset.id = id;
  select.setBook(book);
  panels.setBook(book);
  jump.forget();
  begin(id);
  const opened = pager.open(book);
  keep(id);
  if (at == null) return;
  // From the list of highlights: to the words, with the arrow leading back to where the reader was.
  await opened;
  if (mine !== turn) return;
  jump.jump(at);
}

// The sheets that have an address of their own, each with the screen it lies over when a link leads straight to it.
const PAGES = {
  about: [openAbout], copyright: [openCopyright], 'open-source': [openOpenSource], settings: [openSettings], goal: [openGoal],
  shelves: [library.openShelves, '/books'], highlights: [openMarked, '/my-library'], stats: [openStats, '/my-library'],
};
async function showPage([open, under = '/']) {
  const mine = turn, over = !$('lib').hidden && library.address;
  // Coming forward to a sheet finds its entry in the history; a link gets the screen put under it, for back and close.
  if (!over || !history.state?.sheet) history.replaceState(null, '', over || under);
  if (!over) await showLibrary();
  if (mine === turn) open();
}
const infoOf = async (id) => { const b = prepare(await everyBook()).find((x) => x.id === id); if (b) openInfo(b); };

function route() {
  turn++;
  closeAll();
  const to = new URL(where(), location.origin), [name, id] = to.pathname.slice(1).split('/');
  if (id && to.searchParams.has('info')) showPage([() => infoOf(id)]);
  else if (id) showBook(id, to.searchParams.has('k') ? +to.searchParams.get('k') : undefined);
  else if (Object.hasOwn(PAGES, name)) showPage(PAGES[name]);
  else showLibrary();
}
onGo(route);
addEventListener('popstate', () => {
  settle();
  // A sheet closed: what is under it is there already, as it was left.
  if ($('loading').hidden && where() === ($('reader').hidden ? library.address : address)) return;
  route();
});
// Links between the parts of the app do not load it again; those to a file do go there.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="/"]');
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.pathname.includes('.')) return;
  e.preventDefault();
  go(a.getAttribute('href'));
});
// A book of the reader's own came or went.
onOwn(async () => { if (!$('lib').hidden) library.renew(await everyBook()); });
// The book in view was read further on another device: goes there, with the arrow leading back.
onMoved(async (id, k) => {
  if (!R || $('reader').hidden || $('cTitle').dataset.id !== id) return;
  const { jump } = await R;
  jump.jump(k);
  toast('رفتیم به جایی که در دستگاه دیگر بودید');
});
start();
// The name over the page opens the book's own sheet.
$('cTitle').addEventListener('click', async () => {
  const { id } = $('cTitle').dataset, mine = turn;
  const b = prepare(await everyBook().catch(() => [])).find((x) => x.id === id);
  if (mine !== turn) return;
  if (b) openInfo(b, $('cTitle')); else toast('اطلاعات کتاب باز نشد. اینترنت را بررسی کنید');
});
$('close').addEventListener('click', () => { if (inside) history.back(); else go('/', true); });
settle();
route();
countVisits();
install(VERSION);
update(VERSION);
setTimeout(() => json('/library/index.json').then((l) => keepCovers(l.map((b) => b.id))).catch(() => {}), 5000);
