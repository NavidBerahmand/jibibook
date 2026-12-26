// The app: its screens (library.js) and a book (#book-<id>). A book is laid out as running paragraphs of word spans;
// sections.js puts it into the page a few thousand words at a time and pager.js cuts that into screen pages.

import { setPage } from './theme.js';
import { prepare } from './catalog.js';
import { openBook as openInfo } from './book.js';
import * as library from './library.js';
import { rest } from './awake.js';
import { begin, end } from './stats.js';
import { install } from './install.js';
import { isKept, keep, keepCovers } from './offline.js';
import { closeAll } from './sheets.js';
import { onMoved, start } from './sync.js';
import { look, update } from './update.js';
import { $, fa, toast } from './util.js';

// Shown small in the settings, as in سُرایش. Bump it with every release.
const VERSION = '0.23.0';
$('ver').textContent = $('abVer').textContent = `نسخهٔ ${fa(VERSION)}`;
$('siteVer').textContent = fa(VERSION);
history.scrollRestoration = 'manual';

const cache = {};
const json = (url) => (cache[url] ??= fetch(url).then((r) => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json(); })
  .catch((e) => { delete cache[url]; throw e; }));
const everyBook = async () => {
  const [index, catalog] = await Promise.all([json('library/index.json'), json('library/catalog.json').catch(() => ({}))]);
  return index.map((b) => ({ ...b, ...catalog[b.id] }));
};
// The reader's code is fetched with the first book, not with the library.
let R = null;
const reader = () => (R ??= Promise.all(['pager', 'panels', 'select', 'notes', 'sections', 'jump', 'gestures'].map((m) => import(`./${m}.js`)))
  .then(([pager, panels, select, notes, sections, jump]) => ({ pager, panels, select, notes, sections, jump })).catch((e) => { R = null; throw e; }));

// How the book was reached: from a screen of the app its close button steps back, from a link it opens the home screen.
let inside = false;
// Each address opened takes a number, so a book that arrives after the reader has gone elsewhere stays closed.
let turn = 0;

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
    toast(isKept(id) ? 'این کتاب باز نشد' : 'این کتاب دانلود نشده است. اینترنت را بررسی کنید');
    location.replace('#home');
  } finally { await frame(); if (mine === turn) $('loading').hidden = true; }
}

async function openBook(id, mine, at) {
  const [book, { pager, panels, select, notes, sections, jump }] = await Promise.all([json(`library/${id}/text.json`), reader()]);
  await frame();  // let the loading screen paint before the long synchronous layout
  if (mine !== turn) return;
  book.id = id;
  document.title = book.title;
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
  history.replaceState(history.state, '', `#book-${id}`);
  jump.jump(at);
}

function route() {
  turn++;
  closeAll();
  const m = location.hash.match(/^#book-([\w-]+)(?:\?k=(\d+))?/);
  if (m) showBook(m[1], m[2] && +m[2]); else showLibrary();
}
addEventListener('hashchange', route);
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
$('close').addEventListener('click', () => { if (inside) history.back(); else location.replace('#home'); });
route();
install(VERSION);
update(VERSION);
setTimeout(() => json('library/index.json').then((l) => keepCovers(l.map((b) => b.id))).catch(() => {}), 5000);
